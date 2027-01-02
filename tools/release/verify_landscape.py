"""用真实手机触摸验证发布 ZIP；测试结果、截图和完整失败信息写到指定目录。"""
import argparse
from contextlib import contextmanager
import functools
import http.server
import json
from pathlib import Path
import re
import tempfile
import threading
import time
import zipfile

from playwright.sync_api import sync_playwright


INPUT_NAMES = {'p3-233-online-1.0.11.zip', 'p4-233-online-1.0.7.zip', 'p5-233-online-1.0.4.zip',
               'p3-xhs-base.zip', 'p4-xhs-base.zip', 'p5-xhs-base.zip'}
OUTPUT_NAMES = {'p%d-%s.zip' % (part, platform) for part in (3, 4, 5) for platform in ('233', 'xhs')}


class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def copyfile(self, source, outputfile):
        try:
            super().copyfile(source, outputfile)
        except ConnectionError:
            pass

    def end_headers(self):
        if self.server.xhs:
            self.send_header('Content-Security-Policy', "script-src 'self'; object-src 'none'; base-uri 'self'")
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()


def isolate_platform(context, url):
    # 本地验收不访问广告、支付或分享服务；SDK 脚本返回空模块，避免人为制造网络控制台错误。
    local=url.rsplit('/',1)[0]+'/'
    context.route('**/*',lambda route:route.continue_() if route.request.url.startswith(local)
                  else route.fulfill(status=200,content_type='application/javascript',body='/* 本地验收隔离平台 SDK */'))


def collect_errors(page, result):
    result.setdefault('consoleerrors',[])
    result.setdefault('requesterrors',[])
    result.setdefault('httperrors',[])
    page.on('console',lambda msg:result['consoleerrors'].append(msg.text) if msg.type=='error' else None)
    page.on('requestfailed',lambda req:result['requesterrors'].append({'url':req.url,'error':req.failure}))
    page.on('response',lambda response:result['httperrors'].append({'url':response.url,'status':response.status}) if response.status>=400 else None)


def error_checks(result):
    for name,key in [('控制台零错误','consoleerrors'),('资源请求零失败','requesterrors'),('HTTP资源零错误','httperrors')]:
        result['checks'][name]={'pass':not result.get(key,[]),'detail':result.get(key,[])}


@contextmanager
def serve(package):
    with tempfile.TemporaryDirectory(prefix='jojo-landscape-') as folder:
        with zipfile.ZipFile(package) as archive:
            for name in archive.namelist():
                resolved = (Path(folder) / name).resolve()
                if not resolved.is_relative_to(Path(folder).resolve()):
                    raise ValueError('ZIP 含越界路径')
            archive.extractall(folder)
        server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Handler, directory=folder))
        server.xhs = 'xhs' in package.name
        # 等待正在读取资源的请求释放文件，防止 Windows 清理临时目录时被占用。
        server.daemon_threads = False
        threading.Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield 'http://127.0.0.1:%d/index.html' % server.server_port
        finally:
            server.shutdown()
            server.server_close()


def state(page):
    return page.evaluate('''() => {
      const g = window.G, u = g && g.ui, w = g && g.world, p = w && w.player;
      const rotate = document.getElementById('tc-rotate');
      return { scene: g && g.scene && g.scene.name, chapter: g && g.curChapter,
        rot: g && g.rot, vw: g && g.vw, vh: g && g.vh, suspended: !!(g && g.suspended),
        rotateElement: !!rotate, prompt: !!(rotate && getComputedStyle(rotate).display !== 'none'),
        portraitClass: document.body.classList.contains('tc-portrait'),
        text: document.body.innerText, ctx: g && g.touch && g.touch.ctx,
        menu: u && u.menu && u.menu.options.map(String), title: u && u.menu && u.menu.title,
        ui: u && u.state && u.state(), free: !!(w && w.free), busy: !!(g && g.S && g.S.busy),
        stage: w && w.stage && w.stage.id, player: p && {x:p.x, y:p.y, state:p.state, facing:p.facing},
        combat: !!(w && w.combat), run: g && g.runId };
    }''')


def tap(page, selector):
    box = page.locator(selector).first.bounding_box()
    if not box:
        raise AssertionError('触摸目标不可见：' + selector)
    x, y = box['x'] + box['width'] / 2, box['y'] + box['height'] / 2
    viewport = page.viewport_size
    assert 0 <= x < viewport['width'] and 0 <= y < viewport['height'], ('触摸目标超出视口', selector, box)
    page.touchscreen.tap(x, y)


def ui_point(page, x, y):
    # 独立按 DOM 实测矩形换算，避免用待验的 G.pt/G.rect 来证明自身正确。
    return page.evaluate('''([x,y]) => {
      const r = document.getElementById('screen').getBoundingClientRect(), g = window.G;
      return innerHeight > innerWidth ? {x:r.right-y*r.width/g.UH, y:r.top+x*r.height/g.UW}
        : {x:r.left+x*r.width/g.UW, y:r.top+y*r.height/g.UH};
    }''', [x, y])


def tap_ui(page, x, y):
    p = ui_point(page, x, y)
    page.touchscreen.tap(p['x'], p['y'])


def menu_tap(page, index):
    point = page.evaluate('''(index) => {
      const u=G.ui, m=u.menu;
      if (!m) throw Error('没有菜单');
      if (m.horizontal) {
        const points=[];
        for (let y=4;y<G.UH;y+=4) for(let x=4;x<G.UW;x+=4)
          if(m.hit({x:x,y:y},m)===index) points.push({x:x,y:y});
        if (!points.length) throw Error('菜单项没有点击区域');
        // 取外接框正中：按扫描顺序取中间一个会落在最左边，换算成屏幕坐标后点到菜单项外面
        const xs=points.map(p=>p.x), ys=points.map(p=>p.y), mid=a=>(Math.min(...a)+Math.max(...a))/2;
        return {x:mid(xs),y:mid(ys)};
      }
      const l=u.menuLayout(m); return {x:l.x+l.w/2,y:l.oy+index*26+8};
    }''', index)
    tap_ui(page, point['x'], point['y'])
    page.wait_for_timeout(320)


def check(result, name, action):
    try:
        detail = action()
        result['checks'][name] = {'pass': True, 'detail': detail}
        return True
    except Exception as error:
        result['checks'][name] = {'pass': False, 'error': str(error)}
        return False


def assert_layout(page, original=False):
    s = state(page)
    if original:
        return {k:s[k] for k in ('rot', 'suspended', 'prompt', 'portraitClass', 'rotateElement')}
    assert not s['rotateElement'] and not s['portraitClass'] and not s['suspended'], s
    assert not re.search('(?:请|把).{0,12}手机.{0,12}(?:横|旋转)', s['text']), s['text']
    v = page.viewport_size
    assert s['rot'] == (v['height'] > v['width']), s
    assert [s['vw'], s['vh']] == [max(v.values()), min(v.values())], s
    return {k:s[k] for k in ('rot', 'vw', 'vh', 'suspended', 'prompt')}


def close_support(page, shots, tag):
    page.wait_for_selector('#ark-support-overlay', timeout=20000)
    assert page.evaluate("document.getElementById('rot').contains(document.getElementById('ark-support-overlay'))")
    bounds = page.locator('#ark-support-dialog').bounding_box()
    v = page.viewport_size
    assert bounds['x'] >= -1 and bounds['y'] >= -1 and bounds['x']+bounds['width'] <= v['width']+1 and bounds['y']+bounds['height'] <= v['height']+1, bounds
    assert page.evaluate("document.getElementById('ark-support-dialog').scrollHeight <= document.getElementById('ark-support-dialog').clientHeight + 1"), '844×390 内弹窗内容被裁切'
    page.screenshot(path=str(shots / (tag+'-support.png')))
    tap(page, '.ark-support-x')
    page.wait_for_timeout(800)
    assert page.locator('#ark-support-overlay').count() == 0
    return bounds


def enter_chapter(page):
    page.wait_for_function('() => window.G && G.ui && G.ui.menu', timeout=60000)
    initial = state(page)
    # 正式包从标题的选章进入第一章；体验包标题直接从第一章开始。
    options = initial['menu']
    selected = next((i for i,s in enumerate(options) if '选择章节' in s), None)
    if selected is not None and any('从头' in s or '序章' in s for s in options):
        menu_tap(page, selected)
    elif selected is not None and page.evaluate("G.CHAPTERS[0].key !== 'ch1'"):
        menu_tap(page, selected)
    else:
        selected = next((i for i,s in enumerate(options) if '开始' in s), 0)
        menu_tap(page, selected)
    page.wait_for_timeout(300)
    current = state(page)
    if current['menu'] and current['title'] and '选择章节' in current['title']:
        index = next(i for i,s in enumerate(current['menu']) if re.search(r'第\s*1\s*章',s))
        menu_tap(page,index)
    deadline = time.monotonic()+130
    seen = []
    while time.monotonic() < deadline:
        s = state(page)
        key = (s['scene'], s['stage'], s['ctx'], (s['ui'] or {}).get('dlg'), (s['ui'] or {}).get('narr'))
        if not seen or seen[-1] != list(key):
            seen.append(list(key))
        u = s['ui'] or {}
        if s['player'] and s['scene'] in ('game','world') and (s['free'] and not s['busy'] or s['combat']) and s['ctx'] in ('explore','combat') and not any(u.get(k) for k in ('dlg','narr','menu','chapter','notice')):
            return {'title_options':options, 'arrival':s, 'route':seen}
        if s['menu']:
            menu_tap(page,0)
        elif u.get('choice'):
            p = page.evaluate('''() => {const l=G.ui.choiceLayout(G.ui.choiceBox);return {x:l.x+l.w/2,y:l.y+14};}''')
            tap_ui(page,p['x'],p['y'])
        elif u.get('dlg') or u.get('narr') or u.get('notice'):
            # 交替检查画面点击和剧情「继续」按钮；不直接改剧情状态。
            if len(seen)%2 and page.locator('.tc-e:not(.tc-off)').count():
                tap(page,'.tc-e')
            else:
                tap_ui(page,320,240)
        page.wait_for_timeout(220)
    raise AssertionError('真实触摸未到达第一章可操作场景：'+json.dumps({'state':state(page),'route':seen},ensure_ascii=False))


def hold_pad(page, cdp, dx, dy, duration=260):
    b = page.locator('#tc-pad').bounding_box()
    rotated = page.viewport_size['height'] > page.viewport_size['width']
    radius = (b['height'] if rotated else b['width'])/2
    vx,vy = dx*radius*.7,dy*radius*.7
    x,y = b['x']+b['width']/2+(-vy if rotated else vx),b['y']+b['height']/2+(vx if rotated else vy)
    before = state(page)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':1,'radiusX':3,'radiusY':3}]})
    page.wait_for_timeout(60)
    keys = page.evaluate("['left','right','up','down'].filter(function(k){return G.input.isDown(k)})")
    samples=[before['player'],state(page)['player']]
    for _ in range(max(1,duration//40)):
        page.wait_for_timeout(40)
        samples.append(state(page)['player'])
    after = state(page)
    cdp.send('Input.dispatchTouchEvent', {'type':'touchEnd','touchPoints':[]})
    page.wait_for_timeout(100)
    return {'keys':keys,'before':before['player'],'after':after['player'],'samples':samples}


def directions(page, cdp):
    result = {}
    for name,dx,dy in [('right',1,0),('left',-1,0),('down',0,1),('up',0,-1)]:
        axis = 'x' if dx else 'y'
        attempts=[]
        for _ in range(4):
            r = hold_pad(page,cdp,dx,dy)
            attempts.append(r)
            assert r['keys'] == [name], (name,r)
            # 战斗会有受击击退，保留逐帧证据，检查角色可控时的位移，不能把击退当作方向错误。
            moved=any((b[axis]-a[axis])*(dx or dy)>.2 and b['state'] not in ('hurt','dead','down')
                      for a,b in zip(r['samples'],r['samples'][1:]))
            if moved:break
            page.wait_for_timeout(350)
        assert moved,(name,attempts)
        result[name]=attempts
    for dx,dy in [(1,1),(-1,-1),(1,-1),(-1,1)]:
        r=hold_pad(page,cdp,dx,dy,70)
        assert set(r['keys']) == {('right' if dx>0 else 'left'),('down' if dy>0 else 'up')}, r
        result[str((dx,dy))]=r
    return result


def buttons(page,cdp):
    # 只记录原有输入处理实际收到的动作；不改输入结果或场景。
    page.evaluate('''() => {window.__landscapePress=[];const press=G.input.press;
      G.input.press=function(action,source){window.__landscapePress.push([action,source]);return press.apply(this,arguments);};}''')
    tap(page,'.tc-j')
    page.wait_for_timeout(400)
    tap(page,'.tc-e')
    page.wait_for_timeout(300)
    actions=page.evaluate('window.__landscapePress')
    assert any(a[0]=='attack' for a in actions) and any(a[0]=='ok' for a in actions), actions
    # 对话可能被 E 打开，用真实点击关闭后再测暂停菜单。
    for _ in range(30):
        u=state(page)['ui'] or {}
        if not (u.get('dlg') or u.get('narr') or u.get('notice')):break
        tap_ui(page,320,240);page.wait_for_timeout(180)
    tap(page,'#tc-pause')
    page.wait_for_function('() => G.ui.menu',timeout=5000)
    page.wait_for_timeout(300)
    before=state(page)['menu']
    index=next((i for i,s in enumerate(before) if s=='继续'),0)
    menu_tap(page,index)
    assert not state(page)['menu'],state(page)
    return {'actions':actions,'pause_menu':before}


def resize_test(page):
    original=page.viewport_size
    values=[]
    for v in [{'width':844,'height':390},{'width':390,'height':844},original]:
        page.set_viewport_size(v);page.wait_for_timeout(500)
        values.append(assert_layout(page))
    return values


XHS_MOCK = '''(() => {
  var storage = {}, conflict = false;
  window.__landscapeCloudConflict = function() { conflict = true; };
  window.xhs = { launchOptions: {miniToolEnv:{buildVersion:'10000000'}}, miniTool: {
    getLaunchOptions:function(){return Promise.resolve(window.xhs.launchOptions);},
    getStorage:function(o){return Promise.resolve({data:storage[o.key] || null});},
    setStorage:function(o){storage[o.key]=o.data;return Promise.resolve({errMsg:'setStorage:ok'});},
    getStorageInfo:function(){return Promise.resolve({keys:Object.keys(storage)});},
    share:function(){return Promise.resolve({});}, postNote:function(){return Promise.resolve({});},
    interactionOpenApi:function(){return Promise.resolve({});},
    queryCloudStorage:function(){
      if(!conflict)return Promise.resolve({items:[],hasMore:false});
      var data=window.__XHS_ABIL_API.collect(), key=Object.keys(data).filter(function(k){return k.indexOf('landscape-probe')>=0;})[0];
      data[key]='2';
      return Promise.resolve({items:[{id:'landscape-cloud',content:{n:0,c:1,t:Date.now()-1000,d:data}}],hasMore:false});
    },
    addCloudStorage:function(o){return Promise.resolve({data:o.items.map(function(){return {status:'SUCCESS',id:'landscape-cloud'};})});},
    updateCloudStorage:function(){return Promise.resolve({data:[]});},
    removeCloudStorage:function(){return Promise.resolve({});}
  }};
})();'''

PAY_MOCK = '''window.__landscapeOrders=[];window.H5MetaApi={
  init:function(){return Promise.resolve({});}, login:function(){return Promise.resolve({uid:'landscape-local-test'});},
  pay:function(o){window.__landscapeOrders.push({price:o.price,productCode:o.productCode});return Promise.resolve({code:0});}
};'''


def overlay_scroll(page, selector):
    # 临时增加内容，只验证包内弹层的纵轴滚动，不改发布包或游戏进度。
    page.evaluate('''(selector) => {
      const panel=document.querySelector(selector), filler=document.createElement('div');
      filler.id='landscape-scroll-fixture';filler.style.height='900px';filler.style.flexShrink='0';
      panel.insertBefore(filler,panel.firstChild);panel.scrollTop=0;
    }''',selector)
    try:
        box=page.locator(selector).bounding_box()
        x=box['x']+box['width']/2;y=box['y']+box['height']/2
        rotated=page.viewport_size['height']>page.viewport_size['width']
        endx=x+70 if rotated else x;endy=y if rotated else y-70
        cdp=page.context.new_cdp_session(page)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':x,'y':y,'id':4}]})
        for i in range(1,6):
            cdp.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':x+(endx-x)*i/5,'y':y+(endy-y)*i/5,'id':4}]})
            page.wait_for_timeout(30)
        cdp.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]})
        scroll=page.locator(selector).evaluate('(node) => node.scrollTop')
        assert scroll>25,scroll
        return scroll
    finally:
        page.evaluate('''(selector) => {document.getElementById('landscape-scroll-fixture').remove();document.querySelector(selector).scrollTop=0;}''',selector)


def supplemental_case(browser, package, viewport, shots):
    result={'package':package.name,'viewport':viewport,'supplemental':True,'checks':{},'pageerrors':[]}
    tag=package.stem+'-'+str(viewport['width'])+'-extra'
    with serve(package) as url:
        context=browser.new_context(viewport=viewport,has_touch=True,is_mobile=True)
        isolate_platform(context,url)
        context.add_init_script(XHS_MOCK if 'xhs' in package.name else PAY_MOCK)
        page=context.new_page();page.on('pageerror',lambda e:result['pageerrors'].append(str(e)))
        collect_errors(page,result)
        try:
            page.goto(url+'?rot=0',wait_until='load',timeout=90000)
            page.wait_for_function('() => window.G && G.scene && G.ui && G.ui.menu',timeout=60000)
            page.wait_for_timeout(400)
            check(result,'rot参数不能禁用固定横屏',lambda:assert_layout(page))
            if 'xhs' in package.name:
                def share():
                    page.wait_for_selector('#rot > button',timeout=15000)
                    tap(page,'#rot > button')
                    page.wait_for_selector('button:has-text("关闭")')
                    page.screenshot(path=str(shots/(tag+'-share.png')))
                    assert page.evaluate('''() => Array.from(document.querySelectorAll('#rot button')).filter(b=>b.textContent==='关闭').every(b=>{
                      const r=b.getBoundingClientRect();return r.left>=0 && r.top>=0 && r.right<=innerWidth && r.bottom<=innerHeight;})''')
                    overlay_scroll(page, '#rot > div:last-child > div')
                    tap(page,'button:has-text("关闭")');page.wait_for_timeout(300)
                    assert page.locator('button:has-text("关闭")').count()==0
                    return '模拟 SDK 只暴露入口；分享面板为包内真实代码，未发出分享'
                check(result,'分享按钮面板完整可点可关',share)
                def first_notice():
                    page.evaluate('() => window.__XHS_FIRST_CHAPTER_END.show()')
                    page.screenshot(path=str(shots/(tag+'-first-end.png')))
                    tap(page,'#xhs-first-chapter-end button')
                    assert page.locator('#xhs-first-chapter-end').count()==0
                check(result,'首章结束提示触摸关闭',first_notice)
                def poster():
                    page.evaluate('''() => __XHS_SHARE_ART.poster().then(function(url){return __XHS_SHARE_ART.present(url);}).then(function(){__XHS_SHARE_ART.reveal();})''')
                    page.screenshot(path=str(shots/(tag+'-poster.png')))
                    tap(page,'#xhs-share-return')
                    assert page.locator('#xhs-share-stage').count()==0
                check(result,'分享海报层触摸关闭',poster)
            else:
                def purchase():
                    page.wait_for_selector('[data-ark-action="adfree"]:not([disabled])',timeout=20000)
                    overlay_scroll(page,'#ark-support-dialog')
                    tap(page,'[data-ark-action="adfree"]')
                    page.wait_for_function('() => __ArkSupport.adFree()',timeout=15000)
                    orders=page.evaluate('window.__landscapeOrders')
                    assert orders==[{'price':399,'productCode':'up_support_399_adfree'}],orders
                    tap(page,'#ark-support-later');page.wait_for_timeout(800)
                    assert page.locator('#ark-support-overlay').count()==0
                    page.reload(wait_until='load');page.wait_for_timeout(1800)
                    assert page.locator('#ark-support-overlay').count()==0
                    assert page.evaluate('() => __ArkSupport.adFree()')
                    return {'mock_orders':orders,'entitlement_survives_reload':True}
                check(result,'模拟免广告购买及存档回读',purchase)
            def canvas_coords():
                page.evaluate('''() => {window.__landscapeCoords=[];G.screen.addEventListener('pointerdown',function(e){
                  window.__landscapeCoords.push({ui:G.toUI(e),canvas:G.toCanvas(e)});},true);}''')
                samples=[(180,80),(320,180),(450,250)]
                for x,y in samples:tap_ui(page,x,y)
                points=page.evaluate('window.__landscapeCoords')
                assert len(points)==len(samples),points
                for point,(x,y) in zip(points,samples):
                    assert abs(point['ui']['x']-x)<1 and abs(point['ui']['y']-y)<1,point
                    assert abs(point['canvas']['x']-x/2)<1 and abs(point['canvas']['y']-y/2)<1,point
                return points
            check(result,'画面点击UI及游戏坐标换算',canvas_coords)
            if 'xhs' in package.name:
                def cloud_choice():
                    cloud=context.new_page();cloud.on('pageerror',lambda e:result['pageerrors'].append(str(e)))
                    collect_errors(cloud,result)
                    cloud.add_init_script('''document.addEventListener('DOMContentLoaded',function(){
                      G.store.set('landscape-probe',1);window.__landscapeCloudConflict();
                    });''')
                    try:
                        cloud.goto(url,wait_until='load',timeout=90000)
                        cloud.wait_for_selector('button:has-text("保留本机")',timeout=20000)
                        cloud.screenshot(path=str(shots/(tag+'-cloud.png')))
                        tap(cloud,'button:has-text("保留本机")')
                        assert cloud.locator('button:has-text("保留本机")').count()==0
                        assert cloud.evaluate("() => G.store.get('landscape-probe',null)")==1
                        return '模拟云端冲突，真实触摸选择保留本机并回读测试存档'
                    finally:
                        cloud.close()
                check(result,'云存档选择弹窗触摸命中',cloud_choice)
            def qte_fixture():
                # 独立夹具只调用包内真实 QTE 和输入处理，不能冒充完整剧情通关。
                page.evaluate('''() => {window.__landscapeScene=G.scene;G.ui.reset();G.input.clear();
                  G.scene={name:'landscape-fixture',update:function(dt){G.ui.update(dt);}};
                  window.__landscapeQteResult=null;
                  G.ui.startQte({type:'press',key:'attack',window:3}).then(function(r){window.__landscapeQteResult=r;});}''')
                try:
                    page.wait_for_timeout(250);tap(page,'.tc-j')
                    page.wait_for_function('() => window.__landscapeQteResult !== null',timeout=5000)
                    value=page.evaluate('window.__landscapeQteResult')
                    assert value in ('ok','perfect'),value
                    page.evaluate('''() => {G.ui.startQte({type:'aim',start:[-20,0],jitter:0,drift:0,need:99,time:8});}''')
                    page.wait_for_timeout(150)
                    before=page.evaluate('() => ({x:G.ui.qte.p.x,y:G.ui.qte.p.y})')
                    cdp=context.new_cdp_session(page)
                    hold_pad(page,cdp,1,0,150)
                    mid=page.evaluate('() => ({x:G.ui.qte.p.x,y:G.ui.qte.p.y})')
                    hold_pad(page,cdp,0,-1,150)
                    after=page.evaluate('() => ({x:G.ui.qte.p.x,y:G.ui.qte.p.y})')
                    assert mid['x']>before['x'] and after['y']<mid['y'],(before,mid,after)
                    return {'press':value,'aim':[before,mid,after]}
                finally:
                    page.evaluate('''() => {if(G.ui.qte)G.ui.finishQte(G.ui.qte,true);G.scene=window.__landscapeScene;}''')
            check(result,'受控QTE按键及指向方向真实触摸',qte_fixture)
            def square():
                page.set_viewport_size({'width':390,'height':390});page.wait_for_timeout(300)
                return assert_layout(page)
            check(result,'正方形视口不旋转',square)
        except Exception as error:
            result['exception']=str(error)
        finally:
            result['checks']['无pageerror']={'pass':not result['pageerrors'],'detail':result['pageerrors']}
            error_checks(result)
            context.close()
    return result


def run_case(browser, package, viewport, shots, original=False):
    tag=package.stem+'-'+str(viewport['width'])
    result={'package':package.name,'viewport':viewport,'original':original,'checks':{},'pageerrors':[]}
    with serve(package) as url:
        context=browser.new_context(viewport=viewport,has_touch=True,is_mobile=True,device_scale_factor=1)
        isolate_platform(context,url)
        page=context.new_page()
        page.on('pageerror',lambda error:result['pageerrors'].append(str(error)))
        collect_errors(page,result)
        try:
            page.goto(url,wait_until='load',timeout=90000)
            predicate = '() => window.G && G.scene' if original else '() => window.G && G.scene && G.ui && G.ui.menu'
            page.wait_for_function(predicate,timeout=60000)
            page.wait_for_timeout(1200)
            if original:
                # 支持弹层可能盖住旧提示；先关掉后再读提示的可见状态。
                if page.locator('.ark-support-x').count():tap(page,'.ark-support-x');page.wait_for_timeout(800)
                result['baseline']=assert_layout(page,True)
                page.screenshot(path=str(shots/(tag+'-before.png')))
                return result
            check(result,'无提示且未暂停',lambda:assert_layout(page))
            if '233' in package.name:
                check(result,'充电弹窗完整显示且触摸关闭',lambda:close_support(page,shots,tag))
            page.screenshot(path=str(shots/(tag+'-title.png')))
            if check(result,'标题至第一章真实触摸路线',lambda:enter_chapter(page)):
                page.screenshot(path=str(shots/(tag+'-chapter.png')))
                cdp=context.new_cdp_session(page)
                check(result,'方向盘八方向及四方向位移',lambda:directions(page,cdp))
                check(result,'E和J按键及暂停菜单点击',lambda:buttons(page,cdp))
                check(result,'运行中横竖屏往返',lambda:resize_test(page))
            result['final']=state(page)
            page.screenshot(path=str(shots/(tag+'-final.png')))
        except Exception as error:
            result['exception']=str(error)
            try:page.screenshot(path=str(shots/(tag+'-failure.png')))
            except Exception:pass
        finally:
            if not original:
                result['checks']['无pageerror']={'pass':not result['pageerrors'],'detail':result['pageerrors']}
                error_checks(result)
            context.close()
    return result


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root',type=Path,default=Path(r'D:\CodeWorkSpace\jojo-landscape-1205'))
    parser.add_argument('--only',default='')
    parser.add_argument('--baseline-only',action='store_true')
    parser.add_argument('--skip-baseline',action='store_true')
    parser.add_argument('--supplemental-only',action='store_true',help='使用本地 SDK 替身验证包内弹层和坐标合同，不调用平台服务')
    args=parser.parse_args()
    if args.baseline_only and args.supplemental_only:
        parser.error('--baseline-only 与 --supplemental-only 不能同时使用')
    shots=args.root/'shots';shots.mkdir(parents=True,exist_ok=True)
    results=[]
    with sync_playwright() as playwright:
        browser=playwright.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
        groups=[]
        if not args.skip_baseline and not args.supplemental_only:groups.append(('in',True))
        if not args.baseline_only:groups.append(('out',False))
        for folder,original in groups:
            selected=sorted(n for n in (INPUT_NAMES if original else OUTPUT_NAMES) if not args.only or args.only in n)
            if not selected:
                parser.error('没有匹配的第三、四、五部包')
            missing=[n for n in selected if not (args.root/folder/n).is_file()]
            if missing:
                parser.error('缺少必验包：'+', '.join(missing))
            for name in selected:
                package=args.root/folder/name
                for viewport in [{'width':390,'height':844},{'width':844,'height':390}]:
                    print('RUN',package.name,viewport,flush=True)
                    try:
                        result=supplemental_case(browser,package,viewport,shots) if args.supplemental_only else run_case(browser,package,viewport,shots,original)
                    except Exception as error:
                        result={'package':package.name,'viewport':viewport,'original':original,'checks':{},'pageerrors':[], 'exception':str(error)}
                    results.append(result)
                    target=args.root/('verify'+('-extra' if args.supplemental_only else '')+('-'+args.only if args.only else '')+'.json')
                    target.write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf-8')
                    print(json.dumps({'package':package.name,'width':viewport['width'],'baseline':result.get('baseline'),
                          'checks':{k:v['pass'] for k,v in result['checks'].items()},'exception':result.get('exception'),
                          'pageerrors':result['pageerrors']},ensure_ascii=False),flush=True)
        browser.close()
    if any(r.get('exception') or any(not c['pass'] for c in r['checks'].values()) for r in results):
        raise SystemExit(1)


if __name__=='__main__':
    main()
