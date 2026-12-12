// 第一、二、七部只提供本章资源、角色和招式。剧情、镜头、暂停、败北重试与章末走第五部引擎。
'use strict';
(() => {
  const G=window.G, D=G.D, m=window.Chapter, frames=window.TRIAL_FRAMES;
  const first=m.part===1, tour=m.part===7;
  // 第三部的老年乔瑟夫已占用 joseph，青年时期不继承隐者之紫。
  const hero=m.part===2?'young_joseph':m.id, rival=tour?'gyro':first?'ghoul':'boxer';
  const key='p'+m.part+'_ch01', bg=key+(tour?'_coast':first?'_garden':'_street');
  const root='../../第五部/游戏/';
  for(const pack of [...Object.values(D.packs),...Object.values(D.audio.music)]){
    if(pack.file&&!/^(?:[a-z]+:|\/)/i.test(pack.file))pack.file=root+pack.file;
  }
  D.packsLoaded['bg_'+key]=true;
  function image(id,file) {
    D.img[id]=window.TRIAL_ART[file];
    D.packKeys.core.push(id);
    return id;
  }
  function register(id,name,player) {
    const file=player?m.id:id, base=player?'':'foe-';
    const body=image('trial/body/'+id,'trial-'+file);
    const portrait=image('pixel-cutins/'+id,base+'cut');
    image(portrait+'@vs128',base+'vs');
    (D.pixelCutins ||= {})[id]=id;
    const face=player?image('trial/face/'+id,'trial-face'):portrait;
    (D.hudFaces ||= {})[id]={front:true,image:face};
    (G.NAMES ||= {})[id]=name;
    D.chars[id]={name,image:body,cell:frames.cell,pivot:frames.pivot,kind:'char',
      top:31,bodyW:6,animations:frames.desc,heads:{normal:[face,face]},
      aliases:{run:'walk',cmd:'jab',cmd2:'cross',cmd_hold:'windup',punch:'jab',upper:'rise',
        pose:'idle',attack:'jab',punch_heavy:'rise',block:'guard',special:'skill',shock:'hurt',getup:'hurt'}};
    if(player)D.heroes[id]={cid:id,cn:name,short:name,stand:null,burst:['#170e2e','#422962',m.color],
      panel:'#140f20',accent:m.color,nameColor:m.color,blipHz:460};
  }
  register(hero,m.name,true);register(rival,m.foe,false);
  // 牙仅在回转和攻击中显形，不注册成独立可受击角色。
  if(tour){
    const key=image('trial/tusk','trial-tusk'), draw=G.Actor.prototype.draw;
    G.Actor.prototype.draw=function(g,cx,cy,opts){
      if(this.cid===hero&&this.visible&&this.alpha>0&&
        (this.atk||this.state==='special'||this.anim==='rush'||this.anim==='skill')){
        const t=this.ownT||0;
        g.save();
        g.globalAlpha*=this.alpha;
        g.translate(Math.round(this.x-cx-this.facing*13),Math.round(this.y-this.z-cy-10+Math.sin(t*7)*1.5));
        g.scale(this.facing,1);g.imageSmoothingEnabled=false;
        g.drawImage(G.image(key),-19,-23,40,32);
        g.restore();
      }
      return draw.call(this,g,cx,cy,opts);
    };
  }
  const scene=image('trial/scene','scene'), poster=image('trial/poster','hero');
  const ground=137;
  D.bg[bg]={w:480,h:180,ground,walk:[125,149],layers:[{type:'pano',image:scene,k:1}],placeholder:false};
  G.STAGES[key]=G.p5Stage.base(key,bg,480,{x0:0,x1:480,yMin:125,yMax:149,ground,music:'battle'});
  const skills=G.trialSkills(m,hero,rival);
  const boss=G.KITS[rival], hp=boss.hp;
  if(tour)for(const [suffix,name] of [['desert','dune'],['coast','bay']]){
    const k='sbr_'+suffix;
    D.bg[k]={...D.bg[bg],layers:[{type:'pano',image:image('trial/'+name,name),k:1}]};
    G.STAGES[k]=G.p5Stage.base(k,k,480,{x0:0,x1:480,yMin:125,yMax:149,ground,music:'battle'});
  }
  async function duel(S,leg=0,route){
    if(!route)await S.chapterCard(key);
    S.party([hero],{leader:hero});
    const stage=route?.continental||[key,'sbr_desert','sbr_coast'][leg],floor=route?.floor??ground;
    await S.setStage(stage,{x:139,y:floor,facing:1,music:'battle'});
    const lines=route?.continental?['杰洛，趁风还没起来，陪我试试刚才的回转。','这棵树已经看过三次了。守住十八秒，别让铁球碰到我！','火车就要开了。最后一次，教我怎么躲开双重回转！']:
      [m.intro,'流沙越来越深了。撑过这十八秒，等风停！','已经能看见终点了。这次要躲开杰洛的双重回转！'];
    await S.say(hero,lines[leg]);
    const result=await S.fight({id:stage+'_duel',lead:hero,arena:[18,462],skills,
      allies:[],swap:false,vsPortrait:rival,losable:true,finish:'ko',survive:leg===1?18:undefined,
      energy:{start:36},onWave(_,wi,[enemy],attempt,c){
        skills.open(c,enemy);
        if(leg===1)G.ui.hint('守住 18 秒，前后移动避开铁球',3);
        if(leg===2)enemy.energy=72;
      },
      waves:[[{cid:rival,name:m.foe,hp:leg===1?999:leg===2?245:hp,boss:true,kit:boss,x:tour?275:243,y:floor,
        speed:boss.speed,facing:-1}]]});
    return {hp:G.world.player.hp,maxHp:G.world.player.maxHp,retries:result.attempts-1};
  }
  G.STORY[key]=async S=>{await duel(S);await S.tbc();};
  window.JOJO_EPISODE={
    tour:window.SBRCampaign,duel,skills,hero,rival,
    names:[[key,'第1章　'+m.level,m.title]],
    controls:'方向键 / WASD 左右移动、前后错身。\n'+m.op+'\n看准对方命中前一刻按 L 弹反。\n'+m.hint+'。\n回车或点击确认，Esc 暂停。',
    drawWorld(g,t){
      const cam=Math.round(80+Math.sin(t*.24)*62);
      g.drawImage(G.image(scene),cam,0,320,180,0,0,320,180);
      const fade=g.createLinearGradient(0,0,286,0);
      fade.addColorStop(0,'#09081cf7');fade.addColorStop(.63,'#100a20ca');fade.addColorStop(1,'#210a2922');
      g.fillStyle=fade;g.fillRect(0,0,320,180);
    },
    drawTitle(g){
      const im=G.image(poster), h=tour?432:566, w=Math.round(im.naturalWidth/im.naturalHeight*h);
      g.save();g.imageSmoothingEnabled=true;
      g.drawImage(im,tour?301:489-Math.round(w*.55),tour?25:8,w,h);
      g.textAlign='left';g.textBaseline='middle';g.lineJoin='round';
      function label(str,x,y,size,color){
        g.font='bold '+size+'px "Microsoft YaHei",sans-serif';
        g.strokeStyle='#0f0d20';g.lineWidth=size>32?6:3;g.strokeText(str,x,y);
        g.fillStyle=color;g.fillText(str,x,y);
      }
      g.fillStyle=m.color;g.fillRect(40,59,42,3);
      label('JOJO    /    PART  '+m.tag,94,61,15,'#fff4dd');
      label(m.title,37,116,51,'#fff4cf');
      label(m.sub,42,162,16,m.color);
      label(tour?'横贯大陆    /    九站竞逐':'全十章    /    '+(first?'从庄园到远洋':'从纽约到火山'),42,211,17,'#ffefff');
      label(tour?'赛道抉择  ·  伙伴羁绊  ·  五种结局':first?'乔纳森  ·  波纹的传承':'乔瑟夫与西撒  ·  柱之男的挑战',42,244,15,m.color);
      g.fillStyle='#0b091bee';g.fillRect(0,342,640,18);
      label(m.hint,20,351,12,'#fff7cf');
      g.restore();
    }
  };
})();
