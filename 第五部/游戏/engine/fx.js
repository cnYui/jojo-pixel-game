// fx.js 按顺序拆成 7 份，这是第 7 份；跨份名字经 P 传递。
'use strict';
(function () {
  const P = (window.JOJO_PARTS || (window.JOJO_PARTS = {})).engine_fx || (window.JOJO_PARTS.engine_fx = { links: [] });
  const {
    G, px, FX, TAU, RAD, pack, H, ease, clamp, lerp, prog, tr, rnd, fmod1, EMPTY_SIG, offsetPoints,
    def, col, cR, cG, cB, light, dbgEv, dotA, sprPix, pmod, auraFields, auraPaint, vehIcon, stopXY,
  } = P;

  const routeCache = new Map();
  function routePath(pts, arc) {
    const key = pts.map(p => p.join(',')).join(';') + '|' + arc;
    let r = routeCache.get(key);
    if (r) return r;
    const xs = [pts[0][0]], ys = [pts[0][1]], stopS = [0];
    for (let k = 0; k < pts.length - 1; k++) {
      const [x0, y0] = pts[k], [x1, y1] = pts[k + 1], dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy) || 1;
      let nx = -dy / L, ny = dx / L;
      if (ny > 0 || (Math.abs(ny) < 1e-6 && nx > 0)) { nx = -nx; ny = -ny; }
      const cx = (x0 + x1) / 2 + nx * arc * L, cy = (y0 + y1) / 2 + ny * arc * L, n = Math.max(4, tr(L * 3));
      let seg = 0;
      for (let i = 1; i <= n; i++) {
        const u = i / n, x = (1 - u) ** 2 * x0 + 2 * (1 - u) * u * cx + u * u * x1, y = (1 - u) ** 2 * y0 + 2 * (1 - u) * u * cy + u * u * y1;
        seg += Math.hypot(x - xs[xs.length - 1], y - ys[ys.length - 1]);
        xs.push(x); ys.push(y);
      }
      stopS.push(stopS[stopS.length - 1] + seg);
    }
    const s = [0];
    for (let i = 1; i < xs.length; i++) s.push(s[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]));
    r = { xs, ys, s, stopS };
    routeCache.set(key, r);
    if (routeCache.size > 32) routeCache.delete(routeCache.keys().next().value);
    return r;
  }
  function dashPts(P, R, sMax, period, on, thick, c, dx, dy) {
    const seen = new Set();
    for (let i = 0; i < R.xs.length; i++) {
      if (R.s[i] > sMax || (R.s[i] % period) >= on) continue;
      const xi = rnd(R.xs[i] - 0.5 * (thick - 1)) + dx, yi = rnd(R.ys[i] - 0.5 * (thick - 1)) + dy;
      for (let ox = 0; ox < thick; ox++) for (let oy = 0; oy < thick; oy++) {
        const k = (xi + ox) * 4096 + yi + oy;
        if (seen.has(k)) continue;
        seen.add(k); px.dot(P, xi + ox, yi + oy, c);
      }
    }
  }
  const MINK = pack(72, 42, 24);
  function cityDot(P, x, y, c, ring, big) {
    const xi = rnd(x), yi = rnd(y);
    if (big) {
      px.box(P, xi - 2, yi - 1, xi + 2, yi + 1, MINK); px.box(P, xi - 1, yi - 2, xi + 1, yi + 2, MINK);
      px.box(P, xi - 1, yi - 1, xi + 1, yi + 1, c); px.dot(P, xi - 1, yi - 1, pack(255, 200, 190));
    } else { px.box(P, xi - 1, yi - 1, xi + 1, yi + 1, MINK); px.dot(P, xi, yi, c); }
    if (ring > 0 && ring < 0.85) { const r = 2 + ring * 7; px.ellipse(P, xi - r, yi - r, xi + r, yi + r, null, c, 1); }
  }
  function tAtS(target, t0, t1, L, kind) {                 // 缓动进度反解：路线走到弧长 target 的时刻
    if (L <= 0) return t0;
    const want = target / L;
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (ease(m, kind) < want) lo = m; else hi = m; }
    return t0 + (t1 - t0) * hi;
  }
  FX.draw_route = function (P, stops, t, t0, t1, kw) {
    kw = kw || {};
    const colour = col(def(kw.colour, [204, 32, 40])), arc = def(kw.arc, 0.14), kind = def(kw.kind, 'io'), vehicle = def(kw.vehicle, 'plane');
    if (kw.history && kw.history.length) {
      const hl = Array.isArray(kw.history[0]) && typeof kw.history[0][0] !== 'number' ? kw.history : [kw.history];
      for (const hs of hl) {
        if (hs.length < 2) continue;
        const R = routePath(hs.map(s => stopXY(s, kw)), arc);
        dashPts(P, R, R.s[R.s.length - 1] + 1, 4, 2, 1, pack(150, 60, 50), 0, 0);
        for (const nm of hs) { const p = stopXY(nm, kw); cityDot(P, p[0], p[1], pack(170, 90, 70), 0, false); }
      }
    }
    const pts = stops.map(s => stopXY(s, kw));
    if (pts.length < 2) { cityDot(P, pts[0][0], pts[0][1], colour, 0, true); return { pos: pts[0], u: 1, arrived: true, dir: [1, 0] }; }
    const R = routePath(pts, arc), L = R.s[R.s.length - 1], u = ease(prog(t, t0, t1), kind), sNow = u * L;
    dashPts(P, R, sNow, 5, 3, 2, pack(110, 30, 30), 1, 1);
    dashPts(P, R, sNow, 5, 3, 2, colour, 0, 0);
    for (let i = 0; i < pts.length; i++) {
      if (i > 0 && sNow < R.stopS[i] - 0.5) continue;
      const ta = i === 0 ? t0 : tAtS(R.stopS[i], t0, t1, L, kind);
      cityDot(P, pts[i][0], pts[i][1], colour, i > 0 && t < ta + 0.5 ? prog(t, ta, ta + 0.5) : 0, true);
    }
    let j = 1;
    while (j < R.s.length - 1 && R.s[j] < sNow) j++;
    const k0 = Math.max(0, j - 3), k1 = Math.min(R.xs.length - 1, j + 3), dirx = R.xs[k1] - R.xs[k0], diry = R.ys[k1] - R.ys[k0];
    const f = R.s[j] > R.s[j - 1] ? clamp((sNow - R.s[j - 1]) / (R.s[j] - R.s[j - 1])) : 1;
    const vx = R.xs[j - 1] + (R.xs[j] - R.xs[j - 1]) * f, vy = R.ys[j - 1] + (R.ys[j] - R.ys[j - 1]) * f;
    if (def(kw.show_vehicle, true)) {
      const ic = vehIcon(vehicle), moving = u > 0 && u < 1, flip = dirx < 0;
      let bob = moving && (vehicle === 'plane' || vehicle === 'heli') ? rnd(Math.sin(t * 9)) : 0;
      if (vehicle === 'ship' || vehicle === 'boat' || vehicle === 'sub') bob = rnd(Math.sin(t * 5));
      if ((vehicle === 'plane' || vehicle === 'heli') && moving) {      // 地面投影（平滑 110/255）
        const sx = rnd(vx), sy = rnd(vy) + 5, sc = pack(60, 44, 30);
        for (let xx = sx - 3; xx <= sx + 3; xx++) if (xx >= 0 && xx < P.w && sy >= 0 && sy < P.h) px.blendI(P.u32, sy * P.w + xx, cR(sc), cG(sc), cB(sc), 110 / 255);
      }
      if (moving && (vehicle === 'ship' || vehicle === 'boat' || vehicle === 'sub')) {
        const back = flip ? 1 : -1;
        for (let q = 0; q < 3; q++) px.dot(P, rnd(vx + back * (7 + q * 3)), rnd(vy + 3 + (q % 2)), pack(246, 246, 240));
      }
      px.stamp(P, px.variant(ic, 0, 0, ic.w, ic.h, { flip, ax: ic.w / 2, ay: ic.h / 2 }), vx, vy - 2 + bob, 1, 1);
    }
    return { pos: [vx, vy], u, arrived: u >= 1, dir: [dirx, diry] };
  };

  // 替身调查（阿布德尔·生命探测）：n 团小火焰绕身一圈后排成箭头指向 angle（度，0 = 右、90 = 上），停住后熄掉
  // kw = { n: 6, angle: 0, colour: '#ff7a30', dur: 1.2, r: 14 }
  FX.flame_pointer = function (P, x, y, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 1.2), dt = t - t0;
    if (dt < 0 || dt >= dur) return;
    const n = def(kw.n, 6), r = def(kw.r, 14), ang = def(kw.angle, 0) * RAD, u = dt / dur, seed = def(kw.seed, 0);
    const ux = Math.cos(ang), uy = -Math.sin(ang), ts = Math.floor(t * 12) / 12;
    const fade = u > 0.82 ? 1 - (u - 0.82) / 0.18 : 1, glowC = col(def(kw.colour, '#ff7a30'));
    // 箭头：杆 4 团 + 两边倒钩（照 n 往后排）
    const tgt = [[6, 0], [11, 0], [16, 0], [22, 0], [17, 5], [17, -5]];
    for (let i = 0; i < n; i++) {
      const orbitA = TAU * i / n + ease(Math.min(1, u / 0.45), 'io') * TAU;
      const ox = x + Math.cos(orbitA) * r, oy = y + Math.sin(orbitA) * r * 0.55;      // 绕身（压扁的圆，像绕着人转）
      const tg = tgt[i % tgt.length], along = tg[0] + Math.floor(i / tgt.length) * 6, side = tg[1];
      const tx = x + ux * along - uy * side, ty = y + uy * along + ux * side;
      const k = ease(clamp((u - 0.45) / 0.25), 'out3');
      const fx_ = lerp(ox, tx, k), fy = lerp(oy, ty, k);
      const flick = 2.2 + 0.7 * Math.sin(ts * 23 + i * 1.9) + (k >= 1 && i % tgt.length === 3 ? 0.8 : 0);
      FX.glow(P, fx_, fy, flick * 2.6, glowC, { alpha: 0.35 * fade });
      FX.fireball(P, fx_, fy - 1, flick, { heat: 0.95, lift: 1, alpha: fade });
      dotA(P, fx_ + (H(seed, i, tr(ts * 12)) - 0.5) * 3, fy - flick - 2 - fmod1(ts * 2 + i * 0.3) * 4, col('#ffd83c'), 0.8 * fade);
    }
  };
  // 替身调查（伊奇·嗅探）：地上一条黄色气味虚线（沿 pts 折线 0.6 s 内铺开、往前流动、最后 40% 渐隐）+ 小缕气味
  // kw = { colour: '#e8c070', dur: 3 }
  FX.scent_line = function (P, pts, t, t0, kw) {
    kw = kw || {};
    const dur = def(kw.dur, 3), dt = t - t0;
    if (dt < 0 || dt >= dur || !pts || pts.length < 2) return;
    const c = col(def(kw.colour, '#e8c070')), lc = light(c, 0.5);
    const fade = dt > dur * 0.6 ? 1 - (dt - dur * 0.6) / (dur * 0.4) : 1;
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) total += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
    const vis = total * clamp(dt / 0.6), flow = t * 18;
    let s0 = 0;
    for (let i = 0; i < pts.length - 1 && s0 < vis; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      for (let s = 0; s < L && s0 + s < vis; s += 1) {
        const S = s0 + s, ph = pmod(S - flow, 5);
        if (ph >= 2) continue;
        const x = a[0] + (b[0] - a[0]) * s / L, y = a[1] + (b[1] - a[1]) * s / L;
        dotA(P, x, y, ph < 1 ? lc : c, fade);
      }
      s0 += L;
    }
    const nw = Math.max(1, Math.floor(vis / 24));
    for (let k = 0; k < nw; k++) {                           // 每 24 px 一缕往上飘的气味
      let S = (k + 0.5) * 24, i = 0;
      while (i < pts.length - 2 && S > Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1])) { S -= Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); i++; }
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, f = Math.min(1, S / L);
      const bx = a[0] + (b[0] - a[0]) * f, by = a[1] + (b[1] - a[1]) * f, ph = fmod1(t * 0.9 + H(k, 31));
      for (let j = 0; j < 4; j++) dotA(P, bx + Math.sin(ph * 6 + j * 0.9) * 1.5, by - 2 - ph * 10 - j, j < 2 ? c : lc, (1 - ph) * fade * 0.85);
    }
  };

  // 反吸沿骷髅到嘴部的路径收束雾丝，让方向和破解动作在无文字时也能看清。
  FX.inhale_stream = function(P,x,y,t,t0,kw) {
    kw=kw||{};const dt=t-t0,dur=def(kw.dur,1.2);if(dt<0||dt>=dur)return;
    const cx=def(kw.cx,x+80),cy=def(kw.cy,y-35),c=col(def(kw.colour,'#d8c8ff')),lit=light(c,.55);
    const fade=clamp(dt/.12)*clamp((dur-dt)/.2),n=def(kw.n,22),seed=def(kw.seed,0);
    for(let i=0;i<n;i++){
      const u=fmod1(dt*1.8+H(i,seed)),v=1-u;
      const spread=(H(i,seed,7)-.5)*34*v;
      const sx=cx+(x-cx)*u,sy=cy+(y-cy)*u+spread+Math.sin(u*TAU+i)*5*v;
      const tail=Math.max(0,u-.06),tx=cx+(x-cx)*tail,ty=cy+(y-cy)*tail+spread+Math.sin(tail*TAU+i)*5*(1-tail);
      px.line(P,tx,ty,sx,sy,i%3?c:lit,fade*(.35+.65*u));
      dotA(P,sx,sy,lit,fade);
    }
    const rx=3+Math.sin(dt*24);
    px.ellipse(P,x-rx,y-2,x+rx,y+2,lit,null,1,fade*.65);
  };
  // 火焰爆发保留向外扩张的热核、火舌和余烬，区别于持续火柱或普通命中粒子。
  FX.fire_burst = function(P,x,y,t,t0,kw) {
    kw=kw||{};const dt=t-t0,dur=def(kw.dur,.65);if(dt<0||dt>=dur)return;
    const u=dt/dur,size=def(kw.size,20),r=size*(.2+Math.sin(u*Math.PI)*.9),seed=def(kw.seed,0),c=col('#ff9820');
    const fade=clamp((1-u)*1.4);
    for(let i=0;i<10;i++){
      const a=i*TAU/10+H(i,seed)*.4,reach=r*(.7+H(i,seed,2)*.5),bx=x+Math.cos(a)*reach,by=y+Math.sin(a)*reach-u*size*.7;
      px.tri(P,x-Math.sin(a)*r*.3,y+Math.cos(a)*r*.3,x+Math.sin(a)*r*.3,y-Math.cos(a)*r*.3,bx,by,c,fade);
    }
    const cy=y-u*size*.3,core=col('#ffd840'),hot=col('#fffbe0'),ember=col('#ffb820');
    px.ellipse(P,x-r*.55,cy-r*.7,x+r*.55,cy+r*.7,core,null,1,fade);
    px.ellipse(P,x-r*.25,cy-r*.4,x+r*.25,cy+r*.4,hot,null,1,fade);
    for(let i=0;i<18;i++){
      const a=H(i,seed,9)*TAU,dist=size*(.2+u*(1+H(i,seed,4)));
      dotA(P,x+Math.cos(a)*dist,y+Math.sin(a)*dist-u*size,ember,fade);
    }
  };

  // =================================================================== 实例系统 G.fx（技术约定 §4.6.3）
  // 每个函数的位置参数名（不含 P、kw）。't' = 当前时刻；'t0' = 生成时刻；其余从 kw 里按名字取。
  const SIG = {
    shadow: ['x', 'y'], speedlines: ['t'], impact_frame: [], hit_spark: ['x', 'y', 't', 't0'], shockwave: ['x', 'y', 't', 't0'],
    rush: ['x', 'y', 't', 't0', 't1'], afterimage: ['sprite_name', 'positions'], burst: ['x', 'y', 't', 't0'], dust: ['x', 'y', 't', 't0'],
    explosion: ['x', 'y', 't', 't0'], smoke: ['x', 'y', 't', 't0'], fire: ['x', 'y', 't'], fire_ankh: ['x', 'y', 't', 't0'],
    sparkles: ['x', 'y', 't'], glint: ['x', 'y', 't', 't0'], hamon: ['x0', 'y0', 'x1', 'y1', 't'], lightning: ['x0', 'y0', 'x1', 'y1', 't'],
    rain: ['t'], sand_wind: ['t'], petals: ['t'], bubbles: ['t', 'x0', 'y0', 'x1', 'y1'], fog: ['t'], stars: ['t'],
    shooting_star: ['t', 't0', 'x0', 'y0', 'x1', 'y1'], water_splash: ['x', 'y', 't', 't0'], water_gush: ['x', 'y', 't', 't0'],
    emerald_splash: ['x0', 'y0', 'x1', 'y1', 't', 't0', 't1'], gem: ['x', 'y'], tendrils: ['pts', 't'],
    vines: ['x0', 'y0', 'x1', 'y1', 't', 't0', 't1'], wrap: ['x', 'y', 't', 't0'], firerope: ['x', 'y', 't', 't0'],
    void_sphere: ['x', 'y', 'r', 't'], knives: ['items', 't'], timestop_world: [], timestop: ['t', 't0', 'cx', 'cy'],
    time_resume: ['t', 't0', 'cx', 'cy'], clock: ['x', 'y', 'r', 'hour', 'minute'], glow: ['x', 'y', 'r', 'colour'],
    light_beam: ['x0', 'x1', 'top', 'bottom', 't'], vignette: [], heat_haze: ['t', 'y0', 'y1'], underwater_wobble: ['t'],
    caustic_light: ['t'], shatter: ['src', 'x', 'y', 't', 't0'], crack: ['x', 'y', 't', 't0'], iris: ['amount'],
    diamond_wipe: ['amount'], slash_wipe: ['amount'], sepia: [], menace_bg: ['t'], radial_burst_bg: ['t'],
    stand_summon: ['cid', 'logical', 'x', 'y', 't', 't0'], summon_lines: ['x', 'y', 't', 't0'], stand_out: ['cid', 'logical', 'x', 'y', 't', 't0'],
    aura: ['src', 'x', 'y'], sprite: ['src', 'x', 'y'], aura_flame: ['src', 'x', 'y', 't'], aura_wisps: ['x', 'y', 't'],
    bats: ['t', 't0', 'x', 'y'], fireball: ['x', 'y', 'r'], fire_jet: ['x0', 'x1', 'y', 't'], fire_chunks: ['x', 'y', 't', 't0'],
    slash_arc: ['x', 'y', 't', 't0'], dim_bg: ['a'], blade_ext: ['X', 'Y'], coin_on_blade: ['X', 'Y', 'i'], ora_bg: ['t', 'cx', 'cy'],
    cap_shadow: ['x', 'y', 't', 't0'], clash_sparks: ['t', 't0', 't1', 'cx', 'cy'], zone_warn: ['x0', 'y0', 'x1', 'y1', 't', 't0'],
    warn_line: ['pts', 't', 't0'], draw_route: ['stops', 't', 't0', 't1'], flame_pointer: ['x', 'y', 't', 't0'], scent_line: ['pts', 't', 't0'],
    inhale_stream: ['x','y','t','t0'], fire_burst: ['x','y','t','t0'],
  };
  FX._SIG = SIG;
  const XK = new Set(['x', 'x0', 'x1', 'cx', 'X']);           // space 'world' 时减 G.cam.x
  const YK = new Set(['y', 'y0', 'y1', 'cy', 'Y', 'top', 'bottom', 'ground']);
  const PK = new Set(['pts', 'positions', 'items']);         // 点数组：每个点的 [0] / [1] 减镜头
  // 自动寿命（报告 05 §7.4；绝对时间参数已换成相对秒数）
  function autoLife(name, kw) {
    const t1 = kw.t1 == null ? null : kw.t1;
    switch (name) {
      case 'hit_spark': return def(kw.dur, 0.2);
      case 'shockwave': return def(kw.dur, 0.4);
      case 'rush': return (t1 == null ? Infinity : t1) + def(kw.life, 0.3);
      case 'burst': return def(kw.life, 0.6);
      case 'dust': return def(kw.life, 0.75);
      case 'explosion': return 2.2;
      case 'smoke': return t1 != null ? t1 + def(kw.life, 1.6) : (kw.loop ? Infinity : 0.3 + def(kw.life, 1.6));
      case 'fire_ankh': return t1 == null ? Infinity : t1;
      case 'emerald_splash': {
        const L = Math.hypot((kw.x1 || 0) - (kw.x0 || 0), (kw.y1 || 0) - (kw.y0 || 0));
        return (t1 == null ? 0 : t1) + Math.max(0.12, L / def(kw.speed, 320)) + 0.12 + 0.02;
      }
      case 'shatter': return def(kw.dur, 1.2);
      case 'glint': return def(kw.dur, 0.45);
      case 'time_resume': return def(kw.dur, 0.6);
      case 'water_splash': return 1.1;
      case 'water_gush': return t1 == null ? Infinity : t1 + 0.6;
      case 'bats': return def(kw.dur, 2.2);
      case 'fire_chunks': return 0.55;
      case 'slash_arc': return def(kw.dur, 0.1);
      case 'stand_out': return def(kw.dur, 0.25);
      case 'summon_lines': return def(kw.dur, 0.35);
      case 'clash_sparks': return t1 == null ? Infinity : t1 + 0.25;
      case 'shooting_star': return def(kw.dur, 0.6) + 0.2;
      case 'flame_pointer': return def(kw.dur, 1.2);
      case 'scent_line': return def(kw.dur, 3);
      case 'inhale_stream': return def(kw.dur,1.2);
      case 'fire_burst': return def(kw.dur,.65);
      case 'zone_warn': case 'warn_line': return kw.dur == null ? Infinity : kw.dur;
      default: return Infinity;                              // speedlines / fire / vines / tendrils / crack / hamon / menace_bg … 由创建者 kill
    }
  }
  let seq = 0;
  const fx = {
    list: [],
    // spawn(name, kw, o)：kw 里给全部参数（含位置参数）；绝对时间参数 t1 / t_end 写相对秒数
    // o = { clock: 'flow'|'world'|'ui', layer: 'mid'|'over', space: 'world'|'canvas', follow, dx, dy, follow1, dx1, dy1, life, id, tag, by, delay }
    spawn(name, kw = {}, o = {}) {
      if (typeof FX[name] !== 'function') { dbgEv('fx_unknown', { name }); return null; }
      kw = kw || {}; o = o || {};
      let clock = o.clock, layer = o.layer;
      if (o.by && clock == null && layer == null && G.time && G.time.immune && G.time.immune.has && G.time.immune.has(o.by)) { clock = 'world'; layer = 'over'; }
      clock = clock || 'flow';
      const clk = G.clk || { ui: 0, world: 0, flow: 0 };
      const inst = {
        id: o.id != null ? o.id : 'fx' + (++seq), name, kw, o, clock, layer: layer || 'mid', space: o.space || 'world',
        follow: o.follow || null, dx: o.dx || 0, dy: o.dy || 0, follow1: o.follow1 || null, dx1: o.dx1 || 0, dy1: o.dy1 || 0,
        tag: o.tag || null, by: o.by || null, t0: (clk[clock] || 0) + (o.delay || 0), dead: false,
        life: o.life != null ? o.life : autoLife(name, kw), kv: {}, args: [], pointCache: {},
      };
      if (o.id != null) for (const e of this.list) if (e.id === o.id) e.dead = true;   // 同 id 顶替
      this.list.push(inst);
      return inst;
    },
    kill(x) {
      for (const e of this.list) if (e === x || e.id === x) e.dead = true;
    },
    killTag(tag) { for (const e of this.list) if (e.tag === tag) e.dead = true; },
    clear() { this.list.length = 0; },
    has(id) { for (const e of this.list) if (e.id === id && !e.dead) return true; return false; },
    get(id) { for (const e of this.list) if (e.id === id && !e.dead) return e; return null; },
    expired(e) {
      if (e.dead) return true;
      if (e.follow && (e.follow.remove || e.follow.dead && e.o.killWithFollow)) return true;
      const t = (G.clk && G.clk[e.clock]) || 0;
      return t - e.t0 > e.life;
    },
    hasPixel(layer) {
      for (const e of this.list) if (e.layer === layer && !this.expired(e)) return true;
      return false;
    },
    prune() {
      const L = this.list;
      let j = 0;
      for (let i = 0; i < L.length; i++) if (!this.expired(L[i])) L[j++] = L[i];
      L.length = j;
    },
    drawPixel(P, layer) {
      const W = G.world, ins = !!(W && W.insert), cam = G.cam || { x: 0, y: 0 }, L = this.list;
      for (let n = 0; n < L.length; n++) {
        const e = L[n];
        if (e.layer !== layer || this.expired(e)) continue;
        if (ins && e.space === 'world' && e.tag !== 'insert') continue;
        const t = (G.clk && G.clk[e.clock]) || 0;
        if (t < e.t0) continue;
        try { this._call(P, e, t, cam); } catch (err) {
          e.dead = true;
          dbgEv('fx_error', { name: e.name, msg: String(err && err.message || err) });
        }
      }
    },
    _call(P, e, t, cam) {
      const kv = e.kv, kw = e.kw, dt = t - e.t0;
      for (const k in kv) if (!(k in kw)) delete kv[k];
      for (const k in kw) { const v = kw[k]; kv[k] = typeof v === 'function' ? v(dt, e) : v; }
      if (kw.t1 != null && typeof kv.t1 === 'number') kv.t1 = e.t0 + kv.t1;
      if (kw.t_end != null && typeof kv.t_end === 'number') kv.t_end = e.t0 + kv.t_end;
      const sig = SIG[e.name] || EMPTY_SIG;
      if (e.follow) {                                        // 跟随：x = follow.x + dx·facing，y = follow.y − follow.z + dy
        const f = e.follow, fx_ = f.x + e.dx * (f.facing || 1), fy = f.y - (f.z || 0) + e.dy;
        if (sig.indexOf('x') >= 0) { kv.x = fx_; kv.y = fy; }
        else if (sig.indexOf('x0') >= 0) { kv.x0 = fx_; kv.y0 = fy; }
        else { kv.cx = fx_; kv.cy = fy; }
      }
      if (e.follow1) { const f = e.follow1; kv.x1 = f.x + e.dx1 * (f.facing || 1); kv.y1 = f.y - (f.z || 0) + e.dy1; }
      if (e.space === 'world' && (cam.x || cam.y)) {
        const cx = cam.x || 0, cy = cam.y || 0;
        for (const k in kv) {
          const v = kv[k];
          if (typeof v === 'number') { if (XK.has(k)) kv[k] = v - cx; else if (YK.has(k)) kv[k] = v - cy; }
          else if (PK.has(k) && Array.isArray(v)) kv[k] = offsetPoints(v, e.pointCache[k] || (e.pointCache[k] = []), cx, cy);
        }
      }
      const a = e.args;
      a.length = 0;
      a.push(P);
      for (let i = 0; i < sig.length; i++) {
        const p = sig[i];
        if (p === 't') a.push(t);
        else if (p === 't0') a.push(e.t0);
        else if (p === 't1') a.push(kv.t1 == null ? Infinity : kv.t1);
        else a.push(kv[p]);
      }
      a.push(kv);
      return FX[e.name].apply(null, a);
    },

    // 快捷包装（combat.js 用）：命中火花（规划 §3.7 第 4 条）；每击位置 ±3 随机；o.by 照时钟规则
    hit(x, y, level = 'light', o = {}) {
      o = o || {};
      const jx = x + (Math.random() * 2 - 1) * 3, jy = y + (Math.random() * 2 - 1) * 3, acc = o.accent || '#ffd83c';
      const so = { by: o.by, clock: o.clock, layer: o.layer, space: o.space, tag: o.tag };
      const seed = (Math.random() * 1000) | 0, out = [];
      const sp = (n, k) => { const r = this.spawn(n, k, so); if (r) out.push(r); };
      switch (level) {
        case 'heavy':
          sp('hit_spark', { x: jx, y: jy, size: 18, accent: acc, seed });
          sp('shockwave', { x: jx, y: jy, r_max: 40, width: 2, colour: o.ring || '#ffffff' });
          break;
        case 'finisher':
          sp('hit_spark', { x: jx, y: jy, size: 22, accent: acc, dur: 0.3, seed });
          sp('shockwave', { x: jx, y: jy, r_max: 60, width: 3, colour: o.ring || '#ffffff' });
          break;
        case 'guard':
          sp('hit_spark', { x: jx, y: jy, size: 8, colour: '#ffffff', accent: acc, seed });
          sp('shockwave', { x: jx, y: jy, r_max: 18, squash: 1.6, dur: 0.2, colour: acc, width: 2 });
          break;
        case 'parry':
          sp('hit_spark', { x: jx, y: jy, size: 14, colour: '#ffffff', accent: acc, seed });
          sp('shockwave', { x: jx, y: jy, r_max: 18, squash: 1.6, dur: 0.2, colour: '#ffffff', width: 2 });
          sp('glint', { x: jx, y: jy - 2, size: 8 });
          break;
        default:
          sp('hit_spark', { x: jx, y: jy, size: o.size || 10, accent: acc, seed });
      }
      return out;
    },
    dustAt(x, y, o = {}) {
      o = o || {};
      return this.spawn('dust', { x, y, n: 6, speed: 70, colour: o.colour, size: o.size, seed: (Math.random() * 1000) | 0 },
        { by: o.by, clock: o.clock, layer: o.layer, space: o.space, tag: o.tag });
    },

    // 画布版 aura_flame（技术约定 §4.6.2）：→ { canvas, ox, oy } | null；调用方在画精灵之前 drawImage(canvas, x − ox, y − oy)
    // 直接在 Atlas.pix 的数组上算，结果 putImageData 到 G.mkCanvas(w, h, true) 缓存画布；按 (cid, 动作, 帧, 翻转, 缩放, floor(t·12), intensity/0.1 …) 缓存，LRU 64
    // o = { colour, seed: 0, grow: 3, height: 14, intensity: 1, at: [x, y]（可选：给了就按画布坐标对齐 Bayer） }
    _auraLRU: new Map(),
    _auraPool: [],
    auraFlame(cid, logical, frame, flip, scale, t, o = {}) {
      o = o || {};
      const p = sprPix(cid, logical, frame | 0);
      if (!p || !G.mkCanvas) return null;
      const grow = def(o.grow, 3) | 0, K = def(o.height, 14) | 0, sc = scale || 1, inten = Math.round(def(o.intensity, 1) * 10) / 10;
      if (inten <= 0) return null;
      const F = auraFields(p, String(cid) + '|' + logical + '|' + (frame | 0), !!flip, sc, grow, K);
      let bx = 0, by = 0;
      if (o.at) { bx = rnd(o.at[0] - F.ax) & 3; by = rnd(o.at[1] - F.ay) & 3; }
      const key = cid + '|' + logical + '|' + (frame | 0) + '|' + (flip ? 1 : 0) + '|' + sc + '|' + Math.floor(t * def(o.fps, 12)) + '|' + inten + '|' +
        def(o.colour, '#c080ff') + '|' + def(o.seed, 0) + '|' + grow + '|' + K + '|' + bx + by;
      const lru = this._auraLRU;
      let hit = lru.get(key);
      if (hit) { lru.delete(key); lru.set(key, hit); return hit; }
      let cv = null;
      for (let i = 0; i < this._auraPool.length; i++) { const c = this._auraPool[i]; if (c.width === F.w && c.height === F.h) { cv = c; this._auraPool.splice(i, 1); break; } }
      if (!cv) cv = G.mkCanvas(F.w, F.h, true);
      const g = cv.g || cv.getContext('2d', { willReadFrequently: true });
      if (!cv._img) cv._img = g.createImageData(F.w, F.h);
      const u = new Uint32Array(cv._img.data.buffer);
      u.fill(0);
      auraPaint(u, F.w, F.h, F, 0, 0, bx, by, t, { colour: o.colour, seed: o.seed, intensity: inten, fps: o.fps });
      g.putImageData(cv._img, 0, 0);
      hit = { canvas: cv, ox: F.ax, oy: F.ay };
      lru.set(key, hit);
      if (lru.size > 64) { const k0 = lru.keys().next().value, old = lru.get(k0); lru.delete(k0); if (this._auraPool.length < 32) this._auraPool.push(old.canvas); }
      return hit;
    },
  };
  G.fx = fx;
})();
