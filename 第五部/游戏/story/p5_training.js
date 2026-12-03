/* 训练沿用剧情战斗的角色、弹体、命中和伤害管线；训练成绩只保存在这次对练中。 */
'use strict';
(() => {
  const G=window.G, P=G.P5, W=G.world;
  const ids=Object.keys(P.roster), en=['GOLD EXPERIENCE','STICKY FINGERS','MOODY BLUES','SEX PISTOLS','AEROSMITH','PURPLE HAZE','SPICE GIRL','G.E. REQUIEM'];
  const standOf=id=>G.KITS[id].standId;
  const dark='#191423', muted='#c1afbd', paper='#fff1d3';
  const txt=(g,s,x,y,color=paper,big=false)=> (big?G.f16:G.f12).draw(g,String(s),x,y,color);
  function print(g,s,x,y,color,size=10) {
    g.fillStyle=color;g.font='bold '+size+'px Consolas, monospace';g.textBaseline='top';g.fillText(s,x,y);
  }
  function rect(g,x,y,w,h,color) {g.fillStyle=color;g.fillRect(x,y,w,h);}
  function portrait(g,id,action,x,y,k=1,flip=false) {
    const at=G.atlas(id); at.draw(g,action,at.frameAt(action,G.clk.ui),x,y,{scale:k,flip});
  }
  function tile(i){return {x:18+(i%4)*153,y:54+Math.floor(i/4)*122,w:145,h:114};}
  P.selectPractice = (initial=0) => {
    let cursor=Math.max(0,initial), locked=false;
    function select(i){
      if(i===7&&!P.arrowFound()){locked=true;cursor=i;return;}
      G.startPractice(ids[i]);
    }
    G.audio.music('title',{fade:.35});
    G.setScene({name:'practice-select',
      enter(){document.body.classList.add('p5-selection');},
      leave(){document.body.classList.remove('p5-selection');},
      update(){
        const I=G.input;
        if(I.hit('pause')){G.goTitle();return;}
        let d=I.hit('right')?1:I.hit('left')?-1:I.hit('down')||I.hit('up')?4:0;
        if(d){cursor=(cursor+d+8)%8;locked=false;G.audio.sfx('blip',{vol:.3});}
        if(I.tap){const {x,y}=I.tap;
          if(x>549&&y<42){G.goTitle();return;}
          for(let i=0;i<8;i++){const b=tile(i);if(x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h){select(i);return;}}
        }else if(I.okHit())select(cursor);
      },
      drawUI(g){
        rect(g,0,0,640,360,dark);
        print(g,'PASSIONE   /   NAPOLI',19,10,'#d4ac64',10);
        txt(g,'替身训练场',18,24,paper,true);txt(g,'返回标题',558,18,muted);
        ids.forEach((id,i)=>{
          const [hero,stand,,,accent]=P.roster[id], b=tile(i), on=cursor===i, disabled=i===7&&!P.arrowFound();
          rect(g,b.x,b.y,b.w,b.h,on?accent:'#514353');
          rect(g,b.x+1,b.y+1,b.w-2,b.h-2,on?'#393040':'#28212e');
          if(on)rect(g,b.x+1,b.y+1,4,b.h-2,accent);
          print(g,en[i],b.x+10,b.y+8,disabled?muted:accent,10);
          if(disabled){txt(g,'替身之箭',b.x+42,b.y+45,'#a1918f',true);}
          else {portrait(g,standOf(id),'pose',b.x+77,b.y+77,1.45);portrait(g,id==='requiem'?'giorno':id,'pose',b.x+53,b.y+79,1.25);}
          rect(g,b.x+6,b.y+82,b.w-12,1,'#534552');txt(g,hero,b.x+10,b.y+83,paper,true);
          if(!disabled)txt(g,stand,b.x+10,b.y+99,muted);else txt(g,'终章觉醒后开放',b.x+10,b.y+99,muted);
        });
        const data=P.roster[ids[cursor]];
        rect(g,18,304,604,1,'#846a53');
        txt(g,locked||cursor===7&&!P.arrowFound()?'在终章取得替身之箭，解锁黄金体验镇魂曲。':'I  '+data[2]+'     U  '+data[3],19,317,data[4],true);
        txt(g,'方向键选人   Enter 确认   Esc 返回',19,342,muted);
      }});
  };
  function stone(c,owner,target) {
    owner.facing=target.x>=owner.x?1:-1;
    owner.stand?.act('shoot',{dx:10,dur:.4});
    const angle=Math.atan2(target.y-owner.y,target.x-owner.x);
    c.shoot(owner,{kind:'bullet',speed:147,ang:angle,dmg:15,push:0,colour:'#8ae1dd',hitR:[6,7,16]},
      {x:owner.x+owner.facing*6,y:owner.y,z:19});
    G.audio.sfx('whoosh',{vol:.55});
  }
  function resetTarget(c){
    const e=c.boss,p=c.player,a=c.data; e.hp=e.maxHp;p.hp=p.maxHp;
    const ranged=['mista','narancia','bucciarati'].includes(c.spec.practice);
    e.x=ranged?205:174;e.y=151;p.x=ranged?97:143;p.y=151;p.facing=1;e.facing=-1;
    a.hits=0;a.damage=0;
  }
  P.playPractice=async id=>{
    const run=G.runId,lead=id==='requiem'?'giorno':id,kit=G.KITS[id],S=G.S;
    S.party([lead],{leader:lead});
    const stage=G.p5Stage.base('p5_practice','naples_harbor',320);
    await S.setStage(stage,{x:128,y:155,fade:false,music:'battle'});
    if(run!==G.runId)return;
    S.player.setStand(kit.standId); S.player.visible=true; G.fadeA=0;
    await S.fight({id:'training_'+id,practice:id,p5Boss:true,arena:[8,312],lead,playerMinHp:1,energy:{start:100},losable:false,
      kitOverride:{[lead]:{...kit,special:P.heroSpecial(lead,kit.standId)}},
      waves:[[{id:'practice_sale',cid:'sale',name:'沙雷',boss:true,hp:450,minHp:1,armor:true,x:184,y:155,
        kit:{hp:450,speed:30,standId:'kraftwork',moves:[],copyName:'固定弹',copyMove:stone,
          brain(e,dt,c){
            const p=c.player;e.facing=p.x<e.x?-1:1;
            if(c.data.moving&&!e.rootT&&!e.stunT){
              G.combat.walkTo(e,p.x-e.facing*23,p.y,dt,26);
              if(c.t>=c.data.counterAt){stone(c,e,p);c.data.counterAt=c.t+3;}
            }return true;
          }}}]],
      onWave(_s,_w,_actors,_attempt,c){
        Object.assign(c.data,{hits:0,damage:0,moving:false,counterAt:2.6});resetTarget(c);
        c.on('hit',({att,t,dmg})=>{if(att===c.player&&t===c.boss){c.data.hits++;c.data.damage+=dmg||0;}});
        c.on('special',()=>{c.data.last=P.roster[id][3];});
      },
      tick(c){
        const I=G.input, tap=I.tap;
        if(I.hit('practiceReset')||tap&&tap.y<36&&tap.x>535){queueMicrotask(()=>G.startPractice(id));return;}
        if(I.hit('practiceTarget')||tap&&tap.y<36&&tap.x>424&&tap.x<=535){c.data.moving=!c.data.moving;c.data.counterAt=c.t+1.5;}
        if(I.hit('swap')||tap&&tap.y<36&&tap.x>=365&&tap.x<=424){queueMicrotask(()=>G.openPractice(ids.indexOf(id)));return;}
        c.player.energy=100;c.player.hp=Math.max(1,c.player.hp);
        if(c.boss.hp<=1&&!c.data.refill)c.data.refill=c.t+1;
        if(c.data.refill&&c.t>=c.data.refill){c.boss.hp=c.boss.maxHp;c.data.refill=0;}
        if(c.player.stand?.mode==='hidden')c.player.stand?.summon({instant:true,sfx:false});
      }});
  };
  P.practiceHUD=(g,c)=>{
    const id=c.spec.practice,[name,stand,skill,ult,color]=P.roster[id],e=c.boss,a=c.data.tech||{};
    rect(g,0,0,640,38,dark);rect(g,0,37,640,1,color);rect(g,14,8,3,22,color);
    txt(g,name,22,5,paper,true);txt(g,stand,22,23,color);
    print(g,en[ids.indexOf(id)],164,9,color,12);txt(g,'那不勒斯港 · 训练场',164,23,muted);
    txt(g,'Q 换人',372,13,muted);txt(g,c.data.moving?'T 对练中':'T 固定靶',439,13,muted);txt(g,'R 复位',559,13,muted);
    rect(g,0,321,640,39,dark);rect(g,0,321,640,1,color);
    txt(g,'J '+(id==='mista'?'手枪':id==='narancia'?'机枪':a.copy?'固定弹':'普攻')+'   I '+skill+'   U '+ult,15,328,paper);
    const status=a.trance?'幻境  '+Math.max(0,a.trance.end-c.t).toFixed(1)+' s':a.copy?'模仿  '+Math.max(0,a.copy.end-c.t).toFixed(1)+' s':a.labelUntil>c.t?a.label:'方向键移动   K 闪避   L 格挡';
    txt(g,status,15,345,color);
    if(id==='mista'){for(let i=0;i<6;i++)rect(g,308+i*8,346,5,8,i<6-(a.rounds?.length||0)?'#ffd786':'#564850');}
    if(e){txt(g,'沙雷',443,328,muted);rect(g,486,331,94,5,'#594352');rect(g,486,331,Math.ceil(94*e.hp/e.maxHp),5,color);
      print(g,Math.ceil(e.hp)+'',588,328,paper,12);txt(g,'命中 '+c.data.hits+'   伤害 '+Math.round(c.data.damage),443,345,color);}
  };
  P.drawSkills=(g,c,cx,cy)=>{
    const a=c.data.tech;if(!a)return;
    g.save();g.translate(-cx,-cy);
    const t=c.t,p=c.player;
    function line(points,col,width=1){
      g.strokeStyle=col;g.lineWidth=width;g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(Math.round(x),Math.round(y)):g.moveTo(Math.round(x),Math.round(y)));g.stroke();
    }
    function ring(x,y,rx,ry,col){g.strokeStyle=col;g.lineWidth=1;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.stroke();}
    for(const m of a.marks){
      const u=Math.min(1,(t-m.start)/m.dur),x=m.x,y=m.y;
      if(m.type==='zip'){
        const end=x+(m.end-x)*Math.min(1,4*u,4*(1-u)), dir=Math.sign(end-x)||1;
        line([[x,y-21],[end,y-21]],'#293753',4);
        for(let k=0;k<Math.abs(end-x);k+=4)rect(g,x+k*dir,y-23+(k%8?2:0),2,3,'#f2cc79');
        rect(g,end-4,y-25,9,7,'#557daa');rect(g,end-4,y-25,7,3,'#c8ecff');
      } else if(m.type==='bind'){
        for(let i=0;i<3;i++)ring(x,y-7-i*8,11,3,'#ffdc77');
      } else if(m.type==='echo'){
        g.globalAlpha=(1-u)*.67;portrait(g,'moodyblues','rewind',x,y,1,m.dir<0);g.globalAlpha=1;
      } else if(m.type==='spring'){
        for(let i=0;i<3;i++)ring(x,y-i*(4+4*Math.sin(u*Math.PI)),19-i*3,4,'#f0a5be');
      } else if(m.type==='vine'){
        for(let i=-2;i<=2;i++){const h=(18+6*Math.cos(i))*Math.sin(Math.PI*u);line([[x,y],[x+i*5,y-h*.5],[x+i*8,y-h]],'#57744b',2);rect(g,x+i*8-2,y-h,5,2,'#b4d663');}
      } else if(m.type==='bomb'){
        if(u<.48){const yy=y-71+u*135;rect(g,x-2,yy,4,8,'#644440');rect(g,x-1,yy,2,3,'#ffbd65');}
        else {const v=(u-.48)/.52;for(let k=0;k<9;k++){const ang=k*2.4;rect(g,x+Math.cos(ang)*v*22,y-4+Math.sin(ang)*v*14,4,4,v<.55?'#ffd884':'#e2865b');}}
      }
    }
    for(const q of a.clouds){
      const age=t-q.start,r=q.follow?39:28;
      for(let i=0;i<23;i++){
        const angle=i*2.4+age*.62,rad=r*(.35+.65*((i*7)%19)/18);
        const x=q.x+Math.cos(angle)*rad,y=q.y-6-Math.abs(Math.sin(i*1.2+age*1.6))*17+Math.sin(angle)*6;
        g.fillStyle=['#69438b88','#9470ae99','#c394c0a0'][i%3];
        g.beginPath();g.ellipse(x,y,4+i%6,3+i%4,0,0,Math.PI*2);g.fill();
        if(i%4===0)rect(g,x,y-6,2,2,'#e3bedc');
      }
    }
    for(const r of a.rounds)if(r.from){
      const u=G.clamp((t-r.start-2)/.28,0,1);
      const x=r.from.x+(p.x-r.from.x)*u,y=r.from.y+(p.y-r.from.y)*u-18-13*Math.sin(Math.PI*u);
      line([[x+Math.sign(r.from.x-p.x)*7,y-1],[x,y]],'#ffe9a3',2);
    }else if(r.landed){rect(g,r.landed.x+2,r.landed.y-18,3,2,'#ffdf90');}
    if(a.trance){
      const {x,y,start}=a.trance;
      for(let i=0;i<3;i++){const v=((t-start)*.6+i/3)%1;g.globalAlpha=1-v;
        ring(x,y-17,9+v*19,18+v*11,i%2?'#c395ef':'#ffe8a2');}g.globalAlpha=1;
    }
    g.restore();
  };
})();
