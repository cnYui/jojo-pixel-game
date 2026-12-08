// 离线执行现有骨架并导出仿射绘制指令，避免烘焙依赖浏览器或改变动作解算。
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const input = JSON.parse(fs.readFileSync(0, 'utf8'));
const identity = () => [1, 0, 0, 1, 0, 0];
function mul(a, b) {
  return [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1],
    a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3],
    a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
}
function canvas() {
  const c = { ops: [], dataset: {} }, stack = [];
  let matrix = identity();
  c.getContext = () => ({
    save() { stack.push(matrix.slice()); }, restore() { matrix = stack.pop(); },
    translate(x, y) { matrix = mul(matrix, [1,0,0,1,x,y]); },
    rotate(a) { matrix = mul(matrix, [Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]); },
    scale(x, y) { matrix = mul(matrix, [x,0,0,y,0,0]); },
    clearRect() { c.ops = []; },
    drawImage(im, ...args) {
      let sx=0, sy=0, sw=im.width, sh=im.height, dx, dy, dw=sw, dh=sh;
      if (args.length === 2) [dx,dy] = args;
      else if (args.length === 8) [sx,sy,sw,sh,dx,dy,dw,dh] = args;
      else throw Error('未覆盖的绘制参数');
      const m = mul(matrix, [dw/sw,0,0,dh/sh,dx-sx*dw/sw,dy-sy*dh/sh]);
      c.ops.push({matrix:m, image:im.ops ? {ops:im.ops.slice()} : im, rect:[sx,sy,sw,sh]});
    },
  });
  return c;
}
const sandbox = { window: {}, document: { createElement: canvas }, Math };
vm.createContext(sandbox);
const vendor = path.resolve(__dirname, '../../第四部/tools/art2/stand_rig/vendor');
for (const file of ['melee-motion.js','melee-rig.js','gold-combo.js']) {
  vm.runInContext(fs.readFileSync(path.join(vendor,file),'utf8'), sandbox, {filename:file});
}
const {rig,layers,frames} = input;
const originalCombo = sandbox.window.solveGoldCombo;
function starplatCombo(config, frame, guard, clip, index) {
  const pose = originalCombo(config,frame,guard,clip,index);
  if (clip === 'cross' && index === 1) {
    // 本稿双肩横距较大；近手接触格送到远肩前方，保证第二拳也能水平伸出。
    const shift = Math.max(0,rig.joints.far[0][0]-rig.joints.near[0][0]-5);
    for (const point of pose.starts.near) point[0] += shift;
  }
  return pose;
}
const puppet = sandbox.window.PIXEL_MELEE_RIG.create({
  cell:{width:rig.cell[0],height:rig.cell[1]}, anchor:{x:rig.anchor[0],y:rig.anchor[1]},
  torso:rig.torso,head:rig.head,joints:rig.joints,layers,
  motion:sandbox.window.PIXEL_MELEE_MOTION,comboSolver:starplatCombo,
});
function flatten(ops, outer = identity()) {
  return ops.flatMap(op => {
    const m = mul(outer, op.matrix);
    return op.image.ops ? flatten(op.image.ops,m) : [{matrix:m,rect:op.rect}];
  });
}
const result = frames.map(f => {
  const out=canvas(); let tip;
  puppet.draw(out.getContext('2d'), {complete:true,naturalWidth:rig.cell[0]*8,
    width:rig.cell[0]*8,height:rig.cell[1]*3}, {
    x:rig.anchor[0]+48,y:rig.anchor[1]+40+(f.dy||0),scale:1,facing:1,
    clip:f.clip,key:f.key||0,progress:f.progress||0,readiness:f.readiness??1,
    hoverTime:f.hover||0,combo:f.combo,fistTip:(x,y)=>{tip=[x,y];},
  });
  return {draws:flatten(out.ops),tip};
});
process.stdout.write(JSON.stringify(result));
