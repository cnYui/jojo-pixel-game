// 从入口实际载入的元数据盘点，避免把原稿误算为游戏覆盖。
import fs from 'node:fs';
import vm from 'node:vm';

const scope = { window: {} };
for (const file of ['data/data_meta.js', 'engine/body-remaster-data.js', 'engine/p5-portrait-index.js']) {
  vm.runInNewContext(fs.readFileSync(new URL('../../游戏/' + file, import.meta.url), 'utf8'), scope);
}
const { GAME_DATA: game, JOJO_BODY_REMASTER: { actors }, P5_PORTRAIT_ROLES: portraits } = scope.window;
const out = ['# 第五部 · 人物美术基线盘点', '',
  `基线 \`1b11a7e\`：${Object.keys(game.chars).length} 套图集。数字为原动作帧数；别名不代表另有原画。`, '',
  '|角色|图集|旧帧格 / 脚点|动作（帧）|别名 / 覆盖|基线状态|旧头像表情（帧） / 新图用途|',
  '|---|---|---|---|---|---|---|'];
for (const [id, spec] of Object.entries(game.chars)) {
  const actions = Object.entries(spec.animations).map(([name, clip]) => `${name}:${clip.frames}`).join('、');
  const aliases = Object.entries({ ...spec.aliases, ...spec.amap }).map(([name, value]) =>
    `${name}→${typeof value === 'object' ? JSON.stringify(value) : value}`).join('、');
  const faces = Object.entries(spec.heads || {}).map(([name, frames]) => `${name}:${frames.length}`).join('、');
  const state = actors[id] ? '仅 Actor 待机、走跑、闪避；其余与直接绘制仍旧' : '整套旧';
  out.push(`|${id}|${spec.image}|${spec.cell.join('×')} / ${spec.pivot.join(',')}|${actions}|${aliases || '—'}|${state}|${faces || '—'} / ${(portraits[id] || []).join('、') || '无'}|`);
}
out.push('', '## 其他入口', '',
  '- 标题直接读乔鲁诺与黄金体验的 pose。训练和试炼角色卡直接读 Atlas，不走 Actor；残影、倒影、UI 像素采样另查。',
  '- 26 人有新版人像；旧特殊表情可能优先于新版。对阵、必杀、过场中的回退也要检查。',
  '- 地图 pin/place/stamp、名称卡、地名、章节字、拟声不是人物。乌龟是场景道具。',
  '- 终章 `props/chariot_requiem` 是剧情道具层里的银色战车镇魂曲，`apparition` 使用；不含在上面的角色图集中。',
  '- 序章借用承太郎、康一、回音 ACT3、白金之星；本任务不修改第五部外的源文件。', '',
  '|用途|编号|图片|', '|---|---|---|');
for (const type of ['standcards', 'specials', 'titles', 'namecards', 'map']) {
  for (const [name, value] of Object.entries(game.ui[type] || {})) {
    if (value?.image) out.push(`|${type}|${name}|${value.image}|`);
  }
}
out.push('', '重现：`node tools/art/p5_art_inventory.mjs`。');
fs.writeFileSync(new URL('../../docs/ai/context/20261205-100500-人物图集与入口盘点.md', import.meta.url), out.join('\n') + '\n', { flag: 'wx' });
