// 只绘制尸生人和街头拳手。四名主角团成员的动作见 pose_sheets.mjs。
'use strict';
(() => {
  const A={meta:window.Chapter,imgs:{},state:{frame:0}};
  const canvas=document.createElement('canvas'),g=canvas.getContext('2d',{willReadFrequently:true});
  const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
  const moves={
    jab:    [5,  9,17,18],
    cross:  [7, 11,21,20],
    rise:   [9, 14,29,17],
    counter:[6, 11,24,20],
    straight:[22,28,49,20],
    hook:   [34,40,66,19],
    rush:   [19,52,72,20],
    sweep:  [18,49,70,21]
  };

  const superMove=a=>a.move==='rush';
  function pose(a){
    const id=a.move,move=moves[id],roll=superMove(a),t=a.t;
    let f=0,hand=id==='cross'||id==='counter'||id==='hook'?1:0;
    if(move){
      let [pre,stop,end]=move;
      if(roll && t>=pre && t<stop){
        const k=t-pre;
        hand=Math.floor(k/6)%2;
        f=.24+.76*Math.max(0,1-Math.abs(k%6-2)/3);
      }else if(roll)f=t<pre?-.35*Math.sin(t*Math.PI/pre):clamp(1-(t-stop)/13,0,1);
      else f=t<pre ? (t<pre-4?-.16*Math.sin(t*Math.PI/(pre-4)):(t-pre+4)/4) :
        t<=stop ? 1 : Math.max(0,1-(t-stop)/(end-stop));
    }
    const feet=a.walking?Math.sin(a.step):0,low=a.evade>0?8:a.stun?3:a.charge?4:0;
    const sway=a.charge?Math.cos(A.state.frame*.15)*1.6:Math.sin(A.state.frame*.085)*.65;
    const hip=[f*2,-20+low+Math.abs(feet)*1.6];
    const chest=[a.stun?-4:a.evade?7:a.guard?2:1+f*6,hip[1]-13+sway+(id==='rise'?Math.sin(f*Math.PI)*4:0)];
    const arms=[0,1].map(i=>{
      const x=chest[0]+(i===1?-2:2), y=chest[1]+1;
      const reach=move&&i===hand?f:0;
      const readyX=a.charge?4:i===0?11:6;
      const readyY=a.guard?-8:a.charge?6:i===1?-4:-2;
      const rise=id==='rise'?-8:0;
      const dx=readyX+((move?.[3]||18)-readyX)*reach,dy=readyY+(rise-readyY)*reach;
      const r=Math.min(1,19/Math.max(1,Math.hypot(dx,dy)));
      return [[x,y],[x+dx*r,y+dy*r]];
    });
    return {chest,hip,arms,feet,hand,tip:arms[hand][1],f};
  }

  const ink='#120e22',round=Math.round;
  function rect(x,y,w,h,c){
    g.fillStyle=c;g.fillRect(round(x),round(y),round(w),round(h));
  }
  function oval(x,y,rx,ry,c){
    const h=round(ry);
    for(let i=-h;i<=h;i++){
      const w=round(rx*Math.sqrt(1-(i/(h+.3))**2));rect(x-w,y+i,w*2+1,1,c);
    }
  }
  function line(a,b,w,c){
    const dx=b[0]-a[0],dy=b[1]-a[1],n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy)))||1;
    for(let i=0;i<=n;i++)rect(a[0]+dx*i/n-w/2,a[1]+dy*i/n-w/2,w,w,c);
  }
  function bone(a,b,w,c,h){
    line(a,b,w+2,ink);line(a,b,w,c);
    if(h)line([a[0]+1,a[1]-1],[b[0]+1,b[1]-1],Math.max(1,w-3),h);
  }
  function joint(a,b,r,sign){
    const x=b[0]-a[0],y=b[1]-a[1],d=Math.hypot(x,y)||1;
    const k=Math.sqrt(Math.max(0,r*r-d*d/4))*sign/d;
    return [(a[0]+b[0])/2-y*k,(a[1]+b[1])/2+x*k];
  }
  function rivalHead(y){
    const undead=A.meta.part===1;
    const skin=undead?'#8dbaaf':'#eea46f',dark=undead?'#477581':'#a45342';
    oval(1,y-7,9,10,ink);oval(1,y-7,8,9,dark);rect(2,y-13,7,11,skin);
    rect(8,y-7,3,3,ink);rect(8,y-7,2,2,skin);
    rect(3,y-10,7,2,ink);rect(5,y-8,3,2,undead?'#ff4158':'#fff');rect(7,y-8,1,2,ink);
    rect(5,y-3,5,2,ink);rect(6,y-3,2,1,'#fff1cf');
    oval(-2,y-14,10,6,ink);rect(-10,y-14,9,8,ink);
    for(let i=0;i<6;i++)bone([-8+i*3,y-13],[-12+i*4,y-17-(i%3)*2],3,undead?'#41254b':'#99384c',undead?'#88467e':'#e8664f');
    rect(-2,y-8,3,4,skin);
  }
  function fighter(a,cam,ghost=false){
    const v=pose(a),[x,y]=v.chest,[hx,hy]=v.hip;
    const top='#732543',light='#ca4454',boot='#342432',pants='#243048',shin='#415572';
    const skin=A.meta.part===1?'#75a59b':'#d7834c',glint=A.meta.part===1?'#bcdfb4':'#ffce83';
    const ox=round(a.x-cam),oy=round(a.y);
    g.save();g.translate(ox,oy);g.scale(a.dir,1);
    if(ghost)g.globalAlpha=.36;
    if(a.flash>2)g.filter='brightness(235%)';
    function leg(side){
      const back=side<0;
      const ankle=[side*(a.walking?v.feet*7:5)-Math.max(0,v.f)*(back?2:-1),-3-(a.walking?Math.max(0,side*Math.cos(a.step))*5:0)];
      const hip=[hx+side*2,hy],knee=joint(hip,ankle,9.3,-1);
      bone(hip,knee,6,pants,back?null:shin);
      bone(knee,ankle,5,boot,back?null:'#96634a');
      rect(knee[0]-3,knee[1]-1,7,2,'#9f6039');
      rect(ankle[0]-3,ankle[1],10,4,ink);rect(ankle[0]-2,ankle[1],8,2,boot);
    }
    function arm(side){
      const [shoulder,wrist]=v.arms[side];
      const elbow=joint(shoulder,wrist,9.5,1);
      bone(shoulder,elbow,5,skin,side?glint:null);
      oval(shoulder[0],shoulder[1],3,3,skin);
      bone(elbow,wrist,4,boot,side?'#ad6036':null);
      oval(wrist[0],wrist[1],3,3,ink);
      rect(wrist[0]-2,wrist[1]-2,5,4,a.focus||a.charge?'#ffe290':boot);
      rect(wrist[0]-2,wrist[1]-2,4,1,'#ffcd79');
      if(a.move&&v.hand===side&&v.f>.5){
        for(let j=0;j<3;j++)line([wrist[0]-9-j*2,wrist[1]-3+j*3],[wrist[0]-4,wrist[1]-2+j*2],1,a.focus?'#fff973':'#fff3de');
      }
    }
    leg(-1);leg(1);arm(0);
    bone([hx,hy-1],[x,y+3],10,top,light);
    rect(hx-6,hy-2,13,3,ink);rect(hx-5,hy-1,11,1,'#b35322');rect(hx+2,hy-2,3,3,'#ffc43f');
    rivalHead(y-1);
    arm(1);
    if(a.guard){
      for(let i=-11;i<12;i++)rect(15+Math.cos(i/8)*4,y+i,1,2,a.guard<11?'#feffb3':'#a4e4ef');
    }
    if(a.charge||a.focus||a.move==='rush'||a.move==='sweep'){
      for(let j=0;j<8;j++){
        const k=A.state.frame*.21+j*.78;
        rect(x+Math.cos(k)*14,hy+Math.sin(k)*19-4,1+j%2,2,j%3?A.meta.color:'#ffffff');
      }
    }
    g.restore();
  }
  // 先在留边画布上画完整动作，再按脚底对齐。
  const margin=16;
  function placeFrame(dst,cw,ch,cy,col,row,label){
    const {width:w,height:h}=canvas, data=g.getImageData(0,0,w,h).data;
    let left=w,right=-1,top=h,bottom=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
      if(!data[(y*w+x)*4+3])continue;
      left=Math.min(left,x);right=Math.max(right,x);
      top=Math.min(top,y);bottom=y;
    }
    const sy=bottom-cy;
    if(bottom<0||left<=margin||right>=margin+cw-1||top<=sy||sy<0||sy+ch>h){
      throw Error(label+' 超出画格 '+cw+'×'+ch+'，请检查动作落点');
    }
    dst.drawImage(canvas,margin,sy,cw,ch,col*cw,row*ch,cw,ch);
  }
  // 试玩动作按第五部图集规格输出。人物按脚底对齐，亮光、影子、击退交给战斗引擎。
  window.trialSheet=async function(images){
    for(const [id,url] of Object.entries(images)){
      const im=A.imgs[id]=new Image();
      im.src=url;await im.decode();
    }
    const foes=A.meta.part===7?[]:[A.meta.part===1?'ghoul':'boxer'];
    const cw=40,ch=36,cx=20,cy=34;
    const out={}, anims=['idle','walk','dodge','jab','cross','rise','guard','hurt','down','skill','rush','windup'];
    const desc={};
    for(const [row,anim] of anims.entries()){
      const loop=['idle','walk','guard','skill','rush','windup'].includes(anim);
      desc[anim]={row,frames:8,fps:[6,14,20,28,24,19,8,15,15,14,31,12][row],kind:loop?'loop':'oneshot'};
    }
    canvas.width=cw+margin*2;canvas.height=ch+margin*2;
    const sheet=document.createElement('canvas'),dst=sheet.getContext('2d');
    sheet.width=cw*8;sheet.height=ch*anims.length;
    for(const id of foes){
      dst.clearRect(0,0,sheet.width,sheet.height);
      for(const [row,anim] of anims.entries()){
        for(let i=0;i<8;i++){
          const t=i/7,u=i*Math.PI/4;
          const move=moves[anim]?anim:null;
          A.state.frame=i*4;
          const a={id,x:0,y:0,dir:1,move,t:move?t*moves[move][2]:0,
            walking:['walk','dodge'].includes(anim),step:u,stun:anim==='hurt'||anim==='down',
            guard:anim==='guard',charge:['skill','windup'].includes(anim),
            evade:anim==='dodge',focus:anim==='rush'};
          g.clearRect(0,0,canvas.width,canvas.height);
          g.save();g.translate(margin+cx,margin+cy);g.scale(.56,.56);
          if(anim==='down'){g.translate(26*t,0);g.rotate(-t*Math.PI*.37);}
          fighter(a,0);
          g.restore();
          placeFrame(dst,cw,ch,cy,i,row,id+' '+anim+' '+(i+1));
        }
      }
      out[id]=sheet.toDataURL();
    }
    const [x,y,width,height]=A.meta.face;
    canvas.width=canvas.height=32;
    g.drawImage(A.imgs.portrait,x,y,width,height,0,0,32,32);
    out.face=canvas.toDataURL();
    return {desc,cell:[cw,ch],pivot:[cx,cy],out};
  };
})();
