// 用真实指针操作既有触控按钮，验证新增小游戏不会只在键盘脚本里可达。
'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async(page,base,check,gameUrl)=>{
  const out=path.join(__dirname,'_out/touch');fs.mkdirSync(out,{recursive:true});
  const entry='/'+['第五部','游戏','index.html'].map(encodeURIComponent).join('/');
  const url=gameUrl||base+entry+'?autotest=1&touch=1';
  const step=async n=>page.evaluate(n=>{G.dbg.tick(n,1/60);G.touch.refresh();G.render();},n);
  await page.goto(url);await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
  // 清除夹具之前留下的续玩存档，确保点到的是新开局标题的固定选项。
  await page.evaluate(()=>{G.P5.checkpoint.clear();G.store.set('p5-progress',null);});
  await page.reload();await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
  check('触控标题使用横排菜单',await page.evaluate(()=>G.ui.menu.horizontal===true));
  const tapUI=async(x,y)=>{
    const p=await page.evaluate(({x,y})=>{const r=G.screen.getBoundingClientRect();return{x:r.left+x*r.width/640,y:r.top+y*r.height/360};},{x,y});
    await page.mouse.click(p.x,p.y);await page.waitForTimeout(80);
  };
  const chapterPoint=await page.evaluate(()=>{
    const m=G.ui.menu,ws=m.options.map(s=>G.f16.width(s));
    const x=320-(ws.reduce((a,b)=>a+b,0)+26*(ws.length-1))/2;
    return{x:x+ws[0]+26+ws[1]/2,y:327};
  });
  await tapUI(chapterPoint.x,chapterPoint.y);
  check('点底部另一项先选中',await page.evaluate(()=>G.ui.menu?.horizontal&&G.ui.menu.idx===1));
  await tapUI(320,200);
  check('点空白保留标题菜单和选择',await page.evaluate(()=>G.ui.menu?.horizontal&&G.ui.menu.idx===1));
  await tapUI(chapterPoint.x,chapterPoint.y);
  await page.waitForFunction(()=>G.ui.menu?.title?.startsWith('选择章节'));
  check('再次点所选项确认且子菜单仍竖排',await page.evaluate(()=>!G.ui.menu.horizontal));
  await page.keyboard.press('Escape');await page.waitForFunction(()=>G.ui.menu?.horizontal);
  for(const [scene,type]of [['ch8_g1','phone'],['ch8_g2','rubbing'],['final_g1','runner']]){
    await page.goto(url);await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
    await page.evaluate(scene=>G.P5.checkpoint.save(scene.split('_')[0],scene),scene);
    await page.reload();await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);await page.keyboard.press('Enter');
    let ready=false;
    for(let i=0;i<150;i++){
      ready=await page.evaluate(type=>G.P5.gameHint?.type===type&&!G.ui.dlg&&!G.ui.narr,type);
      if(ready)break;await page.keyboard.press('Enter');await page.waitForTimeout(40);
    }
    check(scene+' 触控可从场景续玩进入',ready);if(!ready)continue;
    await page.evaluate(()=>{G.dbg.hold=true;G.touch.refresh();});
    const pad=await page.locator('#tc-pad').boundingBox();
    const move=async(direction,frames)=>{
      await page.mouse.move(pad.x+pad.width*(direction==='left'?.15:.85),pad.y+pad.height*.5);
      await page.mouse.down();await step(frames);await page.mouse.up();await step(1);
    };
    if(type==='phone'){
      const x=await page.evaluate(()=>G.world.player.x);await move('right',30);
      const moved=await page.evaluate(x=>G.world.player.x>x+15,x);await move('left',30);
      await page.locator('.tc-e').click();await step(2);await step(2);
      check('来电方向盘实际移动且E错误调查进入重试',moved&&await page.evaluate(()=>!!G.ui.menu?.options.includes('重新挑战')));
    }else if(type==='rubbing'){
      const x=await page.evaluate(()=>G.ui.qte?.p.x);await move('left',8);
      check('拓印瞄准可由触控方向盘稳住',await page.evaluate(x=>G.ui.qte?.type==='aim'&&G.ui.qte.p.x<x,x));
    }else{
      const visible=await page.locator('.tc-k').evaluate(e=>!e.classList.contains('tc-off'));
      await page.locator('.tc-k').click();await step(1);
      check('屋顶触控闪避键可见且实际发动',visible&&await page.evaluate(()=>G.world.player.state==='dodge'));
    }
    await page.screenshot({path:path.join(out,scene+'.png')});
  }
};

// 同一组触控检查既可由回归脚本调用，也可独立启动本机服务验收，避免直接运行时空跑。
if(require.main===module){
  process.env.NODE_PATH||='D:/CodeWorkSpace/honglou-juan2/node_modules';
  require('node:module').Module._initPaths();
  const {spawn}=require('node:child_process'),{chromium}=require('playwright');
  (async()=>{
    const server=spawn(process.env.PYTHON||'python',[path.join(__dirname,'p5_serve.py'),'--port','0'],{
      env:{...process.env,PYTHONUTF8:'1',PYTHONDONTWRITEBYTECODE:'1'},windowsHide:true,stdio:['ignore','pipe','pipe']});
    const checks=[],errors=[];let browser,logs='';
    server.stderr.on('data',data=>{logs+=data;});
    try{
      const url=await new Promise((resolve,reject)=>{
        let buffer='';const timer=setTimeout(()=>reject(new Error('触控服务器启动超时：'+logs)),15000);
        server.once('error',error=>{clearTimeout(timer);reject(error);});
        server.once('exit',code=>{clearTimeout(timer);reject(new Error('触控服务器退出：'+code+' '+logs));});
        server.stdout.on('data',data=>{buffer+=data;if(!buffer.includes('\n'))return;
          try{clearTimeout(timer);resolve(JSON.parse(buffer.split('\n')[0]).url);}catch(error){reject(error);}});
      });
      browser=await chromium.launch({headless:true});
      const page=await browser.newPage({viewport:{width:1280,height:720},hasTouch:true});
      page.on('pageerror',error=>errors.push(error.message));
      page.on('console',message=>{if(message.type()==='error')errors.push(message.text());});
      await module.exports(page,url,(name,ok)=>checks.push({name,ok:!!ok}),url+'?autotest=1&touch=1');
      checks.push({name:'触控控制台无错误',ok:errors.length===0});
      fs.writeFileSync(path.join(__dirname,'_out/touch/report.json'),JSON.stringify({checks,errors},null,2));
      const failed=checks.filter(c=>!c.ok);if(failed.length)throw new Error(JSON.stringify(failed));
      console.log('PASS：'+checks.length+'项标题横排及场景触控检查。');
    }finally{
      if(browser)await browser.close();
      if(server.exitCode===null){const closed=new Promise(resolve=>server.once('exit',resolve));server.kill();await closed;}
    }
  })().catch(error=>{console.error(error);process.exitCode=1;});
}
