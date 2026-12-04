// 导入第9话缆车的原创新画稿。只生成两个背景使用的图层，机关坐标由原场景资源决定。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const inputs = join(root, 'tools', 'bg_new', 'canon_cable_sources');
const baseBg = join(root, 'assets', 'bg');
const outputs = join(root, 'assets', 'bg_gpt', 'bg');
const maxBuffer = 20 * 1024 * 1024;

function imageMagick(args, input) {
  return execFileSync('magick', args, { input, maxBuffer });
}

function readPng(path, edits = []) {
  const [width, height] = imageMagick([path, ...edits, '-format', '%w %h', 'info:'])
    .toString().split(' ').map(Number);
  const pixels = imageMagick([path, ...edits, '-depth', '8', 'RGBA:-']);
  assert.equal(pixels.length, width * height * 4);
  return { width, height, pixels };
}

function resize(path, width, height) {
  return readPng(path, ['-filter', 'point', '-resize', width + 'x' + height + '!']);
}

function old(scene, layer) {
  return readPng(join(baseBg, scene, layer + '.png'));
}

function save(scene, layer, image) {
  const directory = join(outputs, scene);
  mkdirSync(directory, { recursive: true });
  imageMagick(['-size', image.width + 'x' + image.height, '-depth', '8', 'RGBA:-',
    '-strip', 'PNG32:' + join(directory, layer + '.png')], image.pixels);
}

function offset(image, x, y) {
  return (y * image.width + x) * 4;
}

// rgba 的底层透明度来自游戏图层，保证完好玻璃和破窗之后都能露出连续的动态海景。
function keepWindows(base, painted) {
  assert.equal(base.pixels.length, painted.pixels.length);
  for (let i = 0; i < base.pixels.length; i += 4) {
    if (base.pixels[i + 3] === 0) continue;
    if (painted.pixels[i + 3] >= 160) painted.pixels.copy(base.pixels, i, i, i + 3);
    else recolorRed(base.pixels, i);
  }
  return base;
}

function recolorRed(data, i) {
  const [r, g, b] = [data[i], data[i + 1], data[i + 2]];
  if (r < 44 || r < g * 1.13 || r < b * 1.11) return;
  data[i] = Math.round(r * .34 + g * .16);
  data[i + 1] = Math.round(r * .38 + g * .24);
  data[i + 2] = Math.round(r * .33 + b * .21);
}

function paste(base, tile, x, y) {
  assert(x >= 0 && y >= 0 && x + tile.width <= base.width && y + tile.height <= base.height);
  for (let j = 0; j < tile.height; j++) {
    for (let i = 0; i < tile.width; i++) {
      const src = offset(tile, i, j);
      if (tile.pixels[src + 3] === 0) continue;
      tile.pixels.copy(base.pixels, offset(base, x + i, y + j), src, src + 4);
    }
  }
}

const cabinSource = join(inputs, 'cabin.png');
// 将新稿的墙脚压到原图 y=146，走带和座椅站位仍可直接照旧场景使用。
const back = readPng(cabinSource, ['-crop', '1672x790+0+0', '+repage', '-filter', 'point', '-resize', '320x146!']);
const floor = readPng(cabinSource, ['-crop', '1672x151+0+790', '+repage', '-filter', 'point', '-resize', '320x34!']);
const cabin = { width: 320, height: 180, pixels: Buffer.concat([back.pixels, floor.pixels]) };
save('cable_car', 'cabin', keepWindows(old('cable_car', 'cabin'), cabin));

// 背景板在 y=66 入场。生成图上岸线对应源图 y=294，重新分配为第 38 行，世界坐标 y=104。
const farSource = join(inputs, 'far.png');
const banks = readPng(farSource, ['-crop', '2106x294+0+0', '+repage', '-filter', 'point', '-resize', '320x38!']);
const water = readPng(farSource, ['-crop', '2106x453+0+294', '+repage', '-filter', 'point', '-resize', '320x76!']);
save('cable_view', 'far', { width: 320, height: 114, pixels: Buffer.concat([banks.pixels, water.pixels]) });

// 同一港湾在车窗里使用原有的 16 帧摆动，窗外水平线仍在游戏的 y=62。
const windowBanks = readPng(farSource, ['-crop', '2106x294+0+0', '+repage', '-filter', 'point', '-resize', '240x35!']);
const windowWater = readPng(farSource, ['-crop', '2106x453+0+294', '+repage', '-filter', 'point', '-resize', '240x80!']);
const windowView = Buffer.concat([windowBanks.pixels, windowWater.pixels]);
const outside = old('cable_car', 'outside');
assert.equal(outside.width, 240 * 16);
assert.equal(outside.height, 115);
for (let frame = 0; frame < 16; frame++) {
  const swing = Math.round(Math.sin(Math.PI * 2 * frame / 16));
  for (let y = 0; y < outside.height; y++) {
    const row = Math.max(0, Math.min(outside.height - 1, y - swing)) * 240 * 4;
    windowView.copy(outside.pixels, offset(outside, frame * 240, y), row, row + 240 * 4);
  }
}
save('cable_car', 'outside', outside);

const towerSource = join(inputs, 'tower.png');
const exterior = old('cable_view', 'rig');
for (let y = 39; y < exterior.height; y++) {
  for (let x = 257; x < exterior.width; x++) {
    const cableY = Math.round(26 + (x - 170) * .2);
    if (Math.abs(y - cableY) <= 1 || Math.abs(y - (cableY - 6)) <= 1) continue;
    const i = offset(exterior, x, y);
    exterior.pixels.fill(0, i, i + 4);
  }
}
const towerCrop = ['-crop', '529x1192+340+62', '+repage', '-filter', 'point', '-resize'];
const towerNear = readPng(towerSource, [...towerCrop, '42x119!']);
paste(exterior, towerNear, 267, 42);
save('cable_view', 'rig', exterior);

const towerLoop = old('cable_car', 'tower');
towerLoop.pixels.fill(0);
const towerMoving = readPng(towerSource, [...towerCrop, '46x116!']);
paste(towerLoop, towerMoving, 218, 4);
save('cable_car', 'tower', towerLoop);

const carSource = join(inputs, 'car.png');
const carCrop = ['-crop', '708x737+414+127', '+repage', '-filter', 'point', '-resize'];
const carPixels = readPng(carSource, [...carCrop, '60x68!']);
const car = old('cable_view', 'car');
const carMatte = { width: car.width, height: car.height, pixels: Buffer.alloc(car.pixels.length) };
paste(carMatte, carPixels, 140, 0);
save('cable_view', 'car', keepWindows(car, carMatte));

const passingCar = old('cable_car', 'gondola');
const cabinPixels = readPng(carSource, [...carCrop, '50x48!']);
save('cable_car', 'gondola', keepWindows(passingCar, cabinPixels));
for (const [scene, windows] of [
  ['cable_car', ['win_l0', 'win_l1', 'win_r0', 'win_r1']],
  ['cable_view', ['win0', 'win1']],
]) {
  for (const layer of windows) {
    const window = old(scene, layer);
    for (let i = 0; i < window.pixels.length; i += 4) recolorRed(window.pixels, i);
    save(scene, layer, window);
  }
}

console.log('已导入缆车车厢与外景的 13 个图层。');
