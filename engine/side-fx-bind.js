/* 只读配件坐标；不安装绘制、战斗或时钟钩子。 */
(function (root) {
  'use strict';
  // 按章内战斗、敌方实例和原招名收窄。不得只凭形状、部名或角色名分流。
  const routes = [
    [3, 'b07_hangedman', 'jgeil', 'cross', '倒吊人·镜面连闪', 'F01', ['across','down']],
    [4, 'b05_lovedeluxe', 'yukako', 'walls', '紫色恋人·发网合围', 'F13', ['left','middle','right']],
    [5, 'b_p5_ch2_2', 'blacksabbath', 'cross', '黑色安息日·暗影穿刺', 'F24', ['across','up']],
    [6, 'p6_boss_05', 'p6_lang', 'lift', '跳跃杰克闪电·真空乱流', 'F34', ['inner','outer']]
  ];
  // 人物锚点为已有帧中像素的下标，按像素中心投影；不是新增骨骼、不是碰撞箱。
  const cells = {
    F13: { key:'body-action/yukako', point:'hair', rows:{'':3,grey:10,white:17},
      px:[[29,43],[30,43]], fps:6, loop:true },
    F34: { key:'p6/enemy/lang', point:'wrist', rows:{'':3},
      px:[[51,36],[53,35],[48,38]], fps:12, loop:false }
  };
  const xy=(x,y)=>({x,y});
  const finite=(...values)=>values.every(Number.isFinite);

  function socket(id,a) {
    const s=cells[id];
    if (!s || !a || a.state!=='attack' || a.anim!=='cmd' || !a.atk || a.atk.body!=='cmd' ||
        a.atk.bodySeq || a.atk.melee!==false || a.atk.dmg!==0 || a.tele || a._squash ||
        a.visible===false || a.alpha<=0 || a.hidden || a.pivotMode==='center' ||
        a.atlas?.id!==a.cid || !finite(a.x,a.y,a.z,a.scale,a.animT,a.animSpeed) ||
        a.scale<=0 || Math.abs(a.facing)!==1) return null;
    const row=s.rows[a.skin||''];
    if (!Number.isInteger(row)) return null;
    // 与 Atlas.frameAt、Actor.frameIndex 的循环、停帧及最后一帧截断规则一致。
    const n=s.px.length, f=Math.floor(a.animT*s.fps*a.animSpeed+1e-6);
    const col=a.frozen!=null ? Math.max(0,Math.min(n-1,a.frozen|0)) :
      s.loop ? ((f%n)+n)%n : Math.max(0,Math.min(n-1,f));
    const asc = (root.G && root.G.actorScale) ? root.G.actorScale(a) : a.scale;
    const [u,v]=s.px[col], scale=asc*(id==='F13' ? a.top/54 : 29/53);
    if (!Number.isFinite(scale) || scale<=0) return null;
    const rot=a.rot||0, c=Math.cos(rot), r=Math.sin(rot);
    const dx=(u+.5-38)*a.facing*scale, dy=(v+.5-59)*scale;
    return {key:s.key,row,col,u,v,point:s.point,flip:a.facing<0,scale,
      x:Math.round(a.x)+c*dx-r*dy, y:Math.round(a.y-a.z)+r*dx+c*dy};
  }

  function sample(part,world,h) {
    const c=world?.fight, cast=c?.data?.enemyUltimateFx, a=h?.owner;
    if (!cast || !a || !c.spec || c.spec.practice || c.spec.trial || c.spec.brawl || a.brawlUltimate ||
        cast.who!==a || a.team!=='enemy' || !a.boss || a.dead || a.remove ||
        a.hp<=0 || a.phaseI!==cast.phase || h.ownerPhase!==a.phaseI || h.side!=='enemy' ||
        h.tag!=='enemy_ultimate' || h.dead || h.hidden || !world.hazards?.includes(h) ||
        !finite(h.x,h.y,h.rx,h.ry,h.t,h.delay,h.warn,h.dur) || h.rx<=0 || h.ry<=0 ||
        h.warn<=0 || h.dur<=0 || h.t<h.delay || !['warn','active'].includes(h.phase)) return null;
    const route=routes.find(([p,b,cid,form,name])=>part===p && c.id===b && a.cid===cid &&
      h.standFx===form && cast.row?.form===form && cast.row.name===name);
    if (!route || !Array.isArray(cast.zones) || cast.zones.length!==route[6].length) return null;
    const i=cast.zones.findIndex(z=>z.hazard===h);
    if (i<0) return null;
    const id=route[5], segment=route[6][i], elapsed=h.t-h.delay, active=h.phase==='active';
    // 第三部试炼复用同一战斗编号，但没有解谜波；只认正篇已现身的第二段。
    if (id==='F01' && (c.spec.waves?.[0]?.[0]?.actor!=='hangedman' || c.data.phase!==1)) return null;
    if (elapsed>=h.warn+h.dur) return null;
    const p=Math.max(0,Math.min(1,active ? (elapsed-h.warn)/h.dur : elapsed/h.warn));
    const center=xy(h.x,h.y);
    const left=xy(h.x0,h.y), right=xy(h.x1,h.y), top=xy(h.x,h.y0), bottom=xy(h.x,h.y1);
    if (!finite(h.x0,h.x1,h.y0,h.y1)) return null;
    // 墙按原数组顺序标识，靠墙时中心可能重合，不能按 x 排序或重新算偏移。
    const horizontal=segment==='across' || id==='F13';
    const reverse=segment==='right';
    const start=horizontal?(reverse?right:left):(segment==='up'?bottom:top);
    const end=horizontal?(reverse?left:right):(segment==='up'?top:bottom);
    // 不把第二段延迟当作第二次起手；原动作已结束时宁可没有随身根。
    const local=active || (id==='F34' && i!==0) ? null : socket(id,a);
    const zone={id,segment,index:i,phase:h.phase,p,local,center,left,right,top,bottom,
      start,end,rx:h.rx,ry:h.ry,shape:h.shape,layer:'mid'};
    source.set(zone,{world,c,cast,h,t:h.t});
    return zone;
  }

  // 释放时只复制世界点和当帧方向，返回值既不持有角色也不引用判定对象。
  function release(point) {
    return point && finite(point.x,point.y) ? Object.freeze({x:point.x,y:point.y,flip:!!point.flip}) : null;
  }
  function screen(point,cx,cy) {
    return point && finite(point.x,point.y,cx,cy) ? xy(point.x-cx,point.y-cy) : null;
  }
  // 配件的中心是裁切框内整数像素。此处只给贴图左上角，不二次翻转世界点。
  function place(point,cx,cy,w,h,px,py,flip=false) {
    const q=screen(point,cx,cy);
    if (!q || ![w,h,px,py].every(Number.isInteger) || px<0 || py<0 || px>=w || py>=h) return null;
    return {x:Math.round(q.x)-(flip?w-1-px:px), y:Math.round(q.y)-py, flip:!!flip};
  }
  // 只接受原 onHit 回调传来的真实结果。跨区共享 hitSet 不能作为某一段的命中凭据。
  function contact(part,world,h,victim,result) {
    const zone=sample(part,world,h);
    if (!zone || zone.phase!=='active' || !victim || !result || result.evade || result.invuln ||
        !finite(victim.x,victim.y) || !(result.dmg>0 || result.guard || result.parry)) return null;
    const mark={id:zone.id,segment:zone.segment,kind:result.guard||result.parry?'guard':'hit',
      point:release(victim)};
    source.set(mark,h);
    return mark;
  }
  // 弱键仅用于拒绝跨段或上次战斗的接触点，不给战斗对象写字段。
  const source=new WeakMap();
  function piece(zone,art,key,cx,cy,options={}) {
    const saved=source.get(zone), h=saved?.h, item=art?.parts?.[key];
    if (!h || saved.world.fight!==saved.c || saved.c.data.enemyUltimateFx!==saved.cast ||
        !saved.world.hazards?.includes(h) || saved.t!==h.t ||
        h.dead || h.hidden || h.owner?.dead || h.owner?.remove ||
        h.ownerPhase!==h.owner?.phaseI || h.phase!==zone.phase || h.t<h.delay ||
        !item || item.set!==zone.id || !key.startsWith(zone.id+'_') ||
        !Array.isArray(item.rect) || !Array.isArray(item.pivot)) return null;
    const {mark,at}=options, hit=zone.phase==='active' && mark && source.get(mark)===h;
    let anchor=zone.center, flip=false;
    switch(key) {
      case 'F01_corner': anchor=xy(zone.left.x,zone.top.y);break;
      case 'F01_wipe': if(zone.segment!=='across')return null;anchor=zone.left;break;
      case 'F01_split': if(zone.segment!=='down'||zone.phase!=='active')return null;anchor=zone.top;break;
      case 'F01_flash': case 'F13_taut':
        if(!hit || mark.kind!=='hit')return null;anchor=mark.point;break;
      case 'F13_loop': if(!hit || mark.kind!=='guard')return null;anchor=mark.point;break;
      case 'F13_wisp': case 'F13_fork':
        if(!zone.local)return null;anchor=zone.local;flip=anchor.flip;break;
      case 'F13_plait': anchor=zone.start;flip=zone.segment==='right';break;
      case 'F13_curl': anchor=zone.end;flip=zone.segment==='right';break;
      case 'F13_knot': if(zone.segment!=='middle'||zone.phase!=='active')return null;break;
      case 'F24_seam': if(zone.segment!=='across')return null;anchor=zone.start;break;
      case 'F24_blade': case 'F24_stem': if(zone.segment!=='up')return null;anchor=zone.start;break;
      case 'F34_stud': anchor=zone.local || zone.center;flip=!!anchor.flip;break;
    }
    // 拼接、翻面、释放后的小偏移由调用方在同一世界坐标系给出，不引入计时。
    const [sx,sy,w,height]=item.rect,[px,py]=item.pivot;
    const dest=place(at||anchor,cx,cy,w,height,px,py,options.flip??flip);
    if (!dest || item.pivotLeft?.[0]!==w-1-px || item.pivotLeft?.[1]!==py) return null;
    return {...dest,sx,sy,w,h:height,layer:item.layer,step:item.repeatX||item.repeatY||0};
  }
  const api=Object.freeze({sample,release,screen,place,contact,piece});
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  else if (root && !root.SideFxBind) root.SideFxBind=api;
})(typeof window==='undefined'?null:window);
