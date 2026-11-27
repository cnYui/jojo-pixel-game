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
    result.games=scenes.filter(s=>s.game).map(s=>s.id).sort().join(',')==='ch2_g1,ch2_g2,ch3_g1,ch3_g2,ch4_g1,ch4_g2';
    result.heroes=P.heroRows.every(([id,hp])=>G.KITS[id].hp===hp&&G.KITS[id].combo.every(m=>G.MOVES[m]))&&
      new Set(P.heroRows.map(([id])=>G.KITS[id].combo[0])).size===7&&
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
        hazard:G.combat.hazard,shoot:G.combat.shoot};
      W.fight=c;B.init(c,cfg);return c;
    };
    let c=setup('blacksabbath','b_p5_ch2_2');
    p.x=80;p.y=160;p.hp=130;
    c.boss.x=100;const a=c.boss.hp;G.combat.hit(p,c.boss,{dmg:40});const shade=a-c.boss.hp;
    c.boss.x=240;const b=c.boss.hp;G.combat.hit(p,c.boss,{dmg:40});result.sun=shade===6&&b-c.boss.hp===40;
    c.boss.phaseI=1;p.x=110;
    for(let n=0;n<3;n++){G.input.hits.ok=true;B.tick(c,0);}
    result.tree=c.data.tree===3&&c.data.sunW===230;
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
    B.tick(c,0);result.fixed=c.data.fixedReflections===1&&hp2-c.boss.hp===30;
    W.fight=null;G.input.hits={};W.hazards=[];W.shots=[];
    const choice=G.ui.choice(['左','右'],null,{limit:.1});G.ui.updateChoice(.2);
    result.deadline=await choice===-1;
    const oldGame=P.games.radar,oldMenu=G.ui.openMenu,seen=[];
    P.games.radar=async(_S,easy)=>{seen.push(easy);return seen.length===3;};
    G.ui.openMenu=async()=>0;
    try{await P.runGame(S,{id:'test_retry',game:'radar'});}
    finally{P.games.radar=oldGame;G.ui.openMenu=oldMenu;}
    result.relax=JSON.stringify(seen)==='[false,false,true]'&&P.gameResults.test_retry.attempts===3;
    P.checkpoint.save('ch3','ch3_g2');result.saved=P.checkpoint.read()?.scene==='ch3_g2';
    return result;
  });
  for(const [name,key]of [['稳定场景与旧战斗编号','ids'],['六个小游戏登记','games'],['七套独立主角招式','heroes'],['跑酷循环背景','wrap'],['树荫减伤与日照全伤','sun'],['三次调查扩大日照','tree'],['同时最多两处预警','cap'],['缩小速度与阶段复原回血','shrink'],['实际弹体反弹定格物','fixed'],['场景检查点保存','saved']])check(name,values[key],values);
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
  check('file 协议可启动',await page.evaluate(()=>G.booted&&G.dbg.missingImg.size===0));
};
