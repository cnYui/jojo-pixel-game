// 第五部：仅在原判定存续时铺图，反向、镜面、潜航都不写入角色或战斗状态。
window.G.installFieldFx?.(5,{
  F25({p,hot,hit,guard,at,both,each,rx,ry}) {
    // 生效段按长池自身进度开合；先把气孔压平，再收最后一层折线。
    const fold=hot?(guard ? .33 : 1)*Math.min(1,3*(1-p)):p;
    each(4,i=>at(-rx+1+i*16,ry-4,'deck'));
    if(hot&&p>.84){
      each(4,i=>at(-23+i*15,ry-7,'flat'));
      return;
    }
    both(d=>{
      at(d*(rx-2),ry-5,'vent',d>0);
      each(2,i=>at(d*(4+11*i),ry-4-5*fold,'fold',d<0));
      if(hot&&hit){
        const u=(p*2+(d>0 ? .5 : 0))%1;
        at(d*(rx-7-u*4),ry-7-u*10,'bubble',d>0);
      }
    });
  },
  F26({z,p,hot,hit,guard,put,each,y,mix}) {
    const a=z.start.x,b=z.end.x;
    const u=hot?(hit?p:guard ? .08 : 0):.3*p;
    each(5,(i,f)=>{
      const root=mix(a+21,b-16,f);
      if(!hot||p<.32)put('case',root,y,i%2===1);
      if(!hot||hit||guard){
        const tip=root-6+9*u;
        put('slug',tip,y);
        if(hot)put(guard?'flat':'tail',tip,y);
      } else put('chip',root-4,y-4+4*p,i%2===1);
    });
  },
  F27({hot,p,hit,guard,at,both,each,rx,ry}) {
    each(4,i=>at(-rx+1+16*i,ry-5,i<2?'wide':'tight'));
    if(!hot||hit||guard)at(-17,3,guard?'half':'claw',hot);
    if(!hot||guard||hit)at(2,4,'half');
    at(18,4,'mini');
    if(hit)at(17-6*p,3,'claw',true);
  },
  F28({z,p,hot,hit,guard,contact,middle,reverse,x,y,rx,ry,put,at,each,mix}) {
    // 每个镜片单独读回调。左右同帧起，中央晚到，不从共享命中集合推算碎片。
    const k=hot?1:p;
    for(const d of [-1,1]){
      at(d*(rx-1),-ry+1,'rail',d>0);
      at(d*(rx-1),ry-1,'rail',d>0,true);
    }
    if(guard)return;
    each(3,(i,f)=>{
      const d=middle?(i%2?-1:1):reverse?-1:1;
      const ax=middle?x-d*(rx-1):z.outer.x+d;
      const u=mix(ax,x-d*5,k),v=y+(f-.5)*(2*ry-19);
      if(!hot)put(i%2?'near':'far',u,v,i%2?d>0:d<0);
      else put('back',x+d*(2+i),v,d>0);
    });
    if(hit)each(4,i=>{
      const d=contact.x<x?-1:contact.x>x?1:reverse?-1:1;
      at(d*(5+6*p+(i%2)*2),-ry+8+10*i,'chip',d<0,i>1);
    });
  },
  F31({hot,p,hit,guard,at,put,contact,both,rx,ry,mix,x,y}) {
    // 不画方向箭头，也不根据朝向假定哪个控制键会被调换。
    both(d=>{
      const flip=hot||p>(d<0 ? .47 : .67);
      at(d*(rx-1),d*(flip?3:-3),'lip',d>0,flip);
      if(!guard&&!hot)at(d*(13-5*p),-d*3,'tone',d<0,flip);
      if(hit)put('turn',mix(contact.x,x+d*13,p),mix(contact.y,y+d*3,p),d<0);
      else if(hot&&!guard)at(d*9,-3*d,'cut',d>0);
    });
    if(!hot||guard)at(0,0,'throat');
  },
  F33({hot,p,hit,guard,at,both,rx,ry}) {
    const h=hot?(guard ? .34 : 1-p):p;
    if(hot&&!guard&&!hit){at(0,ry-4,'pit');return;}
    both(d=>{
      at(d*(rx-8),ry-4-h*6,'ridge',d>0);
      if(h>.4||hot)at(d*(rx-1-(hot?10*p:0)),ry-3,'lip',d>0);
      if(hit)at(d*(3+p*9),-p*7,'clot',d>0);
    });
    if(h>.55||hot)at(0,ry-3,'split');
  }
});
