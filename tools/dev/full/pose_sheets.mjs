// 将已确认的 80×64 站姿分成前后腿、上身、前后臂。坐标为原画整数像素。
import {execFileSync} from 'node:child_process';
import {mkdirSync, copyFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
process.chdir(fileURLToPath(new URL('../../../',import.meta.url)));
const full=process.argv.includes('--campaign');
const dir=full?'art/episodes/campaign':'art/episodes/review-main', out=dir+'/motion';
mkdirSync(out,{recursive:true});
const magick=(args,input)=>execFileSync('magick',args,{input,maxBuffer:16<<20});
const round=Math.round, clamp=n=>Math.min(1,Math.max(0,n));
function buffer(w,h){
  const pix=Buffer.alloc(4*w*h);
  return {w,h,pix,put(x,y,c){
    x=round(x);y=round(y);
    if(x>=0&&x<w&&y>=0&&y<h)pix.writeUInt32BE(c,4*(y*w+x));
  },get(x,y){
    return x<0||x>=w||y<0||y>=h?0:pix.readUInt32BE(4*(y*w+x));
  },save(file){
    magick(['-size',w+'x'+h,'-depth','8','rgba:-','-strip','PNG32:'+file],pix);
  }};
}
const parts={
  // 发际下缘、腰、近侧手臂内外缘、远侧袖口、拳头底边、近眼位置
  josuke:   [28,43,24,32,43,42,38,17],
  giorno:   [28,43,24,32,43,42,39,18],
  jonathan: [30,43,24,33,45,46,45,22],
  joseph:   [31,43,26,33,44,46,43,22],
  johnny:   [31,43,24,32,44,46,44,23],
  gyro:     [32,46,26,33,44,46,44,22]
};
// 原画袖口和近眼的坐标按每张站姿标定，配色从各自服装取样。
const campaign={
  dio:[30,43,28,35,45,46,43,21,'791329 f8dfbd 572033 f5cc4b'],
  will:[31,44,28,35,45,45,44,22,'acb3cb f3efff 2f2941 fde35c'],
  speed:[30,43,27,35,44,46,42,20,'201633 452c5d 1b1326 f8c786'],
  caesar:[30,43,27,34,45,45,43,21,'265299 78acf5 124184 68b6fa'],
  lisa:[29,44,26,35,44,45,43,18,'bb755e ffe2b9 291333 625587'],
  knight:[30,44,25,34,45,44,44,22,'311830 60375a 33132b f99813'],
  brute:[28,43,21,35,46,45,44,16,'803622 c8733b 732e24 b65d2f'],
  stone:[30,43,25,35,45,46,44,22,'428963 8fce96 007073 f3b331'],
  fire:[30,43,26,35,45,45,45,22,'a53218 fd5325 650c21 ed4314'],
  wind:[30,43,26,35,45,45,44,21,'58618f cdceec 1e2053 81bafd'],
  emperor:[29,43,26,36,46,45,44,22,'b8784b ffbd83 481460 f7b032'],
  diego:[30,44,27,34,44,45,44,22,'0573a1 32b3d0 f8c051 f7e697'],
  sand:[30,43,27,35,45,46,43,22,'994530 e69350 8f5125 f8c091'],
  hot:[31,44,27,34,44,46,43,23,'9e0345 fa3384 3c1e34 ffe72c'],
  valentine:[30,43,27,35,44,45,43,18,'b51260 ff4088 a71663 fd628f'],
  ringo:[30,43,26,34,44,45,42,18,'756087 ae98bf 6c4c88 d6b7de'],
  scarf:[29,43,27,35,45,44,45,18,'12332b 075950 193734 f8a838'],
  magnet:[29,43,26,35,46,45,45,18,'b86541 fbc497 8e492b c7804b'],
  eleven:[30,42,26,35,45,45,44,18,'c1804f f9d999 732d16 fbd593']
};
Object.assign(parts,campaign);
function readBody(id){
  const src=buffer(80,64);
  magick([dir+'/idle/'+id+'.png','-depth','8','rgba:-']).copy(src.pix);
  const [neck,hip,outer,inner,far,cuff,eyeX,eyeY]=parts[id];
  const layers=[[],[],[],[],[],[]]; // cape, far leg, near leg, far arm, body, near arm
  for(let y=0;y<64;y++)for(let x=0;x<80;x++){
    const c=src.get(x,y);
    if(!(c&255))continue;
    let layer=4;
    if(y>=neck&&x<outer&&(['gyro','joseph'].includes(id)||full))layer=0;
    else if(y>=neck && y<=cuff && x<inner+(y<neck+4?1:0))layer=5;
    else if(y>=neck+2 && y<=cuff && x>=far)layer=3;
    else if(y>=hip)layer=x<38?2:1;
    layers[layer].push([x,y,c]);
  }
  return function draw(action,i){
    const dst=buffer(80,64), put=dst.put;
    const walk=action==='walk', idle=action==='idle', duck=action==='dodge';
    const phase=i*Math.PI/4;
    const kick=walk?Math.sin(phase):0;
    const step=walk?Math.cos(phase):0;
    const rest=idle?[0,1,1,0,0,1,1,0][i]:0;
    const lean=duck?(hip===43&&neck===28?[0,3,5,6,4,1,0,0]:[0,3,7,8,5,1,0,0])[i]:0;
    const hurt=action==='hurt'||action==='down', guard=action==='guard', charge=action==='windup';
    const rush=action==='rush', skill=action==='skill', ranged=id==='johnny'||id==='gyro';
    const strike=['jab','cross','rise','rush'].includes(action)||skill&&ranged;
    const force=strike?(rush?[.3,1,.85,.2,.3,1,.85,.2]:[-.25,.24,1,1,.82,.55,.22,0])[i]:0;
    const recoil=hurt?[.6,1,1,.85,.72,.5,.25,0][i]:0;
    const brace=charge||skill&&!ranged;
    const sink=rest+round(Math.abs(kick)*1.5+lean*.85+recoil*3+
      (brace?2-Math.cos(phase):guard?2+Math.sin(phase):action==='rise'?-force:force));
    const dx=round(lean*1.25+force*6-recoil*7+kick*1.5+(guard?2:0));
    const shift=y=>round(dx*(1-.72*clamp((y-neck)/(hip-neck))));
    const lift=y=>round(sink*(1-clamp((y-hip)/((neck===28?57:54)-hip))));
    function drawLimb(layer){
      for(const [x,y,c] of layers[layer]){
        const near=layer===2||layer===5, side=near?-1:1;
        if(layer===1||layer===2){
          const k=clamp((y-hip)/(55-hip)), bend=Math.sin(k*Math.PI);
          const rise=walk?Math.max(0,side*step)*4:0;
          const stride=side*(kick*5+lean*.54+force*2.4);
          const x1=x+round(shift(hip)*(1-k)+stride*k+bend*(rise*.8+lean*.42));
          const y1=y+lift(y)-round(k*rise);
          put(x1,y1,c);
          if(y>hip&&lift(y-1)<lift(y))put(x1,y1-1,c);
        }else if(layer===3||layer===5){
          const k=clamp((y-neck)/(cuff-neck-2));
          const swing=side*(-kick*3+lean*.38-recoil*2+(idle&&i===3?1:0));
          put(x+shift(y)+round(swing*k),y+sink-round(Math.abs(swing)*k*.55),c);
        }else{
          const wave=layer===0?round(clamp((y-neck)/16)*(kick*2-lean*.5-Math.sin(phase))):0;
          put(x+shift(y)+wave,y+lift(y),c);
        }
      }
    }
    const active=guard||brace||strike;
    for(let j=0;j<6;j++)if(!active||j!==3&&j!==5)drawLimb(j);
    if(idle&&i===6&&!full){
      for(let y=0;y<2;y++)for(let x=-1;x<=1;x++)
        put(eyeX+x,eyeY+sink+y,y?0x30162bff:0xffcc91ff);
    }
    if(active)arms(dst,id,action,i,force,dx,sink,neck);
    if(action==='down')return fall(dst,i);
    dst.face=[20+round((eyeX+dx-38)*31/53),34+round((eyeY+sink-58)*31/53)];
    return dst;
  };
}
function blit(src,dst,col,row) {
  for(let y=0;y<src.h;y++)src.pix.copy(dst.pix,4*((row*src.h+y)*dst.w+col*src.w),4*y*src.w,4*(y+1)*src.w);
}
function motion(id,draw){
  const img=buffer(640,192);
  for(let f=0;f<18;f++){
    const cel=f<4?draw('idle',[0,1,6,3][f]):f<12?draw('walk',f-4):draw('dodge',f-12);
    blit(cel,img,f%8,f>>3);
  }
  img.save(out+'/'+id+'.png');
}
if(!full)for(const id of ['josuke','giorno'])motion(id,readBody(id));

// 上臂、前臂和手腕分开画。曲肘方向随格挡、蓄力和出手变化。
const ink=0x120e22ff;
function arms(dst,id,action,i,force,dx,sink,neck){
  const [base,lit,glove,trim]={
    jonathan:[0xbd6539ff,0xffc289ff,0x663116ff,0xfaaa30ff],
    joseph:[0xc87636ff,0xffcd8cff,0x17223cff,0xf4b336ff],
    gyro:[0x581d77ff,0xae57a9ff,0x172467ff,0x557affff],
    johnny:[0x9892b9ff,0xfbf8ffff,0xb71721ff,0xfff9deff]
  }[id]||campaign[id][8].split(' ').map(v=>parseInt(v+'ff',16));
  function dot(x,y,r,c){
    for(let j=-r;j<=r;j++)for(let k=-r;k<=r;k++)
      if(j*j+k*k<=(r+.35)**2)dst.put(x+k,y+j,c);
  }
  function segment(x,y,x1,y1,r,c){
    const n=Math.max(1,Math.ceil(Math.hypot(x1-x,y1-y)));
    for(let k=0;k<=n;k++)dot(x+(x1-x)*k/n,y+(y1-y)*k/n,r,c);
  }
  const cross=action==='cross'||action==='rush'&&i>=4;
  const guard=action==='guard', load=action==='windup'||action==='skill'&&['joseph','jonathan'].includes(id);
  const arc=action==='rise'&&id!=='johnny'&&id!=='gyro';
  for(const near of [false,true]){
    const launch=near===cross?force:0;
    const sx=(near?33:43)+dx,sy=neck+3+sink;
    const hx=round(sx+(guard?near?10:6:load?near?2:4:near?8:6)+launch*(near?13:7));
    const hy=round(sy+(guard?near?-5:-7:load?6+Math.sin(i*.785)*2:near?2:-2)
      +launch*(arc?-12:near?-3:2));
    const vx=hx-sx,vy=hy-sy,len=Math.hypot(vx,vy)||1;
    const bend=Math.sqrt(Math.max(0,70-len*len/4));
    const ex=round((sx+hx)/2-vy*bend/len),ey=round((sy+hy)/2+vx*bend/len);
    segment(sx,sy,ex,ey,3,ink);segment(ex,ey,hx,hy,3,ink);
    segment(sx,sy,ex,ey,2,base);segment(sx,sy-1,ex,ey-1,1,lit);
    segment(ex,ey,hx,hy,2,glove);segment(ex,ey-1,hx,hy-1,1,trim);
    dot(hx,hy,3,ink);dot(hx,hy,2,near?lit:base);
    segment(hx-1,hy-2,hx+1,hy-2,0,trim);
    dst.put(hx,hy+1,base);
    if(id==='johnny'&&launch>.5){
      segment(hx,hy-1,hx+5,hy-1,1,ink);
      segment(hx,hy-1,hx+5,hy-1,0,0xffcc99ff);
    }
    if(id==='gyro'&&launch>.1){
      dot(hx+2,hy-1,4,ink);dot(hx+2,hy-1,3,0x4e932fff);
      dot(hx+2,hy-2,2,0xb9ed49ff);dot(hx+1,hy-3,1,0xfffcc0ff);
    }
  }
}
function fall(frame,i){
  // 以腰为轴旋转，倒地后肩背贴地。
  const theta=[0,.3,.61,.91,1.24,1.53,1.43,1.53][i];
  const a=Math.cos(theta),b=Math.sin(theta),rot=buffer(80,80);
  let ground=0;
  for(let y=0;y<80;y++)for(let x=0;x<80;x++){
    const u=x-38,v=y-40;
    const c=frame.get(round(38+a*u-b*v),round(32+b*u+a*v));
    if(c&255){rot.put(x,y,c);ground=y;}
  }
  const result=buffer(80,64);
  for(let y=0;y<=ground;y++)for(let x=0;x<80;x++)result.put(x,y+58-ground,rot.get(x,y));
  return result;
}
const moves=['idle','walk','dodge','jab','cross','rise','guard','hurt','down','skill','rush','windup'];
function trial(part,id){
  const root=full?out:part+'/游戏/assets',draw=readBody(id);
  const sheet=buffer(320,36*moves.length);
  for(const [row,action] of moves.entries())for(let i=0;i<8;i++){
    const cel=draw(action,i);
    // 53px 对应战斗走带 31px。以脚底对齐，避免镜像、切动作后上下跳动。
    const small=buffer(40,36);
    for(let y=0;y<36;y++)for(let x=0;x<40;x++){
      const c=cel.get(38+round((x-20)*53/31),58+round((y-34)*53/31));
      if(!(c&255))continue;
      if(!x||x===39||!y||y>34)throw Error([id,action,i,x,y].join('/'));
      small.put(x,y,c);
    }
    // 微缩后补回被采样掉的眉眼暗线和眼白。
    if(cel.face&&!full){
      const [x,y]=cel.face;
      const iris=id==='joseph'?0x27705aff:0x2455a1ff;
      small.put(x-1,y-1,ink); small.put(x,y-1,ink);
      small.put(x-1,y,i===6&&row===0?ink:0xfffbeaff);
      small.put(x,y,i===6&&row===0?ink:iris);
      if(!small.get(x+1,y+1))small.put(x+1,y+1,ink);
    }
    // 倾倒时最后一行有时仅有一个像素，最近邻采样可能漏掉接地点。
    const pitch=small.w*4;
    let bottom=34;
    while(bottom>=0&&!small.pix.subarray(bottom*pitch,(bottom+1)*pitch).some(Boolean))bottom--;
    if(bottom<33)throw Error([id,action,i,'没有稳定的支点'].join('/'));
    if(bottom===33){
      small.pix.copyWithin(pitch,0,34*pitch);
      small.pix.fill(0,0,pitch);
    }
    blit(small,sheet,i,row);
  }
  if(full)return sheet.save(root+'/'+id+'.png');
  sheet.save(root+'/trial-'+id+'.png');
  copyFileSync(dir+'/idle/'+id+'.png',root+'/'+id+'.png');
}
if(full)for(const id of Object.keys(campaign))trial(null,id);
else for(const [part,name] of [['第一部','jonathan'],['第二部','joseph'],['第七部','johnny'],['第七部','gyro']])trial(part,name);
if(!full)copyFileSync(dir+'/tusk/tusk.png','第七部/游戏/assets/trial-tusk.png');
