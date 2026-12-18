"""只修补已打好的 JoJo 平台 ZIP；未知结构或重复处理立即失败，不回写输入包。"""
import argparse
import copy
import hashlib
import json
import os
from pathlib import Path
import re
import tempfile
import zipfile


MARKER = "force-landscape-v1"


def replace(text, old, new, count=1):
    # 某些线上 HTML 保留 CRLF；显式支持两种行尾，避免顺便格式化整个文件。
    if '\n' in old and '\r' not in old and text.count(old) == 0 and '\r\n' in text:
        old = old.replace('\n', '\r\n')
        new = new.replace('\n', '\r\n')
    actual = text.count(old)
    if actual != count:
        raise ValueError("精确匹配次数错误：%r，预期 %d，实际 %d" % (old[:95], count, actual))
    return text.replace(old, new)


CORE_START = '''  G.touchDev = true;
  const rotParam = new URLSearchParams(location.search).get("rot");
  G.canRot = rotParam === "1" ? true : rotParam === "0" ? false : G.touchDev;
'''
CORE_BODY = '''  G.rot = false;
  G.rotDir = 1;
  G.fw = innerWidth;
  G.fh = innerHeight;
  G.vw = innerWidth;
  G.vh = innerHeight;
  G.layoutFrame = function() {
    const fw = innerWidth, fh = innerHeight;
    G.fw = fw;
    G.fh = fh;
    G.rot = G.canRot && fh > fw;
    G.vw = G.rot ? fh : fw;
    G.vh = G.rot ? fw : fh;
    const box = document.getElementById("rot");
    document.body.classList.toggle("rot", G.rot);
    document.body.classList.toggle("rot-ccw", G.rot && G.rotDir < 0);
    if (box) {
      box.style.width = G.vw + "px";
      box.style.height = G.vh + "px";
      box.style.transformOrigin = "0 0";
      box.style.transform = !G.rot ? "none" : G.rotDir > 0 ? "translateX(" + fw + "px) rotate(90deg)" : "translateY(" + fh + "px) rotate(-90deg)";
    }
  };
  G.pt = (x, y) => !G.rot ? { x, y } : G.rotDir > 0 ? { x: y, y: G.fw - x } : { x: G.fh - y, y: x };
'''
CORE_NEW = '''  // force-landscape-v1：只根据视口尺寸决定显示和输入坐标，不依赖设备方向。
  G.touchDev = true;
  G.canRot = true;
  G.rot = false;
  G.fw = innerWidth; G.fh = innerHeight;
  G.vw = innerWidth; G.vh = innerHeight;
  G.layoutFrame = function() {
    const fw = innerWidth, fh = innerHeight;
    G.fw = fw; G.fh = fh;
    G.rot = fh > fw;
    G.vw = G.rot ? fh : fw; G.vh = G.rot ? fw : fh;
    const box = document.getElementById("rot");
    document.body.classList.toggle("rot", G.rot);
    document.body.classList.toggle("game-compact", G.vh <= 400);
    document.body.style.setProperty("--game-vw", G.vw / 100 + "px");
    document.body.style.setProperty("--game-vh", G.vh / 100 + "px");
    box.style.width = G.vw + "px"; box.style.height = G.vh + "px";
    box.style.transformOrigin = "0 0";
    box.style.transform = G.rot ? "translateX(" + fw + "px) rotate(90deg)" : "translate(0px, 0px)";
  };
  G.pt = (x, y) => G.rot ? { x: y, y: G.fw - x } : { x: x, y: y };
  // 页面禁止原生平移，因此游戏自有弹层使用虚拟纵轴滚动；平台 SDK 层不在此容器里。
  (function() {
    const box = document.getElementById("rot");
    let drag = null;
    box.addEventListener("touchstart", function(e) {
      drag = null;
      if (e.touches.length !== 1) return;
      let node = e.target;
      while (node && node !== box) {
        if (node.nodeType === 1 && /auto|scroll/.test(getComputedStyle(node).overflowY) && node.scrollHeight > node.clientHeight) {
          drag = { node: node, y: G.pt(e.touches[0].clientX, e.touches[0].clientY).y, top: node.scrollTop };
          break;
        }
        node = node.parentNode;
      }
    }, true);
    box.addEventListener("touchmove", function(e) {
      if (!drag || e.touches.length !== 1) return;
      drag.node.scrollTop = drag.top + drag.y - G.pt(e.touches[0].clientX, e.touches[0].clientY).y;
      if (e.cancelable) e.preventDefault();
    }, { capture: true, passive: false });
    ["touchend", "touchcancel"].forEach(function(name) { box.addEventListener(name, function() { drag = null; }, true); });
  })();
'''

ROTATE_CSS = '''  #tc-rotate { position: fixed; top: 0; left: 0; right: 0; bottom: 0; z-index: 40; display: none; flex-direction: column; align-items: center; justify-content: center;
               background: #0b0a12; color: #ffe9a8; font: 600 18px "Microsoft YaHei", "PingFang SC", sans-serif; letter-spacing: 2px; text-align: center; }
  body.tc-on.tc-portrait #tc-rotate { display: flex; }
  #tc-rotate i { display: block; margin-bottom: 22px; width: 52px; height: 92px; box-sizing: border-box; border: 4px solid #ffd34a; border-radius: 11px;
                 animation: tc-rot 2.6s ease-in-out infinite; }
  #tc-rotate small { display: block; margin-top: 8px; font: 400 13px/1.5 "Microsoft YaHei", sans-serif; letter-spacing: 1px; color: #9a93a8; }
  @keyframes tc-rot { 0%, 15% { transform: rotate(0); } 55%, 85% { transform: rotate(-90deg); } 100% { transform: rotate(0); } }
'''
LOCK = '''        const lock = () => {
          try {
            screen.orientation.lock("landscape").catch(() => {
            });
          } catch (err) {
          }
        };
        if (p && p.then) p.then(lock).catch(() => {
        });
        else lock();'''


def patch_core(s):
    start = CORE_START if "const rotParam =" in s else '  G.touchDev = true;\n  G.canRot = false;\n'
    s = replace(s, start + CORE_BODY, CORE_NEW)
    return replace(s, '  addEventListener("orientationchange", () => setTimeout(G.resize, 250));\n', '')


def patch_touch(s):
    # 第四部源码已处理输入与方向；门禁仍核对坐标入口和平台触摸边界。
    if 'T.landscape = true;' in s:
        for expected, count in [('G.rect(', 6), ('G.pt(e.clientX, e.clientY)', 1), ('G.layoutFrame();', 1)]:
            if s.count(expected) != count:
                raise ValueError('源码横屏触控结构不符合预期：' + expected)
        if '!root.contains(e.target)' not in s:
            raise ValueError('缺少平台触摸边界')
        return s
    # 原版触控和已接入坐标转换的触控分别检查，不能把第四、五部的额外按键覆盖掉。
    source_variant = 'const w = innerWidth, h = innerHeight;' in s
    if source_variant:
        for old, new in [
            ('const r = el.pad.getBoundingClientRect();', 'const r = G.rect(el.pad), pp = G.pt(e.clientX, e.clientY);'),
            ('dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);', 'dx = pp.x - (r.left + R), dy = pp.y - (r.top + R);'),
            ('const w = innerWidth, h = innerHeight;', 'G.layoutFrame();\n    const w = G.vw, h = G.vh;'),
            ('const c = G.screen.getBoundingClientRect();', 'const c = G.rect(G.screen);'),
            ('S.l = gx(el.pad.getBoundingClientRect().right);', 'S.l = gx(G.rect(el.pad).right);'),
            ('S.r = gx(el.l.getBoundingClientRect().left);', 'S.r = gx(G.rect(el.l).left);'),
            ('S.top = gy(el.swap.getBoundingClientRect().top);', 'S.top = gy(G.rect(el.swap).top);'),
            ('S.sys = gx((el.full.style.display === "none" ? el.pause : el.full).getBoundingClientRect().left);', 'S.sys = gx(G.rect(el.full.style.display === "none" ? el.pause : el.full).left);'),
            ('story: { pad: 0, j: 0, k: 0, l: 0, u: 0, e: 0, swap: 0, pause: 1 },', 'story: { pad: 0, j: 0, k: 0, l: 0, u: 0, e: 0.4, swap: 0, pause: 1 },'),
            (r'e: { menu: "\u786E\u8BA4", title: "\u786E\u8BA4", qte: "\u786E\u8BA4" },', r'e: { menu: "\u786E\u8BA4", title: "\u786E\u8BA4", qte: "\u786E\u8BA4", story: "\u7EE7\u7EED" },'),
            ('  addEventListener("keydown", (e) => {\n    if (force !== true && T.on && KEYS.test(e.code)) setOn(false);\n  });\n', ''),
            ('  setOn(force !== null ? force : isCoarse());', '  setOn(force !== null ? force : true);\n  [300, 1e3, 2500].forEach((ms) => setTimeout(() => dispatchEvent(new Event("resize")), ms));'),
            (LOCK, '        if (p && p.catch) p.catch(() => {});'),
        ]:
            s = replace(s, old, new)
    else:
        for expected, count in [('G.rect(', 6), ('G.pt(e.clientX, e.clientY)', 1), ('G.layoutFrame();', 1), ('story: "\\u7EE7\\u7EED"', 1)]:
            if s.count(expected) != count:
                raise ValueError('已适配触控结构不符合预期：' + expected)
        tip = r'(G.rot ? "\u628A\u624B\u673A\u9006\u65F6\u9488\u6A2A\u8FC7\u6765\u62FF\uFF0C\u753B\u9762\u5C31\u662F\u6B63\u7684\u3002" : "") + '
        s = replace(s, tip, '')
    s = replace(s, '    const portrait = T.on && h > w;\n    document.body.classList.toggle("tc-portrait", portrait);\n    G.suspended = portrait;\n', '')
    s = replace(s, 'document.body.classList.remove("tc-portrait", "tc-idle");', 'document.body.classList.remove("tc-idle");')
    s = replace(s, '      G.suspended = false;\n', '')
    s = replace(s, '  addEventListener("orientationchange", () => setTimeout(layout, 250));\n', '')
    s = replace(s, 'if (!T.on || e.target === G.screen || e.target.closest && e.target.closest(".tc-part")) return;',
                'if (!T.on || e.target === G.screen || !root.contains(e.target) || e.target.closest && e.target.closest(".tc-part")) return;')
    return s


def patch_html(s):
    # 第五部 233 已经剥掉 CSS；其余五包共用这一段完整规则。
    if '#tc-rotate {' in s:
        s = replace(s, ROTATE_CSS, '')
    elif 'tc-portrait' in s:
        raise ValueError('未知的提示 CSS')
    if '<div id="tc-rotate">' in s:
        s = replace(s, '<div id="tc-rotate"><i></i><div>请把手机横过来玩<small>横屏才看得全画面和按键</small></div></div>\n', '')
    if '  /* 竖着拿：请横过来 */' in s:
        s = replace(s, '  /* 竖着拿：请横过来 */\n', '')
    if 'font-size: max(10px, calc(var(--d) * .19));' in s:
        s = replace(s, 'font-size: max(10px, calc(var(--d) * .19));', '')
    return s


def patch_support(s):
    if "d.getElementById('rot')" in s and 'body.game-compact' in s and 'w.G.pt(' in s:
        return s
    s = replace(s, "root = element('div', '', '', d.body);", "root = element('div', '', '', d.getElementById('rot'));")
    s = replace(s, 'inset:0!important;', '')
    old = '@media(max-height:400px){#ark-support-dialog{padding:12px 20px 10px;}#ark-support-dialog h2{font-size:21px;margin-bottom:6px;}#ark-support-dialog p{margin-bottom:8px;}#ark-support-overlay .ark-support-note{margin-top:5px;}}'
    new = 'body.game-compact #ark-support-dialog{padding:12px 20px 10px;}body.game-compact #ark-support-dialog h2{font-size:21px;margin-bottom:6px;}body.game-compact #ark-support-dialog p{margin-bottom:8px;}body.game-compact #ark-support-overlay .ark-support-note{margin-top:5px;}'
    s = replace(s, old, new)
    s = replace(s, 'touchStart = { button: button, x: event.touches[0].clientX, y: event.touches[0].clientY };',
                'touchStart = { button: button, x: event.touches[0].clientX, y: event.touches[0].clientY,\n        vy: w.G.pt(event.touches[0].clientX, event.touches[0].clientY).y, scroll: panel.scrollTop };')
    s = replace(s, "    } else if (event.type === 'touchend') {", "    } else if (event.type === 'touchmove' && touchStart && event.touches.length === 1) {\n      panel.scrollTop = touchStart.scroll + touchStart.vy - w.G.pt(event.touches[0].clientX, event.touches[0].clientY).y;\n    } else if (event.type === 'touchend') {")
    return s


def patch_xhs(s, name):
    if name == 'xhs_share_art.js':
        s = replace(s, 'max-height:24vh;', 'max-height:calc(var(--game-vh) * 24);')
        s = replace(s, ';inset:0;left:0;', ';left:0;')
    elif name == 'xhs_storage.js':
        s = replace(s, 'document.body.appendChild(warning);', 'document.getElementById("rot").appendChild(warning);')
    elif name == 'xhs_abilities.js':
        # 两个排版版本只改 UI 工厂；云存档和分享调用保持原字节。
        if 'var n = d.createElement(t);' in s:
            s = replace(s, '    return r != null && (n.textContent = r), n;',
                        '    if (e && e.boxShadow) { n.style.maxHeight = "calc(100% - 24px)"; n.style.overflowY = "auto"; n.style.boxSizing = "border-box"; }\n    return r != null && (n.textContent = r), n;')
        else:
            s = replace(s, 'return r!=null&&(n.textContent=r),n}',
                        'if(e&&e.boxShadow){n.style.maxHeight="calc(100% - 24px)";n.style.overflowY="auto";n.style.boxSizing="border-box"}return r!=null&&(n.textContent=r),n}')
    return s


def patch_files(files, *, prepared_layout=False):
    source_landscape = b'G.landscapeVersion' in files['engine/core.js']
    if b'G.releaseLandscapeChecked' in files['engine/core.js'] or (MARKER.encode() in files['engine/core.js'] and not (source_landscape or prepared_layout)):
        raise ValueError('此包已经处理过 force_landscape.py，拒绝重复修补')
    if files['index.html'].count(b'<div id="rot">') != 1:
        raise ValueError('缺少唯一 #rot 根容器')
    changes = {}
    if source_landscape:
        # 新源版已经统一显示和输入坐标；发布最后一步核验其结构，再接平台弹层。
        core = files['engine/core.js'].decode('utf-8')
        for required in ['G.pt =', 'G.rect =', 'G.layoutFrame =', 'G.vw', 'G.vh', 'G.toUI =']:
            if required not in core:
                raise ValueError('源版横屏合同缺项：' + required)
        for required in ['G.rect(el.pad)', 'G.pt(e.clientX, e.clientY)', 'const w = G.vw, h = G.vh;']:
            if required not in files['engine/touch.js'].decode('utf-8'):
                raise ValueError('源版触屏合同缺项：' + required)
        changes['engine/core.js'] = files['engine/core.js'] + b'\nG.releaseLandscapeChecked=true;\n'
    else:
        core = files['engine/core.js'].decode('utf-8')
        if prepared_layout:
            # 已校对过的模板横屏段仍需验证打包后的坐标入口。
            for marker in ('G.rot = fh > fw;', 'G.layoutFrame =', 'G.pt =', 'G.vw', 'G.vh'):
                if marker not in core:
                    raise ValueError('模板横屏段缺项：' + marker)
            changes['engine/core.js'] = files['engine/core.js'] + b'\nG.releaseLandscapeChecked=true;\n'
        else:
            changes['engine/core.js'] = patch_core(core).encode('utf-8')
        for name, transform in [('engine/touch.js', patch_touch), ('index.html', patch_html)]:
            changes[name] = transform(files[name].decode('utf-8')).encode('utf-8')
    main = files['main.js'].decode('utf-8')
    if 'document.body.appendChild(document.createElement("div"))' in main:
        main = replace(main, 'document.body.appendChild(document.createElement("div"))',
                       'document.getElementById("rot").appendChild(document.createElement("div"))')
    elif 'document.getElementById("rot").appendChild(document.createElement("div"))' not in main:
        raise ValueError('未知 loading 容器')
    changes['main.js'] = main.encode('utf-8')
    if 'ark_support.js' in files:
        changes['ark_support.js'] = patch_support(files['ark_support.js'].decode('utf-8')).encode('utf-8')
    elif 'xhs_abilities.js' in files:
        for name in ['xhs_share_art.js', 'xhs_storage.js', 'xhs_abilities.js']:
            if name in files:
                changes[name] = patch_xhs(files[name].decode('utf-8'), name).encode('utf-8')
    elif 'xhs_platform.js' in files:
        # 新版平台底座已与横屏容器对齐；此处只核验分享海报是否已完成 vh 适配。
        if 'xhs_share_art.js' in files and b'max-height:24vh;' in files['xhs_share_art.js']:
            changes['xhs_share_art.js'] = patch_xhs(files['xhs_share_art.js'].decode('utf-8'), 'xhs_share_art.js').encode('utf-8')
    elif 'iq_orient.js' in files:
        # 爱奇艺的 SDK 桥接沿用独立脚本，仍执行下方横屏禁止项检查。
        adapters = [name for name in ('iq_ad.js', 'engine/iq_ad.js') if name in files]
        if len(adapters) != 1 or b'showRewardAdByH5Game' not in files[adapters[0]]:
            raise ValueError('爱奇艺激励广告桥接缺失或重复')
    else:
        raise ValueError('未知平台包：未找到适配脚本')
    for name, value in {**files, **changes}.items():
        if not name.endswith(('.js', '.html', '.css')):
            continue
        text = re.sub(r'\\u([\da-fA-F]{4})', lambda m: chr(int(m[1], 16)), value.decode('utf-8'))
        for forbidden in ['tc-rotate', 'tc-portrait', 'screen.orientation.lock', '请把手机横', '把手机逆时针横', '请横过来']:
            if forbidden in text:
                raise ValueError('仍有禁止逻辑或提示：%s / %s' % (name, forbidden))
    return {n: v for n, v in changes.items() if v != files[n]}


def write_zip(source, output):
    if source.resolve() == output.resolve():
        raise ValueError('输入包只读，输入输出不能相同')
    with zipfile.ZipFile(source) as z:
        infos = z.infolist()
        if len({i.filename for i in infos}) != len(infos):
            raise ValueError('ZIP 条目重名')
        files = {i.filename: z.read(i) for i in infos}
        changes = patch_files(files)
        # 直接复制未修改条目的本地记录及压缩流，避免重压缩改动任何资源字节。
        original = source.read_bytes()
        ordered = sorted(infos, key=lambda i: i.header_offset)
        ends = {i.header_offset: ordered[k + 1].header_offset if k + 1 < len(ordered) else z.start_dir for k, i in enumerate(ordered)}
        output.parent.mkdir(parents=True, exist_ok=True)
        fd, temp = tempfile.mkstemp(prefix=output.name + '.', suffix='.tmp', dir=output.parent)
        os.close(fd)
        try:
            with zipfile.ZipFile(temp, 'w') as out:
                out.comment = z.comment
                for info in infos:
                    if info.filename in changes:
                        new = copy.copy(info)
                        out.writestr(new, changes[info.filename])
                    else:
                        new = copy.copy(info)
                        new.header_offset = out.fp.tell()
                        out.fp.write(original[info.header_offset:ends[info.header_offset]])
                        out.filelist.append(new)
                        out.NameToInfo[new.filename] = new
                        out.start_dir = out.fp.tell()
                        out._didModify = True
            with zipfile.ZipFile(temp) as check:
                if check.namelist() != z.namelist() or check.testzip() is not None:
                    raise ValueError('输出 ZIP 完整性检查失败')
                for info in infos:
                    if check.read(info.filename) != changes.get(info.filename, files[info.filename]):
                        raise ValueError('条目字节校验失败：' + info.filename)
                if 'xhs_abilities.js' in files and (len(infos) > 200 or Path(temp).stat().st_size >= 10 * 1024 * 1024):
                    raise ValueError('小红书文件数或包大小超限')
            os.replace(temp, output)
        finally:
            if os.path.exists(temp):
                os.unlink(temp)
    return {'input': str(source), 'output': str(output), 'changed': sorted(changes),
            'entries': len(infos), 'bytes': output.stat().st_size,
            'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('input', type=Path)
    parser.add_argument('output', type=Path)
    args = parser.parse_args()
    try:
        print(json.dumps(write_zip(args.input, args.output), ensure_ascii=False))
    except (ValueError, KeyError, zipfile.BadZipFile) as error:
        parser.exit(1, '修补失败：%s\n' % error)


if __name__ == '__main__':
    main()
