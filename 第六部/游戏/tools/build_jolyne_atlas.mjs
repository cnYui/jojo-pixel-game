// 徐伦专用图集按动作连续排帧，行末可能紧接下一个动作。按清单取格后再缩小到战斗尺寸。
import {execFileSync} from 'node:child_process';
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';
import {dirname, join} from 'node:path';
import {fileURLToPath} from 'node:url';

const assets = join(dirname(fileURLToPath(import.meta.url)), '..', 'assets');
const root = join(assets, 'runtime-p6', 'characters', 'jolyne-motion');
const file = join(assets, 'p6', 'generated', 'characters', 'jolyne-motion', 'body.png');
const text = readFileSync(join(root, 'motion.js'), 'utf8');
const motion = JSON.parse(text.slice(text.indexOf('{'), text.lastIndexOf('}') + 1));
const {columns, cell, actions} = motion;
if (cell.width !== 80 || cell.height !== 64 || columns !== 8) throw Error('徐伦原图尺寸已改变');
const w = 40, h = 32, stride = columns*w*4;
const magick = (args, input) => execFileSync('magick', args, {input, windowsHide:true});
function sheet(name, rows) {
  const pixels = magick([join(root, name), '-alpha', 'on', '-depth', '8', 'rgba:-']);
  if (pixels.length !== 4*cell.width*columns*cell.height*rows) throw Error('徐伦原图行数不符 '+name);
  return pixels;
}
const body = sheet('atlas.png', 3);
const stagger = sheet('jolyne-combat.png', 1);
const row = name => actions.find(a=>a.id===name).frames.map(f=>f.index);
const idle = row('idle'), walk = row('walk'), dodge = row('dodge');
// 本体蓄势和前探，打击、连打和必杀仍由石之自由的独立图集与攻击判定驱动。
const attack = [idle[0],dodge[1],dodge[2],dodge[3],dodge[2],dodge[4],dodge[5],idle[0]];
const thread = [idle[0],dodge[1],dodge[3],dodge[3],dodge[3],dodge[4],dodge[5],idle[0]];
const bands = [
  [body,idle],[body,walk],[body,dodge],[body,attack],[body,thread],
  [stagger,[0,1,2]],[stagger,[3,4,5]],
];
const result = Buffer.alloc(bands.length*h*stride);
for (const [r,[src,indexes]] of bands.entries()) {
  if (indexes.length !== [4,8,6,8,8,3,3][r]) throw Error('动作帧数与运行时声明不符');
  for (const [c,index] of indexes.entries()) {
    const x0 = (index%columns)*cell.width, y0 = Math.floor(index/columns)*cell.height;
    let opaque = 0;
    for (let y=0; y<h; y++) for (let x=0; x<w; x++) {
      // 读取每个 2×2 块的中心样本，保持脚底、拳端与原战斗坐标一致。
      const p = (y0+2*y+1)*stride*2 + (x0+2*x+1)*4;
      const q = (r*h+y)*stride+(c*w+x)*4;
      src.copy(result,q,p,p+4);
      if (result[q+3] === 255) opaque++;
    }
    if (!opaque) throw Error('空白动作帧 '+r+' / '+c);
  }
}
const args = ['-size',columns*w+'x'+bands.length*h,'-depth','8','rgba:-','-strip','PNG32:-'];
if (process.argv.includes('--check')) {
  const actual = magick([file, '-depth', '8', 'rgba:-']);
  if (!result.equals(actual)) throw Error('已提交的徐伦图集与专用动作源不一致');
} else {
  mkdirSync(dirname(file), {recursive:true});
  writeFileSync(file,magick(args,result));
}
console.log('徐伦专用图集，40×32，每行动作帧数', bands.map(([,frames])=>frames.length).join('/'));
