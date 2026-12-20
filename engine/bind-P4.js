/* 仅从正在绘制的敌方 U 取临时世界点；不注册时钟、战斗事件或绘制钩子。 */
(function(root) {
  'use strict';
  const routes = [{"id":"F14","part":4,"fight":"b_pro2_aqua","cid":"aqua","form":"cross","name":"水项链·伏流突刺","order":["across","down"],"role":"pipe"},
    {"id":"F16","part":4,"fight":"b04a_surface","cid":"surface","form":"counter","name":"表面·同步反制","order":["contact"],"role":"hinge"},
    {"id":"F18","part":4,"fight":"b14c_ward","cid":"highway","form":"drain","name":"公路之星·追踪吸取","order":["drain"],"role":"sole"},
    {"id":"F19","part":4,"fight":"b12_atomheart","cid":"yoshihiro","form":"walls","name":"原子心之父·写真囚笼","order":["left","middle","right"],"role":"film"},
    {"id":"F20","part":4,"fight":"b15_superfly","cid":"toyohiro","form":"lanes","name":"超级飞人·铁塔反射弹","order":["upper","middle","lower"],"role":"rivet"},
    {"id":"F22","part":4,"fight":"b11b_sha","cid":"sha","form":"chase","name":"枯萎穿心攻击·热源引爆","order":["landing"],"role":"wheel"}];
  const xy=(x,y)=>({x,y});
  const nums=(...v)=>v.every(Number.isFinite);
  function sample(part,world,h) {
    const c=world?.fight, cast=c?.data?.enemyUltimateFx, a=h?.owner;
    if (!a || !cast || cast.who!==a || !c.spec || c.spec.trial || c.spec.practice || c.spec.brawl ||
        a.brawlUltimate || a.team!=='enemy' || !a.boss || a.dead || a.remove || !(a.hp>0) ||
        a.phaseI!==cast.phase || h.ownerPhase!==cast.phase || h.side!=='enemy' ||
        h.tag!=='enemy_ultimate' || h.dead || h.hidden || !world.hazards?.includes(h)) return null;
    const rule=routes.find(r=>r.part===part && r.fight===c.id && r.cid===a.cid &&
      r.form===h.standFx && r.form===cast.row?.form && r.name===cast.row.name);
    if (!rule || !Array.isArray(cast.zones) || cast.zones.length!==rule.order.length) return null;
    const index=cast.zones.findIndex(zone=>zone?.hazard===h);
    if (index<0 || !nums(h.t,h.delay,h.warn,h.dur,h.x,h.y,h.rx,h.ry,h.x0,h.x1,h.y0,h.y1) ||
        h.warn<=0 || h.dur<=0 || h.rx<=0 || h.ry<=0 || h.t<h.delay ||
        (h.phase!=='warn' && h.phase!=='active')) return null;
    const elapsed=h.t-h.delay, hot=h.phase==='active';
    if (elapsed>=h.warn+h.dur) return null;
    const p=Math.min(1,Math.max(0,hot?(elapsed-h.warn)/h.dur:elapsed/h.warn));
    // 每段都取原对象自身的边缘；靠墙夹紧时不能按坐标排序或由中间反推两侧。
    const center=xy(h.x,h.y), left=xy(h.x0,h.y), right=xy(h.x1,h.y);
    const top=xy(h.x,h.y0), bottom=xy(h.x,h.y1);
    const z={id:rule.id,segment:rule.order[index],index,phase:h.phase,p,center,left,right,top,bottom,
      rx:h.rx,ry:h.ry,x0:h.x0,x1:h.x1,y0:h.y0,y1:h.y1,flip:false};
    // 只返回当前段的局部基底，翻转、移动和镜头不会改变世界轴。
    z.role=rule.role;
    z.shape=h.shape;
    z.axis=center;
    const vertical=z.segment==='down', inward=rule.form==='walls'&&index===2;
    z.start=vertical ? top : inward ? right : left;
    z.end=vertical ? bottom : inward ? left : right;
    z.corners=h.shape==='rect'?[xy(h.x0,h.y0),xy(h.x1,h.y0),xy(h.x1,h.y1),xy(h.x0,h.y1)]:null;
    if (h.shape==='rect') {
      z.rails=vertical ? [[z.corners[0],z.corners[3]],[z.corners[1],z.corners[2]]] :
        [[z.corners[0],z.corners[1]],[z.corners[3],z.corners[2]]];
    }
    if(rule.form==='walls') {
      z.outer=index===1?null:z.start;
      z.inner=index===1?null:z.end;
      z.upright=[top,bottom];
    }
    if(rule.form==='rings')z.ring=[right,bottom,left,top];
    return z;
  }
  function screen(pt,cx,cy) {
    return pt && nums(pt.x,pt.y,cx,cy) ? xy(pt.x-cx,pt.y-cy) : null;
  }
  // 坐标按整像素落位；返回源矩形和目标左上角。调用方只需在最终输出扣一次镜头。
  function piece(z,item,point,cx,cy,flip=false,flipY=false,ui=[]) {
    if(!z || !Array.isArray(item?.rect) || !Array.isArray(item?.pivot) ||
       !point || !nums(point.x,point.y,cx,cy) || (item.set && item.set!==z.id)) return null;
    const [sx,sy,w,h]=item.rect,[u,v]=item.pivot;
    if(![sx,sy,w,h,u,v].every(Number.isInteger) || sx<0 || sy<0 || u<0 || v<0 || u>=w || v>=h) return null;

    const x=Math.round(point.x)-(flip?w-1-u:u), y=Math.round(point.y)-(flipY?h-1-v:v);
    if(!clear(z,x,y,w,h,ui))return null;
    return {sx,sy,w,h,x:x-cx,y:y-cy,flip,flipY,layer:item.layer};
  }
  function clear(z,x,y,w,h,ui=[]) {
    if (!z || !nums(x,y,w,h) || w<=0 || h<=0 || !Array.isArray(ui)) return false;
    if(z.id==='F46' && z.keep?.length!==2)return false;
    // 保护框两端均包含。按整枚零件的包围矩形，而不是只按锚点判交。
    const overlaps=b=>!b || !nums(b.x0,b.x1,b.y0,b.y1) || (x<=b.x1 && x+w>b.x0 && y<=b.y1 && y+h>b.y0);
    return !z.keep?.some(overlaps) && !ui.some(overlaps);
  }
  function contact(part,world,h,v,r) {
    if(!v || !nums(v.x,v.y) || !r || r.evade || r.invuln || r.queued ||
       !(r.dmg>0 || r.guard || r.parry)) return null;
    const z=sample(part,world,h);
    if(!z || z.phase!=='active')return null;
    return {id:z.id,segment:z.segment,index:z.index,kind:r.guard||r.parry?'guard':'hit',point:xy(v.x,v.y)};
  }
  const api=Object.freeze({sample,screen,clear,piece,contact});
  if(typeof module!=='undefined' && module.exports) module.exports=api;
  else if(root && !root.SideFxP4) root.SideFxP4=api;
})(typeof window!=='undefined'?window:null);
