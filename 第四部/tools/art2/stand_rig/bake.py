"""用第六部石之自由的二维骨骼（vendor/melee-*.js）把部件图集烘成逐帧图集。

骨骼算法在无头 Chromium 里原样运行，保证和第六部同一套关节、落脚和换手逻辑；
每一帧是动作关键帧的定格（progress=0），与 melee-player 的大招定格姿势一致。
"""
import base64
import io
import json
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

VENDOR = Path(__file__).resolve().parent / 'vendor'
PAGE = """
async (args) => {
  const { skin, parts, frames, out, effects } = args;
  const image = new Image();
  await new Promise((ok, bad) => { image.onload = ok; image.onerror = bad; image.src = parts; });
  const flash = new Image();
  await new Promise((ok, bad) => { flash.onload=ok; flash.onerror=bad; flash.src=effects; });
  const puppet = window.PIXEL_MELEE_RIG.create({ ...skin, motion: window.PIXEL_MELEE_MOTION, comboSolver: window.solveGoldCombo });
  const result = [];
  for (const f of frames) {
    const canvas = document.createElement('canvas');
    canvas.width = out.width; canvas.height = out.height;
    const g = canvas.getContext('2d');
    g.imageSmoothingEnabled = false;
    const readiness = f.readiness ?? 1;
    let tip;
    puppet.draw(g, image, { x: skin.anchor.x + out.padLeft, y: skin.anchor.y + (f.dy || 0) + out.padTop, scale: 1, facing: 1,
      clip: f.clip, key: f.key || 0, progress: f.progress || 0, readiness, hoverTime: f.hover || 0, combo: f.combo,
      fistTip: (x,y) => {tip=[x,y];} });
    if (f.flash && tip) {
      // 使用Skill原始金色闪光，严格把impactPoint对齐当前贴图的拳端。
      const motion=window.PIXEL_MELEE_MOTION, a=motion.actions.find(a=>a.id==='uFin').frames.find(f=>f.event==='strike');
      const {width,height}=motion.effectsCell;
      g.drawImage(flash,a.index%motion.columns*width,Math.floor(a.index/motion.columns)*height,width,height,
        tip[0]-a.impactPoint.x,tip[1]-a.impactPoint.y,width,height);
    }
    result.push(canvas.toDataURL('image/png'));
  }
  return result;
}
"""


def data_url(img):
    buf = io.BytesIO()
    img.save(buf, 'PNG')
    return 'data:image/png;base64,' + base64.b64encode(buf.getvalue()).decode()


def from_url(url):
    return Image.open(io.BytesIO(base64.b64decode(url.split(',', 1)[1]))).convert('RGBA')


def bake(skin, parts, frames, out=(112, 84), pad=(8, 4)):
    """skin：melee-rig 的角色配置；parts：部件图集；frames：[{clip,key,progress,readiness,hover,dy}]。返回 PIL 帧列表。"""
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page()
        page.set_content('<html><body></body></html>')
        for name in ('melee-motion.js', 'melee-rig.js', 'gold-combo.js'):
            page.add_script_tag(path=str(VENDOR / name))
        urls = page.evaluate(PAGE, {'skin': skin, 'parts': data_url(parts), 'frames': frames, 'effects': data_url(Image.open(VENDOR/'stone-free-effects.png')),
                                    'out': {'width': out[0], 'height': out[1], 'padLeft': pad[0], 'padTop': pad[1]}})
        browser.close()
    return [from_url(u) for u in urls]


def skin_from(rig, layers):
    return {'cell': {'width': rig['cell'][0], 'height': rig['cell'][1]}, 'anchor': {'x': rig['anchor'][0], 'y': rig['anchor'][1]},
            'torso': rig['torso'], 'head': rig['head'], 'joints': rig['joints'], 'layers': layers}
