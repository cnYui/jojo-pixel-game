// 章节流程只按稳定场景 id 续玩，插入小游戏不会改变旧战斗编号。
'use strict';
(function(){
  const G=window.G,P=G.P5,episodes=G.P5_EPISODES;
  P.earlySceneIds={prologue:['map_pro','airin_pro','airout_pro'],ch1:['street_ch1','cafe_ch1','station_ch1','car_ch1','square_ch1','harbor_ch1']};
  P.checkpoint={
    read(){const s=G.store.get('p5-checkpoint',null);return s&&s.v===1&&(episodes[s.chapter]?.scenes.some(x=>x.id===s.scene)||P.earlySceneIds[s.chapter]?.includes(s.scene))?s:null;},
    save(chapter,scene,games){
      const state={v:1,chapter,scene};
      if(games&&Object.keys(games).length)state.games=games;
      G.store.set('p5-checkpoint',state);
    },
    clear(){G.store.set('p5-checkpoint',null);},
  };
  const hints={
    blacksabbath:'把它引进树右侧日照区；第二阶段到树干旁按 E 三次扩大日光。',
    zucchero:'起伏痕迹处按 J 挑出软机器；别让它在甲板下等太久。',
    sale:'射击半空定住的石子，借反弹击中工艺品。',
    formaggio:'被剃刀划中会缩小；追着雷达光点扫射，逼出鼠群里的小脚。',
    illuso:'到发光镜子前按 J 打碎镜面；I 放出毒雾，U 用毒雾护住自己。',
    prosciutto:'衰老满槽会减速掉血，靠近冰块按 E 降温。',
    pesci:'钓线穿过整条纵深，横向离开；被钩住时连按 J 挣线。',
    babyface:'绕开立方块；藏进物件时，攻击会移动的那个。',
    ghiaccio:'把加丘引到路边撞倒，趁通气孔暴露开火。',
    squalo:'冲突在水洼中换位，浮出水面时才可击中。',
    tiziano:'反话预警三秒后左右反转，认准准星与实际移动。',
    diavolo:'看残影落点，时间删除后立刻闪避；打到45%带特莉休脱身。',
  };
  const gauges={
    prosciutto:{label:'衰老',value:0,max:100,color:'#caafd5',meter:'age'},
    cioccolata:{label:'霉菌',value:0,max:100,color:'#a1c96b',meter:'mold'},
  };
  async function battle(S,config,id,trial){
    const lead=trial?.lead||config.lead||'giorno',kit=P.heroKit(lead,trial ? S.player.standId : config.heroStand);
    const boss=P.boss.make(config,id);let context;
    const fighter=S.player,stage=G.world.stage,oldMax=fighter.maxHp; fighter.maxHp=kit.hp;
    if(!trial&&config.heroStand==='requiem') G.store.set('p5-stand-arrow',true);
    if(!trial&&config.heroStand)S.player.setStand(config.heroStand);
    // 斯夸罗战靠水洼提示换位，下雨时把装饰用的深水洼收起来，免得看错
    if(config.enemy==='squalo')stage.state.wetNoPools=true;
    const ink=P.worldInk((at,t,g)=>{if(context&&G.world.fight===context)P.boss.draw(at,t,g,context);});
    try{
      const gauge=gauges[config.enemy];
      const hasPixel=G.pixelCutins?.entry(lead,'vs',{stand:kit.standId})||G.pixelCutins?.entry(config.enemy,'vs',{stand:config.stand});
      const vsPortrait=!trial&&(hasPixel||G.p5Portraits.has(lead,'vs')&&G.p5Portraits.has(config.enemy,'vs'))?config.enemy:null;
      const spec={id,arena:[12,G.world.stage.x1-4],lead,p5Boss:true,p5MaxHp:config.hp,checkpoint:true,music:'battle',after:'tension',gauge,vsPortrait,
        losable:true,coverage:false,energy:{start:config.heroStand==='requiem'?100:38},waves:[[boss]],
        kitOverride:{[lead]:{...kit,special:P.heroSpecial(lead,config.heroStand)}},
        onWave(S2,_wi,_actors,_attempt,c){
          context=c;Object.assign(c.player,{x:96,y:160,facing:1});
          P.boss.init(c,config);G.world.stage.p5Backdrop=(g,x,y)=>P.boss.drawRear(g,x,y,c);if(['prosciutto','ghiaccio','squalo','tiziano','diavolo','risotto','cioccolata','secco'].includes(config.enemy))S2.hint(null);else S2.hint(hints[config.enemy]||'观察预警，K 闪避；L 格挡；能量满按 U。',10);
          S2.mark(id+'_start');
        },
        onPhase(_S,_e,_phase,_attempt,c){return P.boss.phase(c);},
        tick(c,dt){P.boss.tick(c,dt);if(gauge)c.gauge.value=c.data[gauge.meter];},testHint:c=>P.boss.hint(c),
        endWhen:!trial&&id==='b_p5_ch7_4'?c=>c.boss?.hp<=c.boss.maxHp*.45:undefined,
      };
      await S.fight(trial ? trial.wrap(spec) : spec);
      G.combat.stopRush(S.player);S.recall(S.player);S.mark(id+'_win');await S.wait(.45);
    }finally{
      ink.close();fighter.dmgOut=1;stage.p5Backdrop=null;stage.state.wetNoPools=false;fighter.maxHp=oldMax;if(!trial&&config.heroStand&&fighter.cid===lead)fighter.setStand(G.KITS[lead].standId);
    }
  }
  P.campaignBattle = battle;
  P.campaignApparition = (S,scene,text) => {
    if (!scene?.apparition || scene.apparitionCue !== text) return false;
    // 同一场景重播台词也只生成一次；换场后由新场景重新接管。
    if (G.world.stage.find('campaign_apparition')) return false;
    const apparition=S.spawn('prop:'+scene.apparition,228,157,{id:'campaign_apparition'});
    if(scene.apparition==='notoriousbig')P.nonhumanAttacks.bigApparition(apparition,S.player);
    S.mark('p5_campaign_apparition');
    return true;
  };
  async function dialogue(S,cues,scene){for(const [who,text,expr]of cues||[]){
    P.campaignApparition(S,scene,text);
    if(who)await S.say(who,text,{pos:'top',expr:expr||'normal'});else await S.narrate(text,{pos:'top'});
  }}
  async function explore(S,scene,width){
    const evidence=scene.investigations||[[scene.explore,[scene.explore]]];
    const inspected=new Set();P.exploreHint={scene:scene.id,spots:[]};
    for(let i=0;i<evidence.length;i++){
      const [label,cues]=evidence[i],x=scene.clueXs?.[i]??(120+i*(width-200)/Math.max(1,evidence.length-1)),id=scene.id+'_clue'+i;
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
      const resume=P.resume?.chapter===key?P.resume:null;P.resume=null;
      const start=resume?Math.max(0,ep.scenes.findIndex(s=>s.id===resume.scene)):0;
      const gameScenes=ep.scenes.filter(s=>s.game),games={};
      // 续玩保留本轮挑战结果，独立重选章节从一次新挑战开始。
      for(const {id} of gameScenes){
        const result=resume?.games?.[id];
        if(Number.isSafeInteger(result?.attempts)&&result.attempts>0&&typeof result.won==='boolean')games[id]=result;
      }
      await S.chapterCard(key);
      for(const scene of ep.scenes.slice(start)){
        P.checkpoint.save(key,scene.id,games);
        const lead=scene.fight?.lead||scene.lead||'giorno',bg=scene.bg||ep.bg,width=G.D.bg[bg].w;
        S.party([lead],{leader:lead});await S.setStage(scene.id,{x:scene.explore?72:96,y:160,facing:1,music:'daily'});
        S.player.visible=true;S.mark(scene.id+'_scene');
        for(const [prop,x,y] of scene.props||[])S.spawn('prop:'+prop,x,y,{id:scene.id+'_'+prop});
        if(scene.apparition&&!scene.apparitionCue){S.spawn('prop:'+scene.apparition,228,157,{id:'campaign_apparition'});S.mark('p5_campaign_apparition');}
        if(scene.eyeBeat)await S.eyeStrip(scene.eyeBeat,{dur:.42});
        await dialogue(S,scene.say,scene);
        if(scene.explore)await explore(S,scene,width);
        if(scene.game&&!games[scene.id]?.won)await P.runGame(S,scene,{
          failed:games[scene.id]?.attempts||0,
          record(attempts,won){
            games[scene.id]={attempts,won};
            P.checkpoint.save(key,scene.id,games);
          },
        });
        if(scene.fight)await battle(S,scene.fight,scene.fight.id);
        await dialogue(S,scene.after,scene);
      }
      if(gameScenes.length&&gameScenes.every(({id})=>games[id]?.won&&games[id].attempts===1))G.ach.gamesDone(key);
      P.checkpoint.clear();S.mark('p5_'+key+'_clear');
      if(key!=='final')await S.tbc();
      else await G.ui.notice({title:'黄金之风　终',text:'感谢游玩。'});
    };
  }
})();
