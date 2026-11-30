// 用成品里的第1章实战验证失败入口；注入的只是原生桥与测试计时器。
'use strict';
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
process.env.NODE_PATH ||= 'D:/CodeWorkSpace/honglou-juan2/node_modules';
require('node:module').Module._initPaths();
const {chromium} = require('playwright');
const {P5Bot} = require('../dev/p5_bot');
const opt = key => process.argv[process.argv.indexOf(key) + 1];
const url = opt('--url'), out = opt('--out');
const report = {ok:false, checks:[], errors:[], missing:[]};
function read() {
  const s=G.dbg.snapshot(), c=G.world.fight;
  return {...s, clk:G.clk.ui, cine:!!G.world.cine, scene:G.scene?.name, attempt:c?.attempt,
    currentChapter:G.CHAPTERS[G.curChapter]?.key, menuIdx:G.ui.menu?.idx,
    hero:G.world.player?.cid, facing:G.world.player?.facing, energy:G.world.player?.energy,
    fightHint:c?.spec.testHint?.(c), gameHint:G.P5.gameHint&&{...G.P5.gameHint,id:G.P5.gameScene},
    exploreHint:G.P5.exploreHint, choiceState:G.ui.choiceBox&&{options:G.ui.choiceBox.options,idx:G.ui.choiceBox.idx},
    qteState:G.ui.qte&&{type:G.ui.qte.type,m:G.ui.qte.m,t:G.ui.qte.t,zone:G.ui.qte.zone,result:G.ui.qte.result,notes:G.ui.qte.notes,notesState:G.ui.qte.notesState}};
}
async function setup(browser, mode, target='b_ch1_1') {
  const context = await browser.newContext({viewport:{width:1280,height:720}}), page=await context.newPage();
  page.on('pageerror',e=>report.errors.push(String(e)));
  await page.route('**/*',route=>route.request().url().startsWith(new URL(url).origin+'/')?route.continue():route.fulfill({contentType:'application/javascript',body:''}));
  await page.addInitScript(mode=>{
    window.__adCalls=[];window.__code=mode;
    window.iqiyi={nativeCallback(type,method,params,cb){
      if(type!=='Ad'){cb({});return 1;}
      __adCalls.push([type,method,params]);window.__reply=cb;
      if(__code==='throw')throw new Error('验收原生异常');
      if(!['pending','timeout'].includes(__code))setTimeout(()=>{cb({code:__code});cb({code:1001});},0);
      return 1;
    }};
    if(mode!=='no-bridge')window.__$$$_qy_native_bridge_={};
    if(mode==='timeout'){
      const old=window.setTimeout;window.setTimeout=(fn,ms,...args)=>old(fn,ms===120000?20:ms,...args);
    }
  },mode);
  await page.goto(url+'?autotest=1&touch=0&adMock=ok');
  await page.waitForFunction(()=>window.G?.booted&&G.ui.menu?.t>.2);
  await page.evaluate(chapter=>{
    G.dbg.hold=true;window.__notices=[];
    const notice=G.ui.notice.bind(G.ui);G.ui.notice=o=>{__notices.push(o.text);return notice(o);};
    const channel=new MessageChannel(), yieldTask=()=>new Promise(r=>{channel.port1.onmessage=r;channel.port2.postMessage(0);});
    window.__p5step=async frames=>{for(let n=0;n<frames;n++){G.dbg.tick(1,1/60,false);await yieldTask();}G.render();};
    G.playFrom(chapter);
  },target==='b_pro1_taxi'?0:1);
  const bot=new P5Bot(page,{read:.01});bot.started=true;
  if(target==='b_ch1_2')bot.losses.add('b_ch1_1');
  for(let i=0;i<6000;i++){
    if(await page.evaluate(target=>G.world.combat&&G.world.fight?.id===target&&!G.world.cine,target))return {page,context,bot};
    await bot.act(await page.evaluate(read));await bot.step(12);
  }
  throw new Error('第1章实战入口超时 '+JSON.stringify(await page.evaluate(read)));
}
async function until(page, predicate, limit=1000) {
  for(let i=0;i<limit;i++) {if(await page.evaluate(predicate))return;await page.evaluate(()=>__p5step(12));}
  throw new Error('状态等待超时 '+predicate+' '+JSON.stringify(await page.evaluate(read)));
}
async function choose(page, index) {
  await until(page,()=>G.ui.menu?.t>.3);
  for(let i=0;i<index;i++){
    await page.keyboard.down('ArrowDown');await page.evaluate(()=>__p5step(2));await page.keyboard.up('ArrowDown');await page.evaluate(()=>__p5step(2));
  }
  await page.keyboard.down('Enter');await page.evaluate(()=>__p5step(2));await page.keyboard.up('Enter');await page.evaluate(()=>__p5step(2));
}
async function fail(page, condition=false) {
  const state=await page.evaluate(condition=>{
    const c=G.world.fight,e=c.boss||G.S.actor('taxi'),p=c.player;
    G.combat.hit(p,e,{slot:'J1',dmg:80,push:0,guard:'none'});
    window.__fight=c;window.__enemy=e;window.__run=G.runId;
    const state={hp:e.hp,phase:e.phaseI,id:c.id};
    if(condition){window.__failCondition=true;c.spec.failWhen=()=>__failCondition;}
    else{p.iframe=0;p.invuln=0;p.minHp=0;G.combat.hit(e,p,{slot:'enemy',dmg:9999,push:0,guard:'none'});}
    return state;
  },condition);
  await until(page,()=>G.ui.menu?.options.includes('本章从头开始'));
  return state;
}
(async()=>{
  const browser=await chromium.launch({headless:true,args:['--autoplay-policy=no-user-gesture-required']});
  try{
    for(const mode of [1001,1002,1003,'exception','throw','no-bridge','timeout','restart','title','cancel','busy','condition','phase','no-waves']){
      const code=['restart','title','condition','phase','no-waves'].includes(mode)?1001:['cancel','busy'].includes(mode)?'pending':mode;
      const {page,context,bot}=await setup(browser,code,mode==='phase'?'b_ch1_2':mode==='no-waves'?'b_pro1_taxi':'b_ch1_1');
      try {
        if(mode==='phase'){
          await page.evaluate(()=>G.combat.hit(G.world.player,G.world.fight.boss,{slot:'J1',dmg:350,push:0,guard:'none'}));
          await until(page,()=>G.world.fight.boss.phaseI===1&&!G.world.cine);
        }
        const before=await fail(page,mode==='condition');
        const options=await page.evaluate(()=>G.ui.menu.options);
        assert.deepEqual(options,[mode==='no-bridge'?'原地复活':'看广告原地复活','本章从头开始','回到标题']);
        if(mode===1001){
          await until(page,()=>G.ui.menu?.t>.5);
          await page.screenshot({path:path.join(out,'p5-revive-menu.png')});
        }
        if(mode==='restart'){
          await choose(page,1);await until(page,()=>G.runId!==__run&&G.curChapter===1&&!G.world.fight);
        }else if(mode==='title'){
          await choose(page,2);await until(page,()=>G.scene?.name==='title'&&G.curChapter===null);
        }else if(mode==='busy'){
          await page.evaluate(()=>{window.__busy=G.ads.watch('other');});
          await choose(page,0);await until(page,()=>G.ui.menu?.options.includes('本章从头开始'));
          assert(await page.evaluate(()=>G.world.player.hp<=0&&G.world.fight===__fight));
          await page.evaluate(()=>G.ads.cancel());
        }else{
          if(mode==='condition')await page.evaluate(()=>{__failCondition=false;});
          await choose(page,0);
          if(mode==='cancel'){
            await page.evaluate(()=>{G.goTitle();});await page.evaluate(()=>__p5step(30));
            await page.evaluate(()=>__reply({code:1001}));await page.evaluate(()=>__p5step(30));
            assert(await page.evaluate(()=>G.scene.name==='title'&&!G.world.fight&&!G.ads.busy&&!G.world.cine));
          }else if(mode===1002){
            await until(page,()=>G.ui.menu?.options.includes('本章从头开始'));
            assert(await page.evaluate(()=>G.world.player.hp<=0&&__notices.includes('广告没有看完，没有复活')));
          }else{
            await until(page,()=>G.world.combat&&G.world.player.hp>0&&!G.world.cine);
            const after=await page.evaluate(()=>({same:G.world.fight===__fight&&G.world.stage.actors.includes(__enemy),hp:__enemy.hp,max:__enemy.maxHp,attempt:G.world.fight.attempt,phase:__enemy.phaseI,shots:G.world.shots.length,hazards:G.world.hazards.length,notices:__notices}));
            assert(after.same);
            if(mode==='condition'){assert.equal(after.hp,after.max);assert.equal(after.attempt,1);}
            else{assert.equal(after.hp,before.hp);assert.equal(after.phase,before.phase);}
            assert.equal(after.shots,0);assert.equal(after.hazards,0);
            if(![1001,'condition','phase','no-waves'].includes(mode))assert(after.notices.includes('广告暂时无法播放，本次免费复活'));
            if(mode===1001){
              bot.losses.add(before.id);
              for(let i=0;i<6000;i++){
                if(await page.evaluate(()=>G.flags.p5Ch1Fight1>0&&!!G.ui.dlg))break;
                await bot.act(await page.evaluate(read));await bot.step(12);
                if(i===5999)throw new Error('复活后未能打赢并继续剧情');
              }
              assert(await page.evaluate(()=>G.flags.p5Ch1Fight1>0));
            }
          }
        }
        const missing=await page.evaluate(()=>Array.from(G.dbg.missingGlyph));
        assert.deepEqual(missing,[]);report.checks.push({mode,before,ok:true});console.log('PASS 成品实战 '+mode);
      }finally{await context.close();}
    }
    assert.deepEqual(report.errors,[]);report.ok=true;
  }finally{await browser.close();fs.writeFileSync(path.join(out,'ad-package-report.json'),JSON.stringify(report,null,2));}
})().catch(e=>{console.error(e);process.exitCode=1;});
