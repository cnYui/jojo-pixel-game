/* 小红书分享海报在设备上合成，插画随包加载，章节和日期从当时的游戏状态取得。 */
(function () {
  'use strict';

  var data = window.__XHS_ILLUSTRATION_DATA;
  var cfg = window.__XHS_ABIL;
  var imageCache = Object.create(null);
  var stage = null;
  var width = 1080;
  var height = 1440;
  var serif = '"Songti SC", "STSong", SimSun, "Microsoft YaHei", serif';
  var sans = '"PingFang SC", "Microsoft YaHei", sans-serif';

  function chapterText(g) {
    if (window.RLP && window.RLP.chapter) {
      var chapter = window.RLP.chapter;
      var label = chapter.label && chapter.label.zh || '';
      var subtitle = chapter.title && chapter.title.zh || '';
      return subtitle && !/[A-Za-z]/.test(subtitle) ? label + ' · ' + subtitle : label;
    }
    var index = g && (Number.isInteger(g.curChapter) ? g.curChapter : g.lastChapter);
    var entry = g && g.CHAPTERS && Number.isInteger(index) && g.CHAPTERS[index];
    return entry && entry.title ? entry.title.trim().replace(/\s+/g, ' · ') : data.subtitle;
  }

  function art(chapterId) {
    var images = data.chapters || {};
    var key = images[chapterId] ? chapterId : 'main';
    if (imageCache[key]) return imageCache[key];
    imageCache[key] = new Promise(function (resolve) {
      var image = new Image();
      image.onload = function () { resolve(image); };
      image.onerror = function () { delete imageCache[key]; resolve(null); };
      image.src = images[key] || data.image;
    });
    return imageCache[key];
  }

  function cover(g, img, x, y, w, h) {
    var scale = Math.max(w / img.naturalWidth, h / img.naturalHeight);
    var sw = w / scale, sh = h / scale;
    g.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, x, y, w, h);
  }

  function line(g, text, x, y, size, family, color, max, weight) {
    g.textAlign = 'left';
    g.textBaseline = 'alphabetic';
    g.fillStyle = color;
    for (; size > 25; size -= 2) {
      g.font = (weight || '400') + ' ' + size + 'px ' + family;
      if (g.measureText(text).width <= max) break;
    }
    g.fillText(text, x, y, max);
  }

  function dateText() {
    var d = new Date();
    function two(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '.' + two(d.getMonth() + 1) + '.' + two(d.getDate());
  }

  function poster() {
    var id = window.RLP && window.RLP.chapter && window.RLP.chapter.id;
    var chapter = chapterText(window.G);
    return art(id).then(function (image) {
      if (!image) return null;
      var c = document.createElement('canvas');
      c.width = width;
      c.height = height;
      var g = c.getContext('2d');
      if (!g) return null;
      g.fillStyle = data.paper;
      g.fillRect(0, 0, width, height);
      cover(g, image, 44, 44, 992, 842);
      g.strokeStyle = data.stroke;
      g.lineWidth = 2;
      g.strokeRect(44, 44, 992, 1352);
      g.fillStyle = data.accent;
      g.fillRect(92, 953, 65, 6);
      line(g, cfg.name, 92, 1072, 68, serif, data.ink, 885, '600');
      line(g, chapter, 92, 1188, 40, sans, data.detail, 885);
      g.strokeStyle = data.stroke;
      g.beginPath();
      g.moveTo(92, 1250);
      g.lineTo(988, 1250);
      g.stroke();
      line(g, '小红书小工具', 92, 1326, 27, sans, data.detail, 420);
      line(g, dateText(), 795, 1326, 27, sans, data.detail, 193);
      return c.toDataURL('image/jpeg', 0.9);
    }).catch(function () { return null; });
  }

  function preview() {
    var image = document.createElement('img');
    image.alt = '分享海报预览';
    image.style.cssText = 'display:none;width:100%;height:104px;max-height:24vh;object-fit:contain;margin:2px auto 12px;';
    poster().then(function (url) {
      if (!url) return;
      image.src = url;
      image.style.display = 'block';
    });
    return image;
  }

  function dismiss() {
    if (stage && stage.parentNode) stage.parentNode.removeChild(stage);
    stage = null;
  }

  function present(url) {
    dismiss();
    var host = (cfg.host && document.querySelector(cfg.host)) || document.getElementById('rot') || document.body;
    var view = document.createElement('div');
    view.id = 'xhs-share-stage';
    view.style.cssText = 'position:' + (host === document.body ? 'fixed' : 'absolute') +
      ';inset:0;left:0;top:0;right:0;bottom:0;z-index:2147483620;display:flex;flex-direction:column;align-items:center;justify-content:center;background:' + data.paper;
    var image = document.createElement('img');
    image.alt = '分享海报';
    image.style.cssText = 'display:block;width:100%;height:100%;max-height:100%;object-fit:contain;pointer-events:none;';
    var close = document.createElement('button');
    close.id = 'xhs-share-return';
    close.textContent = '返回游戏';
    close.style.cssText = 'position:absolute;right:8px;top:8px;min-width:84px;min-height:44px;padding:0 12px;color:#fff;background:rgba(34,28,27,.91);border:0;border-radius:10px;font:14px sans-serif;display:none;';
    close.type = 'button';
    close.addEventListener('click', dismiss);
    ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'mouseup', 'click'].forEach(function (name) {
      view.addEventListener(name, function (event) { event.stopPropagation(); });
    });
    view.appendChild(image);
    view.appendChild(close);
    host.appendChild(view);
    stage = view;
    return new Promise(function (resolve) {
      var done = false;
      var deadline = setTimeout(finish, 1200);
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(deadline);
        requestAnimationFrame(function () { requestAnimationFrame(resolve); });
      }
      image.onload = finish;
      image.onerror = finish;
      image.src = url;
      setTimeout(function () { if (stage === view) reveal(); }, 6500);
    });
  }

  function reveal() {
    var close = stage && stage.querySelector('#xhs-share-return');
    if (close) close.style.display = 'block';
  }

  window.__XHS_SHARE_ART = { illustration: art, poster: poster, preview: preview, present: present, reveal: reveal };
})();
