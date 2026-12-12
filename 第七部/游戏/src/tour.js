// 试玩赛季只保存可序列化的数据。路线扣款与战后结算分开，战败重试或中途读档不重复买票。
'use strict';
(() => {
  const stages = [
    {
      name: '海岸起跑', from: '圣迭戈', to: '沙丘驿站',
      routes: [
        {id:'shore', name:'沿岸大道', tip:'迎海风稳跑，留些水进沙漠', seconds:124, risk:22, water:1, feed:0, stamina:22, gear:16, money:0},
        {id:'reef', name:'退潮礁滩', tip:'抄近路争头名，碎石磨蹄铁', seconds:101, risk:72, water:1, feed:1, stamina:38, gear:35, money:8},
        {id:'pier', name:'渔村便道', tip:'在村口饮马，随商队绕过礁石', seconds:150, risk:6, water:0, feed:0, stamina:0, gear:0, money:0}
      ]
    },
    {
      name: '穿越沙丘', from: '沙丘驿站', to: '峡谷镇',
      routes: [
        {id:'spring', name:'泉眼小径', tip:'借泉水降温，控制马力消耗', seconds:141, risk:31, water:1, feed:1, stamina:25, gear:18, money:4},
        {id:'dune', name:'沙脊直线', tip:'顶风冲坡，备足两袋水', seconds:117, risk:86, water:2, feed:1, stamina:43, gear:28, money:11},
        {id:'oasis', name:'绿洲驿路', tip:'沿途有水槽和干草，路程最长', seconds:173, risk:8, water:0, feed:0, stamina:0, gear:0, money:0}
      ]
    },
    {
      name: '海湾决胜', from: '峡谷镇', to: '海湾终点',
      routes: [
        {id:'bridge', name:'旧铁路桥', tip:'沿桥平稳加速，留意接缝', seconds:120, risk:28, water:1, feed:0, stamina:26, gear:21, money:5},
        {id:'ravine', name:'峡谷飞驰', tip:'贴崖切弯，摔伤会耽搁很久', seconds:96, risk:92, water:1, feed:1, stamina:40, gear:39, money:12},
        {id:'bay', name:'海湾长堤', tip:'跟随补给车安全抵达终点', seconds:147, risk:5, water:0, feed:0, stamina:0, gear:0, money:0}
      ]
    }
  ];
  const shop = [
    {id:'water', name:'水袋', price:4, tip:'饮水 +1，最多 4 袋', key:'water', amount:1, cap:4},
    {id:'feed', name:'饲料', price:6, tip:'饲料 +1，最多 3 份', key:'feed', amount:1, cap:3},
    {id:'repair', name:'修具', price:12, tip:'马具耐久 +38，上限 100', key:'gear', amount:38, cap:100},
    {id:'rest', name:'休整', price:9, tip:'马体力 +34，上限 100', key:'stamina', amount:34, cap:100}
  ];
  const field = [
    {id:'gyro', name:'杰洛', pace:[116,142,111]},
    {id:'diego', name:'迪亚哥', pace:[109,151,116]},
    {id:'sandman', name:'砂男', pace:[127,123,125]}
  ];
  const resources = {money:'钱', water:'饮水', feed:'饲料', stamina:'马体力', gear:'马具耐久'};
  const pick = (list,id) => typeof id==='number' ? list[id] : list.find(item=>item.id===id);
  const ok = () => ({ok:true, reason:''});
  const fail = reason => ({ok:false, reason});

  function create() {
    return {version:1, stage:0, money:32, stamina:95, gear:92, water:2, feed:1, time:0,
      rivals:field.map(({id,name})=>({id,name,time:0})), history:[], pending:null};
  }

  function canBuy(s,id) {
    if(s.pending) return fail('本段已出发');
    if(!stages[s.stage]) return fail('赛季已结束');
    const item=pick(shop,id);
    if(!item) return fail('未找到补给');
    if(s[item.key]>=item.cap) return fail('已经补满');
    if(s.money<item.price) return fail('钱不够');
    return ok();
  }

  function buy(s,id) {
    const check=canBuy(s,id);
    if(!check.ok) return check;
    const item=pick(shop,id);
    s[item.key]=Math.min(item.cap,s[item.key]+item.amount);
    s.money-=item.price;
    return ok();
  }

  function quote(s,id) {
    const stage=stages[s.stage];
    if(!stage) return fail('赛季已结束');
    const route=pick(stage.routes,id);
    if(!route) return fail('未找到路线');
    // 出发前预报完整的路况代价，风险只放大战斗失误，不做隐藏掷骰。
    const fatigue=Math.max(0,40-s.stamina+route.stamina);
    const wear=Math.max(0,35-s.gear+route.gear);
    const estimate=route.seconds+Math.ceil(fatigue/3)+Math.ceil(wear/3);
    const lack=Object.keys(resources).find(key=>s[key]<route[key]);
    const status=s.pending ? fail('本段已出发') : lack ? fail(resources[lack]+'不足') : ok();
    return {...route,...status,stage:s.stage,estimate};
  }

  function start(s,id) {
    const route=quote(s,id);
    if(!route.ok) return fail(route.reason);
    for(const key of Object.keys(resources)) s[key]-=route[key];
    s.pending=route;
    return ok();
  }

  function sortRace(playerTime,rivals) {
    // 同秒抵达时按固定发车顺序判定，重载存档不改变结果。
    const entrants=[{id:'johnny',name:'乔尼',time:playerTime,player:true},...rivals.map(r=>({...r,player:false}))];
    return entrants.sort((a,b)=>a.time-b.time).map((a,i)=>({...a,rank:i+1}));
  }
  function ranking(s) {
    return sortRace(s.time,s.rivals);
  }

  // 赛道上的对手与结算沿用同一份分段速度。追兵压缩补给时间，最多追回 6 秒。
  function splits(s) {
    if(!stages[s.stage]) return [];
    const best=Math.min(s.time,...s.rivals.map(a=>a.time));
    return s.rivals.map(({id,name,time},i)=>({
      id,name,time:field[i].pace[s.stage]-Math.min(6,Math.floor((time-best)/5))
    }));
  }

  function finish(s,{hp,maxHp,retries=0,beats=3}={}) {
    const route=s.pending;
    if(!route||route.stage!==s.stage||!stages[s.stage]) return fail('请先选路出发');
    if(!Number.isFinite(hp)||hp<=0||!Number.isFinite(maxHp)||maxHp<hp||
       !Number.isSafeInteger(retries)||retries<0||retries>1000000) return fail('等待战斗胜利');
    if(!Number.isInteger(beats)||beats<0||beats>5) return fail('催马记录无效');
    const injury=1-hp/maxHp;
    const paceDelta=(3-beats)*3;
    const penalty=Math.ceil(injury*(12+route.risk*.55))+retries*(8+Math.ceil(route.risk/10));
    const seconds=route.estimate+paceDelta+penalty;
    // 按赛段奖而非总榜发钱，落后仍有翻盘机会。
    const others=splits(s);
    const stageRank=sortRace(seconds,others).find(a=>a.player).rank;
    const reward=Math.max(2,[24,17,12,6][stageRank-1]+Math.floor(6*hp/maxHp)-4*retries);
    s.money+=reward;
    s.time+=seconds;
    s.rivals.forEach((a,i)=>{a.time+=others[i].time;});
    const rank=ranking(s).find(a=>a.player).rank;
    s.history.push({stage:s.stage,name:stages[s.stage].name,route:route.name,routeId:route.id,
      estimate:route.estimate,seconds,penalty,reward,stageRank,rank,hp,maxHp,retries,beats,paceDelta,splits:others});
    s.pending=null;
    s.stage++;
    return ok();
  }

  function ending(s) {
    if(s.stage!==stages.length) return null;
    const rank=ranking(s).find(a=>a.player).rank;
    if(rank===1) return {id:'champion',title:'海湾冠军',text:'乔尼率先越过终线。他把冠军绶带系在慢舞者的鞍上。'};
    if(s.stamina>=55&&s.gear>=50) return {id:'bond',title:'并肩远行',text:'慢舞者还想往前跑。乔尼松开缰绳，两人沿海岸踏上新旅程。'};
    if(s.money>=55) return {id:'backer',title:'下一场的本钱',text:'省下的奖金足够预订下一季的马厩。乔尼决定再来一次。'};
    return {id:'finish',title:'走完全程',text:'乔尼牵着慢舞者走进马厩。完赛纪念章还带着海风的凉意。'};
  }

  function valid(s) {
    const integer=(n,max=Number.MAX_SAFE_INTEGER)=>Number.isSafeInteger(n)&&n>=0&&n<=max;
    if(!s||s.version!==1||!integer(s.stage,stages.length)||!integer(s.time)||!integer(s.money)||
       !shop.every(item=>integer(s[item.key],item.cap))||!Array.isArray(s.rivals)||s.rivals.length!==field.length||
       !Array.isArray(s.history)||s.history.length!==s.stage) return false;
    // 验证历史、分段成绩和储存的总榜一致。损坏存档不能被当作一次新的扣款或奖励。
    const replay=create();
    for(const [i,row] of s.history.entries()) {
      if(!row||row.stage!==i||!integer(row.estimate)) return false;
      const route=pick(stages[i].routes,row.routeId);
      if(!route||row.estimate<route.seconds||row.estimate>route.seconds+26) return false;
      replay.pending={...route,stage:i,estimate:row.estimate};
      if(!finish(replay,row).ok) return false;
      const ref=replay.history[i];
      if(['name','route','seconds','penalty','reward','stageRank','rank','retries','beats','paceDelta'].some(key=>row[key]!==ref[key])||
          !Array.isArray(row.splits)||row.splits.length!==field.length||
          !ref.splits.every((a,j)=>row.splits[j]?.id===a.id&&row.splits[j].time===a.time)) return false;
    }
    if(s.time!==replay.time||s.money>replay.money||
       !replay.rivals.every((a,i)=>s.rivals[i]?.id===a.id&&s.rivals[i].name===a.name&&s.rivals[i].time===a.time)) return false;
    if(s.pending===null) return true;
    if(!s.pending||!stages[s.stage]) return false;
    if(s.pending.beats!==undefined&&!integer(s.pending.beats,5)) return false;
    const pre={...s,pending:null};
    for(const key of Object.keys(resources)) pre[key]+=s.pending[key];
    if(!integer(pre.money,replay.money)||!shop.every(item=>integer(pre[item.key],item.cap))) return false;
    const ref=quote(pre,s.pending.id);
    return ref.ok&&Object.keys(ref).every(key=>ref[key]===s.pending[key]);
  }

  window.SBRTour={create,stages,shop,quote,canBuy,buy,start,finish,ranking,splits,ending,valid};
})();
