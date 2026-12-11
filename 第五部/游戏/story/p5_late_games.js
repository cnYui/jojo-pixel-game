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
      const ink=P.worldInk((_at,_t,g)=>P.panel(g,'手势：'+gesture,16,10,608));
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
    const placed=new Set(),quadLabels=['左侧眉骨','右侧眉骨','鼻梁左缘','下颌右缘'],quadPos=[[0,0],[1,0],[0,1],[1,1]];
    let held=null,flash=0;
    const drawBoard=(g,cx,cy,showQuads)=>{
      // 石板底座 + 2x2 拼合槽位
      g.save();
      g.fillStyle='#191418';g.fillRect(cx-68,cy-68,136,136);
      g.fillStyle='#2b2322';g.fillRect(cx-64,cy-64,128,128);
      g.strokeStyle='#a8987c';g.lineWidth=2;g.strokeRect(cx-66,cy-66,132,132);
      g.fillStyle='#1f191a';
      g.fillRect(cx-1,cy-64,2,128);g.fillRect(cx-64,cy-1,128,2);
      for(let q=0;q<4;q++){
        const [qx,qy]=quadPos[q],sx=cx-64+qx*64,sy=cy-64+qy*64;
        if(showQuads.has(q)){
          G.ui.sheet(g,'rub_quad_'+q,0,sx,sy,2,{anchor:'tl'});
        }else{
          g.fillStyle='#241e1d';g.fillRect(sx+4,sy+4,56,56);
          G.f12.draw(g,['左上','右上','左下','右下'][q],sx+32,sy+24,'#7a7066',{align:'center'});
        }
      }
      if(held!=null){
        g.fillStyle='#191418';g.fillRect(cx+82,cy-36,72,72);
        g.strokeStyle='#ffe28a';g.strokeRect(cx+82,cy-36,72,72);
        G.ui.sheet(g,'rub_quad_'+held,0,cx+86,cy-32,2,{anchor:'tl'});
        G.f12.draw(g,'待拼合',cx+118,cy+40,'#ffe28a',{align:'center',outline:'#182033'});
      }
      if(flash>0){g.fillStyle='rgba(255,244,210,'+flash.toFixed(2)+')';g.fillRect(cx-64,cy-64,128,128);flash=Math.max(0,flash-.04);}
      g.restore();
    };
    const traced=new Set();
    const ink=P.worldInk((at,t,g)=>{
      P.panel(g,'方向键稳住拓印准星，将墙上的老板面容拓下来。',16,10,608);
      at(160,158,k=>G.ui.sheet(k,'rub_wall',0,0,0,1.2));
      drawBoard(g,86,144,traced);
    });
    try{
      for(let i=0;i<4;i++){
        P.gameHint={type:'rubbing',round:i+1};
        if(!await S.aim({label:['拓出左眉','拓出右眉','拓出鼻梁','拓出下颌'][i]+'：方向键稳住',time:easy?28:22,need:9,r:easy?20:12,drift:easy?8:14,jitter:.12,start:[20,-10]}))return false;
        traced.add(i);flash=.45;S.sfx('pop');
      }
    }finally{ink.close();}
    const positions=['左上','右上','左下','右下'];
    const pieces=[
      ['下颌右缘',3,550,'rub_shard_3'],
      ['左侧眉骨',0,86,'rub_shard_0'],
      ['鼻梁左缘',2,550,'rub_shard_2'],
      ['右侧眉骨',1,86,'rub_shard_1'],
    ];
    let stageLabel='拾起散落的石刻拓片';
    const boardInk=P.worldInk((at,t,g)=>{
      P.panel(g,stageLabel,16,10,608);
      drawBoard(g,60,118,placed);
    });
    try{
      for(let i=0;i<4;i++){
        const [label,correct,x,shard]=pieces[i];S.free(true);
        if(!await P.liveGame(S,{type:'fragment',round:i+1,targetX:x,limit:easy?38:24},(_dt,h)=>{
          stageLabel='拾起散落的拓片：'+label+(Math.abs(S.player.x-x)<26?'（按 E 拾起）':S.player.x<x?'（向右 →）':'（← 向左）');
          if(Math.abs(S.player.x-x)<26&&G.input.okHit()){G.input.consumeOk();return true;}if(h.t>h.limit)return false;
        },(at,t)=>{
          at(x,158,k=>{
            const pulse=.65+.35*Math.sin(t*7);
            k.strokeStyle='rgba(255,226,130,'+pulse.toFixed(2)+')';
            k.beginPath();k.ellipse(0,-4,14,5,0,0,Math.PI*2);k.stroke();
            G.ui.sheet(k,shard,0,0,0,1.6);
            G.f12.draw(k,'E',0,-34,'#ffe6a5',{align:'center',outline:'#182033'});
          });
        }))return false;
        held=correct;S.sfx('pop');stageLabel='选择「'+label+'」在面容中的位置，再按 J 压合';
        P.gameHint={type:'fragmentChoice',round:i+1,label};
        if(await G.ui.choice(positions,label+'属于面容的哪个位置？',{limit:easy?25:15})!==correct)return false;
        P.gameHint={type:'rubbingJoin',round:i+1};
        if(!await S.timing({label:'对齐接缝，按 J 压合拓片',speed:.1,zone:easy?[.3,.72]:[.46,.62],tries:easy?3:1,limit:15}))return false;
        placed.add(correct);held=null;flash=.75;S.sfx('thud');S.shake(2,.2);
      }
      stageLabel='拓片拼合完成——这就是老板「迪亚波罗」的面容！';
      S.sfx('sparkle');
      const reveal=P.worldInk((_at,t,g)=>{
        g.fillStyle='rgba(16,12,20,.68)';g.fillRect(0,0,640,360);
        G.ui.sheet(g,'rub_face',0,256,96,2,{anchor:'tl'});
        g.strokeStyle='#ffe28a';g.lineWidth=2;g.strokeRect(254,94,132,132);
        G.f16.draw(g,'「迪亚波罗」的石刻面容',320,242,'#ffe9a8',{align:'center',outline:'#181020'});
      });
      await S.wait(1.6,'ui');
      reveal.close();
      return true;
    }finally{boardInk.close();}
  };
  games.roof=async(S,easy)=>P.routeRunner(S,easy,'roof');
  games.light=async(S,easy)=>{
    S.hint(null);S.free(true);
    const dirs=['左','右','前','后'];
    // 影子方向(0=左,1=右,2=前,3=后) → 真正背后的光在反方向
    const specs=[
      {shadow:0,px:120,orbX:300,orbY:148,decoys:[[70,168],[210,170]]},
      {shadow:1,px:340,orbX:110,orbY:170,decoys:[[400,152],[250,146]]},
      {shadow:3,px:150,orbX:240,orbY:173,decoys:[[120,148],[360,148]]},
    ];
    for(let r=0;r<specs.length;r++){
      const sp=specs[r];S.free(true);S.player.x=sp.px;S.player.y=160;
      const hitLimit=easy?55:42;
      let hitFlash=0,wrongCool=0,reqHit=0,trigCool=0;
      const touch={buttons:['pad','j','k','e'],captions:{j:'碎光',e:'碎光',k:'闪避'}};
      const ok=await P.liveGame(S,{type:'lightHunt',round:r+1,shadow:dirs[sp.shadow],orbX:sp.orbX,orbY:sp.orbY,reqX:240,auraR:0,limit:hitLimit,touch},(dt,h)=>{
        // 银色战车镇魂曲巡逻并周期释放昏睡紫环
        h.reqX=240+Math.sin(h.t*.85+r)*70;
        const cycle=h.t%3.6;
        h.auraR=cycle>2.2?26*(cycle-2.2)/1.4:0;
        if(h.auraR>12&&S.player.iframe<=0&&Math.hypot(S.player.x-h.reqX,(S.player.y-160)*1.6)<h.auraR&&h.t>reqHit){
          reqHit=h.t+1.2;S.player.x=G.clamp(S.player.x+(S.player.x<h.reqX?-18:18),20,460);S.sfx('thud');hitFlash=.5;
        }
        // 按 J 或 E 物理击碎光球
        const wantHit=G.input.hit('attack')||G.input.okHit()||((G.input.isDown('attack')||G.input.isDown('ok'))&&h.t>=trigCool);
        if(wantHit){
          G.input.consume('attack');G.input.consumeOk();trigCool=h.t+.28;
          if(Math.hypot(S.player.x-sp.orbX,(S.player.y-sp.orbY)*1.5)<34){
            S.sfx('wall_slam');S.sfx('sparkle');S.shake(3,.25);return true;
          }
          for(const [dx,dy] of sp.decoys)if(Math.hypot(S.player.x-dx,(S.player.y-dy)*1.5)<22&&h.t>wrongCool){
            wrongCool=h.t+.8;S.sfx('menu_error');hitFlash=.5;
          }
        }
        if(h.t>=h.limit)return false;
      },(at,t,g,h)=>{
        P.panel(g,'影子朝'+dirs[sp.shadow]+'延伸 ('+(r+1)+'/3)：避开镇魂曲紫环，到影子的反方向靠近金光按 J/E 击碎！ '+Math.ceil(h.limit-h.t)+'s',16,10,608);
        // 角色与队友的真实投影方向
        const svec=[[ -34,0 ],[ 34,0 ],[ 0,12 ],[ 0,-11 ]][sp.shadow];
        for(const ax of [S.player.x, 190, 300]){
          const ay=ax===S.player.x?S.player.y:156;
          at(ax,ay,k=>{
            k.fillStyle='rgba(12,10,22,.62)';
            k.beginPath();k.ellipse(svec[0]/2,svec[1]/2,Math.abs(svec[0])/2+7,Math.abs(svec[1])/2+4,0,0,Math.PI*2);k.fill();
          });
        }
        // 镇魂曲本体 + 昏睡波纹
        at(h.reqX,160,k=>{
          if(h.auraR>4){
            k.strokeStyle='rgba(186,110,255,.85)';k.lineWidth=1.5;
            k.beginPath();k.ellipse(0,-4,h.auraR,h.auraR*.45,0,0,Math.PI*2);k.stroke();
          }
          G.ui.sheet(k,'chariot_requiem',0,0,0,1);
        });
        // 假光（暗蓝）与真正的灵魂之光（亮金波动）
        for(const [dx,dy] of sp.decoys)at(dx,dy,k=>{
          k.fillStyle='rgba(110,130,210,.26)';k.beginPath();k.arc(0,-14,7+Math.sin(t*4)*1.5,0,Math.PI*2);k.fill();
        });
        at(sp.orbX,sp.orbY,k=>{
          const r1=8+Math.sin(t*9)*2.5;
          k.fillStyle='rgba(255,220,90,.35)';k.beginPath();k.arc(0,-16,r1+4,0,Math.PI*2);k.fill();
          k.fillStyle='#fff6b8';k.beginPath();k.arc(0,-16,r1*.55,0,Math.PI*2);k.fill();
          G.f12.draw(k,'J/E',0,-34,'#ffe9a8',{align:'center',outline:'#182033'});
        });
        if(hitFlash>0){g.fillStyle='rgba(210,70,120,'+hitFlash.toFixed(2)+')';g.fillRect(0,0,640,360);hitFlash=Math.max(0,hitFlash-.05);}
      });
      if(!ok)return false;
    }
    await S.say('bucciarati','三道灵魂之光都碎了——镇魂曲瓦解，箭落下来了！',{pos:'top'});return true;
  };
  games.arrowChase=async(S,easy)=>{
    S.hint(null);S.free(true);
    const p=S.player,lanes=[145,160,173],goalDist=easy?760:920;
    p.x=140;p.y=160;
    const hazards=[
      {dist:210,lane:1,kind:'rock'},{dist:320,lane:0,kind:'rock'},{dist:430,lane:2,kind:'rock'},
      {dist:540,lane:1,kind:'rock'},{dist:670,lane:0,kind:'rock'},{dist:790,lane:2,kind:'rock'},
    ];
    const boosts=[{dist:265,lane:2},{dist:490,lane:0},{dist:725,lane:1}];
    const touch={buttons:['pad','j','k'],captions:{j:'冲刺',k:'闪避'}};
    const ok=await P.liveGame(S,{
      type:'arrowRace',pDist:0,dDist:45,goal:goalDist,boost:100,speed:0,
      crimson:null,nextErase:2.8,hazards,boosts,laneY:lanes,touch,limit:easy?45:32
    },(dt,h)=>{
      const I=G.input;
      // 玩家可控上下换道 + 按住方向右跑 + J 消耗体能冲刺
      p.x=G.clamp(p.x,68,390);p.y=G.clamp(p.y,142,175);
      const running=I.isDown('right')||I.isDown('attack');
      let spd=running?(easy?82:74):(I.isDown('left')?20:52);
      if(I.hit('attack')&&h.boost>=18){
        I.consume('attack');h.boost-=18;h.sprintUntil=h.t+.42;S.sfx('whoosh');
      }
      if(h.sprintUntil>h.t)spd+=58;else h.boost=Math.min(100,h.boost+dt*24);
      if(h.stumbleUntil>h.t)spd*=0.38;
      h.pDist+=spd*dt;
      // 迪亚波罗稳定高速逼近并触发两次绯红之王时删抢跑
      let dSpd=easy?66:77;
      if(h.t>=h.nextErase&&h.pDist<goalDist-140){
        const tl=lanes.reduce((bi,y,idx)=>Math.abs(y-p.y)<Math.abs(lanes[bi]-p.y)?idx:bi,0);
        h.crimson={lane:tl,warnUntil:h.t+.85,hitDone:false};
        h.nextErase=h.t+(easy?7.5:5.5);S.sfx('sting_shock',{vol:.65});
      }
      if(h.crimson){
        dSpd+=22;
        if(h.t>=h.crimson.warnUntil&&!h.crimson.hitDone){
          h.crimson.hitDone=true;
          if(p.iframe<=0&&Math.abs(p.y-lanes[h.crimson.lane])<10){
            h.stumbleUntil=h.t+1.0;S.sfx('thud');S.shake(3,.2);
          }
          h.crimson=null;
        }
      }
      h.dDist+=dSpd*dt;
      // 路障碎石与加速光圈判定（以虚拟赛道相对位置映射屏幕 x）
      for(const ob of hazards){
        if(ob.done)continue;
        const ox=p.x+(ob.dist-h.pDist);
        if(Math.abs(ox-p.x)<12&&Math.abs(p.y-lanes[ob.lane])<8&&p.iframe<=0){
          ob.done=true;h.stumbleUntil=h.t+.85;S.sfx('thud');S.shake(2,.2);
        }
      }
      for(const b of boosts){
        if(b.done)continue;
        const bx=p.x+(b.dist-h.pDist);
        if(Math.abs(bx-p.x)<14&&Math.abs(p.y-lanes[b.lane])<9){
          b.done=true;h.boost=Math.min(100,h.boost+45);h.sprintUntil=h.t+.5;S.sfx('pop');
        }
      }
      // 接近终点时，玩家需真实跑碰/触及箭赢下赛跑
      if(h.pDist>=h.goal&&h.pDist>=h.dDist-12){S.sfx('sparkle');return true;}
      if(h.dDist>=h.goal+30||h.t>=h.limit)return false;
    },(at,t,g,h)=>{
      P.panel(g,'真实赛跑夺箭：↑↓ 变道躲碎石与时删红带，按住 → 连按 J 冲刺领先迪亚波罗！',16,10,608);
      // 赛跑赛道地面条纹与终点箭（随赛道滚动）
      const scroll=(h.pDist*2)%96;
      for(let sx=-scroll;sx<490;sx+=96)at(sx,142,k=>{
        k.fillStyle='rgba(255,236,180,.18)';k.fillRect(0,0,10,36);
      });
      // 绯红之王时删斩击红色预警车道
      if(h.crimson){
        const cy=lanes[h.crimson.lane],ratio=1-Math.max(0,(h.crimson.warnUntil-h.t)/.85);
        at(240,cy,k=>{
          k.fillStyle='rgba(220,24,48,'+(0.22+0.3*ratio).toFixed(2)+')';
          k.fillRect(-240,-6,480,12);
          G.f12.draw(k,'时删斩击！上下变道 / K 闪避',0,-18,'#ff9ab0',{align:'center',outline:'#1a060c'});
        });
        g.fillStyle='rgba(190,15,40,.14)';g.fillRect(0,0,640,360);
      }
      // 碎石障碍与加速圈
      for(const ob of hazards)if(!ob.done){
        const ox=p.x+(ob.dist-h.pDist);
        if(ox>-20&&ox<490)at(ox,lanes[ob.lane],k=>G.ui.sheet(k,'stone_lion',0,0,0,1.1));
      }
      for(const b of boosts)if(!b.done){
        const bx=p.x+(b.dist-h.pDist);
        if(bx>-20&&bx<490)at(bx,lanes[b.lane],k=>{
          k.strokeStyle='#ffe47a';k.lineWidth=1.5;k.beginPath();k.ellipse(0,-8,8,5,0,0,Math.PI*2);k.stroke();
        });
      }
      // 迪亚波罗 + 绯红之王 实机同屏并跑
      const dx=p.x+(h.dDist-h.pDist);
      if(dx>-30&&dx<500)at(dx,152,k=>{
        const dp=G.atlas('diavolo');if(dp&&dp.ready())dp.draw(k,'walk',t*9,0,0,{facing:1});
        const kc=G.atlas('kingcrimson');if(kc&&kc.ready())kc.draw(k,h.crimson?'dash':'pose',t*8,-14,-4,{facing:1,alpha:.85});
      });
      // 终点「黄金箭」与光柱
      const ax=p.x+(h.goal-h.pDist);
      if(ax>-20&&ax<500)at(ax,160,k=>{
        k.fillStyle='rgba(255,224,96,.25)';k.fillRect(-6,-90,12,92);
        G.ui.sheet(k,'arrow',0,0,-10+Math.sin(t*6)*3,1.8);
      });
      // 顶部竞速条：迪亚波罗 vs 乔鲁诺 进度 + 爆发体能
      G.ui.box(g,120,58,520,94,{fill:'rgba(16,12,24,.88)',border:'#e6c674'});
      const pk=G.clamp(h.pDist/h.goal,0,1),dk=G.clamp(h.dDist/h.goal,0,1);
      g.fillStyle='#342840';g.fillRect(142,72,356,8);
      g.fillStyle='#d84868';g.fillRect(142+Math.round(dk*348),69,8,14);
      g.fillStyle='#ffd85c';g.fillRect(142+Math.round(pk*348),67,10,18);
      G.f12.draw(g,'乔鲁诺 '+Math.round(pk*100)+'%   vs   迪亚波罗 '+Math.round(dk*100)+'%',142,84,'#fff0cc');
      G.ui.bar(g,365,85,130,6,h.boost/100,'#7ee6ff');
    });
    if(!ok)return false;
    await S.say('giorno','箭就在我手里——迪亚波罗，你的「结果」到此为止！',{pos:'top'});
    return true;
  };
})();
