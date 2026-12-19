// 章节战斗的世界像素层。保留已有特效回调，只有经原战斗、持有者、招名和原判定体核准的段才接管。
(function(G) {
  'use strict';
  const part=Number(document.documentElement.dataset.part);
  const art=window['JOJO_FX_P'+part], bind=window['SideFxP'+part], prior=G.sideFx;
  if (!art?.image || !art.parts || !art.groups || !bind || !prior || !G.D?.img) return;
  const key='episode-fx/'+art.format;
  const pt=(x,y)=>({x,y}), mix=(a,b,t)=>a+(b-a)*t, both=fn=>{fn(-1);fn(1);};
  const marks=new WeakMap();
  G.installFieldFx=(index,drawers)=>{
    if(index!==part) return;
    G.D.img[key]=art.image;
    G.image(key);
    function contact(h,v,r) {
      const mark=bind.contact(part,G.world,h,v,r);
      if(!mark || !drawers[mark.id])return prior.contact(h,v,r);
      if(!marks.has(h) || v===G.world.player)marks.set(h,mark);
    }
    function draw(P,h,cx,cy) {
      const z=bind.sample(part,G.world,h);
      if(!z || !drawers[z.id])return prior.draw(P,h,cx,cy);
      const group=art.groups[z.id],src=G.pix(key);
      if(!src?.u32 || src.w!==art.size[0] || src.h!==art.size[1] ||
         group?.part!==part || group.slot!=='U' || group.source!==h.tag ||
         group.lookup!==h.owner.cid || group.battle!==G.world.fight.id ||
         group.bodies?.[z.index]!==z.segment) return false;
      const hot=z.phase==='active', p=z.p, mark=hot?marks.get(h):null;
      const {x,y}=z.center, rx=z.rx, ry=z.ry, left=z.left.x, right=z.right.x, top=z.top.y, bottom=z.bottom.y;
      const layers=[[],[]];
      let valid=true;
      // 使用引擎的离散像素变体；绕源图轴心变换，镜头和镜像锚点各算一次。
      function put(name,u,v,flip=false,flipY=false,alpha=1,turn=0) {
        const item=art.parts[z.id+'_'+name], point=pt(u,v);
        const a=bind.piece(z,item,point,cx,cy,flip,flipY);
        if(!a || a.sx+a.w>src.w || a.sy+a.h>src.h) {valid=false;return;}
        const [i,j]=item.pivot;
        const variant=G.px.variant(src,a.sx,a.sy,a.w,a.h,
          {flip:a.flip!==a.flipY,rotDeg:(a.flipY?180:0)+turn,ax:i+.5,ay:j+.5});
        const dx=a.x+(a.flip?a.w-1-i:i)+.5,dy=a.y+(a.flipY?a.h-1-j:j)+.5;
        layers[a.layer==='back'?0:1].push([variant,dx,dy,1,(hot?1:.7+p*.3)*alpha]);
      }
      const at=(dx,dy,name,flip=false,flipY=false,alpha=1,turn=0)=>put(name,x+dx,y+dy,flip,flipY,alpha,turn);
      const each=(n,fn)=>{for(let i=0;i<n;i++)fn(i,i/Math.max(1,n-1));};
      drawers[z.id]({z,hot,p,put,at,both,each,mix,x,y,rx,ry,left,right,top,bottom,
        hit:mark?.kind==='hit',guard:mark?.kind==='guard',contact:mark?.point,
        middle:z.segment==='middle',reverse:z.segment==='right',down:z.segment==='down'});
      if(!valid || !(layers[0].length+layers[1].length))return false;
      for(const layer of layers)for(const args of layer)G.px.stamp(P,...args);
      return true;
    }
    G.sideFx={...prior,contact,draw};
  };
})(window.G);
