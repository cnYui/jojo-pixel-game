// 标题验收使用真实键盘与触摸事件，并记录实际绘制文字，防止全解锁后溢出或点击错位。
'use strict';
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const root = path.resolve(__dirname, '../../..');
const out = path.join(root, 'tools/_playtest/title_a');
fs.mkdirSync(out, { recursive: true });
const checks = [], errors = [];
function check(name, ok, detail) {
  checks.push({ name, ok: !!ok, detail });
  console.log((ok ? '通过 ' : '失败 ') + name);
  if (!ok) throw new Error(name + ': ' + JSON.stringify(detail));
}
(async () => {
  const browser = await chromium.launch({ headless: true, args: ['--autoplay-policy=no-user-gesture-required'] });
  async function open({ full = false, touch = false, demo = false, resume = false, achievements = [] } = {}) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, hasTouch: touch });
    await context.addInitScript(({ full, resume, achievements }) => {
      localStorage.clear();
      if (achievements.length) localStorage.setItem('jojo-ach', JSON.stringify({ v:1, got:Object.fromEntries(achievements.map(id => [id,1])), cnt:{}, sets:{} }));
      if (resume) localStorage.setItem('jojo-progress', JSON.stringify({ v: 1, max: 11, last: 11, clear: false, done: Array.from({ length: 11 }, (_, i) => i), at: 1, play: 600 }));
      if (full) localStorage.setItem('jojo-progress', JSON.stringify({ v: 1, max: 12, last: 12, clear: true, done: Array.from({ length: 13 }, (_, i) => i), at: 1, play: 600 }));
    }, { full, resume, achievements });
    const page = await context.newPage();
    page.on('pageerror', e => errors.push(String(e)));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    await page.goto(pathToFileURL(path.join(root, 'index.html')).href + '?autotest=1' + (touch ? '&touch=1' : '&touch=0') + (demo ? '&demo=1' : ''));
    await page.waitForFunction(() => G.booted && G.ui.menu && G.ui.menu.t > .3);
    return { page, context };
  }
  const key = async (page, name) => { await page.keyboard.down(name); await page.waitForTimeout(45); await page.keyboard.up(name); await page.waitForTimeout(120); };
  const state = page => page.evaluate(() => ({ scene: G.scene.name, cur: G.curChapter, horizontal: G.ui.menu?.horizontal || false, idx: G.ui.menu?.idx, options: G.ui.menu?.options }));
  async function drawInfo(page) {
    return page.evaluate(() => {
      const canvas = G.mkCanvas(640, 360), texts = [], images = [];
      const restore = [];
      for (const size of [12, 16]) {
        const font = G['f' + size], draw = font.draw;
        font.draw = function(g, s, x, y, col, o) { texts.push({ s, x, y, col, size, w: font.width(s) }); return draw.call(this, g, s, x, y, col, o); };
        restore.push(() => { font.draw = draw; });
      }
      const drawImage = canvas.g.drawImage;
      canvas.g.drawImage = function(im, ...args) { images.push({ key: Object.keys(G.D.img).find(k => G.image(k) === im), args, alpha: this.globalAlpha }); return drawImage.call(this, im, ...args); };
      try { G.scene.drawUI(canvas.g); } finally { restore.forEach(f => f()); }
      const m = G.ui.menu;
      return { texts, images, regions: m.options.map((s, i) => ({ s, xs: Array.from({ length: 640 }, (_, x) => x).filter(x => m.hit({ x, y: 326 }, m) === i) })) };
    });
  }
  try {
    let { page, context } = await open();
    check('默认标题横排且默认选择从序章开始', (await state(page)).horizontal && (await state(page)).idx === 0 && (await state(page)).options[0] === '从序章开始', await state(page));
    check('六张标题图片已由 core 预载', await page.evaluate(() => ['logo_main','logo_sub','logo_en','go','emblem','env'].every(n => G.D.packKeys.core.includes('ui/title_a/' + n) && G.ready(G.image('ui/title_a/' + n)))), null);
    await page.screenshot({ path: path.join(out, '01_title_default.png') });
    await key(page, 'ArrowRight');
    check('一次右键选择章节', (await state(page)).idx === 1, await state(page));
    await page.screenshot({ path: path.join(out, '02_title_right.png') });
    await key(page, 'ArrowLeft'); check('左键返回首项', (await state(page)).idx === 0, await state(page));
    await key(page, 'ArrowUp'); check('上键循环到末项', (await state(page)).idx === (await state(page)).options.length - 1, await state(page));
    await key(page, 'ArrowDown'); check('下键循环到首项', (await state(page)).idx === 0, await state(page));
    await key(page, 'Enter');
    await page.waitForFunction(() => G.curChapter === 0 && G.scene.name !== 'title');
    check('Enter 进入真实序章流程', (await state(page)).cur === 0, await state(page));
    await context.close();

    ({ page, context } = await open({ full: true }));
    const fullState = await state(page), info = await drawInfo(page);
    const achievementIds = await page.evaluate(() => G.ach.list().map(d => d.id));
    check('localStorage 全通关存档展示全部九项', fullState.options.length === 9 && ['挑战','收藏','存档','星尘试炼','设置'].every(s => fullState.options.includes(s)) && fullState.options[0].startsWith('重温：'), fullState);
    const menuText = info.texts.filter(t => t.y === 318);
    check('横排全部文字与徽记均在600宽内且不重叠', menuText.length === 9 && menuText[0].x - 16 >= 0 && menuText.every((t,i) => t.x >= 20 && t.x + t.w <= 620 && (!i || t.x >= menuText[i-1].x + menuText[i-1].w + 12)), menuText);
    check('继续重温短名与完整提示、成就紧凑格式', menuText[0].s === '重温' && info.texts.some(t => t.y === 296 && t.s === fullState.options[0]) && menuText.some(t => /^成就 \d+\/\d+$/.test(t.s)), info.texts);
    check('全部项目触区与文字对应', info.regions.every((r,i) => r.xs.length > 0 && r.xs.includes(Math.round(menuText[i].x + menuText[i].w/2))), info.regions.map(r => ({ s:r.s, min:r.xs[0], max:r.xs.at(-1) })));
    check('保留通关星号', info.texts.some(t => t.s === '★' && t.x === 610), info.texts);
    await page.screenshot({ path: path.join(out, '04_title_cleared.png') });
    await context.close();
    ({ page, context } = await open({ resume: true }));
    const resumeInfo = await drawInfo(page);
    check('继续存档也展示全部九项并保留完整章节提示', (await state(page)).options.length === 9 && resumeInfo.texts.some(t => t.y === 318 && t.s === '继续') && resumeInfo.texts.some(t => t.y === 296 && t.s.startsWith('继续：')), await state(page));
    await page.screenshot({ path: path.join(out, '03_title_all_items.png') });
    // 成就仅压缩空格，不属于章节长说明，不重复增加提示行。
    const achIndex = (await state(page)).options.findIndex(s => s.startsWith('成就'));
    for (let i=0; i<achIndex; i++) await key(page, 'ArrowRight');
    check('成就选中时不重复显示提示', !(await drawInfo(page)).texts.some(t => t.y === 296), null);
    await context.close();
    ({ page, context } = await open({ full: true, achievements: achievementIds }));
    const completeInfo = await drawInfo(page), completeText = completeInfo.texts.filter(t => t.y === 318);
    check('成就全部解锁后的最长数字也不溢出', completeText.some(t => t.s === '成就 ' + achievementIds.length + '/' + achievementIds.length) && completeText.every(t => t.x >= 20 && t.x+t.w <= 620), completeText);
    await page.screenshot({ path: path.join(out, '05_title_all_achievements.png') });
    await context.close();
    // 每个路由从独立标题启动，试炼首次进入仍完整展示三页原有规则。
    for (const [route, expected] of [['chapters','选择章节'], ['challenge','挑战'], ['trial','星尘试炼']]) {
      ({ page, context } = await open({ full: true }));
      await page.evaluate(route => G.goTitle(route), route);
      if (route === 'trial') {
        for (let i=0; i<3; i++) {
          await page.waitForFunction(() => G.ui.noticeBox && G.ui.noticeBox.t >= .7);
          await key(page, 'Enter');
        }
      }
      await page.waitForFunction(() => G.ui.menu && !G.ui.menu.horizontal && G.ui.menu.t > .2);
      check('保留 ' + route + ' 入口与竖排子菜单', !((await state(page)).horizontal) && await page.evaluate(expected => G.ui.menu.title.startsWith(expected), expected), await state(page));
      await key(page, 'Escape');
      await page.waitForFunction(() => G.ui.menu && G.ui.menu.horizontal);
      check(route + ' 取消后回到横排标题', (await state(page)).horizontal, await state(page));
      await context.close();
    }

    ({ page, context } = await open({ touch: true }));
    let touchInfo = await drawInfo(page);
    const tapItem = async i => {
      const r = touchInfo.regions[i], x = (r.xs[0] + r.xs.at(-1)) / 2;
      const box = await page.locator('#screen').boundingBox();
      await page.touchscreen.tap(box.x + x/640*box.width, box.y + 326/360*box.height);
      await page.waitForTimeout(180);
    };
    await tapItem(1);
    check('触屏第一次点击只选中', (await state(page)).horizontal && (await state(page)).idx === 1, await state(page));
    await page.touchscreen.tap(640, 400); await page.waitForTimeout(150);
    check('触屏点空白保留当前选择和菜单', (await state(page)).horizontal && (await state(page)).idx === 1, await state(page));
    await tapItem(1);
    await page.waitForFunction(() => G.ui.menu && G.ui.menu.title === '选择章节　1 / 3');
    check('触屏再次点击已选项确认，子菜单保持竖排', !(await state(page)).horizontal, await state(page));
    await context.close();

    ({ page, context } = await open({ demo: true }));
    const demoInfo = await drawInfo(page);
    check('保留体验版标记与试炼隐藏规则', demoInfo.texts.some(t => t.s === '体验版' && t.y === 134) && !(await state(page)).options.includes('星尘试炼'), await state(page));
    const fallback = await page.evaluate(() => {
      const image = G.image, draw = G.f16.draw, text = [];
      G.image = k => k.startsWith('ui/title_a/logo_') ? null : image(k);
      G.f16.draw = function(g,s,...rest) { text.push(s); return draw.call(this,g,s,...rest); };
      try { G.scene.drawUI(G.mkCanvas(640,360).g); } finally { G.image=image; G.f16.draw=draw; }
      return text;
    });
    check('标题图片未就绪时回退文字', fallback.includes('JoJo的奇妙冒险　星尘斗士'), fallback);
    await context.close();
    check('控制台无 error 与 pageerror', errors.length === 0, errors);
  } catch (error) { errors.push(error.stack); console.error(error); }
  finally {
    await browser.close();
    const report = { ok: checks.every(c => c.ok) && errors.length === 0, checks, errors };
    fs.writeFileSync(path.join(out, 'title_report.json'), JSON.stringify(report, null, 2));
    console.log(`${checks.filter(c=>c.ok).length}/${checks.length} 通过`);
    process.exitCode = report.ok ? 0 : 1;
  }
})();
