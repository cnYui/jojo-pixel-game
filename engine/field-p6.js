// 第六部：五套不同材质均从共用引擎读取第六部战斗对象。不改玩法，也不对接球、记忆或方向作推断。
(function(G){
const prior=G.sideFx;
let surface,metal;
// 两次实心判定不留空扇区。明暗相邻的盘纹即使去色也能看清，且两盘重合时不产生闪烁。
function hatch(z,hot){
  if(!surface || z.shape!=='ellipse')return;
  const {P,cx,cy}=surface,{x,y}=z.center,{rx,ry}=z;
  const light=G.px.rgb(hot?'#fff5cb':'#f4b747'),ink=G.px.rgb('#161a29');
  // 后画的外盘不能洗掉内盘的齿和生效色，沿用这个罗盘原有的八色。
  metal??=new Set(['#161a29','#263448','#235e60','#398c78','#82d6a6','#ad6737','#f4b747','#fff5cb'].map(c=>G.px.rgb(c)));
  const pixels=P.u32;
  for(let j=Math.ceil(y-ry);j<=y+ry;j++){
    const v=(j-y)/ry;
    for(let i=Math.ceil(x-rx);i<=x+rx;i++){
      const u=(i-x)/rx;
      if(u*u+v*v>1)continue;
      const weave=(Math.abs(i-Math.round(x))+Math.abs(j-Math.round(y)))&3;
      if(weave>=2)continue;
      const sx=Math.round(i-cx),sy=Math.round(j-cy);
      if(sx<0 || sy<0 || sx>=P.w || sy>=P.h)continue;
      if(z.segment==='outer' && metal.has(pixels[sy*P.w+sx]))continue;
      G.px.dot(P,sx,sy,weave?ink:light);
    }
  }
}
G.installFieldFx?.(6,{
  F35({hot,p,hit,guard,middle,at,each,both,rx,ry}) {
    if(middle){
      const open=hot?(hit?0:p):1-p;
      at(0,0,'lock',false,false,1,Math.round(3*open)*15);
      both(d=>at(d*7,ry-2,'foot',d>0));
      if(!guard)at(0,8-13*(hit?p:1-open),'tongue');
    } else {
      const u=hot?(hit?1:1-.45*p):p;
      both(d=>{
        at(d*(rx-2),-ry+9,'arch',d>0);
        each(4,(i,f)=>at(d*(rx-2),-ry+12+(2*ry-21)*f*u,'grill',d>0));
        at(d*(rx-2),ry-1,'foot',d>0);
      });
      if(hit)at(0,3-10*p,'tongue');
    }
  },
  F36({z,hot,p,hit,guard,x,y,at,put,each,mix,contact}) {
    const a=z.start.x+2,b=z.end.x-2;
    each(5,(i,f)=>{
      const shift=(i%2?1:-1)*(hot?0:4*(1-p));
      const u=mix(a,b-10,f);
      put(guard?'press':'loop',u,y+shift);
      if(i<4)put('link',u+8,y);
    });
    if(hit){
      const d=contact.x<x?-1:1;
      at(d*(27-5*Math.sin(Math.PI*p)),0,'dent',d<0);
    } else if(hot&&!guard)put('drop',b-5,y-5+6*p);
  },
  F38({hot,p,hit,guard,at,both,rx,ry}) {
    const close=hot?(guard ? .4 : 1-p):p;
    both(d=>{
      at(d*(rx-1),ry-4,'wake',d>0);
      at(d*11,ry-1,'ripple',d>0);
      if(!hot||guard||p<.6){
        at(d*(rx-2-8*close),ry-5,guard?'short':'tooth',d>0);
        at(d*(rx-2-9*close),5-5*close,'short',d>0);
      }
    });
    if(hit)at(0,-7*p,'crest');
  },
  F39({z,p,hot,hit,guard,at,each,rx,ry}) {
    hatch(z,hot);
    // 四个方位同权，不给单个象限留白。两圈独立驱动，轴心始终封住。
    const outer=z.segment==='outer';
    const sweep=outer?-1:1;
    const k=hot?(guard?1-p:1):Math.min(1,p*(outer?1:1.32));
    const angle=sweep*Math.round(k*5)*15;
    // 轮齿连成完整盘缘，四个扇瓣之间也有同样的危险提示。
    each(outer?20:12,i=>{
      const turn=angle+i*(outer?18:30);
      const a=turn*Math.PI/180;
      at(Math.cos(a)*(rx-4),Math.sin(a)*(ry-3),'tick',false,false,.86,turn);
    });
    each(4,i=>{
      const a=(i*90+angle)*Math.PI/180;
      const dx=Math.cos(a),dy=Math.sin(a),turn=i*90+angle;
      if(!hot||hit||guard||p<.55)
        at(dx*(rx-2),dy*(ry-1),'fan',false,false,1,turn);
      at(dx*(rx-10),dy*(ry-9),'rim',false,false,1,turn);
      if(hit)at(dx*(rx-4),dy*(ry-3),'dent',false,false,1,turn);
    });
    at(0,0,'hub');
  },
  F41({hot,p,hit,guard,at,each,both,rx,ry}) {
    // 压印只在地砖上发生，不绘数字、按键或伪造的记忆线索。
    each(4,i=>at(16*i-rx+1,ry-1,'tile'));
    const k=hot?1:p;
    each(3,i=>{
      const u=(i-1)*17;
      if(i!==0||k<.7)at(u,ry-4,'wax',i===2);
      else at(u,ry-4,'press');
    });
    if(!hot||guard||hit)at(-17,ry-4-(1-k)*8,guard?'press':'wax',true);
    if(hit)both(d=>at(-17+d*(6+5*p),ry-6-p*7,'curl',d>0));
    else if(hot&&!guard)both(d=>at(-17+d*7,ry-7,'shave',d>0));
  }
});
// 只在本部同步绘制期间借用原像素会话；是否落笔仍由公共层校验后分派给 F39。
if(G.sideFx && G.sideFx!==prior){
  const draw=G.sideFx.draw;
  G.sideFx.draw=function(P,h,cx,cy){
    if(h?.standFx!=='rings')return draw.apply(this,arguments);
    const before=surface;
    surface={P,cx,cy};
    try{return draw.apply(this,arguments);}finally{surface=before;}
  };
}
})(window.G);
