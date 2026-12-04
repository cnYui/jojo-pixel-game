// 从正常比例像素稿和 Q 版图集裁分各场景人像，生成第四部的运行数据和素材。
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const working = join(root, 'portrait-remaster');
const sizes = {
  dialogue: { width: 32, height: 32, trim: .82, inset: 1, colors: 26 },
  cutin: { width: 120, height: 120, trim: .95, inset: 2, colors: 48 },
  vs: { width: 128, height: 128, trim: 1, inset: 3, colors: 48 },
  closeup: { width: 120, height: 120, trim: .82, inset: 2, colors: 48 },
};
const batches = [
  { directory: 'batch-a', columns: ['josuke', 'kira', 'koichi', 'okuyasu'] },
  { directory: 'batch-b', columns: ['rohan', 'jotaro4', 'kawajiri', 'joseph_old'] },
  { directory: 'batch-c', columns: ['yuya', 'mikitaka', 'yukako', 'keicho'] },
];
const aliases = {
  fin_okuyasu: 'okuyasu', tmp6_okuyasu: 'okuyasu', ph11_rohan: 'rohan',
  ph8_rohan: 'rohan', ph8_joseph: 'joseph_old', mikitaka_tmp: 'mikitaka', yuya_tmp: 'yuya',
};

function imageCommand(args, input) {
  return execFileSync('magick', args, { input, maxBuffer: 32 * 1024 * 1024 });
}

function load(path) {
  const [width, height] = imageCommand(['identify', '-ping', '-format', '%w %h', path])
    .toString().split(' ').map(Number);
  const pixels = imageCommand([path, '-depth', '8', 'RGBA:-']);
  assert.equal(pixels.length, width * height * 4);
  return { width, height, pixels };
}

function bounds(image) {
  const { width, height, pixels } = image;
  let left = width, right = -1, top = height, bottom = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] < 128) continue;
      left = Math.min(left, x); right = Math.max(right, x);
      top = Math.min(top, y); bottom = Math.max(bottom, y);
    }
  }
  assert(right > left && bottom > top, '图格未找到完整人像。');
  return { left, right, top, bottom };
}

function tile(image, box) {
  const [left, top, right, bottom] = box;
  const width = right - left, height = bottom - top;
  assert(left >= 0 && top >= 0 && right <= image.width && bottom <= image.height);
  const pixels = Buffer.alloc(width * height * 4);
  let opaque = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const src = ((top + y) * image.width + left + x) * 4;
      if (image.pixels[src + 3] < 128) continue;
      const dst = (y * width + x) * 4;
      image.pixels.copy(pixels, dst, src, src + 3);
      pixels[dst + 3] = 255;
      opaque++;
    }
  }
  assert(opaque > width * height * .12 && opaque < width * height * .95, '人像透明度或尺寸异常。');
  return { width, height, pixels };
}

function portrait(image, size) {
  const { width, height, trim, inset, colors } = size;
  const box = bounds(image);
  const croppedH = Math.round((box.bottom - box.top + 1) * trim);
  const croppedW = box.right - box.left + 1;
  const scale = Math.min((width - 2 * inset) / croppedW, (height - 2 * inset) / croppedH);
  const w = Math.round(scale * croppedW), h = Math.round(scale * croppedH);
  const destX = Math.floor((width - w) / 2), destY = height - h - inset;
  const srcX = x => box.left + Math.floor(x * croppedW / w);
  const srcY = y => box.top + Math.floor(y * croppedH / h);
  const rgba = Buffer.alloc(width * height * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const src = (srcY(y) * image.width + srcX(x)) * 4;
      const dst = ((destY + y) * width + destX + x) * 4;
      image.pixels.copy(rgba, dst, src, src + 4);
    }
  }
  // 透明度先已二值化，量化保留有限实体色；输出为规范 RGBA。
  return imageCommand(['-size', width + 'x' + height, '-depth', '8', 'RGBA:-',
    '+dither', '-colors', String(colors), '-strip', 'PNG32:-'], rgba);
}

function normalBox(image, column, row, columns = 4) {
  return [
    Math.floor(column * image.width / columns), Math.floor(row * image.height / 2),
    Math.floor((column + 1) * image.width / columns), Math.floor((row + 1) * image.height / 2),
  ];
}

const actors = {};
const packs = {};
for (const { directory, columns } of batches) {
  const folder = join(working, directory);
  const source = join(folder, '03-q.png');
  if (!existsSync(source)) continue;
  const sheet = load(source);
  const pixel = load(join(folder, '02-pixel.png'));
  const cropFile = join(folder, 'crops.json');
  const crops = existsSync(cropFile) ? JSON.parse(readFileSync(cropFile, 'utf8')) : {};
  for (const [column, id] of columns.entries()) {
    const images = {};
    const neutral = tile(sheet, crops[id]?.neutral || normalBox(sheet, column, 0));
    const intense = tile(sheet, crops[id]?.intense || normalBox(sheet, column, 1));
    const full = tile(pixel, crops[id]?.pixel || normalBox(pixel, column % 2, Math.floor(column / 2), 2));
    const assetFolder = join(root, 'assets', 'portraits_remaster', id);
    mkdirSync(assetFolder, { recursive: true });
    function build(usage, filename, input) {
      const size = sizes[usage];
      const png = portrait(input, size);
      const key = 'portraits_remaster/' + id + '/' + filename;
      writeFileSync(join(assetFolder, filename + '.png'), png);
      images[key] = 'data:image/png;base64,' + png.toString('base64');
      return { images: [key], w: size.width, h: size.height };
    }
    const normal = build('dialogue', 'dialogue', neutral);
    const rage = build('dialogue', 'dialogue-rage', intense);
    const cutin = build('cutin', 'cutin', intense);
    actors[id] = {
      dialogue: { normal, rage },
      cutin,
      vs: build('vs', 'vs', full),
      closeup: { normal: build('closeup', 'closeup', full), rage: cutin },
    };
    packs[id] = images;
  }
}
assert(Object.keys(actors).length, '没有找到已制作的 Q 版人像图集。');
const enabledAliases = Object.fromEntries(Object.entries(aliases).filter(([, id]) => actors[id]));
const dataDir = join(root, '游戏', 'data');
const header = '// 由 第四部/tools/remaster_portraits.mjs 生成。\n';
const packIndex = {};
for (const [id, images] of Object.entries(packs)) {
  const name = 'portrait_' + id;
  const file = 'img_' + name + '.js';
  const key = JSON.stringify(name);
  packIndex[name] = { file: 'data/' + file };
  writeFileSync(join(dataDir, file), header +
    '(function(){const D=window.GAME_DATA;Object.assign(D.img,' + JSON.stringify(images) + ');' +
    'D.packKeys[' + key + ']=' + JSON.stringify(Object.keys(images)) + ';' +
    'D.packsLoaded[' + key + ']=true;})();\n');
}
writeFileSync(join(dataDir, 'portrait-remaster.js'), header +
  '(function(){const D=window.GAME_DATA;if(!D)return;D.portraitRemaster=' +
  JSON.stringify({ actors, aliases: enabledAliases }) + ';Object.assign(D.packs,' +
  JSON.stringify(packIndex) + ');})();\n');
console.log(Object.keys(actors).length + ' 个角色分包，' +
  Object.values(packs).reduce((count, images) => count + Object.keys(images).length, 0) + ' 个原尺寸资源。');
