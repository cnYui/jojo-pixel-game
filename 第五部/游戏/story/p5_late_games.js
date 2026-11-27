// 六个小游戏只读可见线索；失败与两次后放宽继续走公共入口。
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
      P.panel(g,'E 分冰 / 补冰　剩余 '+Math.ceil(h.limit-h.t)+' 秒　携带 '+h.carried+' 块',16,10,608);
      g.fillStyle='#182632';g.fillRect(28,43,200,8);g.fillStyle='#b4e4f5';g.fillRect(30,45,h.melt*1.96,4);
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
    let obs=Array.from({length:14},(_,i)=>({x:145+i*30,y:mode==='boat'?(i%2?122:139):(i%2?149:172),w:mode==='road'&&i%3===0?24:14,h:7,dmg:easy?7:17,kind:i%3}));
    P.gameHint={type:'runner',mode,obstacles:obs};
    const p=S.player,ink=P.worldInk((at,t,g)=>{
      P.panel(g,mode==='road'?'上下换道避开冰锥和翻车，向右赶往威尼斯。':'上下划船躲桥桩和鲨鱼，保持在航道中。',16,10,608);
      for(const q of obs)if(!q.done)at(q.x,q.y,k=>{
        if(mode==='road'){
          if(q.kind===0)G.ui.sheet(k,'taxi_hit',0,0,0,.55);
          else{G.ui.sheet(k,'ice',0,0,0,1.5);k.strokeStyle='#b3e7ff';k.beginPath();k.moveTo(-6,0);k.lineTo(0,-23);k.lineTo(7,0);k.stroke();}
        }else if(q.kind===0){G.ui.sheet(k,'stone_lion',0,0,0,1.2);}
        else{k.fillStyle='#112c3fcc';k.beginPath();k.ellipse(0,-1,14,4,0,0,Math.PI*2);k.fill();k.fillStyle='#4e7789';k.beginPath();k.moveTo(-3,-2);k.lineTo(2,-12);k.lineTo(6,-2);k.closePath();k.fill();}
      });
      if(mode==='boat')at(p.x,p.y+5,k=>{
        k.fillStyle='#302328';k.beginPath();k.moveTo(-25,-5);k.lineTo(24,-5);k.lineTo(17,6);k.lineTo(-17,6);k.closePath();k.fill();k.strokeStyle='#b79767';k.beginPath();k.moveTo(-25,-5);k.lineTo(24,-5);k.stroke();
        k.strokeStyle='#d2b386';k.beginPath();k.moveTo(-6,-7);k.lineTo(-27,9+Math.sin(t*5)*4);k.stroke();
      });
    });
    try{return await S.runner({singleAttempt:true,speed:10,endX:320,rx:80,y:mode==='boat'?132:160,obstacles:obs,onTick(_dt,t,items){obs=items;P.gameHint={type:'runner',mode,t,camX:G.world.stage.camX,obstacles:items.filter(q=>!q.done).map(q=>({x:q.x,y:q.y}))};}});}
    finally{ink.close();}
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
})();
