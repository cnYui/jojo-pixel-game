// 逐角色导出原帧、镜像和贴景帧，方便按实际鞋底与朝向复检。
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const here = name => fileURLToPath(new URL(name, import.meta.url));
const out = here('../dev/_out/p5-art-qa/frames/');
fs.mkdirSync(out, { recursive: true });
const scope = { window: {} };
const batches = ['crew', 'rivals', 'story'];
for (const name of ['data/data_meta.js', 'engine/body-remaster-data.js', ...batches.map(batch => `engine/body-actions-${batch}.js`)]) {
  const path = here('../../游戏/' + name);
  if (fs.existsSync(path)) vm.runInNewContext(fs.readFileSync(path, 'utf8'), scope);
}
const { GAME_DATA: data, JOJO_BODY_REMASTER: { actors }, P5_BODY_ACTIONS: combat } = scope.window;
const manifest = {};
for (const [id, action] of Object.entries(combat)) {
  const motion = action.motion || actors[id];
  manifest[id] = { motion, action, top: data.chars[id].top };
}
const child = spawnSync(process.env.PYTHON || 'python', ['-B', here('review_p5_body_actions.py')], {
  input: JSON.stringify(manifest), encoding: 'utf8', stdio: ['pipe', 'inherit', 'inherit'],
});
if (child.error) throw child.error;
assert.equal(child.status, 0);
