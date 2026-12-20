/* 统一敌方大招世界锚点绑定（合并原 bind-P3/P4/P5/P6/F45/F46），不注册时钟、战斗事件或绘制钩子。 */
(function(root) {
  'use strict';
  const xy=(x,y)=>({x,y}), nums=(...v)=>v.every(Number.isFinite);
  function clear(z,x,y,w,h,ui=[]) {
    if (!z || !nums(x,y,w,h) || w<=0 || h<=0 || !Array.isArray(ui)) return false;
    if (z.id==='F46' && z.keep?.length!==2) return false;
    const overlaps=b=>!b || !nums(b.x0,b.x1,b.y0,b.y1) || (x<=b.x1 && x+w>b.x0 && y<=b.y1 && y+h>b.y0);
    return !z.keep?.some(overlaps) && !ui.some(overlaps);
  }
  const screen=(pt,cx,cy)=>pt && nums(pt.x,pt.y,cx,cy) ? xy(pt.x-cx,pt.y-cy) : null;
  function makeBind(routes, mode) {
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
      const center=xy(h.x,h.y), left=xy(h.x0,h.y), right=xy(h.x1,h.y), top=xy(h.x,h.y0), bottom=xy(h.x,h.y1);
      const z={id:rule.id,segment:rule.order[index],index,phase:h.phase,p,center,left,right,top,bottom,
        rx:h.rx,ry:h.ry,x0:h.x0,x1:h.x1,y0:h.y0,y1:h.y1,flip:false};
      if (mode==='F45') {
        if (c.data.boss!==a || h.shape!=='ellipse') return null;
        z.axis=center;
        if (index===0) { z.dial=xy(Math.round(h.x)-19,Math.round(h.y)-12); z.hand=xy(Math.round(h.x)-9,Math.round(h.y)-7); }
        return z;
      }
      if (mode==='F46') {
        const ball=c.data.catch;
        if (h.shape!=='rect' || !ball || !nums(ball.x,ball.time) || ball.time<0) return null;
        const y=134-13-56*Math.max(0,1-ball.time/.85), x=Math.round(h.x);
        const box=(bx,by,l,r,t,b)=>({x0:Math.floor(bx-l),x1:Math.ceil(bx+r),y0:Math.floor(by-t),y1:Math.ceil(by+b)});
        z.ball=xy(ball.x,y); z.landing=xy(ball.x,134);
        z.keep=[box(ball.x,y,7,7,7,7),box(ball.x,134,16,16,20,7)];
        z.strips=[];
        for (let yy=Math.ceil(h.y0);yy+7<=h.y1;yy+=8) if (clear(z,x-4,yy,9,8)) z.strips.push(xy(x,yy));
        z.stamp=z.segment==='middle' && hot && clear(z,x-4,Math.round(h.y)-4,9,9) ? center : null;
        return z;
      }
      z.role=rule.role; z.shape=h.shape; z.axis=center;
      const vertical=z.segment==='down', inward=rule.form==='walls'&&index===2;
      z.start=vertical ? top : inward ? right : left;
      z.end=vertical ? bottom : inward ? left : right;
      z.corners=h.shape==='rect'?[xy(h.x0,h.y0),xy(h.x1,h.y0),xy(h.x1,h.y1),xy(h.x0,h.y1)]:null;
      if (h.shape==='rect') z.rails=vertical ? [[z.corners[0],z.corners[3]],[z.corners[1],z.corners[2]]] : [[z.corners[0],z.corners[1]],[z.corners[3],z.corners[2]]];
      if (rule.form==='walls') { z.outer=index===1?null:z.start; z.inner=index===1?null:z.end; z.upright=[top,bottom]; }
      if (rule.form==='rings') z.ring=[right,bottom,left,top];
      return z;
    }
    function piece(z,item,point,cx,cy,flip=false,flipY=false,ui=[]) {
      if (!z || !Array.isArray(item?.rect) || !Array.isArray(item?.pivot) ||
          !point || !nums(point.x,point.y,cx,cy) || (item.set && item.set!==z.id)) return null;
      const [sx,sy,w,h]=item.rect,[u,v]=item.pivot;
      if (![sx,sy,w,h,u,v].every(Number.isInteger) || sx<0 || sy<0 || u<0 || v<0 || u>=w || v>=h) return null;
      if (mode==='F45' && (item.point==='pivot' || item.dir==='ccw')) { flip=false; flipY=false; }
      if (mode==='F46' && item.point==='middle' && !z.stamp) return null;
      const x=Math.round(point.x)-(flip?w-1-u:u), y=Math.round(point.y)-(flipY?h-1-v:v);
      return clear(z,x,y,w,h,ui) ? {sx,sy,w,h,x:x-cx,y:y-cy,flip,flipY,layer:item.layer} : null;
    }
    function contact(part,world,h,v,r) {
      if (!v || !nums(v.x,v.y) || !r || r.evade || r.invuln || r.queued || !(r.dmg>0 || r.guard || r.parry)) return null;
      const z=sample(part,world,h);
      return z && z.phase==='active' ? {id:z.id,segment:z.segment,index:z.index,kind:r.guard||r.parry?'guard':'hit',point:xy(v.x,v.y)} : null;
    }
    return Object.freeze({sample,screen,clear,piece,contact});
  }
  const R=(id,part,fight,cid,form,name,order,role)=>({id,part,fight,cid,form,name,order,role});
  const SETS={
    SideFxP3:[[R('F02',3,'b1b_towergray','towergray','cross','灰塔·触须穿行',['across','down'],'wing'),R('F04',3,'b04_strength','strength','walls','力量·船舱合拢',['left','middle','right'],'rib'),R('F05',3,'b05_devo','devo_doll','cross','黑檀恶魔·怨恨突袭',['across','down'],'spring'),R('F07',3,'b08_empress','empress','chase','女帝·血肉侵蚀',['landing'],'calyx'),R('F08',3,'b11_lovers','lovers','rings','恋人·脑神经折磨',['inner','outer'],'synapse'),R('F09',3,'b14b_judgement','judgement','walls','审判·泥偶围杀',['left','middle','right'],'clay'),R('F12',3,'b20a_seth','alessi','pool','赛特神·影子退龄',['pool'],'shadow')]],
    SideFxP4:[[R('F14',4,'b_pro2_aqua','aqua','cross','水项链·伏流突刺',['across','down'],'pipe'),R('F16',4,'b04a_surface','surface','counter','表面·同步反制',['contact'],'hinge'),R('F18',4,'b14c_ward','highway','drain','公路之星·追踪吸取',['drain'],'sole'),R('F19',4,'b12_atomheart','yoshihiro','walls','原子心之父·写真囚笼',['left','middle','right'],'film'),R('F20',4,'b15_superfly','toyohiro','lanes','超级飞人·铁塔反射弹',['upper','middle','lower'],'rivet'),R('F22',4,'b11b_sha','sha','chase','枯萎穿心攻击·热源引爆',['landing'],'wheel')]],
    SideFxP5:[[R('F25',5,'b_p5_ch3_2','zucchero','pool','柔软机器·甲板瘪陷',['pool'],'deck'),R('F26',5,'b_p5_ch3_3','sale','lanes','工艺品·动能齐射',['upper','middle','lower'],'case'),R('F27',5,'b_p5_ch4_1','formaggio','counter','小脚·剃刀缩身',['contact'],'scale'),R('F28',5,'b_p5_ch4_3','illuso','walls','镜中人·双面夹击',['left','middle','right'],'mirror'),R('F31',5,'b_p5_ch7_3','tiziano','counter','面部特写·反话指令',['contact'],'lobe'),R('F33',5,'b_p5_final_2','secco','chase','绿洲·软地潜袭',['landing'],'sand')]],
    SideFxP6:[[R('F35',6,'p6_boss_01','p6_gwess','walls','咕咕玩偶·合笼',['left','middle','right'],'bar'),R('F36',6,'p6_boss_03','p6_mcqueen','counter','通往地狱的公路·牵连',['contact'],'link'),R('F38',6,'p6_boss_06','p6_sports-maxx','chase','Limp Bizkit·隐尸围猎',['landing'],'wake'),R('F39',6,'p6_boss_07','p6_kenzo','rings','龙之梦·凶位标定',['inner','outer'],'compass'),R('F41',6,'p6_boss_09','p6_miu-miu','counter','监狱摇滚·第四条记忆',['contact'],'wax')]],
    SideFxF45:[[R('F45',3,'b13b_death13','death13','rings','死神十三·梦境圆斩',['inner','outer'])],'F45'],
    SideFxF46:[[R('F46',6,'p6_boss_04','p6_miraschon','walls','讨债人·清算线',['left','middle','right'])],'F46'],
  };
  if (root) for (const [k,[rs,m]] of Object.entries(SETS)) if (!root[k]) root[k]=makeBind(rs,m);
})(typeof window!=='undefined'?window:null);
