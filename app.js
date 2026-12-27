// 连续滚动回忆录：滚动吸附 / 照片视差 / 结尾庆祝
(function () {
  var book = document.getElementById('book');
  var sheets = Array.prototype.slice.call(document.querySelectorAll('.sheet'));
  var rail = document.getElementById('rail');
  var music = document.getElementById('music');
  var bgm = document.getElementById('bgm');
  var total = sheets.length;
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var index = 0;

  // ---------- 页码栏 ----------
  sheets.forEach(function (_, i) {
    var b = document.createElement('button');
    b.type = 'button';
    b.setAttribute('aria-label', '第 ' + (i + 1) + ' 页');
    b.addEventListener('click', function () { goTo(i); });
    rail.appendChild(b);
  });
  var dots = Array.prototype.slice.call(rail.children);

  function goTo(i) {
    i = Math.max(0, Math.min(total - 1, i));
    var top = tops[i] != null ? tops[i] : sheets[i].offsetTop;
    if (reduced) { book.scrollTop = top; return; }
    try { book.scrollTo({ top: top, behavior: 'smooth' }); }
    catch (err) { book.scrollTop = top; }
  }

  // ---------- 图片按需加载 ----------
  function loadSheet(s) {
    var imgs = s.querySelectorAll('img[data-src]');
    for (var i = 0; i < imgs.length; i++) {
      imgs[i].src = imgs[i].getAttribute('data-src');
      imgs[i].removeAttribute('data-src');
    }
  }

  var reveal = 'IntersectionObserver' in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (!en.isIntersecting) return;
          loadSheet(en.target);
          en.target.classList.add('is-in');
          reveal.unobserve(en.target);
        });
      }, { root: book, rootMargin: '40% 0px 40% 0px' })
    : null;

  sheets.forEach(function (s) {
    if (reveal) { reveal.observe(s); }
    else { loadSheet(s); s.classList.add('is-in'); }
  });

  // ---------- 视差层 ----------
  var motion = [];
  sheets.forEach(function (s) {
    if (!s.hasAttribute('data-mo')) return;
    var cells = Array.prototype.slice.call(s.querySelectorAll('.cell'));
    motion.push({
      sheet: s,
      top: 0,
      bleed: s.querySelector('.plate--bleed'),
      items: cells.map(function (c, i) {
        return {
          el: c,
          f: (i % 2 ? 1 : -1) * (0.48 + (i % 3) * 0.3),
          by: (i % 2 ? 7 : -6),
          bx: (i % 3 - 1) * 3
        };
      })
    });
  });

  var tops = [];

  function measure() {
    tops = sheets.map(function (s) { return s.offsetTop; });
    motion.forEach(function (m) { m.top = m.sheet.offsetTop; });
    lastPainted = -1;
    paint();
  }

  var ticking = false;
  var lastPainted = -1;

  function paint() {
    ticking = false;
    var y = book.scrollTop;
    var vh = book.clientHeight || window.innerHeight;

    var best = 0;
    var bestD = Infinity;
    for (var i = 0; i < total; i++) {
      var d = Math.abs((tops[i] != null ? tops[i] : sheets[i].offsetTop) - y);
      if (d < bestD) { bestD = d; best = i; }
    }
    if (best !== index) {
      index = best;
      dots.forEach(function (d, k) {
        d.classList.toggle('on', k === index);
        if (k <= index) d.classList.add('seen');
      });
      try { history.replaceState(null, '', '#' + (index + 1)); } catch (err) {}
    }

    if (reduced || y === lastPainted) return;
    lastPainted = y;

    motion.forEach(function (m) {
      var p = (y - m.top) / vh;          // 0 = 本页正好停在视口
      if (p < -1.4 || p > 1.4) return;
      for (var k = 0; k < m.items.length; k++) {
        var it = m.items[k];
        it.el.style.transform = 'translate3d(' +
          (it.bx + p * it.f * 8).toFixed(1) + 'px,' +
          (it.by - p * it.f * 40).toFixed(1) + 'px,0)';
      }
      if (m.bleed) {
        m.bleed.style.setProperty('--zoom', (1 + Math.min(1, Math.abs(p)) * .08).toFixed(3));
      }
    });
  }

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(paint);
  }
  book.addEventListener('scroll', onScroll, { passive: true });

  // ---------- 点按照片：展开到屏幕中央，再点收起 ----------
  var downY = 0, downT = 0, moved = 0;
  book.addEventListener('pointerdown', function (e) {
    downY = e.clientY;
    downT = Date.now();
    moved = 0;
  }, { passive: true });
  book.addEventListener('pointermove', function (e) {
    moved = Math.max(moved, Math.abs(e.clientY - downY));
  }, { passive: true });

  var exp = document.getElementById('exp');
  var card = exp ? exp.querySelector('.exp-card') : null;
  var expImg = card ? card.querySelector('img') : null;
  var expNote = card ? card.querySelector('.exp-note') : null;
  var expFrom = null;
  var expBusy = false;

  sheets.forEach(function (s) {
    if (s.id === 'p' + total) return;
    Array.prototype.forEach.call(s.querySelectorAll('.plate'), function (p) {
      if (!p.classList.contains('plate--bleed')) p.classList.add('zoomable');
    });
  });

  function openExp(plate) {
    if (!exp || expBusy) return;
    var img = plate.querySelector('img');
    if (!img || !img.naturalWidth) return;

    var r = img.getBoundingClientRect();
    var vw = window.innerWidth;
    var vh = window.innerHeight;
    var ar = img.naturalWidth / img.naturalHeight;
    var tw = Math.min(vw * .9, 540);
    var th = tw / ar;
    if (th > vh * .68) { th = vh * .68; tw = th * ar; }
    var tx = (vw - tw) / 2;
    var ty = (vh - th) / 2 - 6;

    expImg.src = img.currentSrc || img.src;
    expImg.alt = '';
    var noteEl = plate.querySelector('.note--in');
    var txt = noteEl ? noteEl.textContent.replace(/\s+/g, ' ').trim() : '';
    var dspan = noteEl ? noteEl.querySelector('.note-date') : null;
    if (dspan) {
      var d = dspan.textContent.replace(/\s+/g, ' ').trim();
      if (d && txt.indexOf(d) === 0 && txt.length > d.length) {
        txt = d + ' ' + txt.slice(d.length).trim();
      }
    }
    expNote.textContent = txt;
    expNote.style.display = txt ? '' : 'none';
    expNote.classList.toggle('exp-note--date', /^\d{1,2}[.\-/]\d{1,2}$/.test(txt));
    expNote.classList.toggle('exp-note--long', txt.length > 17);

    card.style.left = tx + 'px';
    card.style.top = ty + 'px';
    card.style.width = tw + 'px';
    card.style.height = th + 'px';
    card.classList.remove('in');
    card.style.transform = 'translate(' + (r.left - tx) + 'px,' + (r.top - ty) +
      'px) scale(' + (r.width / tw) + ',' + (r.height / th) + ')';

    exp.classList.add('on');
    exp.setAttribute('aria-hidden', 'false');
    expFrom = plate;
    expBusy = true;

    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        if (!expFrom) return;
        exp.classList.add('ready');
        card.style.transform = 'translate(0px,0px) scale(1,1)';
        card.classList.add('in');
        expBusy = false;
      });
    });
  }

  function closeExp() {
    if (!exp || !expFrom || expBusy) return;
    expBusy = true;
    var img = expFrom.querySelector('img');
    var r = img ? img.getBoundingClientRect() : null;
    var cr = card.getBoundingClientRect();

    card.classList.remove('in');
    exp.classList.remove('ready');

    if (r && cr.width) {
      card.style.transform = 'translate(' + (r.left - cr.left) + 'px,' + (r.top - cr.top) +
        'px) scale(' + (r.width / cr.width) + ',' + (r.height / cr.height) + ')';
    }

    expFrom = null;
    setTimeout(function () {
      exp.classList.remove('on');
      exp.setAttribute('aria-hidden', 'true');
      card.style.transform = '';
      expImg.removeAttribute('src');
      expBusy = false;
    }, 440);
  }

  if (exp) {
    exp.addEventListener('click', closeExp);
    ['wheel', 'touchmove'].forEach(function (t) {
      exp.addEventListener(t, function (e) { e.preventDefault(); }, { passive: false });
    });
  }

  book.addEventListener('click', function (e) {
    if (e.target.closest('button, a')) return;
    if (moved > 9 || Date.now() - downT > 650) return;
    var plate = e.target.closest('.plate.zoomable');
    if (!plate) return;
    openExp(plate);
  });

  // ---------- 键盘 ----------
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && expFrom) { closeExp(); return; }
    if (expFrom) return;
    if (e.key === 'ArrowDown' || e.key === 'PageDown' || e.key === ' ') {
      e.preventDefault(); goTo(index + 1);
    }
    if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault(); goTo(index - 1);
    }
    if (e.key === 'Home') goTo(0);
    if (e.key === 'End') goTo(total - 1);
  });

  // ---------- 背景音乐 ----------
  var musicWanted = false;
  function tryMusic() {
    if (!musicWanted || !bgm.paused) return;
    var p = bgm.play();
    if (p && p.catch) p.catch(function () { music.classList.remove('playing'); });
  }
  if (bgm) {
    bgm.loop = true;
    function showMusic() {
      music.classList.add('on');
      if (musicWanted) tryMusic();
    }
    bgm.addEventListener('loadedmetadata', showMusic);
    bgm.addEventListener('canplay', showMusic);
    bgm.addEventListener('error', function () {
      musicWanted = false;
      music.classList.remove('on', 'playing');
    });

    music.addEventListener('click', function () {
      if (bgm.paused) {
        musicWanted = true;
        tryMusic();
      } else {
        musicWanted = false;
        bgm.pause();
      }
    });
    bgm.addEventListener('play', function () {
      music.classList.add('playing');
      music.setAttribute('aria-label', '暂停背景音乐');
    });
    bgm.addEventListener('pause', function () {
      music.classList.remove('playing');
      music.setAttribute('aria-label', '播放背景音乐');
    });

    var firstGesture = function (e) {
      if (e.target.closest('#music')) return;
      window.removeEventListener('pointerup', firstGesture);
      musicWanted = true;
      tryMusic();
    };
    window.addEventListener('pointerup', firstGesture);
  }

  // ---------- 结尾：愿意 / 再想想 ----------
  var endSheet = sheets[total - 1];
  var ask = document.getElementById('ask');
  var nope = document.getElementById('nope');
  var nudge = document.getElementById('nudge');
  var final = document.getElementById('final');
  var lines = ['再点一次试试', '它躲开了', '这个按钮不太想被按到', '那就只剩左边这个了'];
  var dodges = 0;
  var lastDodge = 0;

  function dodge() {
    var now = Date.now();
    if (now - lastDodge < 340) return;
    lastDodge = now;
    dodges++;
    var dx = (Math.random() < .5 ? -1 : 1) * (34 + Math.random() * 26);
    var dy = -12 - Math.random() * 22;
    nope.style.transform = 'translate(' + dx.toFixed(0) + 'px,' + dy.toFixed(0) +
      'px) scale(' + Math.max(.62, 1 - dodges * .11).toFixed(2) + ')';
    nudge.textContent = lines[Math.min(lines.length - 1, dodges - 1)];
    nudge.classList.add('on');
    if (dodges >= 4) {
      nope.style.opacity = '0';
      nope.style.pointerEvents = 'none';
    }
  }
  if (nope) {
    nope.addEventListener('pointerenter', dodge);
    nope.addEventListener('click', function (e) { e.preventDefault(); dodge(); });
  }

  if (ask) {
    ask.addEventListener('click', function () {
      if (endSheet.classList.contains('is-yes')) return;
      endSheet.classList.add('is-yes');
      ask.classList.add('done');
      nope.style.opacity = '0';
      nope.style.pointerEvents = 'none';
      nudge.classList.remove('on');
      setTimeout(function () { final.classList.add('show'); }, 160);
      musicWanted = true;
      tryMusic();
      burst();
    });
  }

  // ---------- 结尾照片：3D 倾斜卡片（Aceternity 3D-card 风格弹簧缓动 + 追光） ----------
  var tilt = document.getElementById('tilt');
  var tiltPlate = tilt ? tilt.querySelector('.plate') : null;
  if (tilt && tiltPlate) {
    var tiltTx = 0, tiltTy = 0;        // 目标旋转角度（度）
    var tiltGx = 50, tiltGy = 50;      // 目标追光位置（%）
    var tiltRx = 0, tiltRy = 0;        // 当前旋转角度
    var tiltVx = 0, tiltVy = 0;        // 旋转速度
    var tiltCgx = 50, tiltCgy = 50;    // 当前追光位置
    var tiltRaf = 0, tiltLast = 0;
    var tilting = false;

    function tiltMove(e) {
      if (endSheet.classList.contains('is-yes')) return;
      var r = tilt.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - .5;
      var py = (e.clientY - r.top) / r.height - .5;
      px = Math.max(-.5, Math.min(.5, px));
      py = Math.max(-.5, Math.min(.5, py));
      tiltTx = -py * 19;               // 上/下 → rotateX
      tiltTy = px * 26;                // 左/右 → rotateY
      tiltGx = 50 + px * 92;
      tiltGy = 50 + py * 92;
      if (!tilting) {
        tilting = true;
        tilt.classList.add('is-tilting');
        tiltLast = 0;
        tiltRaf = requestAnimationFrame(tiltStep);
      }
    }

    function tiltReset() {
      tiltTx = 0; tiltTy = 0; tiltGx = 50; tiltGy = 50;
    }

    function tiltStep(t) {
      tiltRaf = 0;
      var dt = tiltLast ? Math.min(.05, (t - tiltLast) / 1000) : .016;
      tiltLast = t;

      // 弹簧逼近：rotateX / rotateY（stiffness 150, damping 20）
      tiltVx += (-150 * (tiltRx - tiltTx) - 20 * tiltVx) * dt;
      tiltRx += tiltVx * dt;
      tiltVy += (-150 * (tiltRy - tiltTy) - 20 * tiltVy) * dt;
      tiltRy += tiltVy * dt;
      // 追光用指数平滑跟随
      tiltCgx += (tiltGx - tiltCgx) * .18;
      tiltCgy += (tiltGy - tiltCgy) * .18;

      tiltPlate.style.setProperty('--rx', tiltRx.toFixed(2) + 'deg');
      tiltPlate.style.setProperty('--ry', tiltRy.toFixed(2) + 'deg');
      tilt.style.setProperty('--gx', tiltCgx.toFixed(1) + '%');
      tilt.style.setProperty('--gy', tiltCgy.toFixed(1) + '%');

      var done = endSheet.classList.contains('is-yes') ||
        (Math.abs(tiltRx - tiltTx) < .02 && Math.abs(tiltRy - tiltTy) < .02 &&
         Math.abs(tiltVx) < .02 && Math.abs(tiltVy) < .02 &&
         Math.abs(tiltCgx - tiltGx) < .05 && Math.abs(tiltCgy - tiltGy) < .05);

      if (!done) {
        tiltRaf = requestAnimationFrame(tiltStep);
      } else {
        tilting = false;
        tilt.classList.remove('is-tilting');
        tiltRx = 0; tiltRy = 0; tiltVx = 0; tiltVy = 0;
        tiltPlate.style.setProperty('--rx', '0deg');
        tiltPlate.style.setProperty('--ry', '0deg');
      }
    }

    tilt.addEventListener('pointermove', tiltMove);
    tilt.addEventListener('pointerleave', tiltReset);
    tilt.addEventListener('pointerup', tiltReset);
    tilt.addEventListener('pointercancel', tiltReset);
  }

  // ---------- 庆祝粒子 ----------
  var fx = document.getElementById('fx');
  var ctx = fx && fx.getContext ? fx.getContext('2d') : null;
  var parts = [];
  var raf = 0;

  function sizeFx() {
    if (!ctx) return;
    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var w = window.innerWidth;
    var h = window.innerHeight;
    fx.width = Math.round(w * dpr);
    fx.height = Math.round(h * dpr);
    fx.style.width = w + 'px';
    fx.style.height = h + 'px';
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function heart(x, y, s, a) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.beginPath();
    ctx.moveTo(0, s * .32);
    ctx.bezierCurveTo(0, s * .05, -s * .5, s * .02, -s * .5, -s * .3);
    ctx.bezierCurveTo(-s * .5, -s * .68, 0, -s * .68, 0, -s * .38);
    ctx.bezierCurveTo(0, -s * .68, s * .5, -s * .68, s * .5, -s * .3);
    ctx.bezierCurveTo(s * .5, s * .02, 0, s * .05, 0, s * .32);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  var COLORS = ['#E8B87A', '#F2D3A6', '#D8776B', '#F6E7CB', '#C9A227', '#E9A0A6'];
  var rainUntil = 0;

  function spawn(n, cx, cy, speed, upward) {
    for (var i = 0; i < n; i++) {
      var ang = upward
        ? -Math.PI / 2 + (Math.random() - .5) * Math.PI * 1.2
        : Math.random() * Math.PI * 2;
      var sp = speed * (.45 + Math.random());
      parts.push({
        x: cx + (Math.random() - .5) * 40,
        y: cy + (Math.random() - .5) * 26,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 3,
        g: .17,
        s: 5 + Math.random() * 9,
        a: Math.random() * Math.PI,
        va: (Math.random() - .5) * .2,
        c: COLORS[(Math.random() * COLORS.length) | 0],
        life: 1,
        petal: Math.random() < .34
      });
    }
  }

  function burst() {
    if (!ctx || reduced) return;
    fx.classList.add('on');
    sizeFx();
    var cx = window.innerWidth / 2;
    var cy = window.innerHeight * .68;
    parts = [];
    spawn(96, cx, cy, 9.2, false);
    if (!raf) raf = requestAnimationFrame(step);

    setTimeout(function () {
      if (!ctx) return;
      spawn(34, window.innerWidth * .12, window.innerHeight * .86, 9.5, true);
      spawn(34, window.innerWidth * .88, window.innerHeight * .86, 9.5, true);
    }, 260);
    setTimeout(function () {
      spawn(26, cx, window.innerHeight * .8, 7.4, true);
    }, 520);

    rainUntil = performance.now() + 2400;
  }

  function step() {
    raf = 0;
    var w = window.innerWidth;
    var h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);

    if (performance.now() < rainUntil && parts.length < 220) {
      for (var r = 0; r < 2; r++) {
        parts.push({
          x: Math.random() * w,
          y: -30 - Math.random() * 50,
          vx: (Math.random() - .5) * 1.2,
          vy: 1.5 + Math.random() * 2.2,
          g: .022,
          s: 4 + Math.random() * 8,
          a: Math.random() * Math.PI * 2,
          va: (Math.random() - .5) * .14,
          c: COLORS[(Math.random() * COLORS.length) | 0],
          life: 1,
          petal: Math.random() < .55
        });
      }
    }

    var alive = 0;
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (p.life <= 0) continue;
      p.vy += p.g;
      p.vx *= .995;
      p.vy *= .996;
      p.x += p.vx;
      p.y += p.vy;
      p.a += p.va;
      p.life -= .0034;
      if (p.y > h + 70 || p.life <= 0) { p.life = 0; continue; }
      alive++;
      ctx.globalAlpha = Math.max(0, Math.min(.92, p.life * 1.5));
      ctx.fillStyle = p.c;
      if (p.petal) {
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.a);
        ctx.beginPath();
        ctx.ellipse(0, 0, p.s * .6, p.s * .29, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else {
        heart(p.x, p.y, p.s, p.a);
      }
    }

    ctx.globalAlpha = 1;
    if (alive > 0) {
      raf = requestAnimationFrame(step);
    } else {
      ctx.clearRect(0, 0, w, h);
      fx.classList.remove('on');
      parts = [];
    }
  }

  // ---------- 定位与初始化 ----------
  var h = parseInt((location.hash || '').replace('#', ''), 10);
  if (h >= 1 && h <= total) index = h - 1;

  function jumpToIndex() {
    book.scrollTop = sheets[index].offsetTop;
    dots.forEach(function (d, k) {
      d.classList.toggle('on', k === index);
      if (k <= index) d.classList.add('seen');
    });
  }

  requestAnimationFrame(function () {
    jumpToIndex();
    measure();
  });

  window.addEventListener('load', measure);
  window.addEventListener('resize', function () {
    lastPainted = -1;
    measure();
    if (parts.length) sizeFx();
  });
  setTimeout(measure, 500);

  window.addEventListener('hashchange', function () {
    var v = parseInt((location.hash || '').replace('#', ''), 10);
    if (v >= 1 && v <= total) goTo(v - 1);
  });
})();
