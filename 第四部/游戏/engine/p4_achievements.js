// 第四部成就的存档、列表和解锁提示。标题和细节都沿用原菜单的键盘、触屏处理。
'use strict';
(function () {
  const G = window.G;
  const KEY = 'p4-ach';
  const ROWS = 4;
  const TOAST_TIME = 3;
  const queue = [];
  let groups, entries, unlocked = new Set(), toastTime = 0;

  function read() {
    const save = G.store.get(KEY, null);
    if (save && save.v === 1 && Array.isArray(save.unlocked)) {
      for (const id of save.unlocked) if (entries.has(id)) unlocked.add(id);
    }
  }

  function unlock(id, quiet = false) {
    if (G.dbg.autotest || !entries.has(id) || unlocked.has(id)) return;
    // 写前合并同源另一个窗口的解锁，避免较早打开的窗口把它们盖掉。
    read();
    if (unlocked.has(id)) return;
    unlocked.add(id);
    G.store.set(KEY, { v: 1, unlocked: [...unlocked] });
    if (!quiet) queue.push(entries.get(id));
  }

  function checkHair(quiet) {
    const hair = G.P4.hair.list();
    if ([1, 2, 3].every(n => hair.includes(n))) unlock('hair', quiet);
  }

  function init(chapters, cleared) {
    groups = G.P4_ACH_GROUPS(chapters);
    entries = new Map(groups.flatMap(group => group.entries).map(entry => [entry.id, entry]));
    read();
    // 旧档的 max/last 也会在直接选章时写入。只有通关标记和发型记录能作为完成凭证。
    if (cleared) unlock('chapter_final', true);
    checkHair(true);
  }

  function countLabel(list) {
    return list.filter(entry => unlocked.has(entry.id)).length + ' / ' + list.length;
  }

  async function openGroup(group) {
    let page = 0, idx = 0;
    const pages = Math.ceil(group.entries.length / ROWS);
    for (;;) {
      const list = group.entries.slice(page * ROWS, (page + 1) * ROWS);
      const options = list.map(entry => (unlocked.has(entry.id) ? '已解锁　' : '未解锁　') + entry.name);
      const prev = options.length, next = prev + 1;
      if (pages > 1) options.push('上一页', '下一页');
      const back = options.length;
      options.push('返回');
      const title = group.name + '　' + countLabel(group.entries);
      idx = await G.ui.openMenu(title, options, { idx, escIndex: back, note: pages > 1 ? '第 ' + (page + 1) + ' / ' + pages + ' 页' : null });
      if (idx === back) return;
      if (pages > 1 && (idx === prev || idx === next)) {
        page = (page + (idx === prev ? -1 : 1) + pages) % pages;
        idx = 0;
        continue;
      }
      const entry = list[idx];
      const status = unlocked.has(entry.id) ? '已解锁' : '未解锁';
      await G.ui.openMenu(entry.name, ['返回'], { escIndex: 0, body: [status, entry.description] });
    }
  }

  async function openPage() {
    read();
    let idx = 0;
    const back = groups.length;
    for (;;) {
      const opts = groups.map(group => group.name + '　' + countLabel(group.entries));
      opts.push('返回');
      idx = await G.ui.openMenu('成就　' + countLabel([...entries.values()]), opts, { idx, escIndex: back });
      if (idx === back) return;
      await openGroup(groups[idx]);
    }
  }

  function canShow() {
    const ui = G.ui;
    return (G.fadeA < .2 || ui.menu) && !G.world.cine && !G.world.insert && !ui.qte && !ui.dlg && !ui.narr &&
      !ui.noticeBox && !ui.choiceBox && !ui.insertUI && !G.uifx.chapter;
  }

  function update(dt) {
    if (!queue.length || !canShow()) return;
    toastTime += dt;
    if (toastTime >= TOAST_TIME) { queue.shift(); toastTime = 0; }
  }

  function drawToast(g) {
    const entry = queue[0];
    if (!entry || toastTime <= 0 || !canShow()) return;
    const cx = G.UW / 2, w = Math.max(174, G.f16.width(entry.name) + 34), x = Math.round(cx - w / 2);
    const y = G.ui.menu ? 8 : Math.max(44, G.hud.topBottom() + 8);
    g.save();
    g.globalAlpha = Math.min(1, toastTime * 8, (TOAST_TIME - toastTime) * 5);
    G.ui.box(g, x, y, x + w, y + 45, { fill: 'rgba(25,17,36,0.95)', border: '#ffe29a' });
    G.f12.draw(g, '成就解锁', cx, y + 6, '#ffe29a', { align: 'center' });
    G.f16.draw(g, entry.name, cx, y + 21, '#fff4d6', { align: 'center' });
    g.restore();
  }

  G.p4Ach = {
    init, unlock, checkHair, openPage, update, drawToast,
    label() { read(); return '成就　' + countLabel([...entries.values()]); },
    chapterDone(key) { unlock('chapter_' + key); },
    fightWon(id) { unlock(id); },
    combatEvent(type, event) {
      if ((type === 'parry' || type === 'graze') && G.world.combat && G.world.fight && event.who === G.world.player) unlock(type);
    },
  };
})();
