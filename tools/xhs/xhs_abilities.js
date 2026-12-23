/* 延续模板中的分享与云档入口，版本和授权条件统一交给核心适配层。 */
(function (w, d) {
  'use strict';
  var api = w.XHSPlatform;
  if (!api || !d) return;
  var cfg = api.config;
  function host() { return (cfg.host && d.querySelector(cfg.host)) || d.getElementById('rot') || d.body; }
  function element(tag, text, css) {
    var el = d.createElement(tag);
    if (text) el.textContent = text;
    if (css) el.style.cssText = css;
    return el;
  }
  function remove(el) { if (el.parentNode) el.parentNode.removeChild(el); }
  function stop(el) {
    ['pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'click'].forEach(function (name) {
      el.addEventListener(name, function (event) { event.stopPropagation(); });
    });
  }
  function button(text, action, compact) {
    var css = compact
      ? 'min-height:28px;min-width:28px;margin:0;padding:0 8px;border:1px solid rgba(140,117,82,.65);border-radius:14px;background:rgba(37,28,35,.65);color:#fff6e2;font:12px sans-serif;touch-action:manipulation'
      : 'min-height:40px;margin:5px;padding:0 14px;border:1px solid #8c7552;border-radius:20px;background:#251c23;color:#fff6e2;font:15px sans-serif;touch-action:manipulation';
    var el = element('button', text, css);
    el.type = 'button';
    el.addEventListener('click', function () {
      try { Promise.resolve(action()).catch(function () { api.notice('当前操作未完成，请稍后重试。'); }); }
      catch (error) { api.notice('当前操作未完成，请稍后重试。'); }
    });
    return el;
  }
  function panel(title) {
    var parent = host(), overlay = element('div', '', 'position:' + (parent === d.body ? 'fixed' : 'absolute') + ';left:0;top:0;right:0;bottom:0;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.6);z-index:2147483600');
    var body = element('div', '', 'max-width:86%;max-height:85%;overflow:auto;padding:16px;border-radius:12px;background:#1c1612;color:#efe4c8;text-align:center;font:16px/1.5 sans-serif');
    body.appendChild(element('div', title, 'font-size:18px;margin-bottom:12px'));
    overlay.appendChild(body); stop(overlay); parent.appendChild(overlay);
    return { root: overlay, body: body, close: function () { remove(overlay); } };
  }
  async function poster() {
    var art = w.__XHS_SHARE_ART, url = art && await art.poster();
    if (!url) throw new Error('海报尚未生成');
    return url;
  }
  async function imagePath(url) {
    if (!api.available('writeTempFile')) return null;
    var result = await api.call('writeTempFile', { data: url });
    return result.filePath || null;
  }
  async function share(type) {
    var url = await poster(), art = w.__XHS_SHARE_ART;
    await art.present(url);
    try { await api.share(type === 'image' ? { type: type, image_resource: url } : { type: 'card' }); }
    finally { art.reveal(); }
  }
  async function postNote() {
    var url = await poster(), path = await imagePath(url).catch(function () { return null; });
    return api.postNote({ title: String(cfg.title || cfg.name || '').slice(0, 20), content: String(cfg.text || '').slice(0, 1000),
      pageType: 'photo_publish', mediaInfo: { image_resources: [{ url: path || url }] } });
  }
  async function comment() {
    var url = await poster(), path = await imagePath(url).catch(function () { return null; });
    var payload = { action: 'post_comment', content: String(cfg.text || '').slice(0, 300), miniToolSnapshotInfo: JSON.stringify({ g: cfg.id }) };
    if (path) payload.media_bean = [{ media_type: 'image', cover_image_url: path }];
    return api.comment({ payload: payload, saveToAlbum: !!path });
  }
  async function ranking() {
    var view = panel('排行榜');
    var line = element('div', '正在加载……'); view.body.appendChild(line);
    view.body.appendChild(button('关闭', view.close));
    try {
      var results = await Promise.all([api.ranking.list('all'), api.ranking.mine('all')]);
      var list = results[0], mine = results[1];
      if (!Array.isArray(list.data)) throw new Error('排行榜数据无效');
      line.textContent = list.data.length ? '' : '暂无成绩';
      list.data.forEach(function (row) { line.appendChild(element('div', row.rank + ' · ' + (row.nickname || '玩家') + ' · ' + row.score)); });
      var mineText = { OVER_LIMIT: '我的名次：500+', NO_SCORE: '本期暂无成绩', NOT_PARTICIPATING: '尚未参与' };
      line.appendChild(element('div', mine.status === 'EXACT' ? '我的名次：' + mine.rank : mineText[mine.status] || '本人排名暂不可用'));
    } catch (error) {
      line.textContent = error && error.errCode === 1005 ? '排行榜未开通' : '排行榜暂时无法加载';
      if (!api.ranking.available()) { var entry = d.getElementById('xhs-rank-btn'); if (entry) remove(entry); }
    }
  }
  function showMenu() {
    var view = panel('分享《' + (cfg.name || '这款作品') + '》');
    if (w.__XHS_SHARE_ART) view.body.appendChild(w.__XHS_SHARE_ART.preview());
    function add(text, action) { view.body.appendChild(button(text, function () { view.close(); return action(); })); }
    if (api.available('share')) { add('分享给好友', function () { return share('card'); }); add('分享海报', function () { return share('image'); }); }
    if (api.available('postNote')) add('发笔记', postNote);
    if (api.available('interactionOpenApi')) add('发评论', comment);
    if (api.reward.available()) add('赞赏作者', api.reward.open);
    if (api.cloudSave && api.cloud.available()) add('��份存档', function () {
      return api.cloudSave.push().then(function (ok) { api.notice(ok ? '云存档已同步' : api.cloudSave.state().info || '备份尚未完成'); });
    });
    view.body.appendChild(button('关闭', view.close));
  }
  function conflict(snapshot) {
    var view = panel('发现云端存档');
    view.body.appendChild(element('div', '云端和本机的存档不同，请选择要保留的存档。'));
    view.body.appendChild(button('用云端存档', function () { view.close(); return api.cloudSave.restore(snapshot); }));
    view.body.appendChild(button('保留本机', function () { view.close(); return api.cloudSave.keepLocal(); }));
  }
  function reserveTopSpace(group) {
    var parent = group.parentNode, canvas = d.querySelector(cfg.canvas || '#screen');
    if (!canvas || parent === d.body || canvas.parentNode !== parent) return;
    var style = element('style');
    canvas.setAttribute('data-xhs-game-space', '');
    d.head.appendChild(style);
    function layout() {
      // 画布等比让出入口高度，避免标题文字、敌名和教学进度共用上沿。
      // 触控继续通过 G.rect 读取真实画布尺寸，不改变宿主与旋转坐标。
      var inset = group.offsetHeight + 8;
      var fit = Math.min(parent.clientWidth / canvas.width, Math.max(1, parent.clientHeight - inset) / canvas.height);
      style.textContent = '[data-xhs-game-space]{width:' + (canvas.width * fit) + 'px!important;height:' + (canvas.height * fit) + 'px!important;top:calc(50% + ' + (inset / 2) + 'px)!important}' +
        '#tc-toast{top:' + (inset + 8) + 'px!important}';
    }
    function schedule() { w.requestAnimationFrame(layout); }
    layout(); schedule();
    w.addEventListener('resize', schedule);
    if (w.visualViewport) w.visualViewport.addEventListener('resize', schedule);
  }
  var gestureFallbackArmed = false;
  function armGestureRewardFallback() {
    if (gestureFallbackArmed || !api.reward.available() || typeof d.addEventListener !== 'function') return;
    gestureFallbackArmed = true;
    var armedAt = Date.now();
    function onFirstGesture(event) {
      var group = d.getElementById('xhs-platform-actions');
      if (group && event && event.target && typeof group.contains === 'function' && group.contains(event.target)) return;
      // 遵守 reward.open 800ms 防连点窗口；若容器拦截了非手势自动弹窗，则在玩家首次点按画面时主动拉起原生赞赏面板。
      if (Date.now() - armedAt < 820) return;
      ['touchend', 'click'].forEach(function (name) {
        if (typeof d.removeEventListener === 'function') d.removeEventListener(name, onFirstGesture, true);
      });
      api.reward.open();
    }
    ['touchend', 'click'].forEach(function (name) { d.addEventListener(name, onFirstGesture, true); });
  }
  function promptRewardWhenReady() {
    if (!api.reward.available()) return;
    var loading = d.getElementById('loading');
    // 无 #loading 遮罩（如单测）保持立即触发；真实运行等待资源加载遮罩消失、标题页渲染完成后主动弹出赞赏页面。
    if (!loading || (w.G && w.G.booted)) {
      api.reward.autoPromptOnce().then(function (opened) {
        if (!opened) armGestureRewardFallback();
      });
      return;
    }
    var started = Date.now(), fired = false;
    function poll() {
      if (fired) return;
      if (!d.getElementById('loading') || (w.G && w.G.booted) || Date.now() - started >= 4500) {
        fired = true;
        setTimeout(function () {
          api.reward.autoPromptOnce().then(function (opened) {
            if (!opened) armGestureRewardFallback();
          });
        }, 220);
        return;
      }
      if (typeof w.requestAnimationFrame === 'function') w.requestAnimationFrame(poll);
      else setTimeout(poll, 100);
    }
    poll();
  }
  function mount() {
    if (!host() || d.getElementById('xhs-platform-actions')) return;
    // 跟随游戏宿主旋转，顶部两侧留给两种持机方向的原生胶囊。
    var group = element('div', '', 'position:' + (host() === d.body ? 'fixed' : 'absolute') + ';top:4px;left:50%;max-width:60%;transform:translateX(-50%);display:flex;gap:4px;white-space:nowrap;z-index:2147483000');
    group.id = 'xhs-platform-actions'; stop(group);
    if (api.available('share') || api.available('postNote') || api.available('interactionOpenApi')) {
      var shareButton = button('分享', showMenu, true); shareButton.id = 'xhsab-btn'; group.appendChild(shareButton);
    }
    if (api.reward.available()) { var rewardButton = button('赞赏作者', api.reward.open, true); rewardButton.id = 'xhs-reward-btn'; group.appendChild(rewardButton); }
    if (api.ranking && api.ranking.available()) { var rankButton = button('排行榜', ranking, true); rankButton.id = 'xhs-rank-btn'; group.appendChild(rankButton); }
    host().appendChild(group);
    if (group.children.length) reserveTopSpace(group);
    api.enableRetention(); promptRewardWhenReady();
    if (api.cloudSave) api.cloudSave.start().then(function () {
      var snapshot = api.cloudSave.state().conflict;
      if (snapshot) conflict(snapshot);
    }).catch(function () {});
  }
  api.ui = { mount: mount, menu: showMenu };
  Promise.all([api.ready, w.XHSStore.ready]).then(function () {
    if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', mount); else mount();
  });
})(window, document);
