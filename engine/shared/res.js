// 资源：图片 key → Image、像素数组、按需插入 <script> 加载数据包 / 音乐（技术约定 §4.2；取代银魂按“.png 结尾的字符串”扫描的做法）
'use strict';
(function () {
  const G = window.G;
  const imgs = Object.create(null);        // key → HTMLImageElement
  const pixc = Object.create(null);        // key → { w, h, u32 }
  const scripts = Object.create(null);     // src → Promise

  // 登记缺图仍使用原尺寸，保证图集切帧、像素缓存和 UI 缩放沿用同一合同。
  function missingImage(key, entry) {
    const [w, h] = entry.oldSize, cv = G.mkCanvas(w, h), g = cv.g;
    const tile = Math.max(4, Math.min(16, Math.floor(Math.min(w, h) / 4)));
    g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#ff00ff';
    for (let y = 0; y < h; y += tile) for (let x = 0; x < w; x += tile) {
      if (((x / tile + y / tile) & 1) === 0) g.fillRect(x, y, tile, tile);
    }
    const size = Math.max(1, Math.min(24, Math.floor(Math.min(h / 4, w / 3))));
    // 保留棋盘格外沿，极小替身图也不会被标签涂成纯色。
    g.save(); g.beginPath(); g.rect(1, 1, Math.max(0, w - 2), Math.max(0, h - 2)); g.clip();
    g.font = size + 'px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeStyle = '#000'; g.lineWidth = Math.max(.25, Math.min(3, size / 6)); g.fillStyle = '#fff';
    const short = key.length > 30 ? key.slice(0, 12) + '…' + key.slice(-17) : key;
    for (const [text, y] of [['缺图', h / 2 - size / 2], [short, h / 2 + size / 2]]) {
      g.strokeText(text, w / 2, y, w); g.fillText(text, w / 2, y, w);
    }
    g.restore();
    // 返回真正的 Image，保留 naturalWidth、decode 和依赖 src 的染色缓存接口。
    const im = new Image(w, h); im.src = cv.toDataURL('image/png');
    cv.width = cv.height = 0;
    return im;
  }

  // 登记过的缺口生成一次占位；未知 key 保持 null，并记入 missingImg。
  G.image = function (key) {
    const hit = imgs[key];
    if (hit) {
      if (window.MobileAssets) window.MobileAssets.retry(hit);
      return hit;
    }
    const D = G.D, src = D && D.img ? D.img[key] : null;
    if (!src) {
      const entry = D && D.missingArt && D.missingArt[key];
      if (entry) {
        (G.dbg.missingArt || (G.dbg.missingArt = new Set())).add(String(key));
        return (imgs[key] = missingImage(String(key), entry));
      }
      G.dbg.missingImg.add(String(key)); return null;
    }
    const im = new Image();
    im.decoding = 'async';
    if (window.MobileAssets) window.MobileAssets.assign(im, src);
    else im.src = src;
    imgs[key] = im;
    return im;
  };
  G.ready = (im) => !!(im && im.complete && im.naturalWidth > 0);

  // key → { w, h, u32 }（Uint32Array，0xAABBGGRR）| null（图还没解码好时返回 null，不缓存，下次再试）
  G.pix = function (key) {
    const hit = pixc[key];
    if (hit) return hit;
    const im = G.image(key);
    if (!G.ready(im)) return null;
    const w = im.naturalWidth, h = im.naturalHeight;
    const cv = G.mkCanvas(w, h, true);      // 会读像素：willReadFrequently（§0.2 第 14 条）
    cv.g.drawImage(im, 0, 0);
    const d = cv.g.getImageData(0, 0, w, h);
    cv.width = cv.height = 0;               // 临时画布用完丢掉
    const r = { w, h, u32: new Uint32Array(d.data.buffer) };
    pixc[key] = r;
    return r;
  };

  function decodeOne(key) {
    const im = G.image(key);
    if (!im) return Promise.resolve(false);
    if (G.ready(im)) return Promise.resolve(true);
    // 并发解码拒绝不等于网络加载失败；等资源完成再判断能否绘制，坏图仍要报错。
    const checkLoaded = () => new Promise(resolve => {
      const finish = () => {
        im.removeEventListener('load', finish);
        im.removeEventListener('error', finish);
        const ready = G.ready(im);
        if (!ready) G.dbg.missingImg.add(String(key));
        resolve(ready);
      };
      if (im.complete) return finish();
      im.addEventListener('load', finish);
      im.addEventListener('error', finish);
    });
    return typeof im.decode === 'function' ? im.decode().then(() => true, checkLoaded) : checkLoaded();
  }

  G.res = {
    // 插入 <script>：onload resolve、onerror reject；同一个 src 默认只插一次（o.again 强制再插，音乐释放后重新加载用）
    loadScript(src, o = {}) {
      if (!o.again && scripts[src]) return scripts[src];
      const p = new Promise((res, rej) => {
        const s = document.createElement('script');
        s.src = src;
        s.async = false;
        s.onload = () => { s.remove(); res(); };            // 执行完就把节点拿掉（音乐脚本几 MB 文本，不留在 DOM 里）
        s.onerror = () => { s.remove(); delete scripts[src]; rej(new Error('loadScript 失败：' + src)); };
        (document.head || document.documentElement).appendChild(s);
      });
      scripts[src] = p;
      return p;
    },
    // 一组 key 分批建 Image 并 decode()（防止移动端大图并发解码被拒；失败的记 missingImg，不抛）
    preloadKeys(keys, onProgress) {
      const list = keys || [];
      let done = 0;
      const total = list.length;
      if (!total) { if (onProgress) onProgress(0, 0); return Promise.resolve(); }
      const BATCH = 6;
      return (async () => {
        for (let start = 0; start < total; start += BATCH) {
          await Promise.all(list.slice(start, start + BATCH).map((k) => decodeOne(k).then(() => {
            done++;
            if (onProgress) onProgress(done, total);
          })));
        }
      })();
    },
    // 解码某个已加载的图片包里的全部图片（img_core.js 由 index.html 直接加载，启动时调这个）
    preloadPack(name, onProgress) {
      const D = G.D;
      return this.preloadKeys(D && D.packKeys ? D.packKeys[name] : null, onProgress);
    },
    loadBg(key) {
      const bg = G.D && G.D.bg && G.D.bg[key];
      return bg ? this.loadPack(bg.scenePack || 'bg_' + bg.pack) : Promise.resolve();
    },
    loadChapterCard(key) {
      const packs = G.D && G.D.packs, name = 'card_' + key, legacy = 'bg_' + key;
      return packs && packs[name] ? this.loadPack(name) : packs && packs[legacy] ? this.loadPack(legacy) : Promise.resolve();
    },
    loadPack(name, keys) {
      const D = G.D;
      if (!D) return Promise.reject(new Error('数据没加载'));
      const preload = () => this.preloadKeys(keys || (D.packKeys ? D.packKeys[name] : null));
      if (D.packsLoaded && D.packsLoaded[name]) return preload();
      const p = D.packs && D.packs[name];
      if (!p) { G.dbg.ev('pack_missing', { name }); return Promise.resolve(); }
      if (!p.file) { D.packsLoaded[name] = true; return Promise.resolve(); }
      return this.loadScript(p.file).then(preload);
    },
    loaded(name) { const D = G.D; return !!(D && D.packsLoaded && D.packsLoaded[name]); },
  };
})();
