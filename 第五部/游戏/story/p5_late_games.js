// 晚期小游戏只读可见线索；失败与两次后放宽继续走公共入口。
'use strict';
(function(){
  const G=window.G,P=G.P5,games=P.games;
  games.iceDelivery=async(S,easy)=>{
    const p=S.player;p.x=66;p.y=160;S.free(true);S.hint(null);
    const friends=['mista','narancia','trish','abbacchio'].map((cid,i)=>({cid,x:170+i*130,done:false}));
    for(const q of friends)S.spawn(q.cid,q.x,151,{id:'ice_'+q.cid,team:'npc',facing:-1});
    return P.liveGame(S,{type:'iceDelivery',friends,carried:2,melt:100,binX:66,limit:easy?100:70},(dt,h)=>{
      if(h.carried)h.melt-=dt*(easy?2:4);
      if(h.melt<=0){h.carried=0;h.melt=0;}
      if(G.input.okHit()){
        G.input.consumeOk();
        if(Math.abs(p.x-h.binX)<25){h.carried=2;h.melt=100;S.sfx('pop');}
        else{const q=h.friends.find(q=>!q.done&&Math.abs(p.x-q.x)<26);
          if(q&&h.carried){q.done=true;h.carried--;S.sfx('pop');S.mark('p5_ice_delivery_'+q.cid);}}
      }
      if(h.friends.every(q=>q.done))return true;if(h.t>=h.limit)return false;
    },(at,t,g,h)=>{
      P.panel(g,'E 分冰 / 补冰　携带 '+h.carried+' 块',16,10,608);
      const timer={label:'剩余 ',until:(G.world.fightT||0)+h.limit-h.t};
      const gauge={label:'冰块',value:h.melt,max:100,color:'#b4e4f5'};
      G.hud.drawTimerGauge.call({gauge,timer},g);
      at(h.binX,164,q=>{q.fillStyle='#304b61';q.beginPath();q.moveTo(-12,-14);q.lineTo(12,-14);q.lineTo(9,0);q.lineTo(-9,0);q.closePath();q.fill();q.strokeStyle='#b7c9d6';q.strokeRect(-12,-16,24,3);G.ui.sheet(q,'ice',0,-3,-12);G.ui.sheet(q,'ice',0,5,-10);G.f12.draw(q,'E 补冰',0,-35,'#f1f6ff',{align:'center',outline:'#182033'});});
      for(const q of h.friends)at(q.x,114,k=>{if(q.done)G.ui.sheet(k,'ice',0,0,0);else G.f12.draw(k,'E',0,0,'#ffe8b0',{align:'center',outline:'#182033'});});
    });
  };
  games.zipline=async(S,easy)=>{
    S.hint(null);P.gameHint={type:'zipline'};
    const ink=P.worldInk((at,t,g)=>{
      P.panel(g,'跟着亮点按 J，用拉链沿车身爬回。',16,10,608);
      at(200,134,q=>{q.strokeStyle='#e5d5a2';q.beginPath();q.moveTo(-90,0);q.lineTo(100,-8);q.stroke();for(let i=0;i<10;i++)G.ui.sheet(q,'zipper',0,-75+i*18,-1,.6);});
    });
    try{const r=await S.qte({type:'rhythm',label:'拉住拉链！按节拍 J',notes:Array.from({length:24},(_,i)=>1.5+i*1.1),window:easy?.3:.18,pass:easy?.5:.75});return r.hits>=r.total*(easy?.5:.75);}
    finally{ink.close();}
  };
  games.road=async(S,easy)=>P.routeRunner(S,easy,'road');
  games.boat=async(S,easy)=>P.routeRunner(S,easy,'boat');
  P.routeRunner=async(S,easy,mode)=>{
    S.hint(null);
    if(mode==='boat'){G.world.stage.yMin=118;G.world.stage.yMax=143;}
    const roof=mode==='roof';let moldNext=0;
    let obs=Array.from({length:14},(_,i)=>({x:145+i*30,y:mode==='boat'?(i%2?122:139):roof?(i%2?146:158):(i%2?149:172),w:mode==='road'&&i%3===0?24:14,h:roof?4:7,dmg:easy?7:17,kind:i%3}));
    const touch=roof?{buttons:['pad','k']}:null;
    P.gameHint={type:'runner',mode,obstacles:obs,touch};
    const p=S.player,ink=P.worldInk((at,t,g)=>{
      P.panel(g,mode==='road'?'上下换道避开冰锥和翻车，向右赶往威尼斯。':roof?'沿上方两条屋脊换道；下方绿雾会掉血，K 可闪避。':'上下划船躲桥桩和鲨鱼，保持在航道中。',16,10,608);
      if(roof)for(let x=Math.floor(G.world.stage.camX/32)*32;x<G.world.stage.camX+350;x+=32)at(x,179,k=>G.ui.sheet(k,'mold',0,0,0,1.6));
      for(const q of obs)if(!q.done)at(q.x,q.y,k=>{
        if(mode==='road'){
          if(q.kind===0)G.ui.sheet(k,'taxi_hit',0,0,0,.55);
          else{G.ui.sheet(k,'ice',0,0,0,1.5);k.strokeStyle='#b3e7ff';k.beginPath();k.moveTo(-6,0);k.lineTo(0,-23);k.lineTo(7,0);k.stroke();}
        }else if(roof){G.ui.sheet(k,q.kind===0?'stone_lion':'mold',0,0,0,1.2);}
        else if(q.kind===0){G.ui.sheet(k,'stone_lion',0,0,0,1.2);}
        else{k.fillStyle='#112c3fcc';k.beginPath();k.ellipse(0,-1,14,4,0,0,Math.PI*2);k.fill();k.fillStyle='#4e7789';k.beginPath();k.moveTo(-3,-2);k.lineTo(2,-12);k.lineTo(6,-2);k.closePath();k.fill();}
      });
      if(mode==='boat')at(p.x,p.y+5,k=>{
        k.fillStyle='#302328';k.beginPath();k.moveTo(-25,-5);k.lineTo(24,-5);k.lineTo(17,6);k.lineTo(-17,6);k.closePath();k.fill();k.strokeStyle='#b79767';k.beginPath();k.moveTo(-25,-5);k.lineTo(24,-5);k.stroke();
        k.strokeStyle='#d2b386';k.beginPath();k.moveTo(-6,-7);k.lineTo(-27,9+Math.sin(t*5)*4);k.stroke();
      });
    });
    // 屋顶沿用战斗的闪避动作，自由移动时只临时开放 K。
    if(roof)p.runnerDodge=true;
    try{return await S.runner({singleAttempt:true,speed:10,endX:320,rx:80,y:mode==='boat'?132:roof?146:160,obstacles:obs,onTick(_dt,t,items){
      obs=items;if(roof&&p.y>166&&t>=moldNext&&p.iframe<=0){moldNext=t+1;p.hp=Math.max(0,p.hp-(easy?4:12));S.mark('p5_roof_mold');}
      P.gameHint={type:'runner',mode,t,camX:G.world.stage.camX,obstacles:items.filter(q=>!q.done).map(q=>({x:q.x,y:q.y})),touch};
    }});}
    finally{ink.close();if(roof)p.runnerDodge=false;}
  };
  games.restore=async(S,easy)=>{
    const player=S.player,wasVisible=player.visible;player.visible=false;
    try{
    const seqs=[[0,2,1],[1,3,0,2],[3,1,2,0,3]],keys=['left','up','right','down'];
    for(let round=0;round<3;round++){
      const seq=seqs[round];S.free(false);S.hint(null);
      const ok=await P.liveGame(S,{type:'restore',round:round+1,mode:'show',lit:-1,showIndex:-1,entered:0,limit:easy?36:24},(dt,h)=>{
        const beat=easy?1:.8;
        if(h.t<(seq.length+1)*beat){h.showIndex=Math.floor(h.t/beat)-1;h.lit=h.showIndex>=0&&h.t%beat<beat*.75?seq[h.showIndex]:-1;return;}
        h.mode='input';h.lit=-1;
        for(let i=0;i<4;i++)if(G.input.hit(keys[i])){
          G.input.consume(keys[i]);h.lit=i;h.flashUntil=h.t+.2;
          if(i!==seq[h.entered]){S.sfx('menu_error');return false;}
          h.entered++;S.sfx('pop');if(h.entered===seq.length)return true;
        }
        if(h.t>h.limit)return false;
      },(at,t,g,h)=>{
        P.panel(g,'第 '+(round+1)+' 轮　'+(h.mode==='show'?'记住亮起的顺序':'按方向键补回缺口　'+h.entered+'/'+seq.length),16,10,608);
        const labels=['←','↑','→','↓'];
        for(let i=0;i<4;i++)at(105+i*45,144,k=>{P.drawCube(k,0,0,h.lit===i);G.f12.draw(k,['左','上','右','下'][i],0,18,'#fff3d5',{align:'center',outline:'#182033'});});
      });if(!ok)return false;
    }return true;
    }finally{player.visible=wasVisible;}
  };
  games.orders=async(S,easy)=>{
    const rows=[['向左','向右',1],['向右','向左',0],['开火','停下',3],['停下','开火',2],['向左','向右',1],['向右','向左',0]];
    S.spawn('narancia',165,157,{id:'orders_narancia',team:'npc'});let hits=0;
    for(let i=0;i<rows.length;i++){
      const [spoken,gesture,answer]=rows[i];
      P.gameHint={type:'orders',round:i+1,gesture,hits};
      const ink=P.worldInk((at,t,g)=>at(165,100,k=>{k.fillStyle='#142339e8';k.fillRect(-40,-16,80,22);G.f12.draw(k,'手势：'+gesture,0,-12,'#ffe7a0',{align:'center'});}));
      try{const n=await G.ui.choice(['向左','向右','开火','停下'],'嘴上说「'+spoken+'」，看清手势再选　'+(i+1)+'/6',{limit:easy?18:9});if(n===answer)hits++;}
      finally{ink.close();}
    }return hits>=4;
  };
  // 道具、响铃与提示一一对应；手机沿用方向触控和调查键，不另开隐藏入口。
  games.phone=async(S,easy)=>{
    const props=[['frog','青蛙',90],['shoe','皮鞋',320],['icecream','冰淇淋',554]];
    for(let round=0;round<3;round++){
      const target=[2,0,1][round],q=props[target];S.free(true);S.hint(null);
      const ok=await P.liveGame(S,{type:'phone',round:round+1,targetX:q[2],limit:easy?35:20},(_dt,h)=>{
        if(G.input.okHit()){
          G.input.consumeOk();const near=props.findIndex(v=>Math.abs(S.player.x-v[2])<25);
          if(near>=0)return near===target;
        }if(h.t>h.limit)return false;
      },(at,t,g,h)=>{
        P.panel(g,'铃声来自'+q[1]+'，靠近按 E 接听　'+(round+1)+'/3　'+Math.ceil(h.limit-h.t)+' 秒',16,10,608);
        props.forEach(([key,label,x],i)=>at(x,159,k=>{
          G.ui.sheet(k,key,0,0,0,1.7);G.f12.draw(k,label,0,18,'#fff3d5',{align:'center',outline:'#182033'});
          if(i===target){k.strokeStyle='#ffe6a5';k.beginPath();k.arc(0,-20,11+Math.sin(t*8)*3,Math.PI*1.1,Math.PI*1.9);k.stroke();G.f12.draw(k,'E',0,-44,'#ffe6a5',{align:'center',outline:'#182033'});}
        }));
      });if(!ok)return false;
      await S.say('diavolo',['别停在山脚。有人正从铁砂里看着你。','红框会提前显示袭击位置，别站回去。','飞机照到他时再出手。别忘了吐出喉咙里的刀片。'][round],{pos:'top'});
    }return true;
  };
  games.rubbing=async(S,easy)=>{
    S.free(false);S.hint(null);
    const ink=P.worldInk((at,t,g)=>{
      P.panel(g,'方向键稳住拓印准星，再按接缝拼齐面容。',16,10,608);
      at(260,113,k=>{G.ui.sheet(k,'hand_mirror',0,0,0,1.8);});
    });
    try{
      for(let i=0;i<4;i++){
        P.gameHint={type:'rubbing',round:i+1};
        if(!await S.aim({label:['拓出左眉','拓出右眉','拓出鼻梁','拓出下颌'][i]+'：方向键稳住',time:easy?28:22,need:9,r:easy?20:12,drift:easy?8:14,jitter:.12,start:[20,-10]}))return false;
      }
    }finally{ink.close();}
    const positions=['左上','右上','左下','右下'],pieces=[['下颌右缘',3,550],['左侧眉骨',0,86],['鼻梁左缘',2,550],['右侧眉骨',1,86]];
    for(let i=0;i<4;i++){
      const [label,correct,x]=pieces[i];S.free(true);
      if(!await P.liveGame(S,{type:'fragment',round:i+1,targetX:x,limit:easy?35:22},(_dt,h)=>{
        if(Math.abs(S.player.x-x)<24&&G.input.okHit()){G.input.consumeOk();return true;}if(h.t>h.limit)return false;
      },(at,t,g)=>{
        P.panel(g,'拾起散落的拓片：'+label+'　靠近按 E',16,10,608);
        at(x,158,k=>{k.fillStyle='#d9c8a3';k.fillRect(-12,-19,24,18);G.f12.draw(k,'E',0,-38,'#ffe6a5',{align:'center',outline:'#182033'});});
      }))return false;
      P.gameHint={type:'fragmentChoice',round:i+1,label};
      if(await G.ui.choice(positions,label+'属于面容的哪个位置？',{limit:easy?25:15})!==correct)return false;
      // 每片有一条需要对齐的接缝；用时机条压合，时长来自玩家完成操作。
      P.gameHint={type:'rubbingJoin',round:i+1};
      if(!await S.timing({label:'对齐接缝，按 J 压合拓片',speed:.1,zone:easy?[.3,.72]:[.46,.62],tries:easy?3:1,limit:15}))return false;
    }return true;
  };
  games.roof=async(S,easy)=>P.routeRunner(S,easy,'roof');
  games.light=async(S,easy)=>{
    S.hint(null);const dirs=['左','右','前','后'],shadows=[0,3,1],opposite=[1,0,3,2];
    for(let round=0;round<3;round++){
      const shadow=shadows[round],targetX=[100,382,230][round];S.free(true);
      if(!await P.liveGame(S,{type:'lightInspect',round:round+1,targetX,limit:easy?30:18},(_dt,h)=>{
        if(Math.abs(S.player.x-targetX)<24&&G.input.okHit()){G.input.consumeOk();return true;}if(h.t>h.limit)return false;
      },(at,t,g)=>{
        P.panel(g,'沿拱门查看自己的影子，靠近亮点按 E。',16,10,608);
        at(targetX,160,k=>{k.fillStyle='#151323bb';k.beginPath();k.ellipse(shadow===0?-28:shadow===1?28:0,shadow===2?10:-8,30,5,0,0,Math.PI*2);k.fill();G.f12.draw(k,'E',0,-45,'#ffe9a8',{align:'center',outline:'#182033'});});
      }))return false;
      P.gameHint={type:'light',round:round+1,shadow:dirs[shadow]};
      if(await G.ui.choice(dirs.map(d=>d+'侧的光'),'自己的影子朝'+dirs[shadow]+'，击碎哪边的光？',{limit:easy?24:12})!==opposite[shadow])return false;
    }
    await S.say('bucciarati','是我背后的这道光。击碎它，大家就能回去。',{pos:'top'});return true;
  };
  games.arrowChase=async(S,easy)=>{
    S.hint(null);const ink=P.worldInk((at,t,g)=>{
      P.panel(g,'先看准落点按 J，再连按 J 抢到箭。',16,10,608);
      at(224+Math.sin(t)*12,148,k=>G.ui.sheet(k,'arrow',0,0,0,2));
    });
    try{for(let i=0;i<3;i++){
      P.gameHint={type:'arrowChase',round:i+1};
      if(!await S.timing({label:'看准箭的落点　'+(i+1)+'/3',speed:.18+i*.03,zone:easy?[.3,.7]:[.44,.6],tries:easy?3:1,limit:15}))return false;
      if(!await S.mash({label:'赶在迪亚波罗前面！连按 J',need:easy?10:18,time:easy?8:5,decay:0}))return false;
    }return true;}finally{ink.close();}
  };
})();
