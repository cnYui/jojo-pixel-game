// 截图夹具只布置场地和静止目标；招式、输入、时钟和渲染均走生产实现。
'use strict';
window.JPFxTest = (() => {
  const G = window.G, W = G.world;
  let current;
  const step = async n => {
    for (let i=0;i<n;i++) { G.dbg.tick(1); await Promise.resolve(); }
    G.render();
  };
  return {
    async init(part) {
      await G.res.preloadPack('core');
      const bg = part === 3 ? 'hongkong_night' : part === 4 ? 'morioh_road' : 'naples_street';
      const pack = Object.entries(G.D.packs || {}).find(([,v]) => v.bg?.includes(bg));
      if (pack) await G.res.preloadPack(pack[0]);
      else if (part === 3) await G.res.preloadPack('bg_ch1');
      if(G.res.loadBg) await G.res.loadBg(bg);
      else await G.res.loadPack(G.D.bg[bg].scenePack || 'bg_'+G.D.bg[bg].pack);
      G.initFonts(); G.audio.init(); await G.audio.loadSfx();
      document.querySelectorAll('body > :not(canvas):not(script)').forEach(el=>el.remove());
      G.dbg.hold = true; G.settings.voices = false;
      G.ui.reset(); G.fadeA = 0;
      G.setScene({
        update(dt, advancing, wdt) { G.ui.update(dt); if(advancing) W.update(wdt); },
        drawWorld:g=>W.draw(g), drawUI:g=>G.ui.draw(g),
        hasPixel:()=>W.hasPixel(), drawPixel:(p,l)=>W.drawPixel(p,l),
        hasOver:()=>W.hasOver(), drawOver:g=>W.drawOver(g),
      });
      this.bg = G.D.bg[bg] ? bg : Object.keys(G.D.bg)[0];
      this.part = part;
      if(part===4) {
        this.reset('koichi_act3');
        await G.P4CH7.fightB({hint(){},fight:async spec=>{this.act3Special=spec.kitOverride.koichi.special;return {};}});
      }
      return {bg:this.bg, kits:Object.keys(G.KITS).filter(k=>!k.startsWith('e_')&&G.KITS[k].combo)};
    },
    reset(id) {
      G.cancelRun(); G.time.clear(); G.input.clear(); G.fx.clear(); G.post.clear(); G.ui.reset();
      G.hitStopAll_t=0; G.slowAllT=0; G.slowAllK=1; G.fadeA=0;
      W.cine=null; W.insert=null; W.slow=1; W.zoom=null; W.anims=[]; W.ticks=[]; W.shots=[]; W.hazards=[];
      G.party.reset();
      const cid = id.startsWith('koichi_act') ? 'koichi' : id==='hayato' ? G.C11.cid('hayato') : id;
      const kit = this.part===4 && ['yuya','mikitaka'].includes(id) ? window.__jpActorKit(id,3) : G.KITS[id==='hayato'?cid:id];
      const p = new G.Actor(cid,135,145,{team:'player',kit,stand:kit.standId});
      G.combat.resetActor(p); p.minHp=1;
      W.setStage({id:'jp_fx',bg:this.bg,x0:0,x1:640,yMin:120,yMax:175},{player:p,x:135,y:145});
      const enemyId = id==='koichi_act3' ? 'sha' : this.part === 3 ? 'avdol' : this.part === 4 ? 'josuke' : 'bucciarati';
      const e = new G.Actor(enemyId,153,145,{team:'enemy',kit:{hp:9999,speed:0,brain:()=>true},hp:9999,boss:true,brain:()=>true});
      W.stage.actors.push(e); p.facing=1; e.facing=-1;
      p.stand?.summon({instant:true});
      const c = {player:p,boss:e,data:{},t:0,spec:{practice:this.part===5?'giorno':null,arena:[0,640],kitOverride:{},dmgScale:1,playerMinHp:1},
        emit(){}, on(){return ()=>{};}, enemies:()=>[e], allies:()=>[], flags:{}};
      if(this.part===5) c.spec.kitOverride[cid]={special:G.P5.teamSpecial('giorno')};
      if(id==='koichi_act3' && this.act3Special) {
        c.spec.kitOverride[cid]={special:this.act3Special};c.data.full=true;e.id='sha';c.end=()=>{};
      }
      W.fight=c; W.combat=true; W.free=false;
      G.cam.follow=null; G.cam.x=0; G.cam.y=0;
      G.hud.on=true; G.hud.boss=e;
      current={id,p,e,c,hits:[],words:[],specialDone:false};
      const sfx=G.uifx.sfx;
      if(!this.originalSfx) this.originalSfx=sfx;
      G.uifx.sfx=(...args)=>{const w=this.originalSfx.apply(G.uifx,args); current.words.push({time:G.clk.ui,word:w.word,scale:w.scale,rot:w.rot});return w;};
      c.emit=(type,d)=>{if(type==='hit')current.hits.push({time:G.clk.ui,slot:d.slot,dmg:d.dmg,fx:d.move.fxHit,sfx:d.move.sfxHit});};
      G.render(); return {attack:!!kit.combo?.length,rush:!!kit.rush,special:!!kit.special||!!c.spec.kitOverride[cid]?.special,stand:p.standId};
    },
    step,
    async attack(hold=1) { G.input.inject('attack'); await step(hold); },
    async holdStart() {
      if(!current.p.kit.rush) return false;
      await this.attack();
      for(const slot of ['J1','J2']) {
        for(let i=0;i<90;i++) {
          const p=current.p,m=p.atk;
          if(m?.slot===slot && p.atkT>=m.active[0]+G.combat.CFG.comboBufFrom) break;
          await step(1);
        }
        await this.attack();
      }
      for(let i=0;i<90;i++) {
        const p=current.p,m=p.atk;
        if(m?.slot==='J3' && p.atkT>=m.active[0]) break;
        await step(1);
      }
      G.input.press('attack');
      for(let i=0;i<90;i++){await step(1);if(current.p.state==='rush')return true;}
      return false;
    },
    special() { current.p.energy=100; G.input.press('special'); },
    snapshot() {
      const {p,e,c}=current;
      return {id:current.id,state:p.state,slot:p.atk?.slot,pose:p.stand?.pose,frame:p.stand?.poseT,
        cut:!!G.uifx.cut,cutT:G.uifx.cut?.t,skill:G.uifx.cut?.o.skillText,damage:9999-e.hp,
        words:G.uifx.words.map(w=>({word:w.word,t:w.t,scale:w.scale,rot:w.rot,hasImage:!!w.m})),
        hits:current.hits,wordLog:current.words,events:G.dbg.events.filter(v=>['loop_error','fx_error'].includes(v.type)),
        missingImg:[...G.dbg.missingImg],missingGlyph:[...G.dbg.missingGlyph],boxingFallbacks:[...G.dbg.animFallbacks].filter(pose=>/:box_(?:jab|cross|rush)→/.test(pose))};
    },
    warn(key) {
      const row={MR_FLAME_JET:['avdol','magred'],HG_SPLASH:['kakyoin','hiero'],HG_SPLASH_W6:['kakyoin','hiero'],
        OK_ERASE:['okuyasu','thehand'],RH_DOOR:['rohan','heavensdoor'],KQ_PUNCH:['fin_kira','fin_kq']}[key];
      const m=G.MOVES[key],p=current.p;
      current.e.remove=true;
      const e=new G.Actor(row[0],233,p.y,{team:'enemy',hp:9999,boss:true,stand:row[1],kit:{hp:9999,speed:0,brain:()=>true,moves:[]}});
      e.facing=-1;e.stand?.summon({instant:true});W.stage.actors.push(e);current.e=e;current.c.boss=e;G.hud.boss=e;
      G.AI.tele(e,m);
      if(key==='RH_DOOR' && window.__jpDarkLayer) {
        current.c.data.dark=true;window.__jpDarkLayer(current.c);
        G.P4CH5.ripple(e.x,e.y,'#ffe8a0',{r:26,dur:.8,label:'哗啦',rings:3});
      }
    },
  };
})();
