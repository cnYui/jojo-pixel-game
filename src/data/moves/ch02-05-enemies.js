// 第 2–5 章敌方招式数值；敌人配置和 AI 在 src/data/enemies/ch02-05.js。
'use strict';
(function () {
  const G = window.G, M = G.MOVES, f = n => n / 60;
  const basic=(id,tier,frames,dmg,reach=48,o={})=>M[id]=Object.assign({slot:'enemy',body:'cmd',warn:{tier,dur:f(frames)},dur:f(frames+22),active:[f(frames),f(frames+4)],reach:[0,reach],depth:12,dmg,push:8,sfx:'whoosh',sfxHit:'punch',cd:1.4},o);
  const data=c=>c&&c.data||{};
  basic('DB_CLAW','W1',24,12,48,{sfxHit:'slash'});
  basic('DB_SCALE','W4',30,8,0,{melee:false,fireAt:[f(30)],shot:{kind:'gem',n:3,spread:18,speed:200,dmg:8,hitR:[4,6,20],reflect:true,colour:'#74afd8'},shotMod:(a,c)=>({n:a.hp<=a.maxHp*.5?5:3,onHit:(s,t,r)=>{if(t===c.player&&r.dmg&&!r.guard)data(c).barnacles=Math.min(5,(data(c).barnacles||0)+1);}})});
  basic('DB_AMBUSH','W4',30,14,0,{melee:false,dash:{dist:120,time:f(16),w:10,line:true},guard:'pierce'});
  basic('DB_VORTEX','W3',40,0,0,{melee:false,dur:f(40+240),onStart:(e,c)=>{data(c).vortex={t:0,x:e.x,y:e.y,hitT:0};},
    // Boss 停在水深中心 150 帧，留出游动、转向和释放星之指的时间。
    onEnd:(e,c)=>{const d=data(c);d.vortex=null;d.openUntil=c.t+f(150);d.damageOpenUntil=d.openUntil;}});
  // 力量的三样机关：猩猩本体多半在镜头外（货舱 640 宽），预警必须画在玩家脚下 / 身边，不能只靠本体头上的「！」和紫边。
  //   管道：预警一开始（hazardAt 0）就在玩家脚下圈出红圈 + 地缝冒蒸汽，0.5 s 后管道才伸出来——走开就躲得掉（原来 warn 0，管道直接从脚下冒出来，看不到预警）
  //   吊钩：预警 0.75 s 期间整条过道在玩家这一条纵深画红线、头顶晃着吊钩（J25.drawPixel 画）——上下让开或者 K 闪过去（原来红线只在出手那 4f 出现）
  //   管道缠住一次就收回（consume）：原来每 20f 判一次（once:false），挣脱 QTE 时世界停着、人还站在圈里，一出 QTE 又被同一根管道抓住
  //   ——一根管道连抓 2–3 次、连按 2–3 轮（ra_ch2_r1：三次尝试 56 次挣脱 QTE、第一只眼睛还没打碎就掉了一半血）。伤害按规划改成抓住时 8
  basic('ST_PIPE','W3',30,6,0,{melee:false,hazardAt:0,hazard:(e,c,mv)=>{const p=c.player,w=G.combat.warnDur(mv,c);G.combat.fxAt('smoke',{x:p.x,y:p.y+2,n:8,colour:'#d8dce8',life:.5,rise:18},e,w);G.audio.sfx('door',{rate:.7,vol:.5});return {shape:'ellipse',x:p.x,y:p.y,rx:16,ry:8,warn:w,dur:1,root:1,dmg:6,tag:'pipe',consume:true,onHit:(h,t,r)=>{if(t===p&&r.dmg&&!r.guard&&data(c).pipeCatch)data(c).pipeCatch(t);}};}});
  basic('ST_HOOK','W5',45,12,0,{melee:false,hazardAt:0,hazard:(e,c,mv)=>({shape:'rect',x0:c.spec.arena[0],x1:c.spec.arena[1],y0:c.player.y-6,y1:c.player.y+6,warn:G.combat.warnDur(mv,c),dur:f(6),dmg:12,guard:'none',tag:'hook',sfx:'whoosh',sfxRate:.6})});
  basic('ST_THROW','W4',30,8,0,{melee:false,fireAt:[f(30)],shot:{kind:'bullet',speed:180,dmg:8,reflect:true,hitR:[5,7,18],colour:'#c8a064'}});
  basic('ST_GRAB','W2',45,14,38,{guard:'none'});
  basic('DE_RAZOR','W1',24,10,42,{sfx:'razor',sfxHit:'slash'});
  basic('DD_ANKLE','W1',20,12,34,{root:f(20),sfx:'razor',sfxHit:'slash'});basic('DD_JUMP','W1',16,10,48,{body:'jump',sfx:'razor',sfxHit:'slash'});
  basic('YT_WHIP','W1',24,10,60,{sfx:'slime'});
  basic('YT_ENGULF','W2',45,0,30,{body:'engulf',sfx:'slime',onHit:(e,t,c,r)=>{if(t===c.player&&!r.guard&&data(c).engulf)data(c).engulf(t);},dmg:1,guard:'none'});
  // 甩黏液：预警一开始就在玩家脚下圈出要落黏液的地方（原来 warn 0，黏液直接落在脚下，W3 的 0.67 s 预警看不到画在哪）
  basic('YT_SPLASH','W3',40,0,0,{sfx:'slime',melee:false,hazardAt:0,hazard:(e,c,mv)=>{const p=c.player;return {shape:'rect',x0:p.x-22,x1:p.x+22,y0:p.y-10,y1:p.y+10,warn:G.combat.warnDur(mv,c),dur:3,dmg:3,tick:.6,once:false,tag:'slime',onHit:(h,t,r)=>{if(t===p&&!r.guard)data(c).slime=Math.min(5,(data(c).slime||0)+1);}};}});
  basic('YT_GRAB','W1',20,6,40);
  basic('JG_KICK','W1',20,10,40,{body:'kick'});basic('JG_DUST','W4',30,0,0,{body:'throw',melee:false,onStart:(e,c)=>{data(c).blindUntil=c.t+1;},hazard:(e,c)=>({shape:'rect',x0:e.x-90,x1:e.x+90,y0:140,y1:180,warn:0,dur:f(4),dmg:1})});
  basic('PO_SAND_KICK','W1',1,0,36,{slot:'J3',body:'cmd',dur:f(20),active:[0,f(4)],onStart:(p,c)=>{for(const r of data(c).reflections||[])if(r.kind==='eye'&&Math.abs(r.x-p.x)<56)r.closedUntil=c.t+10;G.combat.fxAt('dust',{x:p.x,y:p.y,n:12},p,.4);},melee:false});
  basic('EMP_BITE','W1',12,4,0,{melee:false,hazard:(e,c)=>({shape:'ellipse',x:c.player.x,y:c.player.y,rx:14,ry:12,warn:0,dur:f(4),dmg:4})});
  basic('EMP_STRANGLE','W2',45,20,0,{melee:false,hazard:(e,c)=>({shape:'ellipse',x:c.player.x,y:c.player.y,rx:20,ry:15,warn:0,dur:f(4),dmg:20})});
  basic('WF_RAM','W4',30,10,0,{melee:false,hazard:(e,c)=>({shape:'rect',x0:c.player.x-18,x1:c.player.x+18,y0:e.y-4,y1:e.y+4,warn:0,dur:f(4),dmg:10})});
  basic('WF_SIDE','W4',30,8,0,{melee:false,hazard:(e,c)=>({shape:'rect',x0:c.player.x-14,x1:c.player.x+14,y0:e.y-4,y1:e.y+4,warn:0,dur:f(4),dmg:8})});
  basic('WF_DIVE','W3',45,20,0,{melee:false,hazard:(e,c)=>({shape:'ellipse',x:c.player.x,y:c.player.y,rx:28,ry:10,warn:0,dur:f(6),dmg:20,push:30})});
  basic('WF_CHARGE','W4',30,16,0,{melee:false,dash:{dist:170,time:.55,w:10,line:true},guard:'pierce'});
  basic('WF_RAIN','W3',30,0,0,{melee:false,dur:2.5,sfx:'gas_rain',onStart:(e,c)=>{data(c).oil=true;data(c).sparkAt=c.t+2;}});
  basic('WF_SPARK','W2',90,26,0,{melee:false,sfx:'wheel_ignite',onStart:(e,c)=>{data(c).sparkUntil=0;if(!data(c).dug){G.combat.hit(e,c.player,{slot:'enemy',dmg:26,guard:'normal',reach:[0,320],sfxHit:'explosion'});}data(c).dug=false;}});
  basic('ZOMBIE_GRAB','W1',24,6,32,{root:.3});
  basic('LV_SPORE','W4',24,8,0,{melee:false,fireAt:[f(24)],shot:{kind:'gem',n:5,spread:35,speed:130,dmg:8,hitR:[3,6,18],colour:'#ffc0d8'}});
  basic('LV_DASH','W1',16,8,0,{melee:false,dash:{dist:90,time:.4,w:6,line:true},claw:'lovers'});
})();
