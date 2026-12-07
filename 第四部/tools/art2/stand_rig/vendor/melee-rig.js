// 由静态贴图切出可转动的部件。关节和部件蒙版随皮肤替换，出拳姿势由动作数据提供。
(() => {
  'use strict';
  const chains = ['farLeg', 'nearLeg', 'far', 'near'];
  const midpoint = ([x, y], [u, v]) => [(x + u) / 2, (y + v) / 2];
  const length = ([x, y], [u, v]) => Math.hypot(u - x, v - y);
  const angle = ([x, y], [u, v]) => Math.atan2(v - y, u - x);
  const mix = (a, b, t) => a + (b - a) * t;
  const turn = (a, b, t) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * t;
  const point = (p, q, t) => [mix(p[0], q[0], t), mix(p[1], q[1], t)];

  function bendKnee(hip, foot, [thigh, calf]) {
    const dx = foot[0] - hip[0], dy = foot[1] - hip[1];
    const distance = Math.max(.01, Math.hypot(dx, dy));
    const reach = Math.min(distance, thigh + calf - .01);
    const projection = (reach ** 2 + thigh ** 2 - calf ** 2) / (2 * reach);
    const bend = Math.sqrt(Math.max(0, thigh ** 2 - projection ** 2));
    // 右向画稿的两侧膝都向前屈。整只角色在绘制时一起镜像。
    return [hip[0] + (dx * projection + dy * bend) / distance,
      hip[1] + (dy * projection - dx * bend) / distance];
  }

  function angles(joints) {
    return joints.slice(1).map((joint, i) => angle(joints[i], joint));
  }

  function pose(rig, anchor) {
    const hips = midpoint(rig.nearLeg[0], rig.farLeg[0]);
    const shoulders = midpoint(rig.near[0], rig.far[0]);
    return {
      root: [hips[0] - anchor.x, hips[1] - anchor.y],
      torso: angle(hips, shoulders),
      limbs: Object.fromEntries(chains.map(chain => [chain, angles(rig[chain])])),
    };
  }

  function create({ cell, anchor, torso, head, joints, layers, motion, referenceHip = [41, 44], comboSolver }) {
    const rest = Object.fromEntries(chains.map(chain => [chain, angles(joints[chain])]));
    const lengths = Object.fromEntries(chains.map(chain => [chain,
      joints[chain].slice(1).map((joint, i) => length(joints[chain][i], joint))]));
    const torsoAngle = angle(...torso);
    const guide = motion.footContacts;
    const clipPoses = new Map(motion.actions.map(clip => {
      const keys = clip.frames.map(frame => {
        const key = pose(frame.rig, motion.anchor);
        key.contact = guide?.[frame.index];
        if (clip.id === 'j2') {
          // 第二拳换近侧手。肩往前送，弥补近侧手原本离对手较远的站位。
          [key.limbs.near, key.limbs.far] = [key.limbs.far, key.limbs.near];
          key.root[0] += 4;
        }
        const arms = motion.armAngles?.[frame.index];
        if (arms) {
          key.limbs.near = arms.near;
          key.limbs.far = arms.far;
          key.nearShoulderForward = arms.nearShoulderForward;
        }
        return key;
      });
      return [clip.id, keys];
    }));
    const guard = clipPoses.get('j1')[0];
    const proportion = length(...torso) / 17;
    let source, pieces, canvas, g;

    function prepare(image) {
      if (image === source) return;
      source = image;
      canvas = document.createElement('canvas');
      canvas.width = cell.width;
      canvas.height = cell.height;
      canvas.src = image.src;
      canvas.dataset.standRig = 'true';
      g = canvas.getContext('2d');
      g.imageSmoothingEnabled = false;
      pieces = layers.map(({ chain, bone, polygon, frame = [0, 0], shift = [0, 0], fist = false, joint = false, pixelSplat = false }) => {
        const shape = document.createElement('canvas');
        shape.width = cell.width;
        shape.height = cell.height;
        const ctx = shape.getContext('2d');
        if (polygon) {
          ctx.beginPath();
          polygon.forEach(([x, y]) => ctx.lineTo(x, y));
          ctx.closePath();
          ctx.clip();
        }
        const segment = chain === 'torso' ? torso : chain === 'head' ? head : joints[chain].slice(bone, bone + 2);
        const [[x, y]] = segment;
        ctx.drawImage(image, frame[0] * cell.width, frame[1] * cell.height, cell.width, cell.height,
          shift[0], shift[1], cell.width, cell.height);
        const pixels = [];
        if (pixelSplat) {
          const rgba = ctx.getImageData(0,0,cell.width,cell.height).data;
          for (let py=0;py<cell.height;py++) for(let px=0;px<cell.width;px++) {
            const i=(py*cell.width+px)*4;
            if (rgba[i+3]) pixels.push({x:px,y:py,color:`rgb(${rgba[i]},${rgba[i+1]},${rgba[i+2]})`});
          }
        }
        return { chain, bone, shape, x, y, axis: angle(...segment), fist, joint, pixelSplat, pixels };
      });
    }

    function draw(context, image, { x, y, scale = 1, facing = 1, clip = 'idle', key = 0, progress = 0, readiness = 0, hoverTime = 0, onlyChain = null, fistTip, combo }) {
      if (!image?.complete || !image.naturalWidth) return false;
      prepare(image);
      const keys = clipPoses.get(clip);
      const a = clip === 'idle' ? guard : keys[key];
      const b = clip === 'idle' ? guard : keys[key + 1] ?? (clip === 'rush' ? keys[0] : guard);
      const pulse = Math.sin(hoverTime * 2 * Math.PI / 1400);
      const lean = turn(torsoAngle + pulse * .035 * (1 - readiness), turn(a.torso, b.torso, progress), readiness) - torsoAngle;
      const [hx, hy] = point(a.root, b.root, progress);
      // 将参考角色的髋位移换算到新贴图的骨长和站姿。
      let hips = point(torso[0], [
        torso[0][0] + (motion.anchor.x + hx - referenceHip[0]) * proportion,
        torso[0][1] + (motion.anchor.y + hy + 2 - referenceHip[1]) * proportion,
      ], readiness);
      let planted;
      if (guide) {
        const aContact = a.contact ?? guard.contact;
        const bContact = b.contact ?? guard.contact;
        const interpolate = index => mix(aContact[index] ?? 0, bContact[index] ?? 0, progress);
        const [rear, front, hipHeight, rearPitch, rearLift, frontLift, hipForward] =
          [0, 1, 2, 3, 4, 5, 6].map(interpolate);
        const footX = contactX => anchor.x + (contactX - motion.anchor.x) * 1.04;
        const floor = anchor.y - 4;
        planted = {
          nearLeg: { target: [footX(rear), floor - rearLift - 3.5 * Math.sin(rearPitch)], pitch: rearPitch },
          farLeg: { target: [footX(front), floor - frontLift], pitch: 0 },
        };
        const center = mix(rear, front, .62) + hipForward;
        const legLength = (lengths.nearLeg[0] + lengths.nearLeg[1] +
          lengths.farLeg[0] + lengths.farLeg[1]) / 2;
        const goal = [footX(center), floor - mix(rearLift, frontLift, .66) - hipHeight * legLength / 25];
        for (const [chain, { target }] of Object.entries(planted)) {
          const [hipX, hipY] = joints[chain][0];
          const dx = hipX - torso[0][0], dy = hipY - torso[0][1];
          const rotatedX = dx * Math.cos(lean) - dy * Math.sin(lean);
          const rotatedY = dx * Math.sin(lean) + dy * Math.cos(lean);
          const span = target[0] - goal[0] - rotatedX;
          const reach = lengths[chain][0] + lengths[chain][1] - .5;
          const height = Math.sqrt(Math.max(0, reach ** 2 - span ** 2));
          goal[1] = Math.max(goal[1], target[1] - rotatedY - height);
        }
        hips = point(torso[0], goal, readiness);
      }
      const attach = ([u, v]) => {
        const dx = u - torso[0][0], dy = v - torso[0][1];
        return [hips[0] + dx * Math.cos(lean) - dy * Math.sin(lean), hips[1] + dx * Math.sin(lean) + dy * Math.cos(lean)];
      };
      let starts = { torso: [hips], head: [attach(head[0])] };
      let rotations = { torso: [torsoAngle + lean], head: [angle(...head) + lean * .5] };
      const shoulderForward = mix(a.nearShoulderForward ?? 0, b.nearShoulderForward ?? 0, progress) * readiness;
      for (const chain of chains) {
        const idleSway = pulse * (chain.startsWith('near') ? 1 : -1) * .08;
        const bind = joints[chain];
        // 终结拳出手时胸肩转向目标，出拳侧肩点随之移到胸口前侧。
        const shoulder = chain === 'near' && shoulderForward ? point(bind[0], joints.far[0], shoulderForward) : bind[0];
        const origin = attach(shoulder);
        starts[chain] = [origin];
        if (planted?.[chain]) {
          const { target, pitch } = planted[chain];
          // 后脚以脚尖为支点抬跟，前脚保持平底。立姿过渡时逐步从原贴图的踝点换到承重点。
          const foot = point(attach(bind[2]), target, readiness);
          const fixedKnee = bendKnee(origin, foot, lengths[chain]);
          const knee = point(attach(bind[1]), fixedKnee, readiness);
          rotations[chain] = [angle(origin, knee), angle(knee, foot), rest[chain][2] + pitch * readiness];
          starts[chain].push(knee, foot);
          continue;
        }
        rotations[chain] = rest[chain].map((restAngle, i) => {
          let attack = turn(a.limbs[chain][Math.min(i, 1)], b.limbs[chain][Math.min(i, 1)], progress);
          if (i === 2 && chain.endsWith('Leg')) attack = .15;
          const heading = turn(restAngle + idleSway, attack, readiness);
          const [u, v] = starts[chain][i];
          starts[chain].push([u + lengths[chain][i] * Math.cos(heading), v + lengths[chain][i] * Math.sin(heading)]);
          return heading;
        });
      }
      if (combo && comboSolver) {
        ({ starts, rotations } = comboSolver({ torso, head, joints, rest, lengths, torsoAngle, anchor },
          combo.frame, combo.guard, combo.id, combo.index));
      }
      g.clearRect(0, 0, cell.width, cell.height);
      const hand = readiness > .55 ? 'closed' : 'open';
      for (const part of pieces) {
        if ((onlyChain && part.chain !== onlyChain) || (part.fist && part.fist !== hand)) continue;
        const bone = part.bone ?? 0;
        const [u, v] = starts[part.chain][bone];
        let rotation = rotations[part.chain][bone];
        if (part.joint) {
          // 独立的护膝在膝点转动，方向取大腿、小腿之间，覆盖两片贴图的交界。
          const bend = rotations[part.chain][bone - 1] - rest[part.chain][bone - 1];
          rotation = turn(rotation, part.axis + bend, .5);
        }
        g.save();
        g.translate(part.pixelSplat ? Math.round(u) : u, part.pixelSplat ? Math.round(v) : v);
        if (part.pixelSplat) {
          // 正向保留每个原画像素，防止一格斜剑被反向采样丢成虚线。
          const ca=Math.cos(rotation-part.axis),sa=Math.sin(rotation-part.axis);
          const mapped=new Map();
          for(const p of part.pixels) {
            const dx=p.x-part.x,dy=p.y-part.y;
            const q=[Math.round(dx*ca-dy*sa),Math.round(dx*sa+dy*ca)];
            mapped.set(`${p.x},${p.y}`,q);g.fillStyle=p.color;g.fillRect(...q,1,1);
          }
          for(const p of part.pixels) for(const [dx,dy] of [[1,0],[0,1],[1,1],[-1,1]]) {
            const q=mapped.get(`${p.x},${p.y}`),r=mapped.get(`${p.x+dx},${p.y+dy}`);
            if(r && Math.max(Math.abs(q[0]-r[0]),Math.abs(q[1]-r[1]))>1) {
              g.fillStyle=p.color;g.fillRect(Math.round((q[0]+r[0])/2),Math.round((q[1]+r[1])/2),1,1);
            }
          }
        } else {
          g.rotate(rotation - part.axis);
          g.drawImage(part.shape, -part.x, -part.y);
        }
        g.restore();
      }
      context.save();
      context.imageSmoothingEnabled = false;
      context.translate(Math.round(x), Math.round(y));
      context.scale(facing * scale, scale);
      context.drawImage(canvas, 0, 0, cell.width, cell.height, -anchor.x, -anchor.y, cell.width, cell.height);
      context.restore();
      if (fistTip) {
        const handHeading = rotations.near[2];
        const [wristX, wristY] = starts.near[2];
        const handX = wristX + lengths.near[2] * Math.cos(handHeading);
        const handY = wristY + lengths.near[2] * Math.sin(handHeading);
        fistTip(Math.round(x) + (handX - anchor.x) * scale * facing,
                Math.round(y) + (handY - anchor.y) * scale);
      }
      return true;
    }
    return { draw };
  }

  window.PIXEL_MELEE_RIG = { create };
})();
