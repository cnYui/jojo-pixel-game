// 第五部共用角色参数与地图盖章，叠加层的生命周期沿用第四部，回标题立即清理。
'use strict';
(function () {
  const G = window.G;
  const P = G.P5 = { layers: [], clearOverlays() { this.layers.length = 0; } };
  P.panel=(g,text,x=16,y=18,w=608)=>{
    g.fillStyle='#111b2ee8';g.fillRect(x,y,w,28);
    g.fillStyle='#aabcc0';g.fillRect(x,y,w,1);
    G.f12.draw(g,text,x+10,y+8,'#fff3d5');
  };
  P.pixelProp=(g,id,x,y,scale=1)=>{
    if(id==='rat'){g.save();g.translate(x,y);g.scale(scale,scale);g.fillStyle='#6b6165';g.fillRect(-6,-5,10,4);g.fillRect(2,-4,5,3);g.fillStyle='#b69798';g.fillRect(1,-7,3,3);g.fillStyle='#f7dbc0';g.fillRect(5,-4,1,1);g.strokeStyle='#b69798';g.beginPath();g.moveTo(-6,-3);g.lineTo(-10,-1);g.lineTo(-14,-2);g.stroke();g.restore();return true;}
    if(G.D.props[id])return G.ui.sheet(g,id,0,x,y,scale);
    // 小石块用有轮廓、亮面和裂隙的像素多边形，替代不可识别的矩形。
    g.save();g.translate(x,y);g.scale(scale,scale);
    g.fillStyle='#252a39';g.beginPath();g.moveTo(-12,0);g.lineTo(-10,-9);g.lineTo(-3,-15);g.lineTo(7,-13);g.lineTo(13,-4);g.lineTo(11,1);g.closePath();g.fill();
    g.fillStyle='#8d919d';g.beginPath();g.moveTo(-10,-3);g.lineTo(-7,-10);g.lineTo(-2,-13);g.lineTo(6,-11);g.lineTo(10,-4);g.closePath();g.fill();
    g.fillStyle='#c2c0bc';g.fillRect(-5,-11,7,2);g.fillStyle='#515868';g.fillRect(1,-7,2,5);g.fillRect(3,-8,4,2);g.restore();
  };
  P.overlay = fn => {
    const h = { fn, run: G.runId, dead: false, t0: G.clk.ui, close() { this.dead = true; } };
    P.layers.push(h); return h;
  };
  const oldMarks = G.hud.drawMarks;
  G.hud.drawMarks = function (g) {
    if (oldMarks) oldMarks.call(this, g);
    P.layers = P.layers.filter(h => !h.dead && h.run === G.runId);
    for (const h of P.layers) h.fn(g, G.clk.ui - h.t0);
  };
  P.calendar = async S => {
    const m = G.D.ui.map;
    const ease = u => 1 - Math.pow(1 - G.clamp(u, 0, 1), 3);
    const h = P.overlay((g, t) => {
      const place = G.image(m.place.image);
      g.drawImage(place, 640 - m.place.w - 14, 12);
      for (const [i, x, y, label] of [[0, 213, 66, '机场'], [1, 116, 114, '老城区']]) {
        const u = (t - .5 - i * .45) / .3;
        if (u < 0) continue;
        const dy = -60 * (1 - ease(u));
        const pin = G.image(m.pin.image);
        g.drawImage(pin, x * 2 - 10, y * 2 - 32 + dy, 22, 34);
        if (u >= 1) G.f12.draw(g, label, x * 2 + 14, y * 2 - 30, '#fff4d6', { outline: '#2a0a1a' });
      }
      if (t >= 1.65) {
        const sc = 1.9 - .9 * ease((t - 1.65) / .14), sm = m.stamp;
        const w = sm.w * sc, hh = sm.h * sc;
        g.drawImage(G.image(sm.image), 510 - w / 2, 275 - hh / 2, w, hh);
      }
    });
    await S.fadeIn(.5);
    await S.wait(1.65, 'ui');
    S.sfx('thud'); S.shake(2, .2); S.mark('p5_map_stamp');
    await S.wait(1.8, 'ui');
    await S.fadeOut(.4); h.close();
  };
  for (const [cid, hp, standId] of [['giorno', 130, 'goldexp'], ['bucciarati', 150, 'stickyfingers'], ['koichi', 100, 'echoes3']]) {
    G.KITS[cid] = { hp, speed: 66, standId };
  }
  // ACT3 的拳和连打使用公共战斗管线，替身动作映射由导出器统一适配。
  for (const slot of ['J1', 'J2', 'J3', 'FIN']) {
    G.MOVES['P5_KO_' + slot] = Object.assign({}, G.MOVES['SP_' + slot], {
      word: slot === 'FIN' ? 'ACT3!' : null, accent: '#b6e88c', push: 0, launch: null,
    });
  }
  Object.assign(G.KITS.koichi, {
    combo: ['P5_KO_J1', 'P5_KO_J2', 'P5_KO_J3'],
    rush: { tick: 4 / 60, dmg: 4, push: 0, reach: [0, 52], depth: 12,
      word: 'ACT3', hitSfx: 'punch', finisher: 'P5_KO_FIN' },
    guard: { pose: 'block' }, dodge: {}, parry: {},
  });
  G.P5.openShell = async (S, chapter, stage, leader) => {
    await S.chapterCard(chapter);
    S.party([leader], { leader });
    await S.setStage(stage, { x: 80, y: 160, facing: 1 });
    S.free(true);
    S.hint('方向键 / WASD 移动　Esc 暂停', 8);
    // 空壳停在自由走动，不触发假通关；回标题由既有暂停菜单取消本次流程。
    await S.until(() => false);
  };
})();
