// 以可读写的内存画布执行三套真实 res/atlas，验证占位图的像素和尺寸接口。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const root = path.resolve(__dirname, '../../..');

async function test(folder) {
  const captures = new Map(), labels = [], draws = [];
  let serial = 0, created = 0;
  function canvas(w, h) {
    const cv = {width: w, height: h, pixels: new Uint32Array(w * h)};
    cv.g = {
      globalAlpha: 1,
      fillRect(x, y, width, height) {
        const color = this.fillStyle === '#ff00ff' ? 0xffff00ff : 0xff000000;
        for (let yy = Math.max(0, y); yy < Math.min(h, y + height); yy++) {
          for (let xx = Math.max(0, x); xx < Math.min(w, x + width); xx++) cv.pixels[yy * w + xx] = color;
        }
      },
      strokeText() {}, fillText(text) {labels.push(text);},
      drawImage(im, ...args) {
        assert(im && im.width > 0 && im.height > 0, '绘制源必须有尺寸');
        draws.push(args);
        if (args.length === 2) cv.pixels.set(im.pixels.subarray(0, w * h));
      },
      getImageData() {return {data: new Uint8ClampedArray(cv.pixels.buffer.slice(0))};},
      createImageData(w, h) {return {data: new Uint8ClampedArray(w * h * 4)};},
      putImageData(data) {cv.pixels.set(new Uint32Array(data.data.buffer));},
      save() {}, restore() {}, translate() {}, rotate() {}, scale() {}, beginPath() {}, rect() {}, clip() {},
    };
    cv.toDataURL = () => {
      const uri = 'data:image/png;base64,' + (++serial);
      captures.set(uri, {width: w, height: h, pixels: cv.pixels.slice()});
      return uri;
    };
    return cv;
  }
  class Image {
    constructor(w, h) {this.width = w; this.height = h; created++;}
    set src(uri) {
      this._src = uri;
      Object.assign(this, captures.get(uri));
      this.complete = true; this.naturalWidth = this.width; this.naturalHeight = this.height;
    }
    get src() {return this._src;}
    decode() {return Promise.resolve();}
  }
  const character = {image: 'chars/test', cell: [16, 24], pivot: [8, 24],
    animations: {idle: {row: 0, frames: 2, fps: 8}, punch: {row: 1, frames: 2, fps: 12}},
    heads: {normal: ['heads/test/normal_0']}, headSize: [32, 32]};
  const sizes = {'chars/test': [32, 48], 'heads/test/normal_0': [32, 32], 'ui/vs/test': [127, 128],
    'ui/standcard/test': [192, 63], 'ui/namecard/test': [183, 49], 'ui/hud_front/test': [32, 32],
    'ui/pixel_cutins/test': [100, 150]};
  const G = {D: {img: {}, chars: {test: character}, missingArt: {}, stands: {}, packs: {}, packKeys: {}},
    dbg: {missingImg: new Set(), missingHead: new Set(), animFallbacks: new Set()}, mkCanvas: canvas};
  for (const [key, oldSize] of Object.entries(sizes)) G.D.missingArt[key] = {oldSize};
  const ctx = vm.createContext({window: {G}, Image, console});
  for (const file of ['engine/shared/res.js', 'engine/shared/atlas.js']) {
    vm.runInContext(fs.readFileSync(path.join(root, folder, file), 'utf8'), ctx, {filename: file});
  }
  for (const [key, size] of Object.entries(sizes)) {
    const before = created, image = G.image(key);
    await image.decode();
    assert.deepEqual([image.naturalWidth, image.naturalHeight], size);
    assert(G.ready(image));
    assert.equal(G.image(key), image); assert.equal(created, before + 1);
    assert.equal(typeof image.src, 'string');
    const pixels = G.pix(key);
    assert.deepEqual([pixels.w, pixels.h], size);
    assert.equal(pixels.u32.length, size[0] * size[1]);
    assert(new Set(pixels.u32).has(0xffff00ff) && new Set(pixels.u32).has(0xff000000));
    assert.equal(G.pix(key), pixels);
    canvas(...size).g.drawImage(image, 0, 0);
    assert(G.dbg.missingArt.has(key)); assert(!G.dbg.missingImg.has(key));
  }
  assert(labels.includes('缺图') && labels.includes('ui/namecard/test'));
  const atlas = G.atlas('test');
  assert(atlas.ready());
  for (const action of ['idle', 'punch']) {
    for (const flip of [false, true]) {
      const pixels = atlas.pix(action, 1, flip);
      assert.deepEqual([pixels.w, pixels.h, pixels.u32.length], [16, 24, 384]);
      assert(pixels.u32.every(p => p >>> 24 === 255));
      atlas.draw(canvas(160, 90).g, action, 1, 80, 80, {flip});
    }
  }
  assert.equal(G.head('test')[0], G.image('heads/test/normal_0'));
  assert.equal(G.image('heads/unknown/normal_0'), null);
  assert(G.dbg.missingImg.has('heads/unknown/normal_0'));
  const known = 'ui/registered-source'; captures.set(known, {width: 7, height: 9, pixels: new Uint32Array(63)});
  G.D.img['ui/available'] = known;
  assert.equal(G.image('ui/available').src, known);
  await G.res.preloadKeys(Object.keys(sizes));
  assert(draws.length >= 11);
  console.log('PASS 占位缓存、棋盘格、原尺寸、像素切帧、镜像、头像、卡片及未知 key：' + (folder || '第三部'));
}
(async () => {for (const folder of ['', '第四部/游戏', '第五部/游戏']) await test(folder);})().catch(e => {console.error(e); process.exitCode = 1;});
