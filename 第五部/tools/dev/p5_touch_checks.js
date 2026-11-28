// 用真实指针操作既有触控按钮，验证新增小游戏不会只在键盘脚本里可达。
'use strict';
const fs=require('node:fs'),path=require('node:path');
module.exports=async(page,base,check)=>{
  const out=path.join(__dirname,'_out/touch');fs.mkdirSync(out,{recursive:true});
  const entry='/'+['第五部','游戏','index.html'].map(encodeURIComponent).join('/');
  const step=async n=>page.evaluate(n=>{G.dbg.tick(n,1/60);G.touch.refresh();G.render();},n);
  for(const [scene,type]of [['ch8_g1','phone'],['ch8_g2','rubbing'],['final_g1','runner']]){
    await page.goto(base+entry+'?autotest=1&touch=1');await page.waitForFunction(()=>G.booted&&G.ui.menu?.t>.2);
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
