// 直接跑网页使用的赛季模块，不依赖浏览器、网络、时间或随机数。
'use strict';
const assert = require('node:assert/strict');
global.window={};
require('../../../第七部/游戏/src/tour.js');
const T=window.SBRTour;
const copy=x=>JSON.parse(JSON.stringify(x));
const win={hp:130,maxHp:130,retries:0};
const successes=new Set();
const verify=s=>assert.ok(T.valid(copy(s)),JSON.stringify(s));
function accept(result) {
  assert.equal(result.ok,true,result.reason);
}
function reject(s,fn) {
  const before=copy(s);
  const result=fn();
  assert.equal(result.ok,false);
  assert.ok(result.reason);
  assert.deepEqual(s,before,'失败操作不应改写存档');
}

assert.equal(T.stages.length,3);
assert.equal(T.shop.length,4);
for(const stage of T.stages) {
  assert.equal(stage.routes.length,3);
  for(const key of ['id','name','seconds','risk','stamina','gear'])
    assert.equal(new Set(stage.routes.map(route=>route[key])).size,3,key);
}
const initial=T.create();
verify(initial);
assert.equal(T.ending(initial),null);
assert.equal(T.ranking(initial).length,4);
assert.equal(T.ranking(initial).filter(r=>r.player).length,1);
assert.ok(T.ranking(initial).every(r=>r.time===0));
reject(initial,()=>T.buy(initial,'missing'));
reject(initial,()=>T.start(initial,'missing'));
reject(initial,()=>T.finish(initial,win));
for(const item of T.shop) {
  const s=T.create();
  let n=0;
  while(T.canBuy(s,item.id).ok) {
    const before=copy(s);
    accept(T.buy(s,item.id));
    assert.equal(s.money,before.money-item.price);
    assert.equal(s[item.key],Math.min(before[item.key]+item.amount,item.cap));
    assert.ok(++n<10);
    verify(s);
  }
  reject(s,()=>T.buy(s,item.id));
}

function run(initialState,route,results) {
  const s=copy(initialState);
  const q=T.quote(s,route);
  assert.ok(q.ok,q.reason);
  accept(T.start(s,route));
  verify(s);
  for(const key of ['money','water','feed','gear','stamina']) assert.equal(s[key],initialState[key]-q[key]);
  assert.deepEqual(s.pending,q);
  reject(s,()=>T.start(s,route));
  reject(s,()=>T.buy(s,'water'));
  reject(s,()=>T.finish(s,{...win,hp:0}));
  const reloaded=copy(s);
  accept(T.finish(s,results));
  accept(T.finish(reloaded,results));
  assert.deepEqual(s,reloaded,'保存并恢复后，赛段计时与奖金应保持一致');
  assert.equal(s.stage,initialState.stage+1);
  assert.equal(s.history.length,s.stage);
  assert.equal(s.pending,null);
  const row=s.history.at(-1);
  assert.deepEqual(row.splits,T.splits(initialState));
  assert.equal(s.money,initialState.money-q.money+row.reward);
  assert.equal(row.seconds,q.estimate+row.paceDelta+row.penalty);
  assert.equal(row.seconds+initialState.time,s.time);
  assert.equal(row.rank,T.ranking(s).find(r=>r.player).rank);
  assert.equal(row.stageRank,1+row.splits.filter(other=>other.time<row.seconds).length);
  assert.ok(row.reward>0);
  for(let i=0;i<3;i++) {
    assert.equal(s.rivals[i].time,initialState.rivals[i].time+row.splits[i].time);
    assert.ok(row.splits[i].time>0);
  }
  verify(s);
  reject(s,()=>T.finish(s,results));
  return s;
}

// 同一路线的时间包含节奏、小胜和重试的影响，基准预报不受之后的操作影响。
const base=run(initial,'reef',win);
assert.equal(base.history[0].beats,3);
assert.equal(base.history[0].paceDelta,0);
assert.equal(base.history[0].penalty,0);
const injured=run(initial,'reef',{...win,hp:50});
const retried=run(initial,'reef',{...win,hp:50,retries:2});
assert.ok(injured.time>base.time&&retried.time>injured.time);
assert.ok(base.money>injured.money&&injured.money>retried.money);
assert.notDeepEqual(T.splits(base),T.splits(retried),'对手应按上段的落后时间追赶');
const beatTimes=[];
for(let beats=0;beats<=5;beats++){
  const s=run(initial,1,{...win,beats});
  const row=s.history[0];
  assert.equal(row.beats,beats);
  assert.equal(row.paceDelta,9-3*beats);
  assert.equal(s.time,base.time+9-3*beats);
  beatTimes.push(s.time);
}
const pending=T.create();
accept(T.start(pending,1));
assert.equal(T.valid({...pending,pending:{...pending.pending,beats:6}}),false);
assert.equal(T.valid({...pending,pending:{...pending.pending,beats:5}}),true);
for(const beats of [-1,6,2.5,'2',Infinity,NaN]) reject(pending,()=>T.finish(pending,{...win,beats}));
for(const bad of [{hp:-1},{hp:131},{maxHp:0},{hp:NaN},{retries:-1},{retries:1.5}])
  reject(pending,()=>T.finish(pending,{...win,...bad}));
for(const broken of [null,{}, {...pending, stage:10}, {...pending, money:-2}, {...pending, feed:8},
                     {...pending, pending:{...pending.pending,estimate:1}}, {...pending,rivals:[null,null,null]}])
  assert.equal(T.valid(broken),false);
for(const key of ['seconds','penalty','reward','rank','paceDelta','beats','stageRank']){
  const s=copy(base);s.history[0][key]++;
  assert.equal(T.valid(s),false,key);
}

// 任何赛段都留一条补给驿路，身无分文、无水无粮、马具和体力耗尽也能继续。
let poor=T.create();
for(let i=0;i<3;i++) {
  Object.assign(poor,{money:0,gear:0,stamina:0,water:0,feed:0});
  verify(poor);
  const routes=T.stages[i].routes.filter(route=>T.quote(poor,route.id).ok);
  assert.equal(routes.length,1);
  for(const item of T.shop) reject(poor,()=>T.buy(poor,item.id));
  poor=run(poor,routes[0].id,{hp:1,maxHp:130,retries:3,beats:0});
}
assert.equal(T.ending(poor).id,'finish');
assert.deepEqual(T.splits(poor),[]);
assert.equal(T.ranking(poor).find(r=>r.player).rank,4);
reject(poor,()=>T.start(poor,2));
reject(poor,()=>T.buy(poor,'rest'));

// 从真实初始资源枚举路线，用最少采购证明四种结局均能抵达。
let seasons=0,comebacks=0;
function play(s) {
  if(s.stage===T.stages.length) {
    const end=T.ending(s);
    assert.ok(end.title&&end.text);
    assert.equal(end.id==='champion',T.ranking(s)[0].player);
    if(end.id==='champion'&&s.history[0].rank>1) comebacks++;
    successes.add(end.id);
    seasons++;
    return;
  }
  const i=s.stage;
  for(const route of T.stages[i].routes) {
    const next=copy(s);
    for(const item of T.shop){
      while(next[item.key]<route[item.key]&&T.canBuy(next,item.id).ok) accept(T.buy(next,item.id));
    }
    if(!T.quote(next,route.id).ok) continue;
    for(const results of [win,{...win,hp:31,retries:1,beats:1}]) play(run(next,route.id,results));
  }
}
play(initial);
assert.ok(comebacks>0,'起跑落后仍可争冠');
assert.deepEqual([...successes].sort(),['backer','bond','champion','finish']);
assert.deepEqual(initial,T.create());
console.log(JSON.stringify({seasons,comebacks,endings:[...successes],beatTimes,softlock:false}));
