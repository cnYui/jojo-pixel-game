// 第三部：形态均以章节原生的作用面为准。神灯和人偶出现前没有对应的可用段。
window.G.installFieldFx?.(3,{
  F02({z,hot,p,put,at,both,each,mix,x,y,rx,ry,left,right,top,bottom,hit,guard,contact,down}) {
    // 机舱教学框会盖住最下方的翼根。根仍在原轨上，粉鳞从根部向上散开。
    const lift=Math.max(0,y-128);
    if(hot&&p>.8){at(-7,-lift,'sting');return;}
    if(!down) {
      z.rails.forEach(([a,b],i)=>{
        const t=hot?1:Math.min(1,p*(i?1:1.18));
        const u=mix(a.x+12,b.x-12,t);
        each(8,(j,r)=>put('scale',mix(a.x+3,b.x-3,r),a.y,j%2===0,!!i,r<=t?.97:.44));
        put(guard?'fin':'wing',u,y,false,!i);
        put('fin',u+4,y,true,!i);
        if(lift>0) {
          const h=Math.max(1,Math.ceil(lift/6));
          each(h,(j,r)=>put('scale',u+(i?1:-1)*j,a.y-lift*(j+1)/h,i===1));
          each(8,(j,r)=>put('scale',mix(a.x+3,b.x-3,r),a.y-lift+(j%2)*2,i===1,!!i,r<=t?1:.6));
          put(guard?'fin':'wing',u,a.y-lift,i===1,!!i);
        }
      });
    } else {
      const reach=hot?p*rx:rx*(1-p);
      both(d=>{
        at(d*reach,-ry+8,'shear',d<0);
        if(lift>ry-8)at(d*(1+reach*.7),-lift,'shear',d<0,true);
        at(d*reach,ry-8,'shear',d<0,true);
        at(d*(rx-2),0,'fin',d>0,d<0);
      });
    }
    if(hit)both(d=>put('scale',contact.x+d*(3+8*p),contact.y-5*p,d>0));
  },
  F04({z,hot,p,put,at,both,each,x,y,rx,ry,left,right,top,bottom,hit,guard,contact,middle,reverse}) {
    if(middle) {
      each(3,(i,f)=>both(d=>at(d*(rx-6),-ry+6+f*(2*ry-12),'brace',d<0)));
      put('lock',x,top+(hot?1:p)*(2*ry-14));
    } else {
      const sign=reverse?-1:1,edge=z.outer.x,reach=hot?(guard?8:hit?20:18*(1-p)):15*p;
      each(4,(i,f)=>{
        const yy=top+7+(2*ry-14)*f;
        put('rib',edge+sign*(reach+(i%2)*3),yy,reverse,false,1,guard?sign*15:0);
        put('brace',z.inner.x,yy,!reverse);
      });
    }
    if(hit)both(d=>put('rivet',contact.x+d*(4+9*p),contact.y-7*p,d>0));
    else if(hot&&!guard)both(d=>at(d*6,3-13*p,'steam',d>0));
  },
  F05({z,hot,p,put,at,both,each,mix,x,y,rx,ry,left,right,top,bottom,hit,guard,down}) {
    if(!down) {
      const tension=hot?(hit?1:1-p):p;
      each(15,(i,f)=>{
        const v=(i%2?1:-1)*(1-tension)*2;
        put(tension>.7?'strip':'coil',mix(left+1,right-8,f),y+v);
      });
      both(d=>at((rx-3)*d,0,'hinge',d>0));
    } else {
      const t=hot?1-p:p, pin=top+3+Math.min(1,t*1.7)*(2*ry-20);
      put('hinge',x,pin);
      put('lip',x-4,top+5);
      put('lip',x+4,bottom-5,true,true);
      if(!guard)put('blade',x,pin,false,false,1,65*(1-t));
    }
  },
  F07({hot,p,put,at,both,each,x,y,rx,ry,hit,guard,contact}) {
    const close=hot?(guard?1-p:p):0;
    at(0,ry,'base');
    both(d=>{
      at(d*(rx-8),ry-2,'leaf',d>0);
      at(d*(rx-9)*(1-close),ry-3-(hot?5:p*5),'lip',d>0,false,1,guard?d*25:-d*30*close);
    });
    at(0,ry-4-(hot?6:p*6),'bud');
    if(hit)each(7,i=>{const a=i*2*Math.PI/7;
      put('seed',contact.x+Math.cos(a)*(5+13*p),contact.y-3+Math.sin(a)*(3+6*p));});
  },
  F08({z,hot,p,put,at,both,each,mix,x,y,rx,ry,hit,guard,contact}) {
    const inner=z.segment==='inner';
    both(d=>{
      const a=d*(rx-5), q=inner?'small':'node';
      at(a,0,q,d>0);
      at(a,-1,'twig',d>0,d<0);
      at(0,d*(ry-3),'small');
      if(!inner)at(a-d*12,0,'fork',d>0,d>0);
      const end=hit?contact.x-x:0;
      if(!hit||p<.53)at(mix(a,end,hot?(hit?Math.min(1,p*2):1-p):p*.78),
        hit?(contact.y-y)*Math.min(1,p*2):guard?d*6:0,'pulse',d>0);
    });
  },
  F09({z,hot,p,put,at,both,each,mix,x,y,rx,ry,left,right,top,bottom,hit,guard,middle,reverse}) {
    const rise=hot?1:p;
    both(d=>at(d*8,ry,'mud',d>0));
    if(hot&&!hit&&!guard&&p>.46)return;
    if(middle) {
      at(0,(1-rise)*(ry-6),'mold');
      both(d=>at(d*10,-ry+6,'shell',d>0));
    } else {
      both(d=>each(3,(i,f)=>at(d*(rx-6),ry-f*rise*(2*ry-16),'wall',d>0)));
    }
    if(hit)each(5,i=>at((i%2?1:-1)*(5+9*p),-ry+6+i*9+p*6,'shell',i%2===1));
    if(guard||hit)put('crack',x,y-5,reverse);
  },
  F12({hot,p,at,both,each,rx,ry,hit,guard}) {
    // 影池持续时间长于常规攻击，以最后一个活跃步之前的区间反向剥离。
    const extent=hot?Math.min(1,(1-p)*3.3):p;
    both(d=>{
      // 暗底不能只靠黑色影阶读区，四对原紫色折角从首帧起界定池缘。
      at(d*(rx-5),2,'corner',d>0,false,1);
      at(d*(rx-5),-2,'corner',d>0,true,1);
      at(d*7,ry-1,'corner',d>0,false,1);
      at(d*7,1-ry,'corner',d>0,true,1);
      if(extent>.05)at(d*19,6,'step',d>0);
      if(extent>.37)at(d*11,1,'mid',d>0);
      if(extent>.70)at(d*6,-4,'thin',d>0);
    });
    if(hot&&p<.9)at(0,-ry+1+Math.min(1,p*3)*(guard?2:8),'axe');
  }
});
