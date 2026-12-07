"""核对92项接入范围，并用真实引擎逐帧绘制本体两朝向及所有新头像入口。"""
import base64
import functools
import http.server
import json
from pathlib import Path
import subprocess
import sys
import threading

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
GAME = ROOT / '第四部/游戏'
OUT = ROOT / 'tools/_playtest/p4-new/accepted'
OUT.mkdir(parents=True, exist_ok=True)
BASELINE = '4cdcd24'


def data(name, old=False):
    path = '第四部/游戏/data/' + name + '.js'
    text = subprocess.check_output(['git', 'show', BASELINE + ':' + path], cwd=ROOT).decode('utf-8') if old else (ROOT / path).read_text('utf-8')
    return json.loads(text.split('=', 1)[1].strip().removesuffix(';'))


def main():
    manifest = json.loads((ROOT / '第四部/assets/accepted_p4/manifest.json').read_text('utf-8'))
    items = manifest['items']
    assert len(items) == 92 and len({item['id'] for item in items}) == 92
    bodies = [item['id'] for item in items if item['scope'] == 'body']
    faces = [item['id'] for item in items if item['scope'] != 'side']
    meta, old_meta = data('data_meta'), data('data_meta', True)
    for cid, value in meta['chars'].items():
        assert {k: v for k, v in value.items() if k not in ('heads', 'headSize')} == {
            k: v for k, v in old_meta['chars'][cid].items() if k not in ('heads', 'headSize')}, cid
        if cid not in faces:
            assert value == old_meta['chars'][cid], cid
    for name in ('body-remaster', 'body-action-remaster'):
        before, after = data(name, True), data(name)
        if name == 'body-remaster':
            before, after = before['actors'], after['actors']
        for cid, value in before.items():
            if cid in bodies:
                if name == 'body-remaster':
                    assert after[cid]['actions'] == value['actions'], cid
            else:
                assert {k: v for k, v in after[cid].items() if k not in ('heads', 'portraits')} == {
                    k: v for k, v in value.items() if k not in ('heads', 'portraits')}, cid
                if cid not in faces:
                    assert after[cid] == value, cid
    stands, old_stands = data('stand-remaster'), data('stand-remaster', True)
    for cid, value in old_stands['stands'].items():
        assert stands['stands'][cid] == value, cid
    assert stands['aliases'] == {**old_stands['aliases'], 'thehand': 'thehand', 'fin_thehand': 'thehand'}

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *args):
            pass
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(GAME)))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    errors = []
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page(viewport={'width': 1280, 'height': 720})
            page.on('pageerror', lambda error: errors.append(str(error)))
            page.on('console', lambda message: errors.append(message.text) if message.type == 'error' else None)
            page.goto(f'http://127.0.0.1:{server.server_address[1]}/')
            page.wait_for_function('window.G?.booted && G.ui.menu?.t > .3', timeout=120000)
            # 移动包按首次出场延迟创建，先触发加载，再验证真实资源就绪。
            page.wait_for_function('ids => ids.every(cid => JOJO_BODY_PREVIEW.ready(cid))', arg=bodies)
            result = page.evaluate('''async ({bodies, faces}) => {
              const result = {bodies: [], faces: []};
              const nonempty = canvas => canvas.g.getImageData(0, 0, canvas.width, canvas.height).data.some((v, i) => i % 4 === 3 && v);
              for (const cid of bodies) {
                const art = JOJO_P4_ACTION_ART[cid], atlas = G.atlas(cid), meta = G.D.chars[cid];
                if (!JOJO_BODY_PREVIEW.ids.includes(cid) || !JOJO_BODY_PREVIEW.ready(cid)) throw Error(cid + ':本体未接管');
                if (art.cell.join() !== '80,64' || art.pivot.join() !== '38,59') throw Error(cid + ':格子或锚点');
                let frames = 0;
                for (const [name, animation] of Object.entries(meta.animations)) for (let frame = 0; frame < animation.frames; frame++) for (const flip of [false, true]) {
                  const canvas = G.mkCanvas(240, 200);
                  atlas.draw(canvas.g, name, frame, 120, 140, {flip});
                  if (!nonempty(canvas)) throw Error(cid + ':' + name + ':' + frame + ':' + flip + ':空帧');
                  frames++;
                }
                result.bodies.push({cid, frames, height: atlas.topPx()});
              }
              for (const cid of faces) {
                const hud = G.D.hudPortraits[cid];
                if (!hud?.front || !G.ready(G.image(hud.image))) throw Error(cid + ':HUD未接管');
                const usages = {};
                for (const usage of ['dialogue', 'cutin', 'vs', 'closeup']) {
                  await G.loadRemasteredPortrait(cid, usage, 'normal');
                  const face = G.remasteredPortrait(cid, usage, 'normal');
                  if (!face?.remastered || !face.imgs.every(G.ready)) throw Error(cid + ':' + usage + ':头像未接管');
                  const size = usage === 'vs' ? 128 : usage === 'dialogue' ? 32 : 120;
                  if (face.w !== size || face.h !== size) throw Error(cid + ':' + usage + ':头像尺寸');
                  usages[usage] = [face.w, face.h];
                }
                result.faces.push({cid, usages});
              }
              const canvas = G.mkCanvas(1280, Math.ceil(bodies.length / 6) * 145); canvas.id = 'accepted-review';
              canvas.style.cssText = 'position:absolute;left:0;top:0;z-index:99999';
              canvas.g.fillStyle='#dddde5'; canvas.g.fillRect(0,0,canvas.width,canvas.height); canvas.g.font='14px monospace';
              bodies.forEach((cid,i) => {
                const x=40+(i%6)*210,y=130+Math.floor(i/6)*145;
                canvas.g.fillStyle='#222';canvas.g.fillText(cid,x-28,y-102);
                G.atlas(cid).draw(canvas.g,'walk',1,x,y,{scale:2});
                G.atlas(cid).draw(canvas.g,'walk',1,x+95,y,{scale:2,flip:true});
              });
              document.body.appendChild(canvas);
              return result;
            }''', {'bodies': bodies, 'faces': faces})
            page.locator('#accepted-review').screenshot(path=str(OUT / 'bodies-two-directions.png'))
            browser.close()
        assert not errors, errors
        report = {'ok': True, 'items': len(items), 'bodies': len(bodies), 'fronts': len(faces), 'side_only': len(items)-len(faces), 'runtime': result, 'errors': errors}
        (OUT / 'report.json').write_text(json.dumps(report, ensure_ascii=False, indent=2), 'utf-8')
        print('通过：92项范围；19套本体双朝向逐帧；56项HUD/对白/切入/对阵/特写；既有动作时序及14套替身不变')
    finally:
        server.shutdown()


if __name__ == '__main__':
    main()
