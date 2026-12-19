// 只接梦二两圈及接球赌约三列。共用首批的原生绘制和接触入口，不再装战斗钩子。
(function () {
  'use strict';
  const G=window.G, previous=G?.sideFx, part=Number(document.documentElement.dataset.part);
  const bind=part===3 ? window.SideFxF45 : part===6 ? window.SideFxF46 : null;
  const art=part===3 ? window.JOJO_FX_F45 : window.JOJO_FX_F46;
  if (!previous || !bind || !art?.image || !art.parts || !G.D?.img) return;
  const key='episode-fx/'+art.format;
  G.D.img[key]=art.image;
  G.image(key);
  const xy=(x,y)=>({x,y}), marks=new WeakMap();
  function contact(h,victim,result) {
    const mark=bind.contact(part,G.world,h,victim,result);
    if (!mark) return previous.contact(h,victim,result);
    if (!marks.has(h) || victim===G.world.player) marks.set(h,mark);
  }

  // 盘面固定在屏幕坐标系，右上缺齿不能随施法者翻面。轴心取像素中心而不是格线。
  function clock(z, mark, put) {
    const c=z.center, hot=z.phase==='active', p=z.p;
    if (z.segment==='inner') {
      put('arc',c);
      put('gap',c);
      put('arc',c,{flipY:true});
      put('arc',c,{flipY:true,flip:true});
      // 预警和生效各用本圈的原进度。量化为刻度，不读全局时钟。
      put('hand',c,{turn: -30*(hot ? 9+Math.floor(p*3) : Math.floor(p*9))});
      put('hub',c);
    } else {
      const r=hot && mark?.kind==='hit' ? .5-.5*Math.cos(Math.PI*Math.min(1,p*1.5)) : 0;
      const reach=z.rx-(z.rx-8)*r;
      for (let i=0;i<24;i++) {
        if (i===21 || i===0 || i===12) continue;
        const a=i*Math.PI/12, lit=(24-i)%24;
        const pt=xy(c.x+Math.cos(a)*(z.rx-2),c.y+Math.sin(a)*(z.ry-2));
        put(i%6===0?'hour':'tooth',pt,{alpha:hot || lit<=24*p ? 1:.52});
      }
      put('moon',xy(c.x-reach,c.y));
      put('moon',xy(c.x+reach,c.y),{flip:true});
    }
    if (mark?.kind==='guard') {
      const side=mark.point.x<c.x?-1:1;
      put('chip',xy(c.x+side*(z.rx-5+p*3),c.y-3-p*7),{flip:side<0});
    }
  }

  // 票带沿各自原判定边界出纸，逐节避开球、落点和提示。跳节不挤压相邻节。
  function bill(z, mark, put) {
    const c=z.center, hot=z.phase==='active', p=z.p;
    const y=z.top.y, guard=mark?.kind==='guard', hit=mark?.kind==='hit';
    const count=hot ? 6-Math.floor(p*(hit?3:5)) : 1+Math.floor(p*6);
    const cut=z.strips.length<6;
    for (const pt of z.strips) {
      const j=(pt.y-Math.ceil(y))/8;
      if (j<count) put(hot || j<Math.floor(6*p)-1?'punch':'strip',pt,{flip:z.segment==='right'});
    }
    // 盖章处与接球点重合时，原框的四角仍显示票首；不是新判定，不让位给被裁掉的中段。
    for (const dir of [-1,1]) {
      const flip=dir===1, rail=c.x+dir*(z.rx-4), opt={flip};
      put('head',xy(rail,y+5),opt);
      put('head',xy(rail,z.bottom.y-5),{flip,flipY:true});
      if (cut) {
        // 中段被接球框切空时，用本段上下两排票齿标全宽，仍逐枚检查禁画框。
        put('head',xy(c.x+dir*4,y+5),opt);
        put('head',xy(c.x+dir*4,z.bottom.y-5),{flip,flipY:true});
        put('punch',xy(rail,z.bottom.y-13),opt);
      }
      for (let i=1;i<=3;i++) put('chad',xy(rail,y+6+i*10),{flip,alpha:hot||p>i*.2?1:.5});
      if (hot && hit)
        put('chad',xy(rail-dir*(2+Math.floor(p*6)),y+16+Math.floor(p*22)),opt);
    }
    if (hot || p>.16) {
      const bend=Math.min(z.bottom.y-10,y+8*count-1);
      put(guard?'slip':'stub',xy(c.x,bend),{flip:z.segment==='right'});
    }
    if (z.stamp) put('seal',z.stamp);
    if (hit) put('mark',mark.point);
  }

  function draw(P,h,cx,cy) {
    const z=bind.sample(part,G.world,h);
    if (!z) return previous.draw(P,h,cx,cy);
    const src=G.pix(key);
    if (!src?.u32 || src.w!==art.size[0] || src.h!==art.size[1]) return false;
    const hot=z.phase==='active', alpha=hot ? 1 : .73+.27*z.p;
    // 普通与窄屏的接球提示都在画面上沿；给原始 HUD 留出余量。
    const ui=part===6 ? [{x0:cx,x1:cx+P.w-1,y0:cy,y1:cy+36}] : [];
    const layers=[[],[]];
    let valid=true;
    function put(name,point,{flip=false,flipY=false,alpha:opacity=1,turn=0}={}) {
      const item=art.parts[z.id+'_'+name];
      if (!item) { valid=false; return; }
      const v=bind.piece(z,item,point,cx,cy,flip,flipY,ui);
      // 票带、印角、纸屑等整块做避让，禁画区内不补点，也不重放通用荆棘。
      if (!v) return;
      const {sx,sy,w,h}=v;
      if (sx+w>src.w || sy+h>src.h) { valid=false; return; }
      // 引擎原生只支持水平镜像。垂直翻面等价于先水平翻面、再绕同一轴旋转半周。
      const [u,t]=item.pivot;
      const variant=G.px.variant(src,sx,sy,w,h,{flip:v.flip!==v.flipY,
        rotDeg:v.flipY?180:turn,ax:u+.5,ay:t+.5});
      layers[v.layer==='back'?0:1].push([variant,v.x+(v.flip?w-1-u:u)+.5,
        v.y+(v.flipY?h-1-t:t)+.5,1,alpha*opacity]);
    }
    const mark=hot ? marks.get(h) : null;
    if (z.id==='F45') clock(z,mark,put);
    else bill(z,mark,put);
    if (!valid || !(layers[0].length+layers[1].length)) return false;
    for (const layer of layers) for (const args of layer) G.px.stamp(P,...args);
    return true;
  }
  G.sideFx={...previous,contact,draw};
})();
