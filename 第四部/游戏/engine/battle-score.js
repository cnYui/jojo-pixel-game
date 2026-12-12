// 各部离线包只带本作会用到的曲子。角色曲按需加载，不能在启动时把整张合辑解码到手机内存。
'use strict';
(() => {
  const G = window.G;
  const part = Number(document.currentScript.dataset.part);
  const lead = {1:'jonathan',2:'joseph',7:'johnny',3:'jotaro',4:'josuke',5:'giorno',6:'jolyne'}[part];
  const jojos = new Set(['jonathan','johnny','jotaro','joseph','josuke','giorno','jolyne']);
  const aliases = {
    young_joseph:'joseph', jotaro4:'jotaro', joseph_old:'joseph', ph8_joseph:'joseph', fin_okuyasu:'okuyasu',
    ph8_rohan:'rohan', ph11_rohan:'rohan', ph11_hayato:'hayato',
    mikitaka_tmp:'mikitaka', yuya_tmp:'yuya',
  };
  const ids = {
    1: ['jonathan'], 2: ['joseph'], 7: ['johnny'],
    3: ['jotaro','joseph','kakyoin','avdol','polnareff','iggy'],
    4: ['josuke','jotaro','joseph','koichi','rohan','okuyasu','hayato','yuya','mikitaka'],
    5: ['giorno','bucciarati','abbacchio','mista','narancia','fugo','trish','koichi','jotaro'],
    6: ['jolyne','ermes','ff','weather','anasui','emporio','jotaro']
  }[part];
  const themes = Object.create(null);
  // 本地打包器只把已存在的曲目写入入口。公开版没有清单，沿用关卡原配乐。
  const enabled=new Set((new URLSearchParams(location.search).get('themes')||'').split(','));
  for (const id of [...ids,'continued']) {
    if(!enabled.has(id))continue;
    const ending=id==='continued';
    themes['theme_'+id]={file:'data/themes/'+id+'.js',stream:!ending,loop:!ending};
  }

  // 本部主角 > 其他 JOJO > 操作角色 > 场上队友。旁观者、隐藏替补和倒地退场者不抢音乐。
  function select(player, actors) {
    let best=null, rank=0;
    for(const a of actors) {
      if(!a || a.remove || a.dead || a.hp<=0 || a.visible===false || a.mem?.away)continue;
      const id=aliases[a.cid] || a.cid;
      if(!themes['theme_'+id])continue;
      const jojo=jojos.has(id);
      if(a!==player && a.team!=='ally' && !(jojo && a.team==='enemy'))continue;
      const priority=id===lead?6:jojo?(a===player?5:4):a===player?3:2;
      if(priority>rank){best=id;rank=priority;}
    }
    return best?'theme_'+best:null;
  }

  function update(c) {
    if(!Object.keys(themes).length)return;
    const key=select(c.player,G.world.stage.actors);
    if(c.theme===key)return;
    c.theme=key;
    if(key) {
      G.audio.music(key,{fade:.28,vol:jojos.has(key.slice(6)) ? .59 : .88});
    } else if(c.spec.music!==null) {
      G.audio.music(c.spec.music||'battle',{fade:.4});
    } else if(themes[G.audio.name]) G.audio.stopMusic(.25);
  }
  function finish(c) {
    if(c.theme && G.audio.name===c.theme)G.audio.stopMusic(.35);
    c.theme=undefined;
  }
  function stopEnding() {
    if(G.audio.name==='theme_continued')G.audio.stopMusic(.14);
  }

  const endingKey=themes.theme_continued?'theme_continued':null;
  G.battleScore={themes,select,update,finish,stopEnding,
    prepareEnding() {
      this.endingRun=G.runId;
      if(!endingKey)return;
      G.audio.stopMusic(.35);
      G.audio.prefetch(endingKey);
    },
    playEnding() {
      // 定格帧只触发一次。仍允许按原节奏进入选章菜单，没切场时让尾奏自然放完。
      if(endingKey)G.audio.music(endingKey,{fade:.02});
    },
  };
})();
