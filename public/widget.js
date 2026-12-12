/* 0roroger | News Board — วนสไลด์ข่าว (รูป + โลโก้ + ป้าย) อ่านค่าจาก config.js
   ไม่ต้องแก้ไฟล์นี้ แก้ที่ config.js อย่างเดียว */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var panel = $('panel'), screen = $('screen'), bar = $('bar'), fill = $('barFill');
  var icon = $('icon'), tag = $('tag'), curIc = null;

  var cfg, slides = [], idx = -1, timer = null, curPic = null, curIcon = '', started = false;
  var cache = {};

  function norm(c) {
    c = c || {};
    var list = (c.slides || []).filter(function (s) { return s && s.image && s.enabled !== false; });
    return {
      slideSeconds: +c.slideSeconds > 0 ? +c.slideSeconds : 10,
      tagText: c.tagText == null ? 'ข่าวสาร' : String(c.tagText),
      showCounter: c.showCounter !== false,
      defaultIcon: c.defaultIcon || 'assets/logo.png',
      showProgress: c.showProgress !== false,
      slides: list
    };
  }

  // โหลดรูปล่วงหน้า; ได้ Promise ที่บอกว่าโหลดสำเร็จไหม
  function load(src) {
    if (!cache[src]) {
      cache[src] = new Promise(function (res) {
        var im = new Image();
        im.onload = function () { res(true); };
        im.onerror = function () { console.warn('[news] โหลดรูปไม่ได้:', src); res(false); };
        im.src = src;
      });
    }
    return cache[src];
  }
  function withTimeout(p, ms) { return Promise.race([p, new Promise(function (r) { setTimeout(function () { r(false); }, ms); })]); }

  function apply(c) {
    cfg = norm(c);
    slides = cfg.slides;
    bar.classList.toggle('hidden', !cfg.showProgress);
    slides.forEach(function (s) { load(s.image); load(s.icon || cfg.defaultIcon); });
    idx = -1;
  }

  function setTag(s, n, total) {
    var t = s.tag != null ? String(s.tag) : cfg.tagText;
    if (cfg.showCounter && total > 1) t = (t ? t + ' ' : '') + n + '/' + total;
    tag.classList.toggle('empty', !t);
    if (tag.textContent !== t) {
      tag.textContent = t;
      if (started) { tag.classList.remove('show', 'pop'); void tag.offsetWidth; tag.classList.add('pop'); }
    }
  }

  // โลโก้เลื่อนขึ้น (Slide Up) พร้อมกับรูปข่าว
  function setIcon(src) {
    if (src === curIcon) return;
    curIcon = src;
    var ic = document.createElement('img');
    ic.className = 'ic'; ic.alt = ''; ic.src = src;
    icon.appendChild(ic);
    if (curIc && started) {
      var old = curIc;
      old.classList.add('out'); ic.classList.add('in');
      setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 800);
    } else if (curIc && curIc.parentNode) { curIc.parentNode.removeChild(curIc); }
    curIc = ic;
  }

  function runBar(sec) {
    fill.style.transition = 'none'; fill.style.width = '0%'; void fill.offsetWidth;
    fill.style.transition = 'width ' + sec + 's linear'; fill.style.width = '100%';
  }

  function show(s, n, total) {
    var sec = +s.seconds > 0 ? +s.seconds : cfg.slideSeconds;
    bar.classList.toggle('hidden', !cfg.showProgress || total < 2);   // หน้าเดียว = ค้างไว้ ไม่ต้องมีแถบเวลา
    if (total === 1 && curPic && curPic.getAttribute('src') === s.image) {   // หน้าเดิมหน้าเดียว ไม่ต้องเปลี่ยนรูปซ้ำ
      setIcon(s.icon || cfg.defaultIcon); setTag(s, n, total);
      return sec;
    }
    var pic = document.createElement('img');
    pic.className = 'pic' + (s.fit === 'contain' ? ' contain' : '');
    pic.alt = '';
    if (s.focus) pic.style.objectPosition = s.focus;
    pic.src = s.image;
    screen.appendChild(pic);
    if (curPic && total > 1) {
      var old = curPic;
      old.classList.remove('in'); old.classList.add('out');
      pic.classList.add('in');
      setTimeout(function () { if (old.parentNode) old.parentNode.removeChild(old); }, 800);
    } else if (curPic) { curPic.parentNode && curPic.parentNode.removeChild(curPic); }
    curPic = pic;
    setIcon(s.icon || cfg.defaultIcon);
    setTag(s, n, total);
    if (total > 1) runBar(sec);
    if (!started) {
      started = true;
      panel.classList.add('show'); icon.classList.add('show'); tag.classList.add('show');
    }
    return sec;
  }

  // ดึง config.js ใหม่ (ไม่ต้องรีโหลดหน้า) — เรียกตอนวนครบรอบ
  function refreshConfig() {
    return fetch('config.js?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.text() : null; })
      .then(function (txt) {
        if (!txt) return;
        var w = {};
        try { new Function('window', txt)(w); } catch (e) { console.warn('[news] config.js มีจุดผิด ใช้ค่าเดิมไปก่อน:', e.message); return; }
        if (!w.NEWS_CONFIG) return;
        if (JSON.stringify(norm(w.NEWS_CONFIG)) !== JSON.stringify(cfg)) { console.log('[news] พบ config ใหม่'); apply(w.NEWS_CONFIG); }
      })
      .catch(function () {});
  }

  function next(tries) {
    clearTimeout(timer);
    tries = tries || 0;
    if (!slides.length) { timer = setTimeout(function () { refreshConfig().then(function () { next(); }); }, 15000); return; }
    var nextIdx = (idx + 1) % slides.length;
    var wrap = nextIdx === 0 && idx !== -1;
    var go = function () {
      if (!slides.length) return next();
      nextIdx = (idx + 1) % slides.length;
      var s = slides[nextIdx];
      withTimeout(load(s.image), 4000).then(function (ok) {
        idx = nextIdx;
        if (!ok) { if (tries < slides.length) return next(tries + 1); timer = setTimeout(next, 5000); return; }
        var sec = show(s, idx + 1, slides.length);
        timer = setTimeout(next, sec * 1000);
      });
    };
    if (wrap) refreshConfig().then(go); else go();
  }

  apply(window.NEWS_CONFIG);
  Promise.resolve(document.fonts && document.fonts.ready).then(function () { next(); });
})();
