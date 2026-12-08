/* 飞机、落弹与弹坑共用战场坐标，镜头移动时也能对准命中点。 */
'use strict';
(() => {
  const G=window.G, P=G.P5, tau=Math.PI*2;
  const mix=(a,b,u)=>a+(b-a)*u;
  function oval(g,x,y,rx,ry,color){
    g.fillStyle=color;
    for(let j=-Math.ceil(ry);j<=ry;j++){
      const w=Math.round(rx*Math.sqrt(Math.max(0,1-(j/ry)**2)));
      if(w)g.fillRect(Math.round(x)-w,Math.round(y)+j,w*2+1,1);
    }
  }
  function pixelLine(g,x,y,ex,ey,color){
    const steps=Math.ceil(Math.max(Math.abs(ex-x),Math.abs(ey-y),1));
    g.fillStyle=color;
    for(let i=0;i<=steps;i++)g.fillRect(Math.round(mix(x,ex,i/steps)),Math.round(mix(y,ey,i/steps)),1,1);
  }
  P.hitWord=(c,att,target,move)=>{
    if(!c?.data || !P.roster?.[c.spec.practice||c.player?.cid] || !att || move.word || move.airBomb)return;
    const a=c.data, clock=G.clk.ui;
    if(clock<(a.nextWord||0))return;
    a.nextWord=clock+.29;
    const key=move.slot==='shot'?'ズガッ':att.cid==='fugo'?'ジュウウ':att.cid==='abbacchio'?'ギュルッ':'バキィ';
    G.uifx.sfx(key,target,{dx:target.facing*-12,dy:6,rot:-11,drift:[7,-14],scale:.7,dur:.5});
  };
  P.drawRound=(canvas,x,y,s)=>{
    const px=G.px, angle=s.ang+(s.sexPistolVisual?Math.PI/2:0),dx=Math.cos(angle),dy=Math.sin(angle),tail=s.pathTail||[];
    for(let i=1;i<tail.length;i++){
      const a=tail[i-1],b=tail[i];
      px.line(canvas,x+a[0]-s.x,y+a[1]-s.y,x+b[0]-s.x,y+b[1]-s.y,'#ffc36c',.14+.075*i);
    }
    // 按当前弹道旋转七像素弹头，单像素高光勾出圆头与铜色边缘。
    const rows=['  ddd  ','dbggggd','dbhhgyg','dobbggd','  ddd  '];
    const colors={d:'#452434',b:'#b36142',g:'#e9a450',y:'#ffdc82',h:'#fff1b8',o:'#79424b'};
    for(let j=0;j<5;j++)for(let i=0;i<7;i++){
      const col=colors[rows[j][i]];if(!col)continue;
      px.rect(canvas,Math.round(x+(i-3)*dx-(j-2)*dy),Math.round(y+(i-3)*dy+(j-2)*dx),1,1,col,1);
    }
  };
  P.launchRaid=(c,a)=>{
    if(a.raid)return;
    const p=c.player;
    a.raid={x:p.stand?.x??p.x,y:p.y,z:32,dir:p.facing||1,left:6,next:c.t,bombs:[],home:false};
    p.stand.renderHidden=true;
    G.audio.sfx('plane_engine',{vol:.42});
  };
  function approach(r,x,y,step){
    const dx=x-r.x,dy=y-r.y,dist=Math.hypot(dx,dy);
    if(Math.abs(dx)>1)r.dir=Math.sign(dx);
    const k=Math.min(1,step/(dist||1));
    r.x+=dx*k;r.y+=dy*k;
    return dist<=step+1;
  }
  P.flyRaid=(c,a,dt,impact)=>{
    const r=a.raid;if(!r)return;
    const p=c.player,e=c.boss;
    if(e.dead||e.remove){r.home=true;r.bombs.length=0;}
    const targetX=r.home?(p.stand?.x??p.x):e.x;
    const arrived=approach(r,targetX,r.home?p.y:e.y,dt*(r.home?195:240));
    const height=r.home?32:72+(e.z||0)+2*Math.sin(c.t*9);
    r.z=mix(r.z,height,Math.min(1,dt*8));
    if(!r.home && r.left && arrived && Math.abs(r.z-height)<6 && c.t>=r.next){
      r.bombs.push({x:r.x,y:r.y,z:r.z-5,height:r.z-5,start:c.t});
      r.left--;r.next=c.t+.67;
      G.audio.sfx('whoosh',{vol:.27,rate:1.4});
    }
    for(const b of r.bombs){
      const u=Math.min(1,(c.t-b.start)/.58);
      const k=u>=1?1:Math.min(1,dt*(8+20*u));
      b.x=mix(b.x,e.x,k);b.y=mix(b.y,e.y,k);b.z=b.height*(1-u*u);
      if(u>=1){
        impact(b.x,b.y);
        const seed=++a.impacts;
        a.craters.push({x:b.x,y:b.y,seed});if(a.craters.length>12)a.craters.shift();
        a.marks.push({type:'blast',x:b.x,y:b.y,start:c.t,dur:1.05,seed});
        G.audio.sfx('explosion',{vol:.6,rate:.91+seed%3*.08});
        const inward=b.x-(G.cam?.x||0)>205?-1:1;
        G.uifx.sfx('ドン!!',{wx:b.x,wy:b.y-30},{dx:inward*35,dy:-5,rot:inward*-9,drift:[inward*9,-13],scale:.67,dur:.47});
        b.done=true;
      }
    }
    r.bombs=r.bombs.filter(b=>!b.done);
    if(r.home&&arrived&&Math.abs(r.z-32)<3){p.stand.renderHidden=false;a.raid=null;}
    else if(!r.left&&!r.bombs.length)r.home=true;
  };
  function crater(g,m){
    const {x,y,seed}=m;
    oval(g,x,y,17,5,'#63474a');oval(g,x,y-1,14,4,'#362b3a');oval(g,x+1,y,10,2,'#231e30');
    for(let i=0;i<16;i++){
      const ang=i*2.4+seed*.7,rx=15+i%5,dx=Math.cos(ang),dy=Math.sin(ang);
      const xx=x+dx*rx,yy=y+dy*(4+i%3);
      pixelLine(g,xx,yy,xx+dx*(2+i%4),yy+dy*1.5,i%3?'#77564f':'#bd8b67');
      if(i%4===1)pixelLine(g,xx+dx*5,yy+dy*2,xx+dx*8,yy+dy*3,'#553b42');
    }
    pixelLine(g,x-8,y+3,x-2,y+4,'#b07c60');
  }
  function fog(g,q,t,front){
    const age=t-q.start,wide=q.follow?41:28,high=q.follow?51:35;
    const fade=Math.min(1,age*5,(q.end-t)*4);
    if(fade<=0)return;
    const n=front?14:28;
    for(let i=0;i<n;i++){
      const level=((i*.618+age*.16)%1),ang=i*2.399+age*.8+(front?1.4:0);
      const width=Math.sqrt(Math.max(0,1-(2*level-1)**2));
      const xx=q.x+wide*width*Math.cos(ang)*(.58+.4*(i%4)/3);
      const yy=q.y-2-high*level+Math.sin(ang)*4;
      const rr=(front?5:9)+width*(front?4:6);
      g.globalAlpha=fade*(front?.16:.29)*(Math.min(1,level*9,(1-level)*9));
      oval(g,xx,yy,rr,rr*(.65+.12*(i%3)),['#8a50b6','#b076d7','#633c93','#c48bde'][i%4]);
      if(i%4===1){
        g.globalAlpha*=1.5;
        pixelLine(g,xx-rr*.5,yy-rr*.65,xx+1,yy-rr*.77,'#ebc3f3');
      }
    }
    g.globalAlpha=1;
  }
  P.drawSkillGround=(g,c,cx,cy)=>{
    const a=c.data.tech;if(!a)return;
    g.save();g.translate(-cx,-cy);
    for(const m of a.craters)crater(g,m);
    for(const q of a.clouds)fog(g,q,c.t,false);
    g.restore();
  };
  function blast(g,m,t){
    const age=t-m.start,x=m.x,y=m.y;
    if(age<.15){oval(g,x,y-7,19*(1-age/.16)+2,13*(1-age/.16)+1,'#fff0ad');}
    for(let i=0;i<11;i++){
      const ang=i*2.4+m.seed, k=(i%5)/4, life=.68+.32*k, u=age/life;
      if(u>=1)continue;
      const xx=x+Math.cos(ang)*(3+16*u), yy=y-3-(16+33*k)*u+Math.sin(ang)*5;
      const r=(4+7*Math.sin(Math.PI*u))*(1-.55*u);
      g.globalAlpha=Math.min(1,(1-u)*3);
      oval(g,xx,yy,r,r*.9,u<.31?'#ee7735':u<.56?'#a3594b':'#655265');
      oval(g,xx-1,yy-2,r*.67,r*.62,u<.22?'#fff0a0':u<.46?'#ffad4e':u<.7?'#b87963':'#96808b');
    }
    g.globalAlpha=1;
    for(let i=0;i<29;i++){
      const angle=i*2.4+m.seed, speed=12+(i*23)%48, u=age;
      const dx=Math.cos(angle)*speed,dy=-22-(i*19)%64;
      const yy=y+dy*u+87*u*u;
      if(yy>y+4||u>.79)continue;
      const xx=x+dx*u;
      pixelLine(g,xx,yy,xx-dx*.028,yy-(dy+174*u)*.028,i%3?'#ffc360':'#84584d');
      g.fillStyle=i%3?'#fff0a2':'#684a45';g.fillRect(Math.round(xx),Math.round(yy),i%3===0?3:1,2);
    }
    if(age<.43){
      for(let i=0;i<14;i++){
        const ang=i*tau/14, r=5+age*74;
        g.globalAlpha=(1-age/.43)*.8;
        oval(g,x+Math.cos(ang)*r,y+Math.sin(ang)*r*.24,3+age*6,2,'#ddad83');
      }g.globalAlpha=1;
    }
  }
  P.drawSkillAir=(g,c,a)=>{
    for(const q of a.clouds)fog(g,q,c.t,true);
    const r=a.raid;
    if(r){
      const at=G.atlas('aerosmith');
      at.draw(g,'idle',at.frameAt('idle',c.t),r.x,r.y-r.z+9,{flip:r.dir<0});
      for(const b of r.bombs){
        const x=Math.round(b.x),y=Math.round(b.y-b.z);
        oval(g,x,b.y,3,1,'#795667');
        pixelLine(g,x-3,y-6,x,y-3,'#573950');pixelLine(g,x+3,y-6,x,y-3,'#573950');
        oval(g,x,y,3,5,'#382d43');oval(g,x,y,2,4,'#976958');oval(g,x-1,y,1,2,'#ffd47c');
      }
    }
    for(const m of a.marks)if(m.type==='blast')blast(g,m,c.t);
  };
})();
