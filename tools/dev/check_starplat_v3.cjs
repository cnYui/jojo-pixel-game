// 离线读取正式图集、动作合同和引擎，核对换图、拳影、时停入口及显示缩放。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const zlib = require('node:zlib');
const crypto = require('node:crypto');
const root = path.resolve(__dirname,'../..');
const read = file => fs.readFileSync(path.join(root,file),'utf8');
const hash = data => crypto.createHash('sha256').update(data).digest('hex');
const atlasBytes = fs.readFileSync(path.join(root,'assets/stands/starplat-v3/atlas.png'));
const meta = JSON.parse(read('assets/stands/starplat-v3/atlas.json'));

function png(buffer) {
  assert.equal(buffer.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
  let width,height,bpp; const chunks=[];
  for (let offset=8;offset<buffer.length;) {
    const length=buffer.readUInt32BE(offset),type=buffer.toString('ascii',offset+4,offset+8);
    const chunk=buffer.subarray(offset+8,offset+8+length);
    if (type==='IHDR') {
      width=chunk.readUInt32BE(0);height=chunk.readUInt32BE(4);
      assert.equal(chunk[8],8);assert.equal(chunk[9],6);assert.equal(chunk[12],0);bpp=4;
    }
    if (type==='IDAT')chunks.push(chunk);
    offset+=length+12;
  }
  const raw=zlib.inflateSync(Buffer.concat(chunks)),stride=width*bpp,rgba=Buffer.alloc(stride*height);
  for (let y=0;y<height;y++) {
    const type=raw[y*(stride+1)];assert(type<=4);
    for (let x=0;x<stride;x++) {
      const i=y*stride+x,left=x>=bpp?rgba[i-bpp]:0,up=y?rgba[i-stride]:0,ul=x>=bpp&&y?rgba[i-stride-bpp]:0;
      const p=left+up-ul,dist=[Math.abs(p-left),Math.abs(p-up),Math.abs(p-ul)];
      const paeth=dist[0]<=dist[1]&&dist[0]<=dist[2]?left:dist[1]<=dist[2]?up:ul;
      rgba[i]=(raw[y*(stride+1)+x+1]+[0,left,up,Math.floor((left+up)/2),paeth][type])&255;
    }
  }
  return {w:width,h:height,rgba,u32:new Uint32Array(Uint8Array.from(rgba).buffer)};
}
const pixels=png(atlasBytes);
function tile(name,index) {
  const a=meta.animations[name],out=[];
  for(let y=0;y<144;y++)for(let x=0;x<192;x++)out.push(pixels.u32[(a.row*144+y)*pixels.w+index*192+x]);
  return Uint32Array.from(out);
}
function bounds(values,w,h) {
  let x0=w,y0=h,x1=-1,y1=-1,count=0;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(values[y*w+x]>>>24){
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);count++;
  }
  return {x0,y0,x1,y1,count};
}
function components(values,w,h) {
  const seen=new Uint8Array(values.length),sizes=[];
  for(let at=0;at<values.length;at++)if(!seen[at]&&(values[at]>>>24)) {
    const queue=[at];seen[at]=1;
    for(let i=0;i<queue.length;i++) {
      const p=queue[i],x=p%w,y=Math.floor(p/w);
      for(let yy=Math.max(0,y-1);yy<=Math.min(h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(w-1,x+1);xx++) {
        const q=yy*w+xx;if(!seen[q]&&(values[q]>>>24)){seen[q]=1;queue.push(q);}
      }
    }
    sizes.push(queue.length);
  }
  return sizes.sort((a,b)=>b-a);
}
const report={atlas:{size:[pixels.w,pixels.h],cell:meta.cell,pivot:meta.pivot,heightPx:meta.heightPx,rows:Object.keys(meta.animations)},games:[],browserVerified:false};
assert.deepEqual(meta.cell,[192,144]);assert.deepEqual(meta.pivot,[86,110]);
assert.equal(pixels.w,1536);assert.equal(pixels.h,Object.keys(meta.animations).length*144);
for(let i=0;i<pixels.rgba.length;i+=4) {
  const [r,g,b,a]=pixels.rgba.subarray(i,i+4);
  assert(a===0||a===255,'透明必须二值');
  if(!a)assert.equal(r+g+b,0,'透明像素不得残留底色');
  else assert(!(b>180&&b>r*1.8&&b>g*1.8),'残留蓝幕');
}
let total=0;
const uniqueRows=new Set();
for(const [name,a] of Object.entries(meta.animations)) {
  assert(!uniqueRows.has(a.row));uniqueRows.add(a.row);
  assert(Number.isInteger(a.frames)&&a.frames>0&&a.frames<=8&&a.fps>0);
  for(let i=0;i<a.frames;i++) {
    const values=tile(name,i),b=bounds(values,192,144),c=components(values,192,144);
    assert(b.count>0&&b.x0>0&&b.y0>0&&b.x1<191&&b.y1<143,`${name}/${i} 空白或裁边`);
    assert(c.slice(1).every(n=>n<=2),`${name}/${i} 肢体分离：${c}`);
    total++;
  }
}
assert.notDeepEqual(tile('idle',0),tile('idle',2),'待机缺少悬浮');
assert.notDeepEqual(tile('punch',1),tile('punch2',1),'未换手');
assert.notDeepEqual(tile('rush',0),tile('rush',2),'连打必须交替');
assert.equal(meta.animations.u_intro.frames/meta.animations.u_intro.fps,.5);
assert.notDeepEqual(tile('u_fin',0),tile('u_fin',1),'缺少终结闪光');
const fistBounds=bounds(tile('fist',0),192,144);
assert(fistBounds.x1-fistBounds.x0<=14&&fistBounds.y1-fistBounds.y0<=10,'拳影误含全身');
const title=png(fs.readFileSync(path.join(root,'assets/ui/title_a/starplat_idle.png'))),idle=tile('idle',0),ib=bounds(idle,192,144);
assert.equal(title.w,ib.x1-ib.x0+1);assert.equal(title.h,ib.y1-ib.y0+1);
for(let y=0;y<title.h;y++)for(let x=0;x<title.w;x++)assert.equal(title.u32[y*title.w+x],idle[(y+ib.y0)*192+x+ib.x0]);

function sources(folder) {
  if(!fs.existsSync(folder))return [];
  return fs.readdirSync(folder,{withFileTypes:true}).flatMap(entry=>{
    const file=path.join(folder,entry.name);
    return entry.isDirectory()?sources(file):file.endsWith('.js')?[{path:path.relative(root,file),text:fs.readFileSync(file,'utf8')}]:[];
  });
}
async function game(relative,part) {
  const prefix=relative?relative+'/':'';
  const images=new Map();
  const G={MOVES:{},KITS:{},D:null,res:{preloadKeys:async()=>{}},dbg:{animFallbacks:new Set(),missingImg:new Set()},px:{},world:{}};
  const context={window:{G},G,console,Uint32Array,Uint8Array,Map,Set,Math};vm.createContext(context);
  const run=file=>vm.runInContext(read(prefix+file),context,{filename:prefix+file});
  run('data/data_meta.js');G.D=context.window.GAME_DATA;run('data/img_core.js');
  const base=JSON.parse(JSON.stringify(G.D.chars.starplat));
  G.image=key=>{
    if(!images.has(key)) {
      const uri=G.D.img[key];if(!uri)return null;
      const decoded=png(Buffer.from(uri.split(',')[1],'base64'));
      images.set(key,{...decoded,width:decoded.w,height:decoded.h,naturalWidth:decoded.w,naturalHeight:decoded.h,complete:true,key});
    }
    return images.get(key);
  };
  G.ready=image=>!!image?.complete;G.pix=key=>G.image(key);
  run('engine/shared/atlas.js');run('engine/shared/stand.js');run('engine/shared/px.js');run('engine/shared/fx.js');
  // 使用正式招式和大招函数，核对换图前后没有改动战斗数值。
  run('src/data/moves/jotaro.js');run('src/data/heroes/jotaro.js');
  const moves=JSON.stringify(G.MOVES),kits=JSON.stringify(G.KITS,(_,v)=>typeof v==='function'?v.toString():v);
  run('data/stand-remaster.js');
  const fullSpec=context.window.JOJO_STAND_REMASTER;
  // 仅隔离本次换图的编号，其他替身的既有招式重绑不属于此自检的数值断言。
  context.window.JOJO_STAND_REMASTER={stands:{starplat:fullSpec.stands.starplat},aliases:{starplat:'starplat'}};
  run('engine/stand-remaster.js');
  assert.equal(JSON.stringify(G.MOVES),moves);assert.equal(JSON.stringify(G.KITS,(_,v)=>typeof v==='function'?v.toString():v),kits);
  const spec=context.window.JOJO_STAND_REMASTER,sheet=spec.stands.starplat;
  assert.equal(spec.aliases.starplat,'starplat');
  assert.equal(hash(Buffer.from(sheet.image.split(',')[1],'base64')),hash(atlasBytes));
  assert.equal(G.D.chars.starplat.image,'stand-remaster/starplat');
  assert.equal(G.D.chars.starplat.top,base.top);assert.equal(G.D.chars.starplat.bodyW,base.bodyW);
  const atlas=G.atlas('starplat');assert(atlas.ready());
  let draws=0,pixChecks=0;
  const required=new Set([...Object.keys(base.animations),...Object.keys(base.amap||{}),...Object.keys(meta.animations),'guard','cmd','attack','cast']);
  for(const action of required) {
    const r=atlas.resolve(action);assert(!r.fell,`${part}/${action} 走兜底`);
    if(/punch|rush|box_|fin|upper|finger/.test(action))assert.notEqual(r.name,'idle');
    for(let i=0;i<r.a.frames;i++)for(const flip of [false,true]) {
      const p=atlas.pix(action,i,flip);assert(p&&p.u32.some(v=>v>>>24));pixChecks++;
      atlas.draw({captureHitSource(im,rect,x,y,scale){
        assert.equal(im.key,'stand-remaster/starplat');assert.equal(rect.width,192);assert.equal(rect.height,144);
        assert.equal(rect.sy,r.a.row*144);assert.equal(scale,sheet.fixedRatio);draws++;
      }},action,i,200,160,{flip});
    }
  }
  const fist=G.FX._fist('starplat');assert(fist&&fist.w<=14&&fist.h<=10&&fist.u32.some(v=>v>>>24));
  const specialStages=[];
  const owner={x:100,y:150,z:0,facing:1,scale:1,stand:null};owner.stand=new G.Stand(owner,'starplat');owner.stand.mode='idle';
  const C=new Proxy({target:()=>({x:200,y:150}),hitArea:()=>[],stand(action,options){
    owner.stand.act(action,{...options,sfx:false});assert(atlas.has(owner.stand.pose));specialStages.push(action);
  },rush:async()=>{assert(atlas.has('rush'));specialStages.push('rush');}},{get:(obj,key)=>key in obj?obj[key]:(()=>{})});
  await G.KITS.jotaro.special.run(owner,C);
  assert(specialStages.includes('intro')&&specialStages.includes('dash')&&specialStages.includes('rush')&&specialStages.includes('fin'));
  // 运行项目现有动作覆盖器，并限制到本次唯一修改的替身。
  context.__standActionBase=undefined;context.window.__standActionBase={starplat:base};
  context.JOJO_STAND_REMASTER={...spec,stands:{starplat:sheet},aliases:{starplat:'starplat'}};
  context.JOJO_STAND_PREVIEW=context.window.JOJO_STAND_PREVIEW;
  const coverage=vm.runInContext(read('tools/dev/full/stand_action_coverage.js'),context)({
    sources:[...sources(path.join(root,prefix,'src')),...sources(path.join(root,prefix,'story')),...sources(path.join(root,prefix,'engine'))],part,
  });
  assert.equal(coverage.unresolved.length,0);
  const bad=coverage.results.filter(r=>!r.real||r.fell||!r.idleAllowed||r.sequenceRestored===false);
  assert.equal(bad.length,0,JSON.stringify(bad));
  if(part===3){
    run('data/title_starplat.js');assert.equal(hash(G.image('ui/title_a/starplat_idle').rgba),hash(title.rgba));
    // 世界形态在终章走纯文字能力卡，既没有单独替身编号，也不应误注册成第二套设计。
    const card=G.D.ui.standcards.starplat_world;
    assert.equal(card.image,'ui/standcard/starplat_world');assert(G.D.img[card.image]);
    assert(read('story/final_b.js').includes("standCard('starplat_world'"));
    assert(!G.D.chars.starplat_world);
  }
  return {part,image:atlas.key,top:atlas.topPx(),displayHeight:meta.heightPx*sheet.fixedRatio,draws,pixChecks,
    coverage:coverage.results.length,specialStages,fist:[fist.w,fist.h]};
}
(async()=>{
  report.frames=total;
  for(const [folder,part] of [['',3],['第四部/游戏',4],['第五部/游戏',5]])report.games.push(await game(folder,part));
  const sixth=read('第六部/游戏/index.html');
  assert(sixth.includes('../../第五部/游戏/data/stand-remaster.js')&&sixth.includes('../../第五部/游戏/engine/stand-remaster.js'));
  assert(!/starplat|白金之星/.test(read('第四部/游戏/main.js')));
  assert(!/starplat|白金之星/.test(read('第五部/游戏/main.js')));
  report.sixth='共用第五部替身数据与引擎；标题为石之自由，无白金之星';
  report.ok=true;
  if(process.argv.includes('--out')) {
    const out=path.resolve(process.argv[process.argv.indexOf('--out')+1]);fs.mkdirSync(path.dirname(out),{recursive:true});
    fs.writeFileSync(out,JSON.stringify(report,null,2)+'\n');
  }
  console.log(JSON.stringify(report,null,2));
})().catch(error=>{console.error(error);process.exitCode=1;});
