// 从实际运行的分包元数据逐行生成基线，避免把未加载的源图当作已接入。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '../..');
const dataDir = path.join(root, '游戏', 'data');
const sandbox = { window: {} };
for (const name of ['data_meta', 'portrait-remaster', 'body-remaster']) {
  vm.runInNewContext(fs.readFileSync(path.join(dataDir, `${name}.js`), 'utf8'), sandbox);
}
const { GAME_DATA: data, JOJO_BODY_REMASTER: bodies } = sandbox.window;
const { chars, portraitRemaster, stands, ui, props, bg } = data;
const baseActions = new Set(['idle', 'talk', 'wait', 'walk', 'run', 'dodge']);
const entries = Object.entries(chars);
let previews = 0;
let oldFrames = 0;
const rows = entries.map(([id, meta]) => {
  const body = bodies.actors[id];
  if (body) previews++;
  const actions = Object.entries(meta.animations).map(([name, row]) => {
    const baselineHook = body && baseActions.has(name);
    if (!baselineHook) oldFrames += row.frames;
    return `${name}×${row.frames}（${row.row}行/${row.fps}fps/${row.kind}/${baselineHook ? '基础替图' : '旧'}）`;
  });
  const portraitId = portraitRemaster.aliases[id] || id;
  const usages = Object.entries(portraitRemaster.actors[portraitId] || {}).map(([slot, spec]) =>
    (slot === 'dialogue' || slot === 'closeup') ? `${slot}:${Object.keys(spec).join('/')}` : slot);
  const heads = Object.entries(meta.heads || {}).map(([emotion, keys]) => `${emotion}=${keys.join('、')}`);
  return `| ${id}／${meta.name || id} | ${meta.kind}／${meta.image} | ${meta.cell.join('×')}；(${meta.pivot.join(',')}) | ${actions.join('；')} | ${heads.join('；') || '—'} | ${usages.join('；') || '—'} |`;
});

function resources(group, prefix = '') {
  if (!group || typeof group !== 'object') return [];
  return Object.entries(group).flatMap(([key, meta]) => {
    const id = prefix ? `${prefix}/${key}` : key;
    return meta && typeof meta === 'object' && typeof meta.image === 'string'
      ? [`${id}=${meta.image}`] : resources(meta, id);
  });
}

const candidateProps = /^(?:photo|yphoto|ghost_photo|polaroid|face_big|shizuka_hand|toy_cat|ph11_straycat|fin_straycat|fin_photo|ch9_foot|ch9_sneaker|jk(?:_big)?$)/;
const candidateUI = ['vs', 'standcards', 'titles', 'specials', 'namecards', 'chapters', 'hair', 'map', 'map_ch10', 'map_ch3', 'map8'];
const lines = [
  '# 第四部人物图像改造前盘点', '',
  `基线有 ${entries.length} 个运行时角色图集（含剧情副本、替身和单位），${previews} 个 ID 接入基础动作替图，${entries.length - previews} 个未接入；${oldFrames} 个声明帧不属于基础补丁覆盖的动作。`, '',
  '行从 0 数。「基础替图」仅指 Actor 绘制/残影里同名逻辑动作可替换，不含皮肤、直接读图的效果或其他入口。头像列为原回退；新人像列只说明有配置，不代表配色或比例已统一。',
  '', '## 逐图集与逐动作', '',
  '| 角色 ID／名 | 类型／图集 | 原帧格；脚点 | 图集行／帧数 | 旧表情与图像键 | 既有人像增强 |',
  '| --- | --- | --- | --- | --- | --- |', ...rows,
  '', '## 替身的图集绑定', '',
  ...Object.entries(stands).map(([id, meta]) => `- ${id}：${meta.atlas || meta.cid || id}；${meta.name || id}`),
  '', '## UI、卡面和内嵌人物候选', '',
  '逐项列出候选资源；字标、日期、地点、Pin 也保留以便排除。文件名不能证明像素内没有小人，待看图项不算已换。', '',
  ...candidateUI.flatMap(key => [`### UI/${key}`, '', ...resources(ui[key]).map(row => `- ${row}`), '']),
  '### 道具中的人像、剪影或身体部件', '',
  ...Object.entries(props).filter(([id]) => candidateProps.test(id)).flatMap(([id, meta]) => resources({ [id]: meta }).map(row => `- ${row}`)),
  '', '### 标题／场景／地图画布', '',
  '- 标题：游戏/main.js 绘制 ui/title_a/env，另有 title_morioh 包；标题图和动态入口分别检查。',
  '- 地图：morioh_map 与 ui/map 系列；画布上另有章节脚本或程序绘制的小人。',
  '- 章节插图：全部 img_card_*；场景照片、直接载入的图片和程序绘图不全在图集元数据里。',
  ...Object.entries(bg).map(([id, meta]) => `- ${id}：${meta.scenePack || meta.pack || '未配置'}；${resources(meta.layers).concat(resources(meta.fg)).join('、') || '没有声明静态层'}`), '',
];
const output = process.argv[2];
if (!output) throw Error('请指定输出 Markdown 路径');
fs.writeFileSync(output, lines.join('\n'));
