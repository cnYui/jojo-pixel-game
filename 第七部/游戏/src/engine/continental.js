// 存档只写玩家的决定。每次加载重演同一份账本，不能重复发奖金或重复扣补给。
'use strict';
(() => {
  const R=window.SBRRoad,{legs,field}=R;
  const points=[100,50,40,35,30,25,20,15], prizes=[28,21,17,14,12,10,8,7];
  const shop=[['水袋','water',1,4,5],['饲料','feed',1,3,6],['歇马','power',35,100,10],['换蹄铁','gear',40,100,11]];
  const fresh=()=>({stage:0,phase:'intro',money:25,water:1,feed:1,power:80,gear:90,bond:0,
    racers:field.map(({id,name})=>({id,name,points:0,time:0})),history:[],log:[],training:null});
  const rank=s=>s.racers.slice().sort((a,b)=>Number(!!a.out)-Number(!!b.out)||b.points-a.points||a.time-b.time);
  const training=s=>[1,3,6].includes(s.stage)&&s.training===null;
  const clamp=(n,max)=>Math.max(0,Math.min(n,max));
  const price=(s,i)=>shop[i][4]+(i===0&&s.stage===1?3:i===1&&s.stage===5?3:0);
  const canBuy=(s,i)=>s.phase==='camp'&&shop[i]&&s[shop[i][1]]<shop[i][3]&&s.money>=price(s,i);
  function route(s,n){
    const l=legs[s.stage],hot=l.id===2,hard=[3,7,8].includes(l.id);
    const [water,feed,power,gear,money,base,bond]=[
      [hot?2:1,hard||l.id===6?1:0,hard?36:29,hard?32:20,4,94,0],
      [hot?1:0,0,16,12,0,104,1],
      [0,0,-22,-12,0,120,0]
    ][n];
    const cost={water,feed,power,gear,money};
    const fatigue=Math.max(0,30-s.power+power)+Math.max(0,24-s.gear+gear);
    const delay=Math.ceil(fatigue/3);
    const ok=Object.keys(cost).every(k=>s[k]>=cost[k]);
    return {n,name:[l.fast,l.slow,'随驿车休整'][n],tip:[l.a,l.b,'免费补一袋水，恢复马力和马具。'][n],
      ok,cost,bond,delay,seconds:base+delay+(s.training||0)};
  }
  function split(s){
    return field.slice(1).filter(r=>r.pace.length>s.stage).map(r=>({
      id:r.id,seconds:r.pace[s.stage],penalty:!s.stage&&r.id==='gyro'
    }));
  }
  function finish(s){
    const r=s.run,seconds=r.seconds+12-7*r.hits;
    const order=[{id:'johnny',seconds},...split(s)].sort((a,b)=>Number(!!a.penalty)-Number(!!b.penalty)||a.seconds-b.seconds);
    const place=order.findIndex(x=>x.id==='johnny')+1, reward=prizes[place-1];
    for(const [i,row] of order.entries()){
      const rider=s.racers.find(x=>x.id===row.id);
      rider.points+=row.penalty?1:points[i];
      rider.time+=row.seconds;
      if(rider.id!=='johnny'&&field.find(x=>x.id===rider.id).pace.length===s.stage+1&&s.stage<8)rider.out=true;
    }
    s.money+=reward;
    s.bond+=r.bond;
    s.history.push({stage:s.stage,name:r.name,hits:r.hits,seconds,place,reward,points:points[place-1],
      training:s.training,battle:r.battle,order,bond:r.bond,sprint:!!r.sprint});
    s.phase='result';
  }
  function ending(s){
    if(s.phase!=='end')return null;
    const order=rank(s),pos=order.findIndex(x=>x.id==='johnny')+1;
    const close=s.bond>=4,win=pos===1,rich=s.money>=40;
    const [title,text]=win&&close?['两个人的冠军','我请刻字匠留出一行空白，自己把杰洛的名字刻在了奖杯上。']:
      win?['万众瞩目','闪光灯亮了一整夜。记者问起最后一个弯，我却只记得马鞍旁的那顶帽子。']:
      close?['那不勒斯的约定','朋友们替我守着船舱。把杰洛带回故乡的这段路，我不必一个人走。']:
      pos<=3?['领奖台上的空位','我摘下绶带，一半系在慢舞者的缰绳上，另一半留给了杰洛。']:
      ['走完这段路','名单上，我的名字离第一行很远。我站起身，自己走过了最后一段跳板。'];
    const after=s.choice===1?'我把余款留给沿线的驿站，让下一个没钱的骑手也能喝到水。':
      rich?'我订下了直航的船票。海风吹过，帽檐轻轻抬起来。':'我在货船上替人照料马匹，换到了东渡的船位。';
    return {title,text,after,pos,winner:order[0].name};
  }
  function apply(s,action){
    if(!Array.isArray(action)||action.length!==2||!Number.isInteger(action[1]))return false;
    const [kind,n]=action;
    if(kind==='pack'&&s.phase==='intro'&&[0,1].includes(n)){
      if(!n){s.water+=2;s.feed++;}else s.money+=14;
      s.phase='camp';
    }else if(kind==='buy'&&canBuy(s,n)){
      const [,k,qty,cap]=shop[n];s.money-=price(s,n);s[k]=clamp(s[k]+qty,cap);
    }else if(kind==='train'&&s.phase==='camp'&&training(s)&&n>=-9&&n<=15){
      s.training=n;
    }else if(kind==='go'&&s.phase==='camp'&&n>=0&&n<3){
      const r=route(s,n);
      if(!r.ok)return false;
      for(const [key,value] of Object.entries(r.cost))s[key]=clamp(s[key]-value,key==='money'?999:100);
      if(n===2)s.water=clamp(s.water+1,4);
      s.run={...r,hits:0,answers:[]};s.phase='ready';
    }else if(kind==='battle'&&s.phase==='ready'&&s.run.battle==null&&n>=-6&&n<=12){
      s.run.battle=n;s.run.seconds+=n;
    }else if(kind==='start'&&s.phase==='ready'&&n===0){
      s.phase='race';
    }else if(kind==='sprint'&&n===0&&s.phase==='race'&&!s.run.sprint&&s.water>0&&s.power>=10){
      // 冲刺只准用一次。先记录消耗，再更新所有选手看到的预计成绩。
      s.water--;s.power-=10;s.run.sprint=true;s.run.seconds-=5;
    }else if(kind==='hit'&&s.phase==='race'&&[0,1].includes(n)){
      s.run.hits+=n;s.run.answers.push(n);
      if(s.run.answers.length===3)finish(s);
    }else if(kind==='next'&&s.phase==='result'&&n===0){
      s.stage++;s.run=null;s.training=null;s.phase=s.stage===legs.length?'port':'camp';
    }else if(kind==='home'&&s.phase==='port'&&[0,1].includes(n)){
      s.choice=n;s.phase='end';
    }else return false;
    s.log.push(action);
    return true;
  }
  function restore(log){
    const s=fresh();
    if(!Array.isArray(log)||log.length>300||!log.every(a=>apply(s,a)))return fresh();
    return s;
  }
  Object.assign(R,{fresh,rank,training,price,shop,canBuy,route,split,apply,restore,ending});
})();
