// 手机发行包用同源图片和按需读取的小图分组。保留原生 Image，像素采样、染色和碰撞沿用原图。
(function () {
  'use strict';
  const banks = Object.create(null);
  const waiting = new WeakMap();
  const bankRequests = Object.create(null);
  function loadBank(bank) {
    if (banks[bank]) return Promise.resolve();
    if (!window.MobileAssets.jsonBanks) return window.G.res.loadScript('chunks/' + bank + '.js');
    if (!bankRequests[bank]) {
      bankRequests[bank] = new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open('GET', 'chunks/' + bank + '.json');
        request.onload = () => {
          try {
            if (request.status && request.status !== 200) throw new Error('图片组读取失败 ' + bank);
            banks[bank] = JSON.parse(request.responseText);
            resolve();
          } catch (error) { reject(error); }
        };
        request.onerror = () => reject(new Error('图片组读取失败 ' + bank));
        request.send();
      }).catch(error => { delete bankRequests[bank]; throw error; });
    }
    return bankRequests[bank];
  }
  function assign(image, source) {
    if (source.charAt(0) !== '@') {
      let retryAt = 0;
      image.addEventListener('error', () => {
        retryAt = Date.now() + 1500;
        waiting.set(image, () => {
          if (Date.now() < retryAt) return;
          waiting.delete(image);
          image.src = source;
        });
      });
      image.src = source;
      return;
    }
    const parts = source.slice(1).split('/');
    const bank = parts[0], index = Number(parts[1]);
    const nativeDecode = image.decode && image.decode.bind(image);
    let task, retryAt = 0;
    function start() {
      if (task) return task;
      const data = loadBank(bank);
      task = data.then(() => new Promise((resolve, reject) => {
        const uri = banks[bank] && banks[bank][index];
        if (!uri) { reject(new Error('缺少图片 ' + source)); return; }
        image.onload = () => { image.onload = image.onerror = null; resolve(); };
        image.onerror = () => { image.onload = image.onerror = null; reject(new Error('图片加载失败 ' + source)); };
        image.src = uri;
      })).then(() => nativeDecode ? nativeDecode().catch(error => {
        if (!image.naturalWidth) throw error;
      }) : undefined);
      task.then(() => waiting.delete(image), () => { task = null; retryAt = Date.now() + 1500; });
      return task;
    }
    image.decode = start;
    waiting.set(image, () => { if (!task && Date.now() >= retryAt) start(); });
    start();
  }
  function soundBytes(path) {
    return new Promise((resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('GET', path);
      request.responseType = 'arraybuffer';
      request.onload = () => {
        if ((request.status === 0 || request.status === 200) && request.response && request.response.byteLength) resolve(request.response);
        else reject(new Error('音效读取失败 ' + path));
      };
      request.onerror = () => reject(new Error('音效读取失败 ' + path));
      request.send();
    });
  }
  function titleKeys(G) {
    const keys = Object.keys(G.D.img).filter(key => /^(font\/|ui\/title(?:_a|5)\/)/.test(key));
    for (const font of Object.values((G.D.jpWords && G.D.jpWords.font) || {})) {
      if (font.image) keys.push(font.image);
    }
    return keys;
  }
  function warmOpening(G) {
    const chapter = G.CHAPTERS[0];
    const scene = window.MobileAssets.openings[chapter.key];
    // 菜单完成绘制后预热开场，存档续玩已跳到别章时不再抢占它的资源。
    requestAnimationFrame(() => setTimeout(() => {
      if (G.curChapter != null || !G.scene || G.scene.name !== 'title' || !scene) return;
      const bg = G.D.bg[scene];
      if (!bg) return;
      const pack = 'bg_' + bg.pack;
      const keys = (G.D.packKeys[pack] || []).filter(key => key.startsWith('bg/' + scene + '/'));
      const ready = G.res.loadBg ? G.res.loadBg(scene) : G.res.loadPack(pack, keys);
      ready.catch(() => {});
    }, 0));
  }
  async function prepareTitle(G) {
    const keys = titleKeys(G);
    const pair = ({p3: ['jotaro', 'starplat'], p4: ['josuke', 'crazyd'], p5: ['giorno', 'goldexp']})[window.MobileAssets.part];
    const preview = window.JOJO_BODY_PREVIEW;
    if (preview && pair) {
      if (preview.preload) await preview.preload([pair[0]]);
      else if (preview.ready) preview.ready(pair[0]);
    }
    if (pair) {
      for (const id of pair) {
        for (const prefix of ['chars/', 'body-action/', 'body-actions/', 'body-combat/', 'body-remaster/', 'stand-remaster/']) {
          if (G.D.img[prefix + id]) keys.push(prefix + id);
        }
      }
    }
    await G.res.preloadKeys(keys);
    if (keys.some(key => !G.ready(G.image(key)))) throw new Error('标题素材读取失败，请重新打开');
  }
  let warming;
  function warmSounds(G) {
    if (!warming) warming = (async () => {
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)));
      for (const path of window.MobileAssets.sounds) {
        await G.res.loadScript(path);
        await G.audio.loadSfx();
        await new Promise(resolve => setTimeout(resolve, 0));
      }
    })().catch(error => { warming = null; throw error; });
    return warming;
  }
  window.MobileAssets = {
    openings: {}, assign, banks, soundBytes, prepareTitle, warmOpening, warmSounds,
    retry(image) { const retry = waiting.get(image); if (retry) retry(); }
  };
})();
