# JOJO 三平台发行管理

游戏源码以 [GitHub main](https://github.com/cnYui/jojo-pixel-game/tree/main) 为准。统一构建入口获取当时的远端提交，再导出该提交中的游戏目录。每个 ZIP 都附带 `release-info.json`，同目录的 `release.json` 还记录 ZIP 的 SHA-256、打包配置、广告配置、适配脚本和工具输入的校验值。最终 ZIP 经过横屏门禁和回读检查。

| 平台 | 配置 | 部别与版本 | 广告或平台能力 |
| --- | --- | --- | --- |
| 233 乐园 | [233.json](../tools/release/platforms/233.json) | 第三、四、五部标准版 | MetaH5Ad 激励视频及 Ark 平台脚本 |
| 小红书 | [xhs.json](../tools/release/platforms/xhs.json) | 第三、四、五部试玩与完整版，分别编号 | miniTool 赞赏开关，适配源码在 [tools/xhs](../tools/xhs) |
| 爱奇艺 | [iqiyi.json](../tools/release/platforms/iqiyi.json) | 第三、五部标准版 | 爱奇艺 H5 SDK 激励视频 |

## 构建和查询

构建需要 Python 3.12、Pillow、Git、esbuild 和 PATH 中的 FFmpeg 工具。运行时提供对应部别的本地只读模板 ZIP 和现用音频打包配方。233 使用横屏修补前的模板，其中有广告与 Ark 脚本。爱奇艺使用同部别的原有爱奇艺 ZIP，其中有广告桥接和方向适配。小红书使用已有的同部别试玩 ZIP，复用模板的分享素材和音频桥接，并通过 `--title-source` 提供本地标题曲。

```powershell
python -B tools/release/platform_release.py build --platform 233 --part p3 --variant standard --version 1.0.14 --template '<本地模板 ZIP>' --audio-recipe '<本地 audio_patch.py>' --esbuild '<本地 esbuild.exe>'
python -B tools/release/platform_release.py list
python -B tools/release/platform_release.py list --platform xhs --live
python -B tools/release/platform_release.py check
```

默认生成目录按平台、部别、变体和版本展开，位于本克隆的 `发布/platform-release/`。构建成功后，命令把新包自动登记为 `built`。可以通过 `--adapter-dir` 为指定平台提供本地适配文件，构建会记录实际输入指纹。模板、外部配方、音频和 ZIP 保存在发行档案中。

如果 ZIP 和清单已经生成而台账写入失败，运行 `python -B tools/release/platform_release.py record <release.json>`。它会用相邻 ZIP 校验清单，包括包内的源码提交和版本号。

## 台账与平台状态

[ledger.json](ledger.json) 是 Git 管理的发行台账。每次平台状态发生变化时，把实际回执对应到具体记录编号，并将台账更新提交到主分支。相同平台版本号可能有多次打包，按 SHA-256 确认是哪一份。账号凭据和带签名的上传地址保存在平台账号或本地发行档案，台账证据可写回执编号、截图在本地发行档案中的路径或核对结果。

```powershell
python -B tools/release/platform_release.py status '<记录编号>' uploaded --evidence '<平台建版回执>'
python -B tools/release/platform_release.py status '<记录编号>' in_review --evidence '<送审回执>'
python -B tools/release/platform_release.py status '<记录编号>' live --evidence '<线上版本核对结果>'
python -B tools/release/platform_release.py identify '<记录编号>' --source-commit '<完整源码提交>' --evidence '<可追溯到 ZIP 的构建证明>'
```

`list --live` 显示最近一次有据可查的线上状态及观察时间。平台状态需要在后台核对后登记。登记新线上版本时，同平台、部别和变体的上一条线上记录会记为 `superseded`。历史记录里的 `null` 和 `unknown` 表示对应字段或状态待核实。233 第三、第五部与建版记录不匹配的同名 ZIP 各自有独立记录。
