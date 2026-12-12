// 正篇复用本部的基础连段、镜头、输入、战斗评分和失败重试。关卡只持有本次尝试的状态。
'use strict';
(()=>{
  const G=window.G,D=G.D,E=window.JOJO_EPISODE,m=window.Chapter,story=window.EPISODE_STORY;
  const part=m.part,road=part===7,base=G.KITS[E.rival],gold='#ffcf54',blue='#73faff';
  const action=G.combat,actors=new Map(),art=window.EPISODE_ART;
  function image(key,name){
    D.img[key]=art[name];D.packKeys.core.push(key);return key;
  }
  function register(id,name){
    if(id===E.rival)return id;
    if(actors.has(id))return actors.get(id);
    const cid='ep'+part+'_'+id,face=image('pixel-cutins/'+cid,'face/'+id);
    image(face+'@vs128','face/'+id);
    D.pixelCutins[cid]=cid;D.hudFaces[cid]={front:true,image:face};G.NAMES[cid]=name;
    D.chars[cid]={...D.chars[E.hero],name,image:image('episode/'+cid,id),heads:{normal:[face,face]}};
    actors.set(id,cid);
    return cid;
  }
  const caesar=part===2&&register('caesar','西撒');
  if(caesar){
    D.heroes[caesar]={...D.heroes[E.hero],cid:caesar,short:'西撒',cn:'西撒',name:'西撒',accent:blue};
    G.KITS[caesar]={...G.KITS[E.hero],speed:76,special:G.episodeUltimate({...m,id:caesar,color:blue,superName:'泡沫阵'})};
    E.skills.roster[caesar]=['西撒','泡沫','泡沫','泡沫阵',blue];
    E.controls+='\n双人战按 Q 切换，西撒按 I 放出泡沫。';
  }
  // 横版地平线较低，把战斗提示放在血条下，避免挡住站姿和地面标记。
  const drawHint=G.ui.drawHint;
  G.ui.drawHint=function(g,h,pos){
    return drawHint.call(this,g,h,!pos&&G.world.combat?{y:Math.max(66,G.hud.topBottom()+6)}:pos);
  };
  const paths={
    rescue:[285],escape:[173,269,393],prism:[177,273,371],train:[184,350],light:[170,255,350]
  };
  const goals={rescue:'救出伤员',escape:'舱闸',prism:'折射',train:'密信',light:'步点'};
  const obstacles={
    flank:[3.6,'line'],rescue:[2.6,'fire'],lake:[3,'line'],chain:[2.8,'chain'],escape:[2.3,'steam'],
    beam:[2.5,'line'],relay:[3,'wind'],burn:[3,'fire'],prism:[2.6,'wind'],chariot:[2.4,'line'],
    volcano:[3.6,'fire'],raptor:[2.4,'line'],echo:[2.7,'echo'],trade:[3,'line'],train:[3,'chain'],
    light:[3.4,'wind'],stop:[5,'stop']
  };
  const fxs=['#f58069','#70ddfe','#ffca36','#bf95ef','#94ef98'];
  function opponent(cid,idx,rule,hp,x,y,ult,name){
    const color=fxs[idx%fxs.length],fast=['raptor','read','chariot','box','flank','stop'].includes(rule);
    const moves=base.moves.map((key,n)=>{
      const id=cid+'_'+rule+n,src=G.MOVES[key];
      const mv=G.MOVES[id]={...src,warn:{...src.warn,dur:src.warn.dur+(fast?-.06:.04)},
        dmg:(n?14:9)+Math.floor(idx/3),accent:color,reach:[0,(fast?33:37)+n*7]};
      if(src.shot)mv.shot={...src.shot,hue:color,speed:src.shot.speed+(fast?32:0),dmg:mv.dmg};
      return id;
    });
    if(cid!==E.rival)G.enemyUltimate.register(cid,ult,['chase','cross','rings','walls','lanes','rain','pull'][idx%7],color,17+idx);
    const speed=(fast?55:42)+idx+(road?9:0);
    const kit={moves,speed,hp,brain(a,dt,c){
      if(!dt||a.rootT>0||c.data.stopped)return true;
      const p=c.player,dx=p.x-a.x,dy=p.y-a.y,d=Math.abs(dx);
      a.facing=Math.sign(dx)||a.facing;
      const close=fast||rule==='magnet',gap=road?(close?38:81):19;
      const intercept=rule==='defend'&&d>56;
      if(intercept)action.walkTo(a,65,y,dt,a.speed);
      else if(d>gap+4||Math.abs(dy)>4||road&&d<gap*.57)action.walkTo(a,p.x-a.facing*gap,p.y,dt,a.speed);
      else a.play('idle');
      if(a.cool<=0&&d<=(road?147:fast?31:25)&&Math.abs(dy)<7){
        const heavy=c.data.turn++%3===1;
        G.AI.tele(a,moves[+heavy]);a.cool=(heavy?1.68:1.34)-(fast?.14:0);
      }
      return true;
    }};
    return {cid,name,kit,boss:true,speed,hp,x,y,facing:-1,minHp:paths[rule]||['rise','chain','volcano','sun','breath','relay'].includes(rule)?1:0};
  }
  function bubble(a,c,ally){
    c.shoot(a,{ang:Math.atan2((ally?c.boss:c.player).y-a.y,(ally?c.boss:c.player).x-a.x),speed:ally?125:66,dmg:ally?20:11,life:3.5,energy:12,hitR:[8,6,15],push:11,
      draw(P,x,y,s){
        for(let k=0;k<24;k++)G.px.rect(P,x+Math.cos(k*.262)*7,y+Math.sin(k*.262)*7,2,1,k%3?blue:'#ffc6ee');
        G.px.rect(P,x-4,y-5,3,2,'#fffef4');
      }},{x:a.x+a.facing*13,y:a.y,z:14});
  }
  function signal(c,kind){
    const p=c.player,b=c.boss,x=p.x,y=p.y;
    const cast={owner:b,dmg:10,push:6,guard:'normal',sfx:'whoosh',warn:.85,dur:.28,colour:'#f58663'};
    if(kind==='line'||kind==='wind'){
      c.hazard({...cast,x0:12,x1:468,y0:y-5,y1:y+5,colour:kind==='wind'?blue:gold,push:kind==='wind'?30:8});
    }else{
      const ring={...cast,shape:'ellipse',x,y,rx:25,ry:12};
      if(kind==='chain')Object.assign(ring,{rx:33,ry:18,onHit:()=>{p.rootT=.55;}});
      if(kind==='stop'){ring.warn=1.35;ring.dmg=16;c.data.freezeAt=c.t+1.13;}
      if(kind==='steam')Object.assign(ring,{x:x+23,ry:16,colour:blue});
      c.hazard(ring);
      if(kind==='echo'||kind==='fire')c.hazard({...ring,delay:1.06,rx:34,ry:14,dmg:8});
    }
  }
  function mission(rule,ground,task){
    const path=paths[rule],hazard=obstacles[rule],early=['box','flank','rescue'].includes(rule);
    const hint=(s,t=2)=>G.ui.hint(s,t);
    function open(c,b){
      if(!c.wave){
        E.skills.open(c,b);
        const d=c.data;
        Object.assign(d,{step:0,charge:0,trigger:2.5,warm:0,warning:5,snap:[c.player.x,b.x],v:0,
          next:rule==='bubble'?1:rule==='rewind'?6:rule==='train'?4:Infinity});
        c.on('special',()=>{
          if(rule==='breath'||rule==='chain'||rule==='light'&&d.step===path.length){
            d.broken=true;b.minHp=0;
          }
        });
        c.on('dodge',()=>{d.v=0;});
        if(rule==='defend')d.lamp=100;
        if(rule==='prism'||rule==='escape')b.dmgOut=.7;
        hint(task,4);
      }else{
        // 先移除前一波倒地的演员，否则首领指针仍指向已落败的同名角色。
        for(const prev of c.enemies())if(prev!==b&&prev.hp<=0)prev.remove=true;
        hint('另一侧还有追兵！',2);
      }
      b.energy=0;
    }
    function tick(c,dt){
      const b=c.boss,p=c.player,d=c.data,t=c.t;
      if(!b||b.dead||b.hp<=0)return;
      if(early)p.energy=0;
      if(hazard&&t>=d.trigger){signal(c,hazard[1]);d.trigger=t+hazard[0];}
      if(t>=d.warning&&b.minHp&&b.hp<10){d.warning=t+4;hint(task,3);}
      if(path&&d.step<path.length&&Math.abs(p.x-path[d.step])<17){
        c.step(++d.step);G.audio.sfx('meter_full',{vol:.4});
        if(d.step===path.length){
          if(rule==='light'){c.fillEnergy();hint('节奏合拍！按 U 贯穿光壁',3);}
          if(rule==='train'){b.minHp=0;hint('信已收齐，击退总统！');}
          if(rule==='rescue')hint('伤员脱险！坚持到火场坍塌');
        }
      }
      switch(rule){
        case 'rescue':if(d.step&&t>=15)c.end();break;
        case 'breath':if(d.broken)c.end();break;
        case 'rise':
          if(!d.broken&&p.energy>=60){d.broken=true;b.minHp=0;hint('阳光的能量压住了尸生人');}
          if(!d.broken&&b.hp<=1){b.hp=65;hint('他又站起来了！长按 I 调息至六成',3);}
          break;
        case 'lake':G.world.move(p,-12*dt,0);break;
        case 'chain':
          if(!d.broken){action.gainEnergy(p,5*dt,'breath');if(t>=8&&p.x<135)G.world.move(p,21*dt,0);}
          break;
        case 'defend':
          if(b.x<93){d.lamp-=dt*11;c.gauge.value=Math.max(0,d.lamp);if(d.lamp<=0)c.fail('城门前的灯熄灭了');}
          break;
        case 'thaw':
          if(Math.abs(p.x-195)<27)d.warm=6;
          d.warm=Math.max(0,d.warm-dt);b.dmgIn=d.warm?1.48:.32;break;
        case 'escape':case 'prism':if(d.step===path.length)c.end();break;
        case 'sun':case 'volcano':{
          const solar=rule==='sun',target=solar?208:291;
          if(Math.abs(b.x-target)<32&&(solar||b.hp<=b.maxHp*.5)){
            d.charge+=dt;
            c.gauge.value=Math.min(100,d.charge*(solar?100/3:60));
            if(c.gauge.value>=100)c.end();
          }
          break;
        }
        case 'bubble':if(t>d.next){bubble(b,c,false);d.next=t+2.4;}break;
        case 'oil':{
          const speed=(G.input.isDown('right')?1:0)-(G.input.isDown('left')?1:0);
          d.v+=(speed*48-d.v)*Math.min(1,dt*(speed?4:2));G.world.move(p,d.v*dt,0);break;
        }
        case 'magnet':G.world.move(p,Math.sign(b.x-p.x)*Math.min(18,Math.abs(b.x-p.x)*.3)*dt,0);break;
        case 'rewind':
          if(Math.abs(p.x-207)<17)d.anchor=true;
          if(t>=d.next){
            const last=[p.x,b.x];
            if(!d.anchor)p.x=d.snap[0];
            b.x=d.snap[1];
            hint(d.anchor?'刻痕留住了你的位置':'回到了六秒前');
            d.anchor=false;d.snap=last;d.next+=6;
          }break;
        case 'train':
          if(t>d.next){b.x=p.x>240?p.x-98:p.x+98;d.next=t+4.3;hint('夹缝另一侧！',1.1);}break;
        case 'light':b.dmgIn=d.broken?1:d.step===3?.7:.17;break;
        case 'stop':
          d.stopped=t>=d.freezeAt&&t<d.freezeAt+.55;
          if(d.stopped&&!d.timeLock){
            d.timeLock=[p,p.hold];p.hold=true;
          }else if(!d.stopped&&d.timeLock){
            d.timeLock[0].hold=d.timeLock[1];d.timeLock=null;
          }break;
      }
    }
    const skills={...E.skills,technique(c){
      if(early){hint('尚未学习波纹，用 J 和 K 应战',1.2);return false;}
      if(c.player.cid===caesar){
        if(!c.boss||c.data.cool>0)return false;
        c.data.cool=1.55;bubble(c.player,c,true);return true;
      }
      return E.skills.technique(c);
    },drawPixel(P,cx,cy,c){
      E.skills.drawPixel(P,cx,cy,c);
      const d=c.data,p=c.player,t=c.t,px=G.px;
      function mark(x,r,color){
        const left=x-cx,base=ground-cy;
        px.rect(P,left-r,base+5,2*r,2,color,.85);
        for(let i=0;i<10;i++)px.rect(P,left-r+(i*17%(2*r)),base+6-(t*29+i*7)%41,2,3,color,.75);
        for(let i=0;i<5;i++)px.rect(P,left-i,base-37-i+Math.sin(t*6)*2,2*i+1,1,color);
      }
      if(path&&d.step<path.length)mark(path[d.step],16,gold);
      if(rule==='volcano'||rule==='sun')mark(rule==='sun'?208:291,32,gold);
      if(rule==='thaw'){mark(195,27,gold);px.rect(P,p.x-cx-8,p.y-cy-35,d.warm?d.warm*3:16,2,d.warm?gold:blue);}
      if(rule==='defend')mark(65,15,gold);
      if(rule==='rewind')mark(207,17,d.anchor?blue:gold);
      if(d.stopped)px.rect(P,0,0,320,180,'#252352',.4);
      const snow=rule==='prism'||rule==='trade',ember=['rescue','burn','volcano','escape'].includes(rule);
      for(let i=0;i<27;i++){
        const x=((i*89+610-Math.floor(cx*.48+t*(snow?10:21)))%340+340)%340;
        const y=(i*37+Math.floor(t*(snow?22:ember?33:5)))%174;
        px.rect(P,x,ember?174-y:y,snow||ember?2:1,1,ember?'#ff9b31':snow?'#ffffff':'#ffe398',.7);
      }
    }};
    return {skills,tick,onWave:(_,i,[boss],n,c)=>open(c,boss),
      steps:path?{n:path.length,label:goals[rule]}:undefined,
      gauge:rule==='defend'?{label:'灯火',value:100}:['sun','volcano'].includes(rule)?{label:rule==='sun'?'日照':'喷发',value:0}:undefined,
      survive:rule==='relay'?18:undefined,timer:rule==='rescue'?{until:15,label:'坍塌'}:undefined};
  }

  // 章卡使用实际场景取景，镜头慢移时章节名称保持静止。
  const cards=D.ui.chapters||(D.ui.chapters={}),drawCard=G.uifx.drawCard;
  G.uifx.drawCard=function(g){
    const c=this.chapter,card=c?.m;
    if(!card?.episode)return drawCard.call(this,g);
    const {image,title,sub,num}=card,im=G.image(image);
    g.save();g.globalAlpha=Math.min(1,c.t/.28,(c.dur-c.t)/.32);
    g.fillStyle='#100d20';g.fillRect(0,0,640,360);
    if(G.ready(im)){
      g.imageSmoothingEnabled=false;
      g.drawImage(im,Math.floor((im.width-320)*(.36+.25*c.t/c.dur)),0,320,180,0,0,640,360);
    }
    g.fillStyle='#120d23d9';g.fillRect(0,98,640,164);
    g.fillStyle=m.color;g.fillRect(0,97,640,2);g.fillRect(0,262,640,2);
    g.textAlign='center';g.textBaseline='middle';g.font='bold 15px "Microsoft YaHei",sans-serif';
    g.fillText(m.sub+'    /    '+String(num).padStart(2,'0'),320,129);
    g.font='bold 42px "Microsoft YaHei",sans-serif';g.fillStyle='#fff2cc';g.fillText(title,320,177);
    g.font='bold 17px "Microsoft YaHei",sans-serif';g.fillStyle=m.color;g.fillText(sub,320,227);g.restore();
  };
  E.names=story.map(([title,id,name,ult,rule,hp,task,scene,challenge,response,ending],idx)=>{
    const num=idx+1,key='ep'+part+'_story'+num,cid=register(id,name),loc=road?window.SBRRoad.locations[idx]:null;
    const ground=loc?Math.min(156,loc.floor):137,low=ground-12,high=Math.min(175,ground+12);
    const bg=road?'road/'+loc.bg:idx?image(key+'/bg','bg'+num):'trial/scene';
    cards[key]={episode:true,image:bg,title,num,sub:name+'    /    '+ult};
    D.packsLoaded['bg_'+key]=true;
    D.bg[key]={w:480,h:180,ground,walk:[low,high],layers:[{type:'pano',image:bg,k:1,x:road?-120:0}],placeholder:false};
    G.STAGES[key]=G.p5Stage.base(key,key,480,{x0:0,x1:480,yMin:low,yMax:high,ground,music:'battle'});
    G.STORY[key]=async(S,season=false)=>{
      const lead=rule==='prism'?caesar:E.hero,swap=rule==='relay';
      await S.chapterCard(key);
      S.party(swap?[lead,caesar]:[lead],{leader:lead});
      await S.setStage(key,{x:108,y:ground,facing:1,music:'battle'});
      const actor=S.spawn(cid,272,ground,{facing:-1,name});
      if(rule==='defend')S.spawn(actors.get('speed'),65,ground-7,{facing:1});
      await S.narrate(scene);
      await S.walk(actor,230,ground,{speed:71});
      await S.say(cid,challenge,{name});
      await S.say(lead,response);
      await S.narrate(task);
      S.remove(actor);
      const foe=x=>opponent(cid,idx,rule,hp,x,ground,ult,name);
      const waves=[[foe(road?284:252)]];
      if(rule==='trade'||rule==='defend'){
        waves[0][0].koStyle='normal';
        waves.push([{...foe(rule==='trade'?53:317),koStyle:'ko'}]);
      }
      const result=await S.fight({id:key+'_'+rule,arena:[18,462],lead,allies:[],swap,singleActive:swap,bench:'hide',
        finish:waves.length>1?undefined:'ko',losable:true,energy:{start:part===1&&idx<3?0:32},vsPortrait:cid,waves,...mission(rule,ground,task)});
      const p=G.world.player,stats={hp:p.hp,maxHp:p.maxHp,retries:result.attempts-1};
      await S.narrate(ending);
      if(!season){
        if(!road&&num===story.length)await S.narrate('第'+(part===1?'一':'二')+'部　'+m.title+'　完',{onBlack:true});
        await S.tbc();
      }
      return stats;
    };
    return [key,'第'+num+'章　'+title,name+' · '+ult];
  });
})();
