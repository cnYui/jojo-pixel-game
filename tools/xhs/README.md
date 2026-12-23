# 小红书平台适配源码

三、四、五、六部共用本目录。第三部根目录、第四部、第五部与第六部的游戏源码不由此目录自动修改。试玩版和完整版使用同一平台能力；完整版六元由小红书平台收费，适配层没有支付、支付结果判断或内容解锁逻辑。

## 配置与加载

构建生成包内独立的 `xhs_build_config.js`（或拼装头部），在其中设置 `window.XHS_PART = 'p3' | 'p4' | 'p5' | 'p6'`、`window.XHS_VARIANT = 'demo' | 'full'` 和 `window.XHS_REWARD = true | false`。未设置时默认 p3、demo、开启赞赏。`XHS_VARIANT` 在本目录仅用于海报展示；首章限制与完整版全章节入口由游戏构建接线实现，不能把赞赏回调当作解锁条件。

必须按以下顺序使用包内普通外部脚本，不能使用内联脚本、行内事件或 CDN：

```html
<script src="./polyfill.js"></script>
<script src="./xhs_build_config.js"></script>
<script src="./xhs_abil_cfg.js"></script>
<script src="./xhs_platform.js"></script>
<script src="./xhs_cloud.js"></script>
<script src="./xhs_share_art.js"></script>
<script src="./xhs_abilities.js"></script>
<script src="./game_boot.js"></script>
```

`game_boot.js` 必须等待 `XHSStore.ready` 完成，再串行加载所有 engine、story、main 脚本，或在构建阶段将引擎启动放进该 Promise 的后续步骤。仅把 `ready` 等待放在 `main.js` 不够：`engine/core.js` 已会立即读取设置。直接访问未就绪的同步存档接口会抛错，便于及早发现接线遗漏。`XHSPlatform.ready` 只代表客户端版本读取完成，不能代替存储的 `ready`。

`xhs_abil_cfg.js` 合并已有 `window.__XHS_ABIL` 与 `window.__XHS_ILLUSTRATION_DATA`，保留模板的覆盖方式。游戏前缀继续使用 `jojo-p{3,4,5}-first-`，在平台隔离的工具之间不混档。可以覆盖 `prefix`、`bundleKey`、`legacyBundleKeys`、`keyRe`、`ignoreRe`、`host`、海报配色和图片路径；相关前缀必须一起修改。图片仍由构建从模板打包到原来的 `assets/share_art/*.jpg`，本目录不复制原图。预设业务存档是 JSON 字符串，`validateValue(key, value)` 会验证该合同；排除的提示键与平台元数据另行处理。`onNotice(message)` 可对接现有游戏提示，否则使用内置短提示。

## 核心接口

`window.XHSPlatform.getBuildVersion()` 同步返回已经去除末三位编译序号的有效版本，例如 `9462004 → 9462`；未知为 `0`。同步启动参数缺失或不合法时，`ready` 会异步尝试 `miniTool.getLaunchOptions()`。`atLeast(n)` 在未知版本始终为 false，未知不能当作旧版本。所有桥接调用有五秒上限，要求 `errMsg === '<API>:ok'` 才确认完成。

| 能力 | 最低有效版本 |
| --- | --- |
| Storage | 9460 |
| 评论 `interactionOpenApi` | 9490 |
| 短振／长振 | 9500 |
| 云存储、排行榜 | 9510 |
| 分享 `share` | 9530 |
| 赞赏、关闭挽留 | 9533 |
| 常亮 `setKeepScreenOn` | 9550 |

`available(method)` 同时检查有效版本和方法；`call(method, options)` 返回确认后的平台原始结果，失败 reject。`share(options)`、`comment(options)`、`postNote(options)` 沿用平台参数。`postNote` 与 `writeTempFile` 在文档中没有统一最低版本声明，使用有效版本和方法探测并处理调用失败，不宣称所有客户端支持。分享回调不能证明送达，发笔记回调不能证明审核通过。

`keepScreenOn(on)` 只接受真正的布尔值，返回 `Promise<boolean>`；不支持、调用失败或参数错误静默返回 false。游戏交互开始时申请 true，结束时必须撤销 false，不使用 Web Wake Lock。

## 触感

`window.XHSHaptic.fire(kind)` 返回是否已发起反馈，不代表设备实际振动。映射为 tap/light → 短振 light，hit → medium，hurt/parry/ultimate → heavy，finish → `vibrateLong()`。没有毫秒、波形或强度数值参数。

同类最短间隔分别是 60/60/60/120/100/250/500 毫秒，滑动一秒窗口最多十二次；连打与多段攻击在入口合并。低版本、方法缺失、同步抛错、Promise 拒绝和超时均静默忽略。战斗演出调用前仍应由游戏检查当前章节运行编号及战斗对象，适配层不知道演出是否已经失效。

## 同步镜像与异步落盘

`window.XHSStore` 与兼容别名 `window.__XHS_SAVE` 指向同一对象。`ready` 始终完成，并返回状态；读取失败不代表无档，必须检查 `status().read`。成功载入、确实空档、读取失败、数据损坏和能力不可用分别为 `loaded`、`empty`、`read-error`、`corrupt`、`unavailable`。

`getItem(key)`、`keys()`、`key(index)` 和 `length` 同步读取内存，值为字符串或 null。`setItem(key, value)`、`removeItem(key)` 立即更新内存并返回 `Promise<boolean>`，只有底层确认后为 true；删除改写整包中的字段，保留迁移标记，避免旧浏览器存档复活。`replace(items)` 一次替换整包，用于恢复。`watch(fn)` 接收变化键，整包恢复传 null，并返回取消监听函数。`flush()` 等待已排队写入，并确认当前内存版本已持久化；失败不能假装存档成功。`retry()` 只重试已安全读入的可写存储；读取失败或迁移未确认时保持禁止覆盖，需重新启动并成功读取后恢复写入。

`status()` 提供 `mode`、`read`、`write`、`writable`、`persisted`、`rawData`。写入状态为 `idle`、`pending`、`saved`、`failed` 或 `blocked`；损坏原始返回值留在 `rawData` 供诊断，不能据此回填成空存档。读取失败、损坏或迁移确认失败后，内存可继续保留当前进度，但不再向容器覆盖写入，也不进入浏览器存储兜底。

容器达到 9460 后正常业务只读写容器 Storage。容器整包不存在时才调查历史 localStorage；逐项校验后迁入，写入及读回一致才算完成，旧数据保持只读，之后不再读旧存储或双写。即使删光存档也保留迁移完成的空整包。第三部额外识别旧的 `jojo-p3-first-save`／`jojo-save` 的 `{v:1,t,keys}`；四、五部直接兼容模板的 `{v:1,items}`。容器已有数据始终优先，读取报错不会被当成空档触发迁移。

按本次任务明确约定，无 `miniTool` 的环境或明确低于 9460 才使用 localStorage 兼容；有 miniTool 但版本未知、方法缺失、拒绝或调用失败均不回退。无 miniTool 这一分支是任务指定的普通浏览器预览例外，不能把容器桥接失败伪装成无 miniTool。

游戏层可在构建副本中用 `G.store = XHSPlatform.createGameStore()` 替换原存储实现。该薄层提供原有 `get(key, fallback)`／`set(key, object)`／`remove(key)`，自动补配置前缀与 JSON 转换，同时提供 `hydrate()`、`flush()`、`onLoad(fn)`、`reload()`、`status()`。它仍要求在 engine 加载前等待 `XHSStore.ready`，不会自动覆盖游戏的 `G.store`。所有新增异步保存或恢复路径要等待返回值与 flush，不能以同步内存写入判定已保存。

## 赞赏

`XHSPlatform.reward.available()` 要求开关 `XHS_REWARD !== false`、版本至少 9533、`rewardAuthor` 方法存在。平台后台仍须开通赞赏能力，方法存在不保证已开通。`open()` 调用平台面板，八百毫秒防连点，并发或未完成时不重入；返回布尔值只代表接口完成，绝无支付含义。

`autoPromptOnce()` 每次容器打开只主动尝试一次，调用前即记下，失败或超时也不重复。当前页面用内存去重，当前窗口的 `window.name` 用于恢复刷新后的去重，保留其原内容，不使用 sessionStorage 或 localStorage 存会话标记。Android／iOS 仍需验证容器关闭后销毁窗口，以及恢复刷新保留窗口名的实际行为。

`reward.enableRetention()` 与顶层 `enableRetention()` 调用 `setCloseRetentionEnabled({enabled:true})`；失败静默。`xhs_abilities.js` 在首次界面挂载后启用挽留，并在 `#loading` 加载遮罩移除（标题画面 `G.booted` 就绪）后主动调用一次赞赏面板；若客户端容器拦截非手势自动调用，则在玩家首次点按画面（避开顶部平台按钮且满 820ms 防连点窗口）时主动拉起一次原生赞赏面板，重复 mount 不重复。显式赞赏按钮仍可再次使用。所有赞赏路径均不修改业务存档、进度或章节。

## 云存储、排行榜与分享入口

`xhs_cloud.js` 提供 `XHSPlatform.cloud.available()`、`queryAll(options)`、`add({collection,items})`、`update({collection,items})`、`remove({collection,ids})`。变更返回 `{status,data}`，status 为 SUCCESS／FAILED／UNKNOWN，data 含每项 id 和状态；顶层成功不代表每条成功，删除也逐项检查。查询只按 `nextCursor` 翻页，不依赖 `hasMore`，不截断五页之后的数据；游标循环或数据格式异常直接失败。

发送变更前，`__xhs_cloud_journal` 先通过本地存储确认落盘。UNKNOWN、2004、超时和未获确认的桥接结果只查询对账，不重发；同分类仍有 UNKNOWN 时阻止新载荷换时间戳再发。对账未命中仍是 UNKNOWN，不能当作 FAILED。未知日志跨刷新保留；近期已确认日志有限保留用于去重，旧确认记录会压缩，未知记录永远保留。FAILED 返回调用方，不后台盲目重试；再次显式提交同一操作时只重放 FAILED 项，保留其余项结果。修正参数或用户重新备份也可产生新操作。未授权 1006 隐藏云入口。

`XHSPlatform.cloudSave` 延续旧模板 `save` collection 的 `{n,c,t,d}` 分片格式，提供 `start()`、`collect()`、`latest()`、`push()`、`restore(snapshot)`、`keepLocal()`、`state()`，并保留 `window.__XHS_ABIL_API` 别名。正常变化合并为二十五秒同步；单条过大明确失败，不能漏掉该条。重复／缺失分片不能算完整。新云档与本机冲突时由用户选择，不完整云档保留双方数据；只有明确选择保留本机才继续覆盖云档。恢复一次替换本地镜像，确认落盘后才 reload。授权失败、读取失败、未确认写入都不能伪装成空云档或同步成功。

`XHSPlatform.ranking` 提供 `available()`、`submit(score, board)`、`list(period, board)`、`mine(period, board)`，默认 board=1、period=all，保留原始 `getMyRank.status`。未授权 1005 后隐藏入口并停用后续调用；2002 不展示成空榜。榜单需要后台配置对应授权，不会采集或存储昵称资料。成绩提交时机由游戏决定，适配层不伪造分数。

`xhs_abilities.js` 提供版本受控的分享卡片、海报、发笔记、评论、赞赏、备份及排行榜入口；`XHSPlatform.ui.mount()` 可安全重复调用，`ui.menu()` 打开能力菜单。`xhs_share_art.js` 是三个模板逐字节相同脚本的共用版本，保留章节、日期、海报预览与站外截图用的整屏展示；仅把 Chrome 61 不支持的八位十六进制颜色换成 rgba。

## 自测与边界

在当前 worktree 运行 `node tests/xhs_platform.test.js`。测试只用 Node 内置模块和手写 `window.xhs.miniTool`，覆盖版本、触感限频、存储失败保护、一次迁移、G.store 薄层、赞赏会话、云 UNKNOWN 跨刷新去重、逐项删除、分页、冲突保护和恢复落盘次序。

源码使用 Chrome 61 已有的 ES2017 与运行期 API，不依赖 Blob.arrayBuffer、flat、Promise.finally 或外部 SDK。Node mock 不能证明容器桥接、马达强度、Chrome 61 内核或设备表现。完成游戏／构建接线后，仍需对最终 ZIP 做平台模拟器、Android 与 iOS 真机验证；发布包最后仍须经过仓库要求的 `tools/release/force_landscape.py`。本目录自测不生成、上传或发布 ZIP。
