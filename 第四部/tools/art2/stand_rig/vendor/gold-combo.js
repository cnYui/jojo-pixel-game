// 逐格重绑第五部黄金体验的普攻。分件仍由原画的骨长与关节驱动。
(() => {
  const angle = (a,b) => Math.atan2(b[1]-a[1], b[0]-a[0]);
  const length = (a,b) => Math.hypot(b[0]-a[0], b[1]-a[1]);
  const tip = ([x,y], span, radians) => [x + span * Math.cos(radians), y + span * Math.sin(radians)];
  const turn = (a,b,t) => a + Math.atan2(Math.sin(b-a), Math.cos(b-a))*t;

  // 换手直拳的四格，以右向观看时的画面角度记录上臂和前臂。近侧右手只在触拳格伸直。
  const crossArmAngles = [
    { near: [104,-57], far: [87,-64] },
    { near: [2.5,2.5], far: [98,-58] },
    { near: [65,-57], far: [90,-63] },
    { near: [94,-58], far: [87,-64] },
  ];

  function knee(hip, ankle, thigh, calf, hint, forwardOnly = false) {
    const line = angle(hip,ankle);
    const span = length(hip,ankle);
    const kneeBend = Math.acos(Math.max(-1, Math.min(1,(span**2+thigh**2-calf**2)/(2*span*thigh))));
    const a = tip(hip,thigh,line-kneeBend), b = tip(hip,thigh,line+kneeBend);
    // 换手时，前膝保持朝向出拳侧。左右翻转交给整张角色图。
    return forwardOnly || length(a,hint)<=length(b,hint)?a:b;
  }

  window.solveGoldCombo = function({torso,head,joints,rest,lengths,torsoAngle,anchor}, frame, guard, clip, poseIndex) {
    const bodyScale = length(...torso) / 14;
    const legScale = (lengths.nearLeg[0]+lengths.nearLeg[1]+lengths.farLeg[0]+lengths.farLeg[1])/50;
    const legRatio = Math.max(.85,Math.min(1.3, legScale));
    const drive = clip==='cross' && poseIndex===1 ? 1.25 : 0;
    const waist = [torso[0][0]+(frame.hip[0]-guard.hip[0]+drive)*bodyScale,
                   torso[0][1]+(frame.hip[1]-guard.hip[1])*bodyScale];
    const tilt = angle(frame.hip,frame.neck)-angle(guard.hip,guard.neck);
    const hipLean = tilt*.76;
    const attach = ([x,y]) => {
      const dx=x-torso[0][0], dy=y-torso[0][1];
      return [waist[0]+dx*Math.cos(hipLean)-dy*Math.sin(hipLean),
              waist[1]+dx*Math.sin(hipLean)+dy*Math.cos(hipLean)];
    };
    const rotations={torso:[torsoAngle+hipLean],head:[angle(...head)+hipLean*.22]};
    const starts={torso:[waist],head:[attach(head[0])]};
    const strike = clip==='jab'?'far':'near';
    for(const hand of ['far','near']) {
      const trace=frame[hand];
      const shoulder=attach(joints[hand][0]);
      // 近侧直拳先送肩再出拳，防止两臂从胸甲同一位置重叠。
      if (hand===strike && poseIndex===1) {
        shoulder[0] += (clip==='cross' ? 5 : clip==='upper' ? 2 : 1)*bodyScale;
      }
      let upper=angle(trace[0],trace[1]), lower=angle(trace[1],trace[2]);
      if (clip==='cross') {
        [upper,lower]=crossArmAngles[poseIndex][hand].map(degrees=>degrees*Math.PI/180);
      } else if (hand===strike && poseIndex===1 && clip==='jab') {
        // 触拳格保留黄金体验的直线，肩、肘、腕沿同一条轴。
        upper=lower=angle(trace[0],trace[2]);
      }
      const fist = clip==='upper' && hand===strike && poseIndex===1 ? lower : turn(lower,upper,.12);
      const elbow=tip(shoulder,lengths[hand][0],upper);
      const wrist=tip(elbow,lengths[hand][1],lower);
      starts[hand]=[shoulder,elbow,wrist];
      rotations[hand]=[upper,lower,fist];
    }
    const standingLevel = Math.max(joints.nearLeg[2][1],joints.farLeg[2][1]);
    for(const side of ['farLeg','nearLeg']) {
      const bind=joints[side], trace=frame[side];
      const hip=attach(bind[0]);
      const rear=side==='nearLeg';
      const holdOffset=(trace[2][0]-guard[side][2][0])*legRatio;
      const footX=(rear?Math.min(bind[2][0],anchor.x-4):Math.max(bind[2][0],anchor.x+5))+holdOffset;
      const footY=standingLevel+(trace[2][1]-40)*.45-(poseIndex===1&&clip==='upper'?1:0);
      const [thigh,calf]=lengths[side];
      const at=[footX,footY];
      if (clip==='cross' && rear) {
        // 右腿髋、膝、踝沿同一条轴，鞋沿立姿的角度，避免四格间翻膝或扭脚。
        const rightLegAngle=angle(hip,[Math.min(hip[0]-2,footX),footY]);
        starts[side]=[hip,tip(hip,thigh,rightLegAngle),tip(hip,thigh+calf,rightLegAngle)];
        rotations[side]=[rightLegAngle,rightLegAngle,rest[side][2]];
        continue;
      }
      const span=length(hip,at);
      const ankle=tip(hip,Math.min(span,thigh+calf-.35),angle(hip,at));
      const hint=tip(hip,thigh,angle(trace[0],trace[1]));
      const bend=knee(hip,ankle,thigh,calf,hint,clip==='cross');
      starts[side]=[hip,bend,ankle];
      const shoeAngle=rest[side][2]+(rear&&poseIndex===1?.12:0);
      rotations[side]=[angle(hip,bend),angle(bend,ankle),shoeAngle];
    }
    return {starts,rotations};
  };

  window.drawComboBones = function(context, pose, [ox,oy]) {
    const spine = [pose.torso[0],pose.head[0]];
    context.save();
    context.translate(-ox,-oy);
    context.lineWidth = .85;
    const paths = [[spine,'#62f5c9'],[pose.far,'#fca75c'],[pose.farLeg,'#fca75c'],
                   [pose.near,'#66dfff'],[pose.nearLeg,'#66dfff']];
    for (const [points,color] of paths) {
      context.strokeStyle = context.fillStyle = color;
      context.beginPath();
      context.moveTo(...points[0]);
      for (const point of points.slice(1)) context.lineTo(...point);
      context.stroke();
      for (const [x,y] of points) context.fillRect(Math.round(x)-1,Math.round(y)-1,2,2);
    }
    context.restore();
  };
})();
