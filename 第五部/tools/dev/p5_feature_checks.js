// 在正式页面验证机制和存档，白盒断言与只读键盘机器人分开，避免验收脚本改变游玩结果。
'use strict';
const {pathToFileURL}=require('node:url');
const path=require('node:path');
module.exports=async function(page,base,check){
  const entry='/'+['第五部','游戏','index.html'].map(encodeURIComponent).join('/');
  await page.goto(base+entry+'?autotest=1');
  await page.waitForFunction(()=>window.G?.booted);
  const values=await page.evaluate(async()=>{
    G.dbg.hold=true;
    const P=G.P5,B=P.boss,W=G.world,S=G.S,result={};
    const scenes=Object.values(G.P5_EPISODES).flatMap(ep=>ep.scenes);
    result.ids=scenes.every(s=>s.id)&&new Set(scenes.map(s=>s.id)).size===scenes.length&&
      scenes.filter(s=>s.fight).every(s=>B.table[s.fight.id]&&s.fight.id==='b_p5_'+s.id);
    result.games=scenes.filter(s=>s.game).map(s=>s.id).sort().join(',')==='ch2_g1,ch2_g2,ch3_g1,ch3_g2,ch4_g1,ch4_g2,ch5_g1,ch5_g2,ch6_g1,ch6_g2,ch7_g1,ch7_g2,ch8_g1,ch8_g2,final_g1,final_g2,final_g3'&&scenes.filter(s=>s.game).every(s=>typeof P.games[s.game]==='function');
    result.heroes=P.heroRows.every(([id,hp])=>G.KITS[id].hp===hp&&G.KITS[id].combo.every(m=>G.MOVES[m]))&&
      new Set(P.heroRows.map(([id])=>G.KITS[id].combo[0])).size===9&&
      Object.keys(P.roster).filter(id=>id!=='requiem').length===7&&
      ['mista','narancia'].every(id=>G.KITS[id].combo.every(m=>G.MOVES[m].melee===false&&G.MOVES[m].shot));
    result.wrap=['p5_capri_road','p5_frozen_road','p5_rome_roofs'].every(k=>G.D.bg[k].layers[0].type==='wrap');
    S.party(['giorno'],{leader:'giorno'});await S.setStage('ch2_2',{fade:false});
    const p=S.player;
    const setup=(enemy,id)=>{
      W.hazards=[];W.shots=[];W.stage.actors=W.stage.actors.filter(a=>a.team!=='enemy');
      const cfg={enemy,stand:enemy,lead:'giorno',name:enemy};
      const spec=B.make(cfg,id),e=new G.Actor(enemy,260,160,{kit:spec.kit,team:'enemy',hp:spec.hp});
      Object.assign(e,{boss:true,phaseI:0,dmgMul:spec.dmgMul,armor:true});W.stage.actors.push(e);
      const listeners={};const c={id,boss:e,player:p,t:0,data:{},spec:{p5Boss:true,arena:[12,476],kitOverride:{},dmgScale:1},
        on(k,fn){(listeners[k]||=[]).push(fn);},emit(k,o){for(const fn of listeners[k]||[])fn(o);},
        hazard:G.combat.hazard,shoot:G.combat.shoot,fail(text){this.failed=text;}};
      W.fight=c;B.init(c,cfg);return c;
    };
    let c=setup('blacksabbath','b_p5_ch2_2');
    p.x=80;p.y=160;p.hp=130;
    c.boss.x=100;const a=c.boss.hp;G.combat.hit(p,c.boss,{dmg:40});const shade=a-c.boss.hp;
    c.boss.x=360;const b=c.boss.hp;G.combat.hit(p,c.boss,{dmg:40});result.sun=shade===5&&b-c.boss.hp===34;
    c.boss.phaseI=1;p.x=261;
    for(let n=0;n<3;n++){G.input.hits.ok=true;B.tick(c,0);}
    result.tree=c.data.tree===3&&c.data.sunW===265;
    result.moves={};
    for(const name of ['jab','dash','sweep','zones','rain','shot','grab','blink']){
      W.hazards=[];c.data.queue=[];result.moves[name]=B.cast(c,name)&&c.data.move===name;
    }
    W.hazards=[];B.cast(c,'jab');B.cast(c,'sweep');B.cast(c,'grab');
    c.boss._counter=true;W.combat=true;G.combat.updateEnemy(c.boss,.02);
    result.cap=B.liveWarnings()===2&&!c.boss.tele;W.combat=false;
    W.hazards=[];c.data.bombs=Array.from({length:3},()=>({at:0,x:200,y:160}));
    for(let i=0;i<3;i++)B.tick(c,0);
    result.bombCap=B.liveWarnings()===2&&c.data.bombs.length===1;
    W.hazards=[];B.tick(c,0);result.bombCap=result.bombCap&&c.data.bombs.length===0;
    result.reveal={};
    for(const [enemy,id]of [['zucchero','b_p5_ch3_2'],['formaggio','b_p5_ch4_1'],['illuso','b_p5_ch4_3']]){
      G.input.hits.attack=false;c=setup(enemy,id);c.data.nextMechanism=0;B.tick(c,0);
      const hidden=c.boss.untargetable;
      p.x=c.data.targetX;p.y=c.data.targetY;G.input.hits.attack=true;B.tick(c,0);
      result.reveal[enemy]=hidden&&!c.boss.untargetable&&c.data.reveals===1;
    }
    c=setup('formaggio','b_p5_ch4_1');p.hp=100;p.invuln=0;p.iframe=0;
    G.combat.hit(c.boss,p,{dmg:8,guard:'none',tag:'p5_razor'});
    const shrunk=p.scale<c.data.baseScale&&p.speed<c.data.baseSpeed;
    const hp=p.hp;B.phase(c);result.shrink=shrunk&&p.scale===c.data.baseScale&&p.speed===c.data.baseSpeed&&p.hp===Math.min(p.maxHp,hp+Math.round(p.maxHp*.25));
    c=setup('sale','b_p5_ch3_3');const hp2=c.boss.hp;
    c.data.stones=[{x:160,y:160,at:99}];W.shots=[{side:'player',x:160,y:160,dead:false}];
    B.tick(c,0);result.fixed=c.data.fixedReflections===1&&hp2-c.boss.hp===26;
    result.late={};
    G.input.hits={};c=setup('prosciutto','b_p5_ch5_2');c.data.age=99;c.t=1;p.hp=100;p.invuln=0;
    B.tick(c,1);const slowed=p.speed===c.data.baseSpeed*.5;
    p.x=140;G.input.hits.ok=true;B.tick(c,0);G.input.hits={};B.tick(c,0);
    result.late.ice=slowed&&c.data.age===35&&p.speed===c.data.baseSpeed&&c.data.ice[0].ready===15;
    c=setup('pesci','b_p5_ch5_3');c.boss.phaseI=1;c.t=5;p.x=200;B.tick(c,0);
    const bent=c.data.hookQueue.length===1;c.t=6.3;B.tick(c,0);
    result.late.hook=bent&&c.data.hookQueue.length===0&&B.liveWarnings()<=2;
    c=setup('babyface','b_p5_ch6_2');c.t=5;B.tick(c,0);const floor=c.data.cubes.length===1&&W.hazards.some(h=>h.dur===5);
    c.boss.phaseI=1;c.t=13;B.tick(c,0);const disguised=c.boss.untargetable;
    p.x=c.data.objects[(c.data.real+1)%3];p.y=160;p.hp=100;p.invuln=0;p.iframe=0;G.input.hits.attack=true;B.tick(c,0);
    const wrong=p.hp<100;p.x=c.data.targetX;B.tick(c,0);G.input.hits={};
    result.late.cubes=floor&&disguised&&wrong&&!c.boss.untargetable;
    c=setup('ghiaccio','b_p5_ch6_3');p.x=30;p.y=160;c.t=5;B.tick(c,0);
    const windup=!!c.data.skate;c.data.dash={at:6.3,x:200,y:160};c.t=6.1;B.tick(c,0);
    result.late.vent=windup&&c.data.vents===1&&c.boss.dmgMul(c.boss,p)===1.5;const ventX=c.boss.x;c.t=6.5;B.tick(c,0);result.late.ventStable=c.boss.x===ventX&&!c.data.dash;
    c.boss.phaseI=2;W.shots=[{side:'enemy',x:15,y:160,vx:-120,vy:0,life:1,dead:false}];B.tick(c,0);
    result.late.ricochet=W.shots[0].vx===120&&W.shots[0].p5Bounced;
    c=setup('squalo','b_p5_ch7_2');c.t=1;B.tick(c,0);const submerged=c.boss.untargetable;
    c.t=3;B.tick(c,0);const surfaced=!c.boss.untargetable;c.t=11;B.tick(c,0);
    result.late.water=submerged&&surfaced&&c.boss.untargetable&&c.data.waterIndex===1&&c.boss.x===300;
    c=setup('tiziano','b_p5_ch7_3');c.t=7;p.controlReverseUntil=0;B.tick(c,0);
    const warning=c.data.reverseAt===10&&p.controlReverseUntil===0;c.t=10;B.tick(c,0);
    result.late.reverse=warning&&p.controlReverseUntil>G.clk.world;
    c=setup('diavolo','b_p5_ch7_4');c.t=5;B.tick(c,0);const ghost=c.data.erasing;p.x=100;c.t=6.3;B.tick(c,0);
    result.late.erase=ghost&&p.x===ghost.px&&c.boss.x===ghost.ex&&W.hazards.some(h=>h.warn===.6&&h.phase==='warn');
    c=setup('diavolo','b_p5_final_5');B.init(c,{enemy:'diavolo',heroStand:'requiem'});result.requiemOutput=p.dmgOut===P.output.requiem;
    result.endgame={};
    G.input.hits={};c=setup('risotto','b_p5_ch8_2');c.t=5;B.tick(c,0);
    const iron=c.boss.untargetable&&c.data.forecast&&W.hazards.some(h=>h.warn===1.2);
    c.t=8.1;B.tick(c,0);result.endgame.iron=iron&&!c.boss.untargetable&&c.boss.dmgMul(c.boss,p)>1&&c.data.exposedUntil>c.t;
    const oldMash=S.mash;let blade;
    S.mash=async o=>{blade=o;return true;};c.t=10;B.tick(c,0);await Promise.resolve();S.mash=oldMash;
    result.endgame.blade=blade?.need===10&&!c.data.grab;
    c=setup('cioccolata','b_p5_final_1');p.y=160;c.data.lastY=145;B.tick(c,.1);const mold=c.data.mold;
    B.tick(c,1);result.endgame.mold=mold>40&&c.data.mold<mold;
    c=setup('secco','b_p5_final_2');c.boss.setStand('oasis');c.boss.stand.summon({sfx:false});
    p.x=200;c.t=5;B.tick(c,0);const dive=c.boss.untargetable;
    const stand=c.boss.stand,atlasDraw=stand.atlas.draw;let drawn=0;
    stand.atlas.draw=()=>{drawn++;};stand.act('punch',{sfx:false});
    const canvas=document.createElement('canvas').getContext('2d');stand.draw(canvas,0,0);const hiddenDraw=drawn===0;
    G.input.down.right=true;c.t=5.5;B.tick(c,.5);const tracked=c.data.noiseX===p.x&&c.boss.untargetable;
    G.input.down.right=false;c.t=6.6;B.tick(c,1.1);
    result.endgame.sound=dive&&tracked&&!c.boss.untargetable&&c.data.exposedUntil>c.t;
    stand.draw(canvas,0,0);result.endgame.standHidden=hiddenDraw&&drawn>0;stand.atlas.draw=atlasDraw;
    c=setup('diavolo','b_p5_final_5');c.boss.phaseI=1;c.t=4;B.tick(c,0);const redWarn=c.data.counterWarn;
    c.t=5.1;B.tick(c,0);p.invuln=0;p.iframe=0;const redHp=c.boss.hp;
    G.combat.hit(p,c.boss,{dmg:40,guard:'none'});
    const punished=c.boss.hp===redHp&&W.hazards.some(h=>h.warn===.65);
    c.t=7;G.combat.hit(p,c.boss,{dmg:40,guard:'none'});
    result.endgame.counter=redWarn>4&&punished&&c.boss.hp<redHp;
    c=setup('diavolo','b_p5_final_5');c.t=5;B.tick(c,0);const finalGhost=c.data.erasing;c.t=6.3;B.tick(c,0);
    result.endgame.erase=!!finalGhost&&p.x===finalGhost.px;
    result.endgame.reset=true;
    for(const [enemy,id]of [['risotto','b_p5_ch8_2'],['cioccolata','b_p5_final_1'],['secco','b_p5_final_2'],['diavolo','b_p5_final_5']]){
      c=setup(enemy,id);c.boss.phaseI=1;Object.assign(c.data,{hidden:true,mold:99,grab:true,erasing:{},dash:{},counterUntil:100});
      c.boss.untargetable=true;p.controlReverseUntil=100;W.hazards=[{phase:'warn'}];W.shots=[{}];await B.phase(c);
      result.endgame.reset&&=!c.data.hidden&&!c.data.mold&&!c.data.grab&&!c.data.erasing&&!c.data.dash&&!c.data.counterUntil&&!c.boss.untargetable&&!p.controlReverseUntil&&!W.hazards.length&&!W.shots.length;
    }
    const oldClash=S.clash;let clashes=0;
    S.clash=async()=>++clashes>1;
    try{
      c=setup('diavolo','b_p5_final_5');c.boss.phaseI=2;await B.phase(c);const failed=!!c.failed&&!c.boss.p5ClashWon;
      B.init(c,{enemy:'diavolo',heroStand:'requiem'});const resumed=c.data.clashNeeded;await P.finalClash(c);
      B.init(c,{enemy:'diavolo',heroStand:'requiem'});await B.phase(c);
      result.endgame.clash=failed&&resumed&&c.boss.p5ClashWon&&!c.data.clashNeeded&&clashes===2;
    }finally{S.clash=oldClash;}
    result.endgame.mirror=B.tunedIntervals.b_p5_ch4_3[0]===8&&scenes.find(s=>s.id==='ch4_3').fight.intervals[0]===8;
    result.endgame.backdrops=['ch8_2','final_1','final_2','final_5'].every((id,i)=>{
      const s=scenes.find(s=>s.id===id),ep=id.startsWith('ch8')?G.P5_EPISODES.ch8:G.P5_EPISODES.final;
      return (s.bg||ep.bg)===['p5_sardinia_slope','p5_rome_roofs','p5_rome_street','p5_colosseum_inner'][i];
    });
    result.endgame.explore=['ch8','final'].every(k=>G.P5_EPISODES[k].scenes.some(s=>s.investigations?.length===3&&s.clueXs.length===3&&s.teamTalk.length>=2));
    p.controlReverseUntil=0;p.dmgOut=1;
    result.hpCap=Object.values(B.table).every(row=>row[0]>=500&&row[0]<=1800)&&B.table.b_p5_final_5[0]===1800&&scenes.every(s=>!s.fight||s.fight.hp===B.table[s.fight.id][0]);
    result.hpProgression=Object.values(B.table).every((row,i,rows)=>i===0||row[0]>=rows[i-1][0]);
    result.dialogueGrowth=Object.entries({ch5_2:[3,2],ch5_3:[2,4],ch6_2:[2,4],ch6_3:[3,4],ch7_2:[2,1],ch7_3:[3,1],ch7_4:[6,5]}).every(([id,base])=>{const scene=scenes.find(s=>s.id===id);return scene.say.length-base[0]>=3&&scene.after.length-base[1]>=3;});
    result.lateExplore=['ch5','ch6','ch7'].every(k=>G.P5_EPISODES[k].scenes.some(s=>s.explore&&s.investigations.length===3&&s.clueXs.length===3&&s.teamTalk.length>=2));
    W.fight=null;G.input.hits={};W.hazards=[];W.shots=[];
    const choice=G.ui.choice(['左','右'],null,{limit:.1});G.ui.updateChoice(.2);
    result.deadline=await choice===-1;
    const oldGame=P.games.radar,oldMenu=G.ui.openMenu,seen=[];
    P.games.radar=async(_S,easy)=>{_S.spawn('police',180,160,{id:'retry_game_npc'});seen.push(easy);return seen.length===3;};
    G.ui.openMenu=async()=>0;
    try{await P.runGame(S,{id:'test_retry',game:'radar'});}
    finally{P.games.radar=oldGame;G.ui.openMenu=oldMenu;}
    result.relax=JSON.stringify(seen)==='[false,false,true]'&&P.gameResults.test_retry.attempts===3&&!W.stage.actors.some(a=>a.id==='retry_game_npc');
    P.checkpoint.save('ch3','ch3_g2');result.saved=P.checkpoint.read()?.scene==='ch3_g2';
    // 落弹途中让目标跨过整个场地，固定落点的旧实现会在这里打空。
    const pilot={x:34,y:155,stand:{x:29}},target={x:250,y:152};
    const flight={t:0,player:pilot,boss:target};
    const effect={marks:[],craters:[],impacts:0},drops=new Set(),landings=[];
    let overhead=true;
    P.launchRaid(flight,effect);
    for(let i=0;i<900&&effect.raid;i++){
      flight.t+=1/60;
      P.flyRaid(flight,effect,1/60,(x,y)=>landings.push(x===target.x&&y===target.y));
      for(const bomb of effect.raid?.bombs||[]){
        if(!drops.has(bomb)){
          drops.add(bomb);
          overhead=overhead&&Math.abs(bomb.x-target.x)<2&&Math.abs(bomb.y-target.y)<2&&bomb.z>53;
        }
        if(!bomb.shifted&&bomb.z<41){
          bomb.shifted=true;
          target.x=target.x>150?24:291;target.y=target.y>145?131:160;
        }
      }
    }
    result.trackingBombs=overhead&&drops.size===6&&landings.length===6&&landings.every(Boolean)&&
      effect.craters.length===6&&effect.raid===null&&pilot.stand.renderHidden===false;
    return result;
  });
  for(const [name,key]of [['稳定场景与旧战斗编号','ids'],['十七个小游戏登记','games'],['七人小队与剧情专属形态招式','heroes'],['移动目标头顶投弹、换位追踪、六次留坑与返航','trackingBombs'],['跑酷循环背景','wrap'],['树荫减伤与日照全伤','sun'],['三次调查扩大日照','tree'],['同时最多两处预警','cap'],['缩小速度与阶段复原回血','shrink'],['实际弹体反弹定格物','fixed'],['场景检查点保存','saved']])check(name,values[key],values);
  for(const [key,label]of Object.entries({iron:'里苏特预见一秒二与飞机现身',blade:'刀片实际挣脱入口',mold:'下坡霉菌增加与停步消退',sound:'塞可移动索敌与静止露头',standHidden:'潜地时残留召唤不可泄露位置且露头恢复绘制',counter:'红光预警反击与熄灭破绽',erase:'终战复用时间删除',reset:'四战阶段重置机关和副作用',clash:'觉醒失败续战重做且胜后不重复',mirror:'镜中人备用间隔与实际覆盖一致',backdrops:'四张晚期背景实际用于对应战斗',explore:'第8终章三处调查与队友对话'}))check(label,values.endgame[key],values.endgame);
  for(const [key,label] of Object.entries({ice:'衰老减速和实际拾冰降温',hook:'钓线两段预警和上限',cubes:'地砖持续危险区和物件真假判定',vent:'撞边后通气孔三秒增伤',ventStable:'通气孔窗口不会被残留冲刺带离',ricochet:'冰面实际弹体反射',water:'冲突潜水免伤与换水洼',reverse:'反话三秒预警后反转',erase:'时间删除残影与延迟落招'}))check(label,values.late[key],values.late);
  check('第5至7章每战前后各补至少三句',values.dialogueGrowth);
  check('Boss血量随章节递增',values.hpProgression);
  check('镇魂曲形态使用觉醒输出系数',values.requiemOutput);
  check('所有Boss血量500至1800且终战最高',values.hpCap);
  check('第5至7章三处定位调查与队友对话',values.lateExplore);
  check('八种招式均能发招',Object.values(values.moves).every(Boolean),values.moves);
  check('三类隐藏机关可被键盘攻击逼出',Object.values(values.reveal).every(Boolean),values.reveal);
  check('三枚投弹排队遵守预警上限',values.bombCap);
  check('限时问答超时扣分',values.deadline);
  check('小游戏重试两次后放宽',values.relax);
  await page.reload();await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
  check('标题显示继续游戏',await page.evaluate(()=>G.ui.menu.options.includes('继续游戏')));
  await page.keyboard.press('Enter');
  await page.waitForFunction(()=>G.world.stage?.id==='ch3_g2',{},{timeout:15000});
  check('继续到稳定场景',await page.evaluate(()=>G.world.stage.id==='ch3_g2'));
  await page.goto(pathToFileURL(path.resolve(__dirname,'../../游戏/index.html')).href+'?autotest=1');
  await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
  const fileState = await page.evaluate(() => ({ booted: G.booted, missingImg: [...G.dbg.missingImg], errors: G.dbg.events.filter(e => /error|api_missing/.test(e.type)) }));
  // 缺图按待补美术记录，不能把正常启动和素材是否齐全合成一个结论。
  check('file 协议可启动', fileState.booted && !fileState.errors.length, fileState);
  for(const [scene,kind]of [['ch6_g2','memory'],['ch5_2','battle'],['ch8_g1','phone'],['final_g2','lightInspect'],['final_5','battle']]){
    await page.goto(base+entry+'?autotest=1');await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
    // 固定检查点仅作续玩夹具；进入、推进对白和退出都通过键盘。
    await page.evaluate(scene=>G.P5.checkpoint.save(scene.split('_')[0],scene),scene);
    await page.reload();await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2&&G.ui.menu.options[G.ui.menu.idx]==='继续游戏');
    await page.keyboard.press('Enter');
    const deadline=Date.now()+20000;
    let started=false,last;
    // 篇章卡、对白和新版 VS 卡串行播放；不把它们共用五秒盲按预算。
    while(Date.now()<deadline){
      last=await page.evaluate(({scene,kind})=>{
        const stage=G.world.stage?.id,fight=G.world.fight,combat=G.world.combat,game=G.P5.gameHint?.type;
        const prompt=!!(G.ui.dlg||G.ui.narr||G.ui.noticeBox);
        const ready=stage===scene&&(kind==='battle'?combat&&fight?.id==='b_p5_'+scene&&!!fight.boss&&!G.world.cine:game===(kind==='memory'?'restore':kind));
        return {ready,stage,fight:fight?.id,game,prompt,vs:G.uifx.vsCur?.phase,clock:G.clk.ui};
      },{scene,kind});
      if(last.ready){started=true;break;}
      if(last.prompt)await page.keyboard.press('Enter');
      await page.waitForTimeout(50);
    }
    check(scene+' 续玩进入可操作段',started,last);
    await page.keyboard.press('Escape');
    await page.waitForFunction(()=>G.ui.menu?.options.includes('返回标题')&&G.ui.menu.t>.2);
    await page.keyboard.press('ArrowUp');await page.waitForFunction(()=>G.ui.menu?.options[G.ui.menu.idx]==='返回标题');
    await page.keyboard.press('Enter');await page.waitForFunction(()=>G.scene?.name==='title'&&G.ui.menu?.t>.2);
    check(scene+' 中途返回标题清理',await page.evaluate(()=>G.world.stage===null&&G.P5.layers.length===0&&!G.dbg.events.some(e=>/error/.test(e.type))));
  }
};
