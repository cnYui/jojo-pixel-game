#!/usr/bin/env node
// 静态样稿专用。输入为每人一张、已去底的透明 PNG，不从原画生成人设或动作。
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { join, parse } from 'node:path';
import { parseArgs } from 'node:util';

const W = 80, H = 64, threshold = 128, count = 18;
const ink = 0x111512, shadow = 0x1b2522, light = 0xf7edda;
const usage = `node tools/dev/full/export_episode_cels.mjs <输入目录> <输出目录>
  --height 53        从头顶到鞋底的不透明像素高度
  --bottom 58        最低不透明行，从 0 算
  --float 0          相对第 58 行上浮的像素数，与 --bottom 二选一
  --anchor-x 38      脚底中点，取最下面 5 行的跨度
  --palette 文件     复用上次 notes.json 中同名人物的 18 色
输出为同名 80×64 PNG、notes.json 和 _review 里的 1×、4× 审稿图。`;

function magick(args, input, maxBuffer = 1 << 24) {
  return execFileSync('magick', args, { input, maxBuffer, windowsHide: true });
}
function decode(png, size) {
  const bytes = magick(['png:-', '-colorspace', 'sRGB', '-alpha', 'on', '-depth', '8', 'rgba:-'],
    png, size + 1024);
  if (bytes.length !== size) throw Error('PNG 的实际像素数与标称尺寸不一致');
  return bytes;
}
function encode(bytes, width, height) {
  return magick(['-size', width+'x'+height, '-depth', '8', 'rgba:-',
    '-strip', '-define', 'png:exclude-chunks=date,time', 'PNG32:-'], bytes);
}
function bounds(bytes, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1, opaque = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (bytes[(y*w+x)*4+3] < threshold) continue;
    x0 = Math.min(x0,x); x1 = Math.max(x1,x);
    y0 = Math.min(y0,y); y1 = Math.max(y1,y); opaque++;
  }
  if (!opaque) throw Error('没有 Alpha ≥ 128 的主体');
  if (opaque === w*h) throw Error('输入没有透明背景，请先去底');
  return {x0,y0,x1,y1,width:x1-x0+1,height:y1-y0+1,opaque};
}

// 只做等比例最近邻取样。若细发梢或鞋底落在两个采样点之间，小范围改变整张图的采样位置。
function sample(bytes, width, box, h) {
  const w = Math.max(1,Math.round(box.width*h/box.height));
  if (w > W) throw Error('等比缩放后宽度超过 80，请调小 --height');
  const grid = new Int32Array(w*h);
  const offsets = [.5,.375,.625,.25,.75,.125,.875,.01,.99];
  for (const fy of offsets) for (const fx of offsets) {
    grid.fill(-1);
    let first = h, last = -1, left = w, right = -1;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const sx = box.x0+Math.floor((x+fx)*box.width/w);
      const sy = box.y0+Math.floor((y+fy)*box.height/h);
      const i = (sy*width+sx)*4;
      if (bytes[i+3] < threshold) continue;
      grid[y*w+x] = bytes.readUIntBE(i,3);
      first = Math.min(first,y); last = Math.max(last,y);
      if (y >= h-5) { left = Math.min(left,x); right = Math.max(right,x); }
    }
    if (first === 0 && last === h-1) return {grid,w,h,left,right,phase:[fx,fy]};
  }
  throw Error('取样后头顶或鞋底为空，请检查离散杂点和透明通道');
}

const red = c => c >> 16, green = c => c >> 8 & 255, blue = c => c & 255;
const hex = c => c.toString(16).padStart(6,'0');
function nearest(rgb, palette) {
  let pick, distance = Infinity;
  for (const c of palette) {
    const d = (red(rgb)-red(c))**2 + (green(rgb)-green(c))**2 + (blue(rgb)-blue(c))**2;
    if (d < distance) { pick = c; distance = d; }
  }
  return {pick,distance};
}

// 只在轮廓内部收一像素深线。细发梢和孤立的金属亮点保留本色，不往透明区扩边。
function outline({grid,w,h}) {
  const on = (x,y) => x >= 0 && y >= 0 && x < w && y < h && grid[y*w+x] >= 0;
  const inside = (x,y) => on(x,y) && on(x-1,y) && on(x+1,y) && on(x,y-1) && on(x,y+1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const rgb = grid[y*w+x];
    if (rgb < 0 || inside(x,y)) continue;
    if ((red(rgb)*3+green(rgb)*6+blue(rgb)) < 900 ||
        inside(x+1,y) || inside(x-1,y) || inside(x,y-1) || inside(x,y+1)) grid[y*w+x] = ink;
  }
}

// 先保留三部和六部的公共色，再按误差分配其余色位。降低面积权重，保住瞳孔和服饰点色。
function adaptive(grid) {
  const freq = new Map();
  for (const c of grid) if (c >= 0) freq.set(c,(freq.get(c)||0)+1);
  const palette = [ink,shadow,light];
  const swatches = [...freq].map(([c,n])=>[c,n**.75]);
  function nextColor() {
    let best, score = 0;
    for (const [c,weight] of swatches) {
      const error = nearest(c,palette).distance*weight;
      if (error > score) { score = error; best = c; }
    }
    return best;
  }
  while (palette.length < count) {
    const best = nextColor();
    if (best === undefined) break;
    palette.push(best);
  }
  for (let pass = 0; pass < 8; pass++) {
    const groups = new Map(palette.map(c=>[c,[0,0,0,0]]));
    for (const [rgb,weight] of swatches) {
      const v = groups.get(nearest(rgb,palette).pick);
      v[0] += red(rgb)*weight; v[1] += green(rgb)*weight;
      v[2] += blue(rgb)*weight; v[3] += weight;
    }
    for (let i = 3; i < palette.length; i++) {
      const [r,g,b,n] = groups.get(palette[i]);
      if (!n) continue;
      const next = Math.round(r/n)*65536 + Math.round(g/n)*256 + Math.round(b/n);
      if (!palette.includes(next)) palette[i] = next;
    }
  }
  // 不是所有角色都有白眼高光。把未使用的色位留给原稿中仍有色差的区域。
  if (freq.size >= count) {
    const used = new Set(swatches.map(([c])=>nearest(c,palette).pick));
    for (let i = 1; i < palette.length; i++) {
      if (!used.has(palette[i])) palette[i] = nextColor() ?? palette[i];
    }
  }
  // 已经限色的旧稿不必凭空增加画面颜色，只补齐可复用的色板槽。
  for (let i = 0; palette.length < count; i++) {
    const c = 0x010101*(i*13);
    if (!palette.includes(c)) palette.push(c);
  }
  return palette;
}

function readPalette(file) {
  const rows = JSON.parse(readFileSync(file,'utf8')).figures;
  if (!Array.isArray(rows)) throw Error('指定的文件缺少 figures 数组');
  return new Map(rows.map(({name,palette})=>{
    if (!Array.isArray(palette) || palette.length !== count ||
        !palette.every(c=>/^#?[a-f0-9]{6}$/i.test(c))) throw Error(name+' 的色板不是 18 个 RGB 色');
    const values = palette.map(c=>parseInt(c.replace('#',''),16));
    if (new Set(values).size !== count) throw Error(name+' 的色板有重复颜色');
    return [name,values];
  }));
}

function build(input,file,config) {
  const name = parse(file).name;
  const png = readFileSync(join(input,file));
  const [w,h] = magick(['identify','-format','%w %h','png:-'],png).toString().split(' ').map(Number);
  const bytes = decode(png,w*h*4), box = bounds(bytes,w,h);
  const cel = sample(bytes,w,box,config.height);
  outline(cel);
  const palette = config.locked ? config.locked.get(name) : adaptive(cel.grid);
  if (!palette) throw Error('旧色板中没有同名人物 '+name);
  const x0 = Math.round(config.x-(cel.left+cel.right+1)/2);
  const y0 = config.bottom+1-cel.h;
  const result = Buffer.alloc(W*H*4);
  for (let y = 0; y < cel.h; y++) for (let x = 0; x < cel.w; x++) {
    const rgb = cel.grid[y*cel.w+x];
    if (rgb < 0) continue;
    if (x+x0 < 0 || x+x0 >= W) throw Error('按脚点对齐后轮廓会被裁掉，请调小 --height');
    const i = ((y+y0)*W+x+x0)*4;
    result.writeUIntBE(nearest(rgb,palette).pick,i,3);
    result[i+3] = 255;
  }
  // 编码后再读取一次，不能把渲染前的预期值当成导出结果。
  const packed = encode(result,W,H), decoded = decode(packed,result.length);
  if (!decoded.equals(result)) throw Error('编码后像素不一致');
  const output = bounds(decoded,W,H);
  const colors = new Set(), alpha = new Set();
  let left = W, right = -1;
  for (let i = 0; i < W*H; i++) {
    alpha.add(decoded[i*4+3]);
    if (!decoded[i*4+3]) continue;
    colors.add(decoded.readUIntBE(i*4,3));
    if (Math.floor(i/W) > output.y1-5) { left = Math.min(left,i%W); right = Math.max(right,i%W); }
  }
  const footX = (left+right+1)/2;
  if (Math.abs(footX-config.x) > .5 || output.height !== config.height || output.y1 !== config.bottom ||
      alpha.size !== 2 || !alpha.has(0) || !alpha.has(255) || colors.size > count)
    throw Error('成图高度、脚点、Alpha 或色数不符');
  const report = {
    name,file,sourceSize:[w,h],sourceBounds:box,samplePhase:cel.phase,
    placement:{x:x0,y:y0},bounds:output,floorY:output.y1,footX,
    alpha:[...alpha].sort((a,b)=>a-b),colorsUsed:colors.size,palette:palette.map(hex),
    sha256:createHash('sha256').update(packed).digest('hex')
  };
  return {packed,decoded,report};
}

function preview(folder,items) {
  mkdirSync(folder,{recursive:true});
  const width = W*items.length, strip = Buffer.alloc(width*H*4);
  items.forEach(({decoded},i)=>{
    for (let y = 0; y < H; y++) decoded.copy(strip,(y*width+i*W)*4,y*W*4,(y+1)*W*4);
  });
  const native = encode(strip,width,H);
  writeFileSync(join(folder,'lineup-native.png'),native);
  const large = magick(['png:-','-background','#344642','-alpha','remove','-alpha','off',
    '-sample','400%','-strip','png:-'],native);
  writeFileSync(join(folder,'lineup.png'),large);
}

function main() {
  const {positionals,values:v} = parseArgs({
    allowPositionals:true,
    options:{height:{type:'string',default:'53'},bottom:{type:'string'},float:{type:'string'},
      'anchor-x':{type:'string',default:'38'},palette:{type:'string'},help:{type:'boolean',short:'h'}}
  });
  if (v.help) { console.log(usage); return; }
  if (positionals.length !== 2) throw Error(usage);
  const [input,out] = positionals;
  if (v.bottom !== undefined && v.float !== undefined) throw Error('--bottom 和 --float 只能指定一个');
  function number(value,min,max,label) {
    if (!/^\d+$/.test(value) || +value < min || +value > max) throw Error(label+' 应在 '+min+' 至 '+max+' 之间');
    return +value;
  }
  const bottom = v.bottom !== undefined ? number(v.bottom,0,H-1,'--bottom') : 58-number(v.float??'0',0,58,'--float');
  const height = number(v.height,1,bottom+1,'--height');
  const x = number(v['anchor-x'],0,W-1,'--anchor-x');
  const locked = v.palette ? readPalette(v.palette) : null;
  const files = readdirSync(input,{withFileTypes:true}).filter(e=>e.isFile() && /\.png$/i.test(e.name))
    .map(e=>e.name).sort();
  if (!files.length) throw Error('输入目录没有单人 PNG');
  mkdirSync(out,{recursive:true});
  if (realpathSync(input) === realpathSync(out)) throw Error('输入和输出目录请分开，以免覆盖原图');
  const items = files.map(file=>{
    try { return build(input,file,{height,bottom,x,locked}); }
    catch (e) { throw Error(file+' 导出失败，'+e.message); }
  });
  for (const {report,packed} of items) {
    writeFileSync(join(out,report.file),packed);
    console.log(report.name,'身高',report.bounds.height,'底行',report.floorY,'脚心',report.footX,
      '颜色',report.colorsUsed+'/'+count,'Alpha',report.alpha.join('/'));
  }
  preview(join(out,'_review'),items);
  const report = {cell:{width:W,height:H},anchor:{x,y:bottom+1},height,
    alphaThreshold:threshold,paletteSize:count,mode:locked?'fixed':'adaptive',figures:items.map(i=>i.report)};
  writeFileSync(join(out,'notes.json'),JSON.stringify(report,null,2)+'\n');
}

try { main(); }
catch (e) { console.error(e.message); process.exitCode = 1; }
