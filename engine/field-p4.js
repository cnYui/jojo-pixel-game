// 第四部：每次只取当前判定体。特别是铁塔，三段即使被夹紧到同一条线上也不重排或错开。
window.G.installFieldFx?.(4,{
  F14({down,p,hot,hit,guard,contact,x,y,rx,ry,top,put,at,each}) {
    if(!down) {
      each(10,i=>at(-60+12*i,0,'tube'));
      each(6,(i,f)=>at((f-.5)*(hot?48:105-43*p),i%2?1:-1,'bead'));
    } else {
      put('rim',x,top);
      each(4,(i,f)=>{
        const h=hot?(1-p)*(ry*2-11):p*(ry*2-11);
        put(guard?'bead':'drop',x+(i%2?2:-2),top+4+h*f);
      });
    }
    if(hit)put('burst',contact.x,contact.y-2);
  },
  F16({p,hot,hit,guard,contact,at,put,both,rx,ry}) {
    const off=hot?(hit?1:guard?3:3+p*7):6-3*p;
    both(d=>{
      at(d*(rx-4),0,'pin',d>0);
      at(-5,d*(ry-2),'slot',false,d<0);
      at(d*11,0,'print',d>0);
      if(!hot||hit||guard||p<.65)at(d*(11-off),-2,'grain',d>0,false,.9);
      at(d*(21-6*(hot?1:p)),guard?-3:0,'pin',d>0);
    });
    if(hit)put('wedge',contact.x-4,contact.y-6*p);
  },
  F18({x,y,p,hot,hit,guard,contact,at,put,both,rx,ry,mix}) {
    both(d=>{
      at(d*(rx-5),0,'heel',d>0);
      at(d*12,ry-4,'heel',d<0);
      at(d*12,-ry+4,'toe',d<0);
      if(!hot || hit || p<.52)at(d*12,d*(4-4*p),'sole',d<0);
    });
    if(hit) {
      at(0,0,'sink');
      both(d=>put('chip',mix(contact.x+d*16,x,p),mix(contact.y+d*6,y,p),d>0));
    } else if(guard)both(d=>at(d*5,d*3,'heel',d<0));
  },
  F19({p,hot,hit,guard,z,middle,put,at,both,each,rx,ry,reverse}) {
    z.corners.forEach((v,i)=>put('corner',v.x,v.y,i===1||i===2,i>1));
    const progress=hot?(hit?1:1-p):p;
    each(4,(i,f)=>{
      if(middle)both(d=>at(d*(rx-1),f*(2*ry-10)-ry+5,'perf',d>0));
      else at((reverse?1:-1)*(rx-14*progress),f*(2*ry-10)-ry+5,'perf',reverse);
    });
    if(middle){
      at(0,(progress-.5)*(2*ry-12),'roll');
      if(progress>.48)at(0,0,'paper',false,hot);
    }
    if(hit)both(d=>at(d*5,d*6,'light',d<0));
    else if(hot&&!guard)at(0,ry-4,'roll',reverse,true);
  },
  F20({z,p,hot,hit,guard,x,y,put,at,each,mix}) {
    const a=z.start.x,b=z.end.x;
    const t=hot?1-p:p;
    each(11,(i,f)=>put(hot&&i%2?'press':'beam',mix(a+2,b-16,f),y,i%2===1));
    for(const edge of [a,b])put('rivet',edge,y,guard);
    each(5,(i,f)=>put('joint',mix(a+12,b-12,f),y+(hit?(i%2?1:-1)*3*p:0),i%2===0));
    // 两束回波共用这一排的端铆。到达端点之后沿同轴折返，不借用相邻排的延迟。
    const u=1-Math.abs(1-2*t);
    put('echo',mix(a,b-5,u),y);
    put('echo',mix(b,a+5,u),y,true);
  },
  F22({p,hot,hit,guard,at,each,both,rx,ry}) {
    const open=hot?(guard?0:1-p):p;
    both(d=>{
      at(d*(rx-3),0,'ash',d<0);
      at(d*(7+open*5),5,'vent',d>0);
    });
    if(!hot||p<.7)at(0,0,'tread',false,false,1,30*Math.floor(open*4));
    if(!hot||hit)at(0,0,'core');
    if(hit)each(5,(i,f)=>at((f-.5)*p*2*(rx-6),-p*(ry-2),'slag',i>2));
    else if(hot&&!guard)at(0,2,'ash');
  }
});
