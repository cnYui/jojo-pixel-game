// 小游戏统一重试和放宽参数，提示只公开当前可见目标，机器人仍须真实按键。
'use strict';
(function(){
  const G=window.G,P=G.P5, games=P.games={};
  P.gameHint=null;P.gameResults={};
  async function live(S,hint,tick,draw){
    const stage=G.world.stage,run=G.runId;let result=null;
    P.gameHint=hint;
    const ink=P.worldInk((at,t,g)=>draw?.(at,t,g,hint));
    const fn=dt=>{
      if(run!==G.runId||G.world.stage!==stage)return true;
      if(G.ui.menu||G.ui.dlg||G.ui.narr||G.ui.noticeBox)return false;
      hint.t=(hint.t||0)+dt;
      const value=tick(dt,hint);
      if(value!=null){result=value;return true;}return false;
    };
    G.world.ticks.push(fn);
    try{await S.until(()=>result!=null);return result;}
    finally{ink.close();const i=G.world.ticks.indexOf(fn);if(i>=0)G.world.ticks.splice(i,1);P.gameHint=null;S.free(false);}
  }
  const tile=(at,x,y,w,h,col)=>at(x,y,g=>{g.fillStyle=col;g.fillRect(-w/2,-h/2,w,h);});
  games.flame=async(S,easy)=>{
    const p=S.player;p.x=32;p.y=160;S.free(true);
    S.hint('按住 L 护火；看守回头时停步，走到走廊尽头。',12);
    return live(S,{type:'flame',flame:100,goal:608,wind:false,guard:false},(dt,h)=>{
      h.wind=h.t%7>3;h.guard=h.t%11>8;h.warn=h.t%7>2&&h.t%7<=3;
      const moving=G.input.isDown('left')||G.input.isDown('right');
      if((h.wind&&!G.input.isDown('guard'))||(h.guard&&moving))h.flame-=dt*(easy?8:22);
      else h.flame=Math.min(100,h.flame+dt*2);
      // 护着小火行走比自由跑动慢，风口与回头都需要观察。
      p.speed=G.input.isDown('guard')?12:24;
      if(h.flame<=0)return false;if(p.x>=h.goal)return true;
    },(at,t,g,h)=>{
      tile(at,p.x+10,p.y-20,4,8,h.wind?'#ffbd56':'#ffe899');
      for(const x of [150,310,470])tile(at,x,120,18,8,h.wind?'#accbdc':'#647483');
      G.f16.draw(g,'火焰 '+Math.ceil(h.flame)+(h.guard?'　停步':h.warn?'　风口预警':''),30,28,'#ffe599');
    }).finally(()=>{p.speed=G.KITS[p.cid].speed;});
  };
  games.questions=async(S,easy)=>{
    let trust=easy?3:2;
    const qs=[['火熄了，应该怎样？',['隐瞒经过','如实说明','把责任推开'],1],
      ['同伴陷入危险，先做什么？',['弄清危险再救人','独自离开','等待奖赏'],0],
      ['你要改变什么？',['让别人怕我','只要发财','让孩子远离毒品'],2]];
    for(let i=0;i<qs.length;i++){
      const [text,options,correct]=qs[i];await S.say('polpo',text,{pos:'top'});
      P.gameHint={type:'questions',round:i+1,trust,question:text};
      const picked=await G.ui.choice(options,'信任 '+trust,{limit:easy?18:10});
      if(picked!==correct)trust--;
      await S.say('polpo',picked===correct?'我记住你的回答了。做事时也要记得。':'你说得太轻巧了。下一题，想清楚再回答。',{pos:'top'});
      if(trust<=0)return false;
    }return true;
  };
  games.replay=async(S,easy)=>{
    for(let i=0;i<3;i++){
      P.gameHint={type:'replay',round:i+1};
      if(!await S.qte({type:'timing',label:'停在失踪的瞬间',zone:easy?[.36,.68]:[.46,.58],
        speed:.6+i*.12,tries:easy?4:2,limit:12}))return false;
      await S.say('abbacchio',['回放里纳兰迦一直站在甲板上。','栏杆始终高过浪花。','船身前进时，倒影始终慢了一拍。'][i],{pos:'top'});
      P.gameHint={type:'replayChoice',round:i+1};
      const answer=await G.ui.choice([
        ['他站在甲板上','他先跳进海里','他正朝船舷回头'],
        ['浪花没碰到栏杆','栏杆从未动过','浪花盖过栏杆'],
        ['倒影慢了一拍','倒影始终贴紧船身','船下映着另一层甲板'],
      ][i],null,{limit:easy?20:12});
      if(answer!==[1,2,1][i])return false;
    }return true;
  };
  games.chase=async(S,easy)=>{
    const p=S.player,obs=Array.from({length:12},(_,i)=>({x:135+i*30,y:i%2?150:170,w:12,h:6,dmg:easy?8:18}));
    P.gameHint={type:'runner',obstacles:obs};
    const ink=P.worldInk(at=>{for(const o of obs)tile(at,o.x,o.y,10,5,'#e7c796');});
    try{
      const ok=await S.runner({singleAttempt:true,speed:12,endX:320,rx:80,y:160,obstacles:obs,onTick(_dt,t,items){
        P.gameHint={type:'runner',t,camX:G.world.stage.camX,obstacles:items.filter(o=>!o.done).map(o=>({x:o.x,y:o.y}))};
        // 自动卷轴只推动镜头，玩家仍通过键盘追车和换道。
      }});return ok;
    }finally{ink.close();}
  };
  games.radar=async(S,easy)=>{
    S.free(false);
    return live(S,{type:'radar',x:160,y:152,targetX:210,targetY:158,hits:0,limit:easy?65:45},(dt,h)=>{
      const I=G.input;h.targetX=175+Math.sin(h.t*.7)*60;h.targetY=155+Math.sin(h.t*1.1)*14;
      h.x=G.clamp(h.x+((I.isDown('right')?1:0)-(I.isDown('left')?1:0))*80*dt,20,300);
      h.y=G.clamp(h.y+((I.isDown('down')?1:0)-(I.isDown('up')?1:0))*65*dt,140,176);
      if(I.hit('attack')&&h.t>=(h.nextShot||0)&&Math.hypot(h.x-h.targetX,h.y-h.targetY)<(easy?23:12)){
        I.consume('attack');h.hits++;h.nextShot=h.t+1.5;h.t+=.4;G.S.sfx('pop');
      }
      if(h.hits>=5)return true;if(h.t>h.limit)return false;
    },(at,t,g,h)=>{
      tile(at,h.targetX,h.targetY,4,4,'#baff9d');
      at(h.x,h.y,q=>{q.strokeStyle='#ffe599';q.strokeRect(-10,-8,20,16);});
      G.f16.draw(g,'雷达 '+h.hits+' / 5',30,28,'#baff9d');
    });
  };
  games.mirrors=async(S,easy)=>{
    const rounds=[['现实的门把在左边，哪面镜子不对？',['左镜：门把在右','中镜：门把在左','右镜：门把在右'],1],
      ['现实有两支蜡烛，哪面镜子不对？',['左镜：三支蜡烛','中镜：两支蜡烛','右镜：两支蜡烛'],0],
      ['现实的钥匙在桌上，哪面镜子不对？',['左镜：钥匙在桌上','中镜：钥匙在桌上','右镜：桌上没有钥匙'],2]];
    for(let i=0;i<3;i++){
      const [text,options,correct]=rounds[i];await S.narrate(text,{pos:'top'});
      P.gameHint={type:'mirrors',round:i+1};
      if(await G.ui.choice(options,null,{limit:easy?24:14})!==correct)return false;
    }return true;
  };
  P.runGame=async(S,scene)=>{
    const id=scene.id,type=scene.game;P.gameScene=id;let attempt=0;
    for(;;){
      S.mark(id+'_start');let ok;
      try{ok=await games[type](S,attempt>=2);}
      finally{P.gameHint=null;S.free(false);S.hint(null);}
      if(ok){P.gameResults[id]={attempts:attempt+1};P.gameScene=null;S.mark(id+'_win');return;}
      attempt++;S.mark(id+'_fail');
      const n=await G.ui.openMenu('再试一次',['重新挑战','返回标题'],{note:attempt>=2?'已放宽难度':'失败会从本段重来'});
      if(n===1){await G.goTitle();const e=new Error('已返回标题');e.name='RunCancelled';throw e;}
    }
  };
})();
