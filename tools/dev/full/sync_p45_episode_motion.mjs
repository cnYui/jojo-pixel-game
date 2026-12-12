#!/usr/bin/env node
// 将确认后的横版动作同步到四、五部。新动作只替换本体基础动作，剧情帧和头像沿用各部专用动作表。
// 仓库根目录运行 node tools/dev/full/sync_p45_episode_motion.mjs，追加 --check 只校验不写入。
import {strict as assert} from 'node:assert';
import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../../../',import.meta.url));
const read = file=>readFileSync(join(root,file));
const text = file=>read(file).toString('utf8');
const staged = new Map();
const prefix = 'data:image/png;base64,';
const uri = data=>prefix+data.toString('base64');
const magick = (args,input)=>execFileSync('magick',args,{input,windowsHide:true,maxBuffer:16*1024*1024});
function size(png) {
  assert.equal(png.toString('ascii',1,4),'PNG');
  return [png.readUInt32BE(16),png.readUInt32BE(20)];
}
function unpack(png,width,height) {
  assert.deepEqual(size(png),[width,height]);
  const pixels = magick(['png:-','-alpha','on','-depth','8','rgba:-'],png);
  assert.equal(pixels.length,width*height*4);
  return pixels;
}
function pack(pixels,width,height) {
  const png = magick(['-size',width+'x'+height,'-depth','8','rgba:-','-strip','PNG32:-'],pixels);
  assert(unpack(png,width,height).equals(pixels),'PNG 打包后像素不一致');
  return png;
}
function fromUri(src) {
  assert(src.startsWith(prefix));
  return Buffer.from(src.slice(prefix.length),'base64');
}

// 只替换目标属性的值，不重新序列化整包，避免影响其他角色、调色板、分包清单和换行。
function replaceImage(src,key,data) {
  const marker = JSON.stringify(key)+':"'+prefix;
  const start = src.indexOf(marker);
  assert(start>=0 && start===src.lastIndexOf(marker),key+' 应当恰好登记一次');
  const offset = start+marker.length, end = src.indexOf('"',offset);
  assert(end>offset);
  return src.slice(0,offset)+data.toString('base64')+src.slice(end);
}
function table(src) {
  return JSON.parse(src.slice(src.indexOf('{"'),src.lastIndexOf('}')+1));
}
function saveActor(file,id,art,basic) {
  const orig = text(file);
  const data = table(orig), spec = (data.actors||data)[id];
  const start = orig.indexOf(JSON.stringify(id)+':{"image":');
  assert(start>=0 && spec?.image,'找不到 '+id+' 的本体图表');
  // 这两个属性位于图表头部，截取到动作清单之前，保留其后的特殊姿势、头像与表情。
  const end = orig.indexOf(basic ? ',"actions":' : ',"poses":',start);
  assert(end>start);
  let next = replaceImage(orig.slice(start,end),'image',art);
  spec.image = uri(art);
  if (basic) {
    assert.deepEqual(spec.pivot,{x:38,y:59});
    assert.deepEqual(spec.cell,{width:80,height:64});
    assert.equal(spec.columns,8);
    const indices = ['idle','walk','dodge'].flatMap(k=>spec.actions[k].map(f=>f.index));
    assert.deepEqual(indices,Array.from({length:18},(_,i)=>i));
    next = next.replace('"heightPx":'+spec.heightPx,'"heightPx":53');
    spec.heightPx = 53;
  }
  const result = orig.slice(0,start)+next+orig.slice(end);
  assert.deepEqual(table(result),data,'非目标动作表被改写');
  staged.set(file,Buffer.from(result));
}
function frame(pixels,columns,index) {
  const tile = Buffer.alloc(80*64*4);
  const x = index%columns*80, y = Math.floor(index/columns)*64;
  for (let row=0; row<64; row++) {
    const i=((y+row)*columns*80+x)*4;
    pixels.copy(tile,row*80*4,i,i+80*4);
  }
  return tile;
}
function occupied(tile) {
  return tile.some((a,i)=>i%4===3 && a>=128);
}
function motion(id,file) {
  const png = read('art/episodes/review-main/motion/'+id+'.png');
  const pixels = unpack(png,640,192);
  const cells = Array.from({length:24},(_,i)=>frame(pixels,8,i));
  assert(cells.slice(0,18).every(occupied),id+' 应为连续 4 帧待机、8 帧走路、6 帧闪避');
  assert(!cells.slice(18).some(occupied),id+' 末尾 6 格应为空');
  saveActor(file,id,png,true);
  // 旧动作槽只有 2 帧待机、4 帧行走与跑步、1 帧闪避。均匀取样一整个跨步周期。
  return {idle:[cells[0],cells[2]],walk:[4,6,8,10].map(i=>cells[i]),
    run:[5,7,9,11].map(i=>cells[i]),dodge:[cells[14]]};
}

function fillLegacy(meta,actions,scale,width,height) {
  const [cw,ch] = meta.cell, [px,py] = meta.pivot;
  const pixels = Buffer.alloc(width*height*4);
  for (const [name,{row,frames}] of Object.entries(meta.animations)) {
    assert.equal(actions[name]?.length,frames,name+' 动作表和图集数量不符');
    assert(row>=0 && (row+1)*ch<=height && frames*cw<=width);
    for (const [col,tile] of actions[name].entries()) {
      // 新稿第 58 行是鞋底，旧槽把鞋底画在 pivot.y 行。锚点对齐后再做最近邻取样。
      const sx = x=>Math.floor((x-px+.5)/scale+38);
      const sy = y=>Math.floor((y-py-.5)/scale+59);
      let count=0;
      for(let y=0;y<ch;y++) for(let x=0;x<cw;x++) {
        const ix=sx(x), iy=sy(y);
        if(ix<0||ix>=80||iy<0||iy>=64)continue;
        const from=(iy*80+ix)*4, to=((row*ch+y)*width+col*cw+x)*4;
        if(!tile[from+3])continue;
        tile.copy(pixels,to,from,from+4);
        count++;
      }
      assert(count>0,name+' 出现空白帧 '+col);
      for(let y=0;y<64;y++) for(let x=0;x<80;x++) {
        if(!tile[(y*80+x)*4+3])continue;
        const dx = px+(x-38+.5)*scale, dy = py+1+(y-59+.5)*scale;
        assert(dx>=0 && dx<cw && dy>=0 && dy<ch,name+' 的第 '+(col+1)+' 帧会被裁切');
      }
    }
  }
  return pack(pixels,width,height);
}

function josuke() {
  const basic=motion('josuke','第四部/游戏/data/body-remaster.js');
  const file='第四部/游戏/data/body-action-remaster.js';
  const spec=table(text(file)).josuke;
  const meta=JSON.parse(text('第四部/assets/chars_full/josuke.json'));
  assert.deepEqual(meta.cell,[68,57]); assert.deepEqual(meta.pivot,[29,54]);
  assert.deepEqual(spec.cell,[80,64]); assert.deepEqual(spec.pivot,[38,59]);
  const original=unpack(fromUri(spec.image),320,768), updated=Buffer.from(original);
  const actions={};
  for(const [name,{row,frames}] of Object.entries(meta.animations)) {
    assert.equal(frames,spec.poses[name]);
    if(basic[name]) {
      for (const [col,tile] of basic[name].entries()) {
        for(let y=0;y<64;y++) tile.copy(updated,((row*64+y)*320+col*80)*4,y*320,(y+1)*320);
      }
    }
    actions[name]=Array.from({length:frames},(_,i)=>frame(updated,4,row*4+i));
    if(!basic[name]) {
      const r=row*64*320*4;
      assert(updated.subarray(r,r+64*320*4).equals(original.subarray(r,r+64*320*4)),name+' 旧剧情帧变化');
    }
  }
  saveActor(file,'josuke',pack(updated,320,768),false);
  staged.set('第四部/assets/chars_full/josuke.png',fillLegacy(meta,actions,1,272,684));
}
function giorno() {
  const actions=motion('giorno','第五部/游戏/engine/body-remaster-data.js');
  const spec=table(text('第五部/游戏/engine/body-actions-crew.js')).giorno;
  const meta=JSON.parse(text('第五部/assets/_meta/chars.json')).chars.giorno;
  assert.deepEqual(meta.cell,[34,33]); assert.deepEqual(meta.pivot,[16,32]);
  const special=unpack(fromUri(spec.image),640,128);
  for(const [name,indices] of Object.entries(spec.actions)) {
    if(!actions[name]) actions[name]=indices.map(i=>frame(special,8,i));
  }
  const png=fillLegacy(meta,actions,31/53,136,297);
  staged.set('第五部/assets/chars/giorno.png',png);
  return png;
}
function core(part,changes) {
  const file=part+'/游戏/data/img_core.js';
  let src=text(file);
  for (const [key,png] of Object.entries(changes)) src=replaceImage(src,key,png);
  staged.set(file,Buffer.from(src));
}
const star=read('assets/chars/starplat.png');
assert.deepEqual(size(star),[244,675]);
josuke();
core('第四部',{'chars/starplat':star});
core('第五部',{'chars/starplat':star,'chars/giorno':giorno()});
const check=process.argv.includes('--check');
let changes=0;
for(const [file,bytes] of staged) {
  if(read(file).equals(bytes)) continue;
  changes++;
  console.log(check?'不一致':'已更新',file);
  if(!check)writeFileSync(join(root,file),bytes);
}
if(check && changes)process.exitCode=1;
else console.log('核对完成，共',staged.size,'个文件，改写',changes,'个');
