(function () {
  var root = document.documentElement;
  var reduce = root.classList.contains('reduce');

  /* Header state and journey bounds */
  var journey = document.querySelector('.journey');
  function onScroll() {
    root.classList.toggle('scrolled', window.scrollY > 40);
    if (journey) {
      var jb = journey.getBoundingClientRect().bottom;
      root.classList.toggle('after-journey', jb < 0);
      root.classList.toggle('leaving-journey', jb < window.innerHeight * 0.6);
    }
    growTimeline();
  }

  /* Timeline line grows with scroll */
  var timeline = document.querySelector('.timeline');
  function growTimeline() {
    if (!timeline || reduce) return;
    var r = timeline.getBoundingClientRect();
    var p = (window.innerHeight * 0.75 - r.top) / r.height;
    timeline.style.setProperty('--grow', Math.max(0, Math.min(1, p)).toFixed(3));
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Call demo ---------- */
  var lines = Array.prototype.slice.call(document.querySelectorAll('#lines li'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('#flow span'));
  var note = document.getElementById('note');
  var status = document.getElementById('phone-status');
  var playBtn = document.getElementById('play');
  var phone = document.querySelector('.phone');
  var wave = document.getElementById('wave');
  var wctx = wave && wave.getContext('2d');
  var speaker = null, timers = [], playing = false;

  lines.forEach(function (li) {
    var say = li.querySelector('.say');
    say.dataset.full = say.textContent;
    li.addEventListener('click', function () { if (!playing) focusLine(li); });
  });

  function setNote(text) {
    note.classList.add('swap');
    setTimeout(function () { note.textContent = text; note.classList.remove('swap'); }, 180);
  }
  function setChips(step) {
    chips.forEach(function (c, i) {
      c.classList.toggle('on', i === step);
      c.classList.toggle('done', i < step);
    });
  }
  function focusLine(li) {
    lines.forEach(function (l) { l.classList.toggle('active', l === li); });
    setChips(+li.dataset.step);
    setNote(li.dataset.note);
  }
  function clearTimers() { timers.forEach(clearTimeout); timers = []; }

  function play() {
    clearTimers();
    playing = true;
    phone.classList.add('playing');
    playBtn.textContent = 'Проиграть заново';
    lines.forEach(function (li) {
      li.classList.remove('shown', 'active');
      li.querySelector('.say').textContent = '';
    });
    setChips(-1);
    var t = 300;
    lines.forEach(function (li, i) {
      var full = li.querySelector('.say').dataset.full;
      var typeMs = Math.min(2200, full.length * 32);
      timers.push(setTimeout(function () {
        li.classList.add('shown');
        focusLine(li);
        speaker = li.classList.contains('bot') ? 'bot' : 'client';
        status.textContent = speaker === 'bot' ? 'Говорит агент' : 'Говорит клиент';
        typeText(li.querySelector('.say'), full, typeMs);
      }, t));
      t += typeMs + 1500;
      timers.push(setTimeout(function () { speaker = null; status.textContent = 'Слушает'; }, t - 1300));
    });
    timers.push(setTimeout(function () {
      playing = false;
      speaker = null;
      phone.classList.remove('playing');
      status.textContent = 'Звонок завершён';
    }, t));
  }
  function typeText(el, full, ms) {
    var start = performance.now();
    (function step(now) {
      var n = Math.min(full.length, Math.round(((now - start) / ms) * full.length));
      el.textContent = full.slice(0, n);
      if (n < full.length) requestAnimationFrame(step);
    })(start);
  }

  function showStatic() {
    lines.forEach(function (li) { li.classList.add('shown'); });
    focusLine(lines[0]);
    status.textContent = 'Нажмите на реплику, чтобы увидеть пояснение';
  }

  if (playBtn) {
    playBtn.addEventListener('click', function () { reduce ? showStatic() : play(); });
    if (reduce) {
      showStatic();
    } else if ('IntersectionObserver' in window) {
      var started = false;
      new IntersectionObserver(function (es, obs) {
        if (es[0].isIntersecting && !started) { started = true; obs.disconnect(); play(); }
      }, { threshold: 0.45 }).observe(phone);
    }
  }

  /* Tiny speaking waveform */
  if (wctx) {
    var W = wave.width, H = wave.height, bars = 30, lv = new Array(bars).fill(0);
    (function draw(now) {
      wctx.clearRect(0, 0, W, H);
      var col = speaker === 'bot' ? '#6e8bff' : speaker === 'client' ? '#8ef0cf' : 'rgba(147,160,184,0.45)';
      wctx.fillStyle = col;
      for (var i = 0; i < bars; i++) {
        var target = speaker && !reduce
          ? 0.25 + 0.75 * Math.abs(Math.sin(now / 90 + i * 1.7) * Math.sin(now / 240 + i * 0.6))
          : 0.08;
        lv[i] += (target - lv[i]) * 0.25;
        var h = Math.max(2, lv[i] * H);
        wctx.fillRect(i * (W / bars) + 1, (H - h) / 2, W / bars - 3, h);
      }
      requestAnimationFrame(draw);
    })(0);
  }

  /* ---------- Case tabs with packet pipelines ---------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('.tabs [role=tab]'));
  var pipeTimer = null;

  document.querySelectorAll('.pipe').forEach(function (pipe) {
    pipe.dataset.nodes.split('|').forEach(function (name, i, all) {
      var n = document.createElement('span');
      n.className = 'pipe__node';
      n.textContent = name;
      pipe.appendChild(n);
      if (i < all.length - 1) {
        var w = document.createElement('span');
        w.className = 'pipe__wire';
        w.appendChild(document.createElement('i'));
        pipe.appendChild(w);
      }
    });
  });

  function runPipe(pipe) {
    clearTimeout(pipeTimer);
    var nodes = pipe.querySelectorAll('.pipe__node');
    var wires = pipe.querySelectorAll('.pipe__wire');
    nodes.forEach(function (n) { n.classList.remove('hot'); });
    wires.forEach(function (w) { w.classList.remove('run'); });
    if (reduce) { nodes.forEach(function (n) { n.classList.add('hot'); }); return; }
    var i = 0;
    (function step() {
      nodes[i].classList.add('hot');
      if (i < wires.length) {
        var w = wires[i];
        w.classList.remove('run'); void w.offsetWidth; w.classList.add('run');
        i++;
        pipeTimer = setTimeout(step, 600);
      } else {
        pipeTimer = setTimeout(function () { runPipe(pipe); }, 2200);
      }
    })();
  }

  function select(tab) {
    tabs.forEach(function (t) {
      var on = t === tab;
      t.setAttribute('aria-selected', on);
      t.tabIndex = on ? 0 : -1;
      document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
    });
    runPipe(document.getElementById(tab.getAttribute('aria-controls')).querySelector('.pipe'));
  }
  tabs.forEach(function (t, i) {
    t.addEventListener('click', function () { select(t); });
    t.addEventListener('keydown', function (e) {
      var d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!d) return;
      var next = tabs[(i + d + tabs.length) % tabs.length];
      next.focus(); select(next);
    });
  });
  if (tabs.length) {
    var casesSec = document.getElementById('cases');
    new IntersectionObserver(function (es, obs) {
      if (es[0].isIntersecting) { obs.disconnect(); select(tabs[0]); }
    }, { threshold: 0.3 }).observe(casesSec);
  }
})();

/* Case cards tilt toward the pointer; the glow follows it. */
(function () {
  if (document.documentElement.classList.contains('reduce')) return;
  document.querySelectorAll('.case-card').forEach(function (card) {
    card.addEventListener('pointermove', function (e) {
      var r = card.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      card.style.setProperty('--ry', ((x - 0.5) * 10).toFixed(2) + 'deg');
      card.style.setProperty('--rx', ((0.5 - y) * 8).toFixed(2) + 'deg');
      card.style.setProperty('--mx', (x * 100).toFixed(1) + '%');
      card.style.setProperty('--my', (y * 100).toFixed(1) + '%');
    });
    card.addEventListener('pointerleave', function () {
      card.style.setProperty('--rx', '0deg');
      card.style.setProperty('--ry', '0deg');
    });
  });
})();
