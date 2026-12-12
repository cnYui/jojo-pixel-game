// 只用公开的操作记录重放比赛。穷尽冲线策略的代表组合，防止不可达结局和重复结算。
const assert=require('node:assert/strict');
global.window=global;
require('../../../第七部/游戏/src/data/stages/continental.js');
require('../../../第七部/游戏/src/engine/continental.js');
const R=SBRRoad,results=new Map();
// 同一套路线和击拍，仅改变战斗表现。检查退出恢复、计时、重复奖励及冠军归属。
function combatRun(seconds){
  const s=R.fresh(),act=(k,n=0)=>assert(R.apply(s,[k,n]),k);
  act('pack');
  for(let i=0;i<9;i++){
    if(s.power<30)act('buy',2);
    if(s.gear<25)act('buy',3);
    act('go',1);
    const {money,water,power,gear}=s,base=s.run.seconds;
    for(const invalid of [-7,13,1.5])assert(!R.apply(s,['battle',invalid]));
    act('battle',seconds);
    assert(!R.apply(s,['battle',0]));
    assert.deepEqual([s.money,s.water,s.power,s.gear],[money,water,power,gear]);
    assert.deepEqual(R.restore(s.log),s);
    act('start');
    for(let j=0;j<3;j++)act('hit',1);
    assert.equal(s.history[i].seconds,base+seconds-9);
    assert.equal(s.money,money+s.history[i].reward);
    act('next');
  }
  act('home');
  return R.ending(R.restore(s.log));
}
assert.equal(combatRun(-6).pos,1);
assert.notEqual(combatRun(12).pos,1);
function test(pack,style,bond,hits,sprint,training,choice){
  const s=R.fresh(),act=(k,n=0)=>assert(R.apply(s,[k,n]),k);
  act('pack',pack);
  for(let i=0;i<9;i++){
    if(style!==2){
      for(const j of [2,3,0,1,0,2]){
        const [,k]=R.shop[j];
        if(s[k]<[i===1?2:1,1,65,59][j]&&R.canBuy(s,j))act('buy',j);
      }
    }
    if(training!==null&&R.training(s))act('train',training);
    const route=i<bond?1:style;
    act('go',R.route(s,route).ok?route:2);
    const prepaid=JSON.stringify(s);
    assert(!R.apply(s,['go',2]));
    assert(!R.apply(s,['buy',0]));
    assert.equal(JSON.stringify(s),prepaid);
    act('start');
    if(sprint&&s.water&&s.power>=10){
      const before=s.run.seconds;
      act('sprint');
      assert(!R.apply(s,['sprint',0]));
      assert.equal(s.run.seconds,before-5);
    }
    for(let j=0;j<3;j++)act('hit',Number(j<hits));
    assert(!R.apply(s,['hit',1]));
    for(const k of ['gear','water','feed','power','money'])assert(s[k]>=0);
    assert.equal(s.history.length,i+1);
    if(!i)assert.equal(s.racers[1].points,1);
    act('next');
  }
  act('home',choice);
  assert.deepEqual(R.restore(s.log),s);
  const e=R.ending(s);
  assert.equal(e.pos===1,e.winner==='乔尼');
  results.set(e.title,[pack,style,bond,hits,sprint,training,choice,e.pos]);
}
for(const a of [0,1])for(const b of [0,1,2])for(const c of [0,2,4,6])
  for(const d of [0,1,2,3])for(const e of [0,1])for(const f of [null,-9,15])for(const g of [0,1])test(a,b,c,d,e,f,g);
assert.equal(results.size,5);
assert.deepEqual(R.restore([['pack',0],['go',999]]),R.fresh());
assert.deepEqual(R.restore([['pack',0],['buy',-1]]),R.fresh());
console.log('通过 1152 种赛程组合',Object.fromEntries(results));
