"""从实际小红书 ZIP 走键盘路线，保留旋转、触控尺寸和分享面板的回归证据。"""
import argparse
import functools
import http.server
import json
from pathlib import Path
import threading
import time
import zipfile

from playwright.sync_api import sync_playwright


MOCK = """
window.__calls=[]; window.__store={}; window.__toastTexts=[];
const rec=n=>o=>{__calls.push([n,o]);return Promise.resolve({errMsg:n+':ok'})};
window.xhs={launchOptions:{miniToolEnv:{buildVersion:'9560000'}},miniTool:{
  share:rec('share'), rewardAuthor:rec('rewardAuthor'),
  vibrateShort:rec('vibrateShort'), vibrateLong:rec('vibrateLong'),
  setCloseRetentionEnabled:rec('setCloseRetentionEnabled'),setKeepScreenOn:rec('setKeepScreenOn'),
  setStorage:o=>{__store[o.key]=o.data;return Promise.resolve({errMsg:'setStorage:ok'})},
  getStorage:o=>Promise.resolve({errMsg:'getStorage:ok',data:__store[o.key]||''}),
  removeStorage:o=>Promise.resolve({errMsg:'removeStorage:ok'}),
  getStorageInfo:()=>Promise.resolve({errMsg:'getStorageInfo:ok',keys:Object.keys(__store)}),
  submitScore:rec('submitScore'),
  getRankList:()=>Promise.resolve({errMsg:'getRankList:ok',data:[]}),
  getMyRank:()=>Promise.resolve({errMsg:'getMyRank:ok',status:'NO_SCORE',rank:null,score:null}),
  getLaunchOptions:()=>Promise.resolve({miniToolEnv:{buildVersion:'9560000'}})
}};
new MutationObserver(()=>{
  const t=document.getElementById('tc-toast');
  if(t&&t.textContent&&!__toastTexts.includes(t.textContent))__toastTexts.push(t.textContent);
}).observe(document,{subtree:true,childList:true,characterData:true});
"""
IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
STATE = """() => ({scene:G.scene&&G.scene.name,stage:G.world&&G.world.stage&&G.world.stage.id,
  chapter:G.curChapter&&G.curChapter.key,ui:G.ui.state(),hud:G.hud.on,
  fight:!!(G.world&&G.world.fight),rot:G.rot,
  player:G.world&&G.world.player&&{x:G.world.player.x,y:G.world.player.y}})"""
GEOMETRY = """() => {
  const a=document.getElementById('xhs-platform-actions'), r=G.rect(a), c=G.rect(G.screen);
  const ui={x:(r.left-c.left)*640/c.width,y:(r.top-c.top)*360/c.height,
    width:r.width*640/c.width,height:r.height*360/c.height};
  const cv=document.createElement('canvas');cv.width=640;cv.height=360;
  const ctx=cv.getContext('2d');G.hud.draw(ctx);
  const pixels=ctx.getImageData(0,0,640,360).data;let hudPixels=0;
  for(let y=Math.max(0,Math.floor(ui.y));y<Math.min(360,Math.ceil(ui.y+ui.height));y++)
    for(let x=Math.max(0,Math.floor(ui.x));x<Math.min(640,Math.ceil(ui.x+ui.width));x++)
      if(pixels[(y*640+x)*4+3])hudPixels++;
  return {host:a.parentElement.id,gameRect:r,uiRect:ui,hudPixels,
    buttons:[...a.children].map(b=>({text:b.textContent,width:b.offsetWidth,height:b.offsetHeight})),
    top:getComputedStyle(a).top,bottom:a.style.bottom,canvas:c};
}"""


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def shot(page, base, part, orient, state):
    target = base / f'shot-w5-{part}-{orient}-{state}.png'
    page.screenshot(path=str(target))
    return target.name


def exercise(page, base, part, orient):
    page.wait_for_function("window.G&&G.booted&&G.scene&&G.scene.name==='title'&&document.getElementById('xhs-rank-btn')", timeout=60000)
    startup_toast = page.evaluate("() => {const t=document.getElementById('tc-toast');return t.classList.contains('show') ? {toast:G.rect(t),actions:G.rect(document.getElementById('xhs-platform-actions'))} : null}")
    if startup_toast:
        assert rect_is_above(startup_toast['actions'], startup_toast['toast']), '启动提示压住顶部按钮'
    page.wait_for_timeout(7800)
    result = {'title': shot(page, base, part, orient, 'title'), 'titleGeometry': page.evaluate(GEOMETRY)}
    result['titleState'] = page.evaluate(STATE)
    page.locator('#xhsab-btn').tap()
    close = page.get_by_role('button', name='关闭', exact=True)
    close.wait_for()
    result['share'] = shot(page, base, part, orient, 'share')
    close.tap()
    assert close.count() == 0, '分享面板没有关闭'
    assert page.evaluate('G.scene.name') == 'title', '平台点击误触标题菜单'
    result['shareOpenClose'] = True
    page.keyboard.press('Enter')
    deadline, chapter_saved = time.monotonic() + 25, False
    started = time.monotonic()
    while time.monotonic() < deadline:
        state = page.evaluate(STATE)
        ui = state['ui']
        if state['stage'] and time.monotonic() - started > 8 and not ui.get('chapter'):
            if not chapter_saved:
                result['chapter'] = shot(page, base, part, orient, 'chapter')
                result['chapterState'] = state
                result['chapterGeometry'] = page.evaluate(GEOMETRY)
                chapter_saved = True
            break
        if ui.get('dlg') or ui.get('narr') or ui.get('notice') or ui.get('menuItems'):
            page.keyboard.press('Enter')
        elif state['stage']:
            page.keyboard.down('ArrowRight')
            page.wait_for_timeout(300)
            page.keyboard.up('ArrowRight')
            page.keyboard.press('e')
        page.wait_for_timeout(180)
    assert chapter_saved, page.evaluate(STATE)
    result['toasts'] = page.evaluate('window.__toastTexts')
    result['iosTipSaved'] = page.evaluate("G.store.get('touch-ios-tip',null)")
    assert not any('iPhone 想全屏玩' in t for t in result['toasts'])
    assert result['iosTipSaved'] is None
    # 训练场通过标题菜单和选人页实际进入，三部都能稳定复现双方血条与顶部操作 HUD。
    page.reload()
    page.wait_for_function("window.G&&G.booted&&G.ui.menu&&G.scene.name==='title'", timeout=60000)
    page.wait_for_timeout(7800)
    index = page.evaluate("G.ui.menu.options.findIndex(s=>s==='训练场')")
    assert index >= 0
    for _ in range(index):
        page.keyboard.press('ArrowRight')
        page.wait_for_timeout(100)
    page.keyboard.press('Enter')
    page.wait_for_timeout(600)
    page.keyboard.press('Enter')
    page.wait_for_function('G.world&&G.world.fight', timeout=30000)
    page.wait_for_timeout(1200)
    result['battle'] = shot(page, base, part, orient, 'battle')
    result['battleState'] = page.evaluate(STATE)
    result['battleGeometry'] = page.evaluate(GEOMETRY)
    page.keyboard.press('j')
    page.wait_for_timeout(500)
    page.locator('#xhsab-btn').tap()
    close.wait_for()
    close.tap()
    assert page.evaluate('!!G.world.fight'), '分享关闭后战斗丢失'
    result['battleShareOpenClose'] = True
    page.set_viewport_size({'width': 844, 'height': 390} if orient == 'portrait' else {'width': 390, 'height': 844})
    page.wait_for_timeout(350)
    result['resizeGeometry'] = page.evaluate(GEOMETRY)
    assert rect_is_above(result['resizeGeometry']['gameRect'], result['resizeGeometry']['canvas'])
    # 在改变持机方向后点触实际按钮，确认画布留白没有破坏触控坐标。
    result['fightBeforeTouch'] = page.evaluate('G.world.fight.id || G.world.fight.spec.id')
    page.evaluate("() => {const press=G.input.press;window.__touchInputs=[];G.input.press=function(a,s){__touchInputs.push([a,s]);return press.apply(this,arguments)}}")
    page.locator('#tc .tc-j').tap()
    result['resizeTouchInputs'] = page.evaluate('window.__touchInputs')
    assert ['attack', 'tc:attack'] in result['resizeTouchInputs']
    assert page.evaluate('!!G.world.fight')
    page.locator('#xhsab-btn').tap()
    close.wait_for()
    close.tap()
    result['resizeTouchAndShare'] = True
    for key in ('titleGeometry', 'chapterGeometry', 'battleGeometry'):
        if key not in result:
            continue
        geom = result[key]
        assert geom['host'] == 'rot'
        assert len(geom['buttons']) == 3
        assert all(b['height'] >= 28 for b in geom['buttons'])
        assert geom['bottom'] == ''
        assert rect_is_above(geom['gameRect'], geom['canvas']), '顶部入口压住画布'
        assert abs(geom['canvas']['width'] / geom['canvas']['height'] - 640 / 360) < .001, '画布比例改变'
        assert geom['hudPixels'] == 0, '顶部入口压住 HUD'
        rect = geom['gameRect']
        assert rect['left'] >= 844 * .2 and rect['right'] <= 844 * .8
    return result


def rect_is_above(actions, canvas):
    return actions['bottom'] + 3 <= canvas['top']


def exercise_browser_tip(browser, url, base, part):
    with browser.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True, user_agent=IPHONE) as context:
        context.add_init_script(MOCK)
        # 仅在对照页保留未定义的变体，实际 touch.js 会按普通 iPhone 浏览器执行。
        context.add_init_script("Object.defineProperty(window,'XHS_VARIANT',{get:()=>undefined,set:()=>{},configurable:false})")
        page = context.new_page()
        page.goto(url)
        page.wait_for_function('window.G&&G.booted&&G.scene', timeout=60000)
        page.wait_for_timeout(7800)
        result = page.evaluate("({variantIsUndefined:typeof XHS_VARIANT==='undefined',iosTipSaved:G.store.get('touch-ios-tip',null),toasts:__toastTexts})")
        assert result['variantIsUndefined']
        assert result['iosTipSaved'] == 1
        assert any('iPhone 想全屏玩' in t for t in result['toasts']), result
        (base / f'smoke-w5-{part}-browser-tip.json').write_text(json.dumps(result, ensure_ascii=False, indent=2), 'utf-8')
        print(part, 'PASS 普通 iPhone 浏览器仍显示添加到主屏幕提示', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--base', type=Path, default=Path('D:/CodeWorkSpace/xhs-paid-1208'))
    parser.add_argument('--part', action='append', choices=['p3', 'p4', 'p5'])
    parser.add_argument('--orient', action='append', choices=['portrait', 'landscape'])
    parser.add_argument('--toast-only', action='store_true')
    args = parser.parse_args()
    parts = args.part or ['p3', 'p4', 'p5']
    root = args.base / 'out-w5' / 'unpacked'
    for part in parts:
        with zipfile.ZipFile(args.base / 'out-w5' / f'{part}-xhs-demo.zip') as archive:
            archive.extractall(root / part)
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(QuietHandler, directory=str(root)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    results = {}
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            for part in parts:
                for orient in [] if args.toast_only else args.orient or ['portrait', 'landscape']:
                    size = {'width': 390, 'height': 844} if orient == 'portrait' else {'width': 844, 'height': 390}
                    with browser.new_context(viewport=size, has_touch=True, is_mobile=True, user_agent=IPHONE) as context:
                        context.add_init_script(MOCK)
                        page = context.new_page()
                        errors = []
                        page.on('pageerror', lambda error: errors.append(str(error)))
                        page.on('console', lambda msg: errors.append(msg.text) if msg.type == 'error' else None)
                        page.goto(f'http://127.0.0.1:{server.server_port}/{part}/index.html?touch=1')
                        key = f'{part}-{orient}'
                        try:
                            results[key] = exercise(page, args.base, part, orient)
                        except Exception:
                            shot(page, args.base, part, orient, 'failure')
                            raise
                        results[key]['errors'] = errors
                        assert not errors, errors
                        (args.base / f'smoke-w5-{key}.json').write_text(json.dumps(results[key], ensure_ascii=False, indent=2), 'utf-8')
                        print(key, 'PASS', '标题、章节、训练战斗、分享开关、按钮尺寸及画布隔离', flush=True)
                exercise_browser_tip(browser, f'http://127.0.0.1:{server.server_port}/{part}/index.html?touch=1', args.base, part)
            browser.close()
    finally:
        server.shutdown()
        server.server_close()


if __name__ == '__main__':
    main()
