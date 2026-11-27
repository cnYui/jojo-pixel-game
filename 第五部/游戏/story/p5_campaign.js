// 章节流程只按稳定场景 id 续玩，插入小游戏不会改变旧战斗编号。
'use strict';
(function(){
  const G=window.G,P=G.P5,episodes=G.P5_EPISODES;
  P.earlySceneIds={prologue:['map_pro','airin_pro','airout_pro'],ch1:['street_ch1','cafe_ch1','station_ch1','car_ch1','square_ch1','harbor_ch1']};
  P.checkpoint={
    read(){const s=G.store.get('p5-checkpoint',null);return s&&s.v===1&&(episodes[s.chapter]?.scenes.some(x=>x.id===s.scene)||P.earlySceneIds[s.chapter]?.includes(s.scene))?s:null;},
    save(chapter,scene){G.store.set('p5-checkpoint',{v:1,chapter,scene});},
    clear(){G.store.set('p5-checkpoint',null);},
  };
  const hints={
    blacksabbath:'把它引进树右侧日照区；第二阶段到树干旁按 E 三次扩大日光。',
    zucchero:'起伏痕迹处按 J 挑出软机器；别让它在甲板下等太久。',
    sale:'射击半空定住的石子，借反弹击中工艺品。',
    formaggio:'被剃刀划中会缩小；追着雷达光点扫射，逼出鼠群里的小脚。',
    illuso:'到发光镜子前按 J 打碎镜面；紫烟区域也会伤到自己。',
  };
  async function battle(S,config,id){
    const lead=config.lead||'giorno',kit=P.heroKit(lead,config.heroStand);
    const boss=P.boss.make(config,id);let context;
    const oldMax=S.player.maxHp; S.player.maxHp=kit.hp;
    if(config.heroStand)S.player.setStand(config.heroStand);
    const ink=P.worldInk((at,t,g)=>{if(context&&G.world.fight===context)P.boss.draw(at,t,g,context);});
    try{
      await S.fight({id,arena:[12,G.world.stage.x1-4],lead,p5Boss:true,checkpoint:true,music:'battle',after:'tension',
        losable:true,coverage:false,energy:{start:config.heroStand==='requiem'?100:38},waves:[[boss]],
        kitOverride:{[lead]:{...kit,special:P.heroSpecial(lead,config.heroStand)}},
        onWave(S2,_wi,_actors,_attempt,c){
          context=c;Object.assign(c.player,{x:96,y:160,facing:1});
          P.boss.init(c,config);G.world.stage.p5Backdrop=(g,x,y)=>P.boss.drawRear(g,x,y,c);S2.hint(hints[config.enemy]||'观察预警，K 闪避；L 格挡；能量满按 U。',10);
          S2.mark(id+'_start');
        },
        onPhase(_S,_e,_phase,_attempt,c){P.boss.phase(c);},
        tick:P.boss.tick,testHint:P.boss.hint,
        endWhen:id==='b_p5_ch7_4'?c=>c.boss?.hp<=c.boss.maxHp*.45:undefined,
      });
      G.combat.stopRush(S.player);S.recall(S.player);S.mark(id+'_win');await S.wait(.45);
    }finally{
      ink.close();S.player.dmgOut=1;G.world.stage.p5Backdrop=null;S.player.maxHp=oldMax;if(config.heroStand&&S.player?.cid===lead)S.player.setStand(G.KITS[lead].standId);
    }
  }
  async function dialogue(S,cues){for(const [who,text,expr]of cues||[]){
    if(who)await S.say(who,text,{pos:'top',expr:expr||'normal'});else await S.narrate(text,{pos:'top'});
  }}
  async function explore(S,scene,width){
    const evidence=scene.investigations||[[scene.explore,[scene.explore]]];
    const inspected=new Set();P.exploreHint={scene:scene.id,spots:[]};
    for(let i=0;i<evidence.length;i++){
      const [label,cues]=evidence[i],x=120+i*(width-200)/Math.max(1,evidence.length-1),id=scene.id+'_clue'+i;
      P.exploreHint.spots.push({x,id});
      G.world.stage.hotspots.push({id,label,x,y:160,r:24,use:async S2=>{
        for(const line of cues)await S2.narrate(line,{pos:'top'});
        inspected.add(id);G.ach.investigate(id);S2.mark(id+'_inspect');
      }});
    }
    const goal=G.TPL.goal(S,{x:width-30,y:160,delay:4,label:'继续',text:'向右继续',done:()=>S.player.x>=width-31});
    S.mark('p5_campaign_explore');S.hint('E 调查沿途线索，向右走到出口。',8);S.free(true);
    try{await S.until(()=>!S.busy&&(S.player.x>=width-31||inspected.size===evidence.length));}
    finally{S.free(false);goal.stop();S.hint(null);P.exploreHint=null;}
    await dialogue(S,scene.teamTalk);
  }
  for(const [key,ep]of Object.entries(episodes)){
    const ids=new Set();
    for(const scene of ep.scenes){
      if(!scene.id||ids.has(scene.id))throw new Error('场景 id 缺失或重复：'+key);ids.add(scene.id);
      const bg=scene.bg||ep.bg;if(!G.D.bg[bg])throw new Error('缺少背景：'+bg);
      G.STAGES[scene.id]=G.p5Stage.base(scene.id,bg,G.D.bg[bg].w,{music:'tension'});
    }
    G.STORY[key]=async S=>{
      const resume=P.resume?.chapter===key?P.resume.scene:null;P.resume=null;
      const start=resume?Math.max(0,ep.scenes.findIndex(s=>s.id===resume)):0;await S.chapterCard(key);
      for(const scene of ep.scenes.slice(start)){
        P.checkpoint.save(key,scene.id);
        const lead=scene.fight?.lead||scene.lead||'giorno',bg=scene.bg||ep.bg,width=G.D.bg[bg].w;
        S.party([lead],{leader:lead});await S.setStage(scene.id,{x:scene.explore?72:96,y:160,facing:1,music:'daily'});
        S.player.visible=true;S.mark(scene.id+'_scene');
        if(scene.apparition){S.spawn('prop:'+scene.apparition,228,157,{id:'campaign_apparition'});S.mark('p5_campaign_apparition');}
        await dialogue(S,scene.say);
        if(scene.explore)await explore(S,scene,width);
        if(scene.game)await P.runGame(S,scene);
        if(scene.fight)await battle(S,scene.fight,scene.fight.id);
        await dialogue(S,scene.after);
      }
      if(ep.scenes.filter(s=>s.game).length&&ep.scenes.filter(s=>s.game).every(s=>P.gameResults[s.id]?.attempts===1))G.ach.gamesDone(key);
      P.checkpoint.clear();S.mark('p5_'+key+'_clear');
      if(key!=='final')await S.tbc();
      else await G.ui.notice({title:'黄金之风　终',text:'感谢游玩。'});
    };
  }
})();
