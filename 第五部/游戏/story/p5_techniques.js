/* 每一场战斗单独保存弹仓、轨迹和持续效果，换人或重试不会串到下一场。 */
'use strict';
(() => {
  const G = window.G, P = G.P5;
  const roster = {
    giorno: ['乔鲁诺','黄金体验','産まれろ生命よッ！',null,'#f6cf68'],
    bucciarati: ['布加拉提','钢链手指','ブルっちまう特技だろ……',null,'#91d7f6'],
    abbacchio: ['阿帕基','忧郁蓝调','再生（リプレイ）',null,'#bc9de8'],
    mista: ['米斯达','性感手枪','ロデオ・ショット',null,'#f9c069'],
    narancia: ['纳兰迦','航空史密斯','ボラボララッシュ',null,'#fb9674'],
    fugo: ['福葛','紫烟','キラー・ヘイズ',null,'#c698f0'],
    trish: ['特莉休','辣妹','柔ラカクシマシタッ！',null,'#f3a6ba'],
    requiem: ['乔鲁诺','黄金体验镇魂曲','産まれろ生命よッ！',null,'#ffe7a1'],
  };
  // 提示和释放后的状态文字也读同一份名称，避免切入结束又显示旧招式名。
  for (const [id, row] of Object.entries(roster)) row[3] = G.D.jpWords?.skills?.['p5_' + id] || row[1];
  P.roster = roster;
  P.arrowFound = () => !!(G.store.get('p5-stand-arrow',false) || G.progress?.clear);
  const form = c => c.player.standId === 'requiem' ? 'requiem' : c.player.cid;
  const art = c => c.data.tech || (c.data.tech = {
    trail: [], rounds: [], clouds: [], marks: [], craters: [], salvos: [], impacts: 0, volley: 0, mimics: 0, nextJ: 0, nextI: 0,
  });
  const bound = (c,x) => G.clamp(x,c.spec.arena[0]+4,c.spec.arena[1]-4);
  function label(c,text) { const a=art(c); a.label=text; a.labelUntil=c.t+1.6; }
  function mark(c,type,x,y,dur,opt={}) { art(c).marks.push({type,x,y,start:c.t,dur,...opt}); }
  function hit(c,e,dmg,extra={}) {
    if (!e || e.dead || e.untargetable) return;
    return G.combat.hit(c.player,e,{slot:'special',dmg,guard:'none',push:0,stop:0,stopAll:0,energy:0,sfxHit:'punch',...extra});
  }
  function nearby(c,x,y,rx,ry,fn) {
    for(const e of c.enemies()) if(!e.dead && !e.untargetable && ((e.x-x)/rx)**2+((e.y-y)/ry)**2<=1) fn(e);
  }
  function act(c,pose='punch',dur=.32) { c.player.play('cmd'); c.player.stand?.act(pose,{dx:13,dur}); }
  function gun(c,curve=false,owner=c.player,target=c.boss) {
    const p=owner,a=owner===c.player?art(c):(owner.magazine||={rounds:[],nextJ:0});
    if(c.t<a.nextJ)return false;
    a.nextJ=c.t+.14;
    if(a.rounds.length>=6){
      if(p===c.player){label(c,'空仓 · 等待回弹');G.audio.sfx('blip',{vol:.32});}return false;
    }
    p.stand?.act('attack',{dx:13,dur:.32});p.play('shoot');
    const e=target,dir=p.facing||1,x=p.x+9*dir,round={start:c.t,landed:null};
    const angle=Math.atan2(e.y-p.y,e.x-p.x);
    const opt=curve?{curve:[[x,p.y],[x+dir*55,p.y-37],[e.x,e.y]],curveDur:.4}:p!==c.player?{ang:angle}:{};
    round.shot=c.shoot(p,{kind:'bullet',speed:250,dmg:17,range:260,push:0,draw:P.drawRound,pathTail:[],...opt,
      onHit(s,target){round.landed=target;}},{x,y:p.y,z:20,bx:p.x});
    a.rounds.push(round);G.audio.sfx('gunshot',{vol:.7});return true;
  }
  function beginVolley(c,owner,target){
    owner.stand?.act('attack',{dx:13,dur:1});
    art(c).salvos.push({owner,target,i:0,next:c.t});
  }
  function tickVolleys(c,a){
    for(const v of a.salvos){
      if(v.owner.dead||v.target.dead){v.i=7;continue;}
      if(c.t<v.next)continue;
      const p=v.owner,e=v.target,i=v.i,dir=e.x>=p.x?1:-1;
      const angle=Math.atan2(e.y-p.y,e.x-p.x)+(i%2?1:-1)*(.64+i%3*.17);
      c.shoot(p,{kind:'bullet',speed:150,dmg:13,homing:7,homingTarget:e,life:3,ang:angle,
        push:0,pathTail:[],draw:P.drawRound,hitR:[4,5,18]},{x:p.x+dir*8,y:p.y,z:20,bx:p.x});
      p.facing=dir;p.play('shoot');G.audio.sfx('gunshot',{vol:.52});
      v.i++;v.next+=.14;if(p===c.player)a.volley++;
    }
    a.salvos=a.salvos.filter(v=>v.i<7);
  }
  P.mistaMove=(c,p,e,key)=>{
    if(key==='U'){beginVolley(c,p,e);return true;}
    return gun(c,key==='I',p,e);
  };
  function copiedStrike(c,key){
    const a=art(c),p=c.player,e=c.boss;
    if(!a.copy||!e||c.t>=a.copy.end)return false;
    if(key==='U'&&a.copy.usedU)return true;
    if(key==='I'&&c.t<a.nextI)return true;
    if(key==='I')a.nextI=c.t+.32;
    if(e.kit?.copyMove){
      if(e.kit.copyMove(c,p,e,key)===false)return true;
    }
    else if(e.moves?.length){
      const n=key==='U'?e.moves.length-1:key==='I'?Math.min(1,e.moves.length-1):0;
      G.combat.startMove(p,e.moves[n]);
    }else return false;
    if(key==='U')a.copy.usedU=true;
    a.mimics++;return true;
  }
  P.copiedSpecial=c=>!!c?.data.tech?.copy&&copiedStrike(c,'U');
  P.primary = (p,c) => {
    if(!c) return false;
    if(art(c).copy) { copiedStrike(c,'J'); return true; }
    if(p.cid==='mista') { gun(c); return true; }
    return false;
  };
  function cloud(c,follow) {
    const p=c.player;
    art(c).clouds.push({x:p.x,y:p.y,dir:p.facing,follow,start:c.t,end:c.t+(follow?5:2.8),next:c.t});
  }
  P.technique = c => {
    if(!c || !roster[form(c)]) return false;
    const a=art(c),p=c.player,e=c.boss,id=form(c);
    if(a.copy)return copiedStrike(c,'I');
    if(!e || c.t<a.nextI) return true;
    if(id==='abbacchio' && !a.trail.some(q=>q.t<=c.t-1.98)) {label(c,'正在记录两秒轨迹');return true;}
    a.nextI=c.t+(id==='mista'?.32:1.1); label(c,roster[id][2]); act(c,'reach');
    switch(id) {
      case 'giorno': case 'requiem': {
        const x=bound(c,p.x+p.facing*36);
        mark(c,'vine',x,p.y,1.15); nearby(c,x,p.y,32,14,t=>{hit(c,t,12);t.rootT=.85;}); break;
      }
      case 'bucciarati': {
        const end=bound(c,p.x+p.facing*138),dir=p.facing;
        mark(c,'zip',p.x,p.y,.52,{end});
        for(const t of c.enemies()) if((t.x-p.x)*dir>=0 && Math.abs(t.x-p.x)<=Math.abs(end-p.x)+4 && Math.abs(t.y-p.y)<14)hit(c,t,23);
        break;
      }
      case 'abbacchio': {
        let prev=a.trail[0];
        for(const q of a.trail){if(q.t>c.t-2)break;prev=q;}
        for (const q of a.trail.filter((_,i)=>i%4===0)) mark(c,'echo',q.x,q.y,.7,{dir:q.f});
        p.x=bound(c,prev.x);p.y=prev.y;p.facing=prev.f;act(c,'rewind',.55);break;
      }
      case 'mista': gun(c,true);break;
      case 'narancia': {
        act(c,'attack',.6);
        for(let i=0;i<4;i++) c.shoot(p,{kind:'bullet',speed:205,dmg:6,push:0,colour:'#ffa665',ang:(p.facing<0?Math.PI:0)+(i-1.5)*.035},{x:p.x+p.facing*(8+i*7),y:p.y,z:20});
        break;
      }
      case 'fugo': cloud(c,false);break;
      case 'trish': {
        const x=bound(c,p.x+p.facing*43);mark(c,'spring',x,p.y,.95);
        nearby(c,x,p.y,35,15,t=>{hit(c,t,18);G.world.move(t,p.facing*22,0);t.rootT=.5;});break;
      }
    }
    G.audio.sfx('whoosh',{vol:.52});return true;
  };
  function restore(c, p=c.player) {
    const a=art(c);
    if(!a.copy)return;
    p.atlas=a.copy.atlas;p.setStand(a.copy.stand);p.stand?.summon({instant:true});p.play('idle');a.copy=null;
  }
  P.finishSkills = (c, player=c?.player) => {
    const a=c?.data.tech;
    if(a?.raid && player?.stand)player.stand.renderHidden=false;
    if(a?.copy)restore(c,player);
    if(a?.trance){a.trance.e.frozen=a.trance.frame;a.trance=null;}
  };
  P.teamSpecial = id => ({need:100,jpSkill:'p5_'+id,prompt:'U '+roster[id][3],skillText:roster[id][3],colours:['#251b35',roster[id][4]],async run(S,p,c,C) {
    const a=art(c),e=c.boss;if(!e||e.dead)return;
    label(c,roster[id][3]); S.mark('p5_campaign_special');
    const dir=e.x>=p.x?1:-1;
    switch(id) {
      case 'giorno': case 'bucciarati': {
        c.data.specials=(c.data.specials||0)+1;
        const goldExperience=id==='giorno'&&p.stand?.atlas?.has('ultimate_finish');
        if(id==='giorno')S.mark('p5_muda_start');
        // 新绑骨替身有“起势”行：先压低身位约 0.5 秒，再前冲、连打、终结（时序取第六部石之自由）
        const intro=async()=>{
          if(!p.stand?.atlas?.has('intro'))return;
          C.stand('intro',{dx:10,seq:[[0,.17],[1,.34],[2,99]]});
          await C.wait(.5);
        };
        if(id==='bucciarati') {
          if(Math.abs(e.x-p.x)>145||Math.abs(e.y-p.y)>22){act(c,'reach');break;}
          e.rootT=2.4;mark(c,'bind',e.x,e.y,1.25);
          await intro();
          if(!C.valid())return;
          await C.dash(bound(c,e.x-dir*30),e.y,.17);
        } else await intro();
        if(!C.valid())return;
        p.facing=dir;
        if(goldExperience) {
          // 前冲只移动替身演出。连打仍用本体原本的攻击范围。
          C.stand('dash',{dx:16,seq:[[0,.05],[1,99]]});
          await C.wait(.1);
          if(!C.valid())return;
        }
        await C.rush(1.35,{tick:.1,dmg:6,word:id==='giorno'?'ムダムダ':'アリアリ',wordInterval:.32,reach:[0,60],depth:17,push:0,hitSfx:'punch'});
        if(!C.valid())return;
        const finishTime=.22;
        if(goldExperience) {
          // 保持水平伸拳，拳尖闪光随图集最后一帧出现。
          C.stand('ultimate_finish',{dx:20,seq:[[0,.08],[1,finishTime-1/60],[2,99]]});
        } else C.stand('box_finish',{dx:20,seq:[[1,.08],[2,.17],[3,99]]});
        if(Math.abs(e.x-p.x)<62&&Math.abs(e.y-p.y)<18)hit(c,e,18,{sfxHit:'punch_heavy'});
        await C.wait(finishTime);
        if(!C.valid())return;
        if(id==='giorno')S.mark('p5_muda_end');p.stand?.idle();break;
      }
      case 'requiem': {
        if(e.untargetable)break;
        a.trance={e,x:e.x,y:e.y,start:c.t,end:c.t+5,count:0,frame:e.frozen};
        e.atk=e.tele=null;e._push=null;e.frozen=e.frameIndex();act(c,'zero',1);break;
      }
      case 'abbacchio': {
        restore(c);a.copy={atlas:p.atlas,stand:p.standId,end:c.t+5};
        mark(c,'echo',p.x,p.y,.8,{dir:p.facing});p.atlas=e.atlas;p.setStand(e.standId);
        p.stand?.summon({instant:true});p.play('pose');a.nextI=a.nextJ=0;break;
      }
      case 'mista': beginVolley(c,p,e);break;
      case 'fugo': act(c,'pose');cloud(c,true);break;
      case 'narancia': P.launchRaid(c,a);break;
      case 'trish': a.bounce={at:c.t,left:3};act(c,'pose',1);break;
    }
  }});
  P.skillTick = (c,dt) => {
    const id=form(c);if(!roster[id])return false;
    const p=c.player,e=c.boss,a=art(c);if(!e)return false;
    if(id==='abbacchio') {
      if(!a.trail.length||c.t-a.trail[a.trail.length-1].t>=.048)a.trail.push({t:c.t,x:p.x,y:p.y,f:p.facing});
      while(a.trail.length>1&&a.trail[1].t<c.t-2.08)a.trail.shift();
    }
    if(a.copy&&c.t>=a.copy.end)restore(c);
    tickVolleys(c,a);
    if(e.magazine)e.magazine.rounds=e.magazine.rounds.filter(r=>c.t<r.start+2.28);
    for(const r of a.rounds) if(!r.from&&c.t>=r.start+2) {
      r.from={x:r.landed?.x??bound(c,r.shot.x),y:r.landed?.y??r.shot.y};r.shot.dead=true;
    }
    a.rounds=a.rounds.filter(r=>c.t<r.start+2.28);
    for(const q of a.clouds){
      if(c.t>=q.end)continue;
      if(q.follow){q.x=p.x;q.y=p.y;}else if(c.t-q.start<1.45)q.x=bound(c,q.x+q.dir*dt*80);
      nearby(c,q.x,q.y,q.follow?52:32,q.follow?30:21,t=>{
        if(c.t>=q.next)hit(c,t,q.follow?9:7);
        if(q.follow){const side=Math.sign(t.x-p.x)||p.facing;G.world.move(t,side*100*dt,0);t.rootT=Math.max(t.rootT,.09);}
      });
      if(c.t>=q.next)q.next=c.t+.4;
    }
    a.clouds=a.clouds.filter(q=>q.end>c.t);
    P.flyRaid(c,a,dt,(x,y)=>{
      nearby(c,x,y,24,15,t=>hit(c,t,26,{airBomb:true,sfxHit:'thud'}));
      G.shake?.(2.2,.16);
    });
    if(a.bounce&&c.t>=a.bounce.at) {
      const x=e.x;mark(c,'spring',x,e.y,.62);hit(c,e,20);G.world.move(e,(a.bounce.left%2?1:-1)*16,0);
      a.bounce.at+=.5;if(--a.bounce.left===0)a.bounce=null;
    }
    a.marks=a.marks.filter(m=>c.t-m.start<m.dur);
    if(a.trance) {
      const q=a.trance;e.x=q.x;e.y=q.y;e.rootT=.07;e.stunT=.07;e._push=null;
      const ticks=Math.min(10,Math.floor((c.t-q.start+.00001)/.5));
      while(q.count<ticks){hit(c,e,11);q.count++;}
      if(c.t+.00001>=q.end){e.frozen=q.frame;e.stunT=e.rootT=0;a.trance=null;}
      return true;
    }
    return false;
  };
})();
