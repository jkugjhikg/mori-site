/* ============================================================
   MORI 森屿 — scroll, sound, and things that follow
   ============================================================ */
(() => {
  'use strict';

  const $  = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const body = document.body;
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const params = new URLSearchParams(location.search);

  /* ------------------------------------------------------------
     state
     ------------------------------------------------------------ */
  let stage = 0;
  let entered = false;
  let scareDone = false;
  let countersStarted = false;
  let creepyCounters = false;
  let lastScroll = window.scrollY;
  let totalTime = 0;
  let startTime = Date.now();
  const watch = { x: innerWidth / 2, y: innerHeight / 2, tx: innerWidth / 2, ty: innerHeight / 2 };

  const stageTitles = [
    'MORI 森屿｜会呼吸的家',
    'MORI 森屿｜会呼吸的家',
    'MORI｜它记得你',
    'MORI｜别回头',
    'MORI｜你已在走廊里',
    'MORI｜它在看'
  ];

  const faviconLink = document.querySelector('link[rel="icon"]');
  const faviconNormal = faviconLink ? faviconLink.href : '';
  const faviconRed = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='32' cy='32' r='30' fill='%23050404'/%3E%3Ccircle cx='32' cy='32' r='13' fill='%23a8261b'/%3E%3Ccircle cx='32' cy='32' r='5' fill='%23000'/%3E%3C/svg%3E";

  /* ------------------------------------------------------------
     entry gate
     ------------------------------------------------------------ */
  const gate = $('#gate');
  body.classList.add('no-scroll');

  function hideGate(withSound) {
    if (entered) return;
    entered = true;
    body.classList.remove('no-scroll');
    gate.classList.add('is-gone');
    if (withSound) {
      sound.init();
      sound.setMuted(false);
    } else {
      sound.init();
      sound.setMuted(true);
    }
    setTimeout(() => { gate.style.display = 'none'; }, 1400);
    setTimeout(() => {
      if (!params.get('skipgate')) chatSay('晚上好，我是 MORI 的顾问。需要我为您介绍吗？', 'agent', true);
    }, 2200);
  }

  $('#enter-sound').addEventListener('click', () => hideGate(true));
  $('#enter-mute').addEventListener('click', () => hideGate(false));

  /* ------------------------------------------------------------
     sound engine
     ------------------------------------------------------------ */
  class HorrorSound {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.droneGain = null;
      this.droneFilter = null;
      this.stage = 0;
      this.muted = false;
      this.heartTimer = null;
      this.whisperTimer = null;
      this.breathSource = null;
      this.breathGain = null;
    }

    init() {
      if (this.ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.55;
        this.master.connect(this.ctx.destination);
        this.buildDrone();
        this.buildRoomNoise();
        this.heartLoop();
        this.whisperLoop();
        if (this.ctx.state === 'suspended') this.ctx.resume();
      } catch (e) { /* audio is optional */ }
    }

    buildDrone() {
      const c = this.ctx;
      this.droneFilter = c.createBiquadFilter();
      this.droneFilter.type = 'lowpass';
      this.droneFilter.frequency.value = 150;
      this.droneFilter.Q.value = 2.5;
      this.droneGain = c.createGain();
      this.droneGain.gain.value = 0.045;
      const o1 = c.createOscillator();
      o1.type = 'sine';
      o1.frequency.value = 38;
      const o2 = c.createOscillator();
      o2.type = 'triangle';
      o2.frequency.value = 56.5;
      o2.detune.value = 7;
      const o3 = c.createOscillator();
      o3.type = 'sine';
      o3.frequency.value = 76;
      o3.detune.value = -9;
      const g2 = c.createGain(); g2.gain.value = 0.35;
      o1.connect(this.droneFilter);
      o2.connect(g2); g2.connect(this.droneFilter);
      o3.connect(this.droneFilter);
      this.droneFilter.connect(this.droneGain);
      this.droneGain.connect(this.master);
      o1.start(); o2.start(); o3.start();
    }

    buildRoomNoise() {
      const c = this.ctx;
      const len = Math.floor(c.sampleRate * 2.2);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        last = (last + 0.02 * white) / 1.02;
        data[i] = last * 3.2;
      }
      const src = c.createBufferSource();
      src.buffer = buf; src.loop = true;
      const bp = c.createBiquadFilter();
      bp.type = 'bandpass'; bp.frequency.value = 320; bp.Q.value = 0.7;
      const g = c.createGain(); g.gain.value = 0.016;
      src.connect(bp); bp.connect(g); g.connect(this.master); src.start();
    }

    setMuted(muted) {
      this.muted = muted;
      body.classList.toggle('is-muted', muted);
      if (this.master) {
        this.master.gain.setTargetAtTime(muted ? 0 : 0.55, this.ctx.currentTime, 0.15);
      }
    }

    toggleMute() {
      if (!this.ctx) this.init();
      this.setMuted(!this.muted);
    }

    setStage(s) {
      this.stage = s;
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0.04 + s * 0.012, t, 1.6);
      if (this.droneFilter) this.droneFilter.frequency.setTargetAtTime(140 + s * 45, t, 2);
    }

    setProgress(p) {
      if (!this.ctx) return;
      const t = this.ctx.currentTime;
      if (this.droneFilter) this.droneFilter.frequency.setTargetAtTime(140 + p * 210, t, 0.5);
      if (this.droneGain) this.droneGain.gain.setTargetAtTime(0.04 + p * 0.045, t, 0.8);
    }

    thump(vol = 1) {
      if (!this.ctx || this.muted) return;
      const c = this.ctx, t = c.currentTime;
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.setValueAtTime(58, t);
      o.frequency.exponentialRampToValueAtTime(28, t + 0.22);
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.22 * vol, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
      o.connect(g); g.connect(this.master);
      o.start(t); o.stop(t + 0.4);
    }

    heartLoop() {
      clearTimeout(this.heartTimer);
      const run = () => {
        if (!this.ctx) return;
        if (this.stage >= 2) {
          this.thump(1);
          setTimeout(() => this.thump(0.55), 165);
        }
        const bpm = 52 + this.stage * 10;
        this.heartTimer = setTimeout(run, 60000 / bpm);
      };
      this.heartTimer = setTimeout(run, 1400);
    }

    whisperLoop() {
      clearTimeout(this.whisperTimer);
      const run = () => {
        if (this.ctx && this.stage >= 2 && !this.muted) this.whisper();
        this.whisperTimer = setTimeout(run, 7000 + Math.random() * 9000);
      };
      this.whisperTimer = setTimeout(run, 6000);
    }

    whisper() {
      if (!this.ctx || this.muted) return;
      const c = this.ctx, t = c.currentTime;
      const len = Math.floor(c.sampleRate * 0.7);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) * 0.8;
      const src = c.createBufferSource(); src.buffer = buf;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass';
      bp.frequency.value = 1400 + Math.random() * 1400; bp.Q.value = 4;
      const g = c.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.05, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);
      const pan = c.createStereoPanner ? c.createStereoPanner() : null;
      if (pan) pan.pan.value = Math.random() * 1.6 - 0.8;
      src.connect(bp); bp.connect(g);
      if (pan) { g.connect(pan); pan.connect(this.master); } else { g.connect(this.master); }
      src.start(t);
    }

    sting() {
      if (!this.ctx) return;
      const c = this.ctx, t = c.currentTime;
      const out = c.createGain();
      out.gain.setValueAtTime(0.0001, t);
      out.gain.exponentialRampToValueAtTime(0.7, t + 0.015);
      out.gain.exponentialRampToValueAtTime(0.0001, t + 1.5);
      out.connect(this.master);

      const shaper = c.createWaveShaper();
      const curve = new Float32Array(1024);
      for (let i = 0; i < 1024; i++) {
        const x = (i / 511.5) - 1;
        curve[i] = Math.tanh(x * 6);
      }
      shaper.curve = curve;
      shaper.connect(out);

      [186, 279, 371, 557].forEach((f, i) => {
        const o = c.createOscillator();
        o.type = i % 2 ? 'sawtooth' : 'square';
        o.frequency.setValueAtTime(f, t);
        o.frequency.exponentialRampToValueAtTime(f * 1.9, t + 0.55);
        const g = c.createGain(); g.gain.value = 0.08;
        o.connect(g); g.connect(shaper); o.start(t); o.stop(t + 1.2);
      });

      const len = Math.floor(c.sampleRate * 1.4);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 1.7);
      const n = c.createBufferSource(); n.buffer = buf;
      const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 700;
      const ng = c.createGain(); ng.gain.value = 0.5;
      n.connect(hp); hp.connect(ng); ng.connect(out); n.start(t);

      const sub = c.createOscillator();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(64, t);
      sub.frequency.exponentialRampToValueAtTime(19, t + 1.2);
      const sg = c.createGain(); sg.gain.value = 0.38;
      sub.connect(sg); sg.connect(this.master); sub.start(t); sub.stop(t + 1.3);
    }

    breath() {
      if (!this.ctx || this.breathSource) return;
      const c = this.ctx;
      const len = Math.floor(c.sampleRate * 4);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * 0.35;
      const src = c.createBufferSource(); src.buffer = buf; src.loop = true;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 620; bp.Q.value = 0.6;
      const g = c.createGain(); g.gain.value = 0.0001;
      const lfo = c.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 0.23;
      const lg = c.createGain(); lg.gain.value = 0.018;
      lfo.connect(lg); lg.connect(g.gain);
      src.connect(bp); bp.connect(g); g.connect(this.master);
      src.start(); lfo.start();
      g.gain.setTargetAtTime(0.024, c.currentTime, 1.8);
      this.breathSource = src;
      this.breathGain = g;
    }

    stopBreath() {
      if (this.breathSource) {
        try { this.breathSource.stop(); } catch (e) {}
        this.breathSource = null;
      }
    }
  }

  const sound = new HorrorSound();

  const muteBtn = $('#mute');
  muteBtn.addEventListener('click', () => {
    sound.init();
    sound.toggleMute();
  });

  /* ------------------------------------------------------------
     stage text + nav
     ------------------------------------------------------------ */
  function valueFor(el, s) {
    for (let i = s; i >= 0; i--) {
      const v = el.getAttribute('data-s' + i);
      if (v !== null) return v;
    }
    return null;
  }

  const navLinks = $$('.nav a');
  const navSets = [
    ['光环境', '空间', '住户故事', '方案'],
    ['光环境', '空间', '他们', '方案'],
    ['光', '房间', '他们', '方案'],
    ['别开灯', '门', '他们', '永恒'],
    ['别开灯', '门', '他们', '永恒'],
    ['别开灯', '门', '他们', '永恒']
  ];

  function applyStage(next, force = false) {
    if (!force && next === stage) return;
    stage = next;
    body.dataset.stage = String(stage);
    document.title = stageTitles[stage] || stageTitles[0];
    if (faviconLink) faviconLink.href = stage >= 3 ? faviconRed : faviconNormal;

    $$('.eyebrow').forEach(el => {
      if (!el.dataset.orig) el.dataset.orig = el.innerHTML;
      const original = el.dataset.orig;
      if (/^\s*\d{2}/.test(original)) {
        el.innerHTML = stage >= 3
          ? original.replace(/^(\s*)\d{2}/, (m, pre) => pre + '06')
          : original;
      }
    });

    $$('.m').forEach(el => {
      const v = valueFor(el, stage);
      if (v !== null && el.textContent !== v) {
        el.textContent = v;
        if (stage >= 2) {
          el.classList.remove('glitch');
          void el.offsetWidth;
          el.classList.add('glitch');
        }
      }
    });

    if (stage >= 3) {
      navLinks.forEach((a, i) => { a.textContent = navSets[3][i]; });
      $('.brand-cn').textContent = '深狱';
      $('.live-text').textContent = '正在看你';
      $('.header-right .btn').textContent = '它在等你';
      if (!creepyCounters) setCreepyCounters();
    } else {
      navLinks.forEach((a, i) => { a.textContent = navSets[Math.min(stage, 2)][i]; });
      $('.brand-cn').textContent = '森屿';
      $('.live-text').textContent = stage >= 2 ? '它在线' : '顾问在线';
      $('.header-right .btn').textContent = '预约体验';
    }

    sound.setStage(stage);
    onStageMessage(stage);
    if (stage >= 4) {
      $$('.reveal').forEach(el => el.classList.add('in'));
    }
  }

  /* ------------------------------------------------------------
     chat
     ------------------------------------------------------------ */
  const chat = {
    panel: $('#chat-panel'),
    toggle: $('#chat-toggle'),
    badge: $('#chat-badge'),
    log: $('#chat-log'),
    typing: $('#chat-typing'),
    count: 1,
    stageSaid: {}
  };

  function chatSay(text, who = 'agent', increment = false) {
    const div = document.createElement('div');
    div.className = 'chat-msg ' + (who === 'me' ? 'me' : who === 'sys' ? 'sys' : '');
    div.textContent = text;
    chat.log.appendChild(div);
    chat.log.scrollTop = chat.log.scrollHeight;
    if (increment) {
      chat.count += 1;
      chat.badge.textContent = String(chat.count);
      chat.badge.classList.remove('is-hidden');
    }
  }

  function onStageMessage(s) {
    if (!entered || s < 1 || chat.stageSaid[s]) return;
    chat.stageSaid[s] = true;
    const lines = {
      1: '您刚才看的那一段，停留得比其他人久。',
      2: '住户故事里的第三个人，是您吗？',
      3: '请不要关闭页面。',
      4: '走廊里不要回头。',
      5: '别关灯。'
    };
    if (lines[s]) {
      setTimeout(() => {
        chatSay(lines[s], 'agent', true);
        if (s >= 3) {
          chat.toggle.querySelector('.chat-label').textContent = s >= 4 ? '不要回头' : '它';
          chat.typing.textContent = '它正在输入…';
        }
      }, 1200 + s * 300);
    }
  }

  chat.toggle.addEventListener('click', () => {
    const open = chat.panel.classList.toggle('is-open');
    chat.panel.setAttribute('aria-hidden', String(!open));
    chat.badge.classList.add('is-hidden');
    if (open && stage >= 3 && !chat.stageSaid['opened' + stage]) {
      chat.stageSaid['opened' + stage] = true;
      const now = new Date();
      const hh = String(now.getHours()).padStart(2, '0');
      const mm = String(now.getMinutes()).padStart(2, '0');
      chatSay(`${hh}:${mm} 你进入了第 ${stage} 段`, 'sys');
      setTimeout(() => chatSay(`滚动深度 ${Math.round(scrollProgress() * 100)}%`, 'sys'), 500);
      setTimeout(() => chatSay('你停下来了。', 'sys'), 1100);
    }
  });
  $('#chat-close').addEventListener('click', () => {
    chat.panel.classList.remove('is-open');
    chat.panel.setAttribute('aria-hidden', 'true');
  });

  /* ------------------------------------------------------------
     counters
     ------------------------------------------------------------ */
  const counterEls = $$('.number strong');
  const animatedCounters = $$('[data-counter]');

  function setCreepyCounters() {
    creepyCounters = true;
    const values = ['1<span>+</span>', '0<span>%</span>', '∞', '1<span>起</span>'];
    counterEls.forEach((el, i) => { el.innerHTML = values[i]; });
  }

  function startCounters() {
    if (countersStarted || creepyCounters) return;
    countersStarted = true;
    animatedCounters.forEach(el => {
      const target = parseFloat(el.dataset.counter);
      const suffix = el.querySelector('span') ? el.querySelector('span').outerHTML : '';
      const decimals = target % 1 !== 0 ? 2 : 0;
      const t0 = performance.now();
      const dur = 1700;
      const step = (t) => {
        if (creepyCounters) return;
        const k = clamp((t - t0) / dur, 0, 1);
        const eased = 1 - Math.pow(1 - k, 3);
        const v = target * eased;
        el.innerHTML = v.toLocaleString('en-US', {
          minimumFractionDigits: decimals,
          maximumFractionDigits: decimals
        }) + suffix;
        if (k < 1 && !creepyCounters) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }

  /* ------------------------------------------------------------
     progressive layout markers
     ------------------------------------------------------------ */
  const markers = $$('[data-stage-marker]');

  function scrollProgress() {
    const max = document.documentElement.scrollHeight - innerHeight;
    return max > 0 ? clamp(scrollY / max, 0, 1) : 0;
  }

  function currentStage() {
    let s = 0;
    for (const m of markers) {
      const r = m.getBoundingClientRect();
      if (r.top <= innerHeight * 0.55) {
        s = Math.max(s, parseInt(m.dataset.stageMarker, 10) || 0);
      }
    }
    return s;
  }

  /* ------------------------------------------------------------
     header + progress + reveal
     ------------------------------------------------------------ */
  const header = $('#site-header');
  window.addEventListener('scroll', () => {
    header.classList.toggle('is-scrolled', scrollY > 30);
  }, { passive: true });

  const progressBar = $('#progress-bar');
  function updateProgress() {
    const p = scrollProgress();
    progressBar.style.width = (p * 100).toFixed(2) + '%';
    sound.setProgress(p);
  }

  /* ------------------------------------------------------------
     reveal observer
     ------------------------------------------------------------ */
  const revealTargets = $$('.section-head, .feature-card, .statement .eyebrow, .space, .quote, .number, .plan, .cta-inner, .footer-top');
  revealTargets.forEach(el => el.classList.add('reveal'));
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { threshold: 0.14, rootMargin: '0px 0px -8% 0px' });
    revealTargets.forEach(el => io.observe(el));
  } else {
    revealTargets.forEach(el => el.classList.add('in'));
  }

  /* ------------------------------------------------------------
     hall canvas
     ------------------------------------------------------------ */
  const hall = $('#hall');
  const canvas = $('#hall-canvas');
  const hctx = canvas.getContext('2d');
  let CW = 0, CH = 0, CDPR = 1;
  let lastHallDraw = 0;

  function resizeCanvas() {
    CDPR = Math.min(window.devicePixelRatio || 1, 2);
    CW = canvas.clientWidth || innerWidth;
    CH = canvas.clientHeight || innerHeight;
    canvas.width = Math.round(CW * CDPR);
    canvas.height = Math.round(CH * CDPR);
    hctx.setTransform(CDPR, 0, 0, CDPR, 0, 0);
  }
  window.addEventListener('resize', resizeCanvas);

  function drawHall(hp, t) {
    if (!CW) resizeCanvas();
    const camZ = Math.min(hp * 9.6, 9.6) + Math.max(0, hp - 0.94) * 26;
    const shake = hp > 0.88 ? (hp - 0.88) * 90 : 0;
    const sx = (Math.random() - 0.5) * shake;
    const sy = (Math.random() - 0.5) * shake * 0.6;
    const cx = CW / 2 + sx;
    const cy = CH * 0.51 + sy;
    const focal = CH * 1.02;
    const HALF_W = 1.28;
    const HEIGHT = 2.72;
    const CAM_Y = 1.55;

    const proj = (x, y, z) => {
      const dz = z - camZ;
      if (dz <= 0.06) return null;
      const s = focal / dz;
      return { x: cx + x * s, y: cy - (y - CAM_Y) * s, s, dz };
    };

    const quad = (a, b, c, d, fill) => {
      if (!a || !b || !c || !d) return;
      hctx.beginPath();
      hctx.moveTo(a.x, a.y);
      hctx.lineTo(b.x, b.y);
      hctx.lineTo(c.x, c.y);
      hctx.lineTo(d.x, d.y);
      hctx.closePath();
      hctx.fillStyle = fill;
      hctx.fill();
    };

    hctx.setTransform(CDPR, 0, 0, CDPR, 0, 0);
    hctx.fillStyle = '#020202';
    hctx.fillRect(0, 0, CW, CH);

    /* depth strips */
    const zNear = Math.max(camZ + 0.18, 0.18);
    const zFar = 13.4;
    const step = 0.55;
    for (let z = zNear; z < zFar; z += step) {
      const z2 = Math.min(z + step, zFar);
      const d = (z + z2) / 2 - camZ;
      const fade = clamp(1 - d / 15, 0, 1);
      const n = clamp(1 - d / 9, 0, 1);
      const flick = 0.86 + Math.sin(t * 9 + z * 3) * 0.05;
      const wallL = `rgb(${Math.round(40 * fade * flick)},${Math.round(32 * fade * flick)},${Math.round(26 * fade * flick)})`;
      const wallR = `rgb(${Math.round(26 * fade * flick)},${Math.round(13 * fade * flick)},${Math.round(11 * fade * flick)})`;
      const floor = `rgb(${Math.round(36 * fade)},${Math.round(28 * fade)},${Math.round(21 * fade)})`;
      const ceil = `rgb(${Math.round(18 * fade)},${Math.round(15 * fade)},${Math.round(12 * fade)})`;

      quad(proj(-HALF_W, 0, z), proj(-HALF_W, HEIGHT, z), proj(-HALF_W, HEIGHT, z2), proj(-HALF_W, 0, z2), wallL);
      quad(proj(HALF_W, 0, z), proj(HALF_W, HEIGHT, z), proj(HALF_W, HEIGHT, z2), proj(HALF_W, 0, z2), wallR);
      quad(proj(-HALF_W, 0, z), proj(HALF_W, 0, z), proj(HALF_W, 0, z2), proj(-HALF_W, 0, z2), floor);
      quad(proj(-HALF_W, HEIGHT, z), proj(HALF_W, HEIGHT, z), proj(HALF_W, HEIGHT, z2), proj(-HALF_W, HEIGHT, z2), ceil);

      if (n > 0.02) {
        hctx.strokeStyle = `rgba(110,96,78,${n * 0.05})`;
        hctx.lineWidth = 1;
        const a = proj(-HALF_W, 0, z), b = proj(-HALF_W, HEIGHT, z);
        if (a && b) { hctx.beginPath(); hctx.moveTo(a.x, a.y); hctx.lineTo(b.x, b.y); hctx.stroke(); }
      }
    }

    /* far end */
    const far = [
      proj(-HALF_W, 0, zFar), proj(HALF_W, 0, zFar),
      proj(HALF_W, HEIGHT, zFar), proj(-HALF_W, HEIGHT, zFar)
    ];
    if (far[0] && far[2]) {
      quad(far[0], far[1], far[2], far[3], '#070605');
      const doorL = proj(-0.38, 0, zFar), doorR = proj(0.38, 0, zFar);
      const doorT = proj(0.38, 1.9, zFar);
      if (doorL && doorR && doorT) {
        hctx.fillStyle = '#0a0807';
        hctx.fillRect(doorL.x, doorT.y, doorR.x - doorL.x, doorR.y - doorT.y);
        hctx.strokeStyle = 'rgba(120,100,76,.16)';
        hctx.lineWidth = 2;
        hctx.strokeRect(doorL.x, doorT.y, doorR.x - doorL.x, doorR.y - doorT.y);
        hctx.fillStyle = 'rgba(150,28,20,.5)';
        hctx.fillRect((doorL.x + doorR.x) / 2 - 4, doorT.y + 8, 8, 3);
      }
    }

    /* doors on the walls */
    [2.1, 4.6, 7.1, 9.6].forEach((z, i) => {
      const side = i % 2 ? -1 : 1;
      const x = side * HALF_W;
      const a = proj(x, 0, z - 0.44), b = proj(x, 2.05, z - 0.44);
      const c = proj(x, 2.05, z + 0.44), d = proj(x, 0, z + 0.44);
      if (a && b && c && d) {
        hctx.beginPath();
        hctx.moveTo(a.x, a.y); hctx.lineTo(b.x, b.y); hctx.lineTo(c.x, c.y); hctx.lineTo(d.x, d.y);
        hctx.closePath();
        hctx.fillStyle = 'rgba(4,4,4,.85)';
        hctx.fill();
        hctx.strokeStyle = 'rgba(100,84,62,.12)';
        hctx.lineWidth = 1;
        hctx.stroke();
      }
    });

    /* ceiling lights */
    const lights = [1.0, 3.4, 5.8, 8.2, 10.6, 12.8];
    lights.forEach((z, i) => {
      const p = proj(0, HEIGHT - 0.04, z);
      if (!p) return;
      let on = 0.55;
      if (hp > 0.45) {
        const f = Math.sin(t * (5 + i) + i * 9.7);
        on = f > 0.1 ? 0.7 : 0.08;
      }
      if (hp > 0.72 && i % 2 === 0) on *= 0.2;
      if (hp > 0.84) on *= Math.max(0, 0.35 - (hp - 0.84) * 3);
      if (on <= 0.02) return;
      const r = Math.max(8, Math.min(120, p.s * 0.34));
      const g = hctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
      g.addColorStop(0, `rgba(236,210,164,${0.5 * on})`);
      g.addColorStop(0.35, `rgba(180,140,92,${0.18 * on})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      hctx.fillStyle = g;
      hctx.beginPath();
      hctx.arc(p.x, p.y, r, 0, Math.PI * 2);
      hctx.fill();
      const barW = Math.max(6, p.s * 0.16);
      hctx.fillStyle = `rgba(255,238,194,${0.75 * on})`;
      hctx.fillRect(p.x - barW / 2, p.y - 2, barW, 3);
      /* floor reflection */
      const fp = proj(0, 0, z);
      if (fp) {
        const fg = hctx.createRadialGradient(fp.x, fp.y, 0, fp.x, fp.y, r * 1.4);
        fg.addColorStop(0, `rgba(180,140,90,${0.1 * on})`);
        fg.addColorStop(1, 'rgba(0,0,0,0)');
        hctx.fillStyle = fg;
        hctx.beginPath();
        hctx.ellipse(fp.x, fp.y, r * 1.4, r * 0.28, 0, 0, Math.PI * 2);
        hctx.fill();
      }
    });

    /* the figure — tall, wrong, and getting closer */
    const fz = 11.9;
    const dz = fz - camZ;
    if (dz > 0.3) {
      const s = focal / dz;
      const P = (x, y) => proj(x, y, fz);
      const head = P(-0.01, 1.8);
      const neckL = P(-0.055, 1.6), neckR = P(0.055, 1.6);
      const shL = P(-0.26, 1.5), shR = P(0.24, 1.46);
      const hipL = P(-0.17, 0.86), hipR = P(0.17, 0.86);
      const kneeL = P(-0.17, 0.46), kneeR = P(0.16, 0.46);
      const footL = P(-0.18, 0.02), footR = P(0.15, 0.02);
      const elbowL = P(-0.32, 1.08), elbowR = P(0.31, 1.08);
      const handL = P(-0.34, 0.62), handR = P(0.33, 0.74);
      let alpha = 0.3;
      if (hp > 0.45) alpha = 0.62;
      if (hp > 0.68) alpha = 1;

      hctx.save();
      hctx.globalAlpha = alpha;
      hctx.fillStyle = '#000';
      hctx.strokeStyle = '#000';
      hctx.lineCap = 'round';
      hctx.lineJoin = 'round';

      /* legs */
      if (hipL && footL) {
        hctx.lineWidth = Math.max(3, 0.095 * s);
        hctx.beginPath(); hctx.moveTo(hipL.x, hipL.y); hctx.lineTo(kneeL.x, kneeL.y); hctx.lineTo(footL.x, footL.y); hctx.stroke();
        hctx.beginPath(); hctx.moveTo(hipR.x, hipR.y); hctx.lineTo(kneeR.x, kneeR.y); hctx.lineTo(footR.x, footR.y); hctx.stroke();
        hctx.lineWidth = Math.max(3, 0.06 * s);
        hctx.beginPath(); hctx.moveTo(footL.x, footL.y); hctx.lineTo(footL.x - 0.055 * s, footL.y); hctx.stroke();
        hctx.beginPath(); hctx.moveTo(footR.x, footR.y); hctx.lineTo(footR.x + 0.055 * s, footR.y); hctx.stroke();
      }

      /* coat / torso */
      if (shL && shR && hipL && hipR && neckL && neckR) {
        hctx.beginPath();
        hctx.moveTo(neckL.x, neckL.y);
        hctx.quadraticCurveTo(neckL.x - 0.08 * s, shL.y, shL.x, shL.y);
        hctx.quadraticCurveTo(shL.x - 0.02 * s, (shL.y + hipL.y) / 2, hipL.x, hipL.y);
        hctx.lineTo(hipR.x, hipR.y);
        hctx.quadraticCurveTo(shR.x + 0.02 * s, (shR.y + hipR.y) / 2, shR.x, shR.y);
        hctx.quadraticCurveTo(neckR.x + 0.08 * s, shR.y, neckR.x, neckR.y);
        hctx.closePath();
        hctx.fill();
        hctx.beginPath();
        hctx.moveTo(neckL.x - 0.015 * s, neckL.y);
        hctx.lineTo(neckR.x + 0.015 * s, neckR.y);
        hctx.lineTo(neckR.x + 0.025 * s, shL.y);
        hctx.lineTo(neckL.x - 0.025 * s, shL.y);
        hctx.closePath();
        hctx.fill();
      }

      /* arms */
      if (handL && handR && shL && shR && elbowL && elbowR) {
        hctx.lineWidth = Math.max(3, 0.075 * s);
        hctx.beginPath(); hctx.moveTo(shL.x, shL.y); hctx.quadraticCurveTo(elbowL.x, elbowL.y, handL.x, handL.y); hctx.stroke();
        hctx.beginPath(); hctx.moveTo(shR.x, shR.y); hctx.quadraticCurveTo(elbowR.x, elbowR.y, handR.x, handR.y); hctx.stroke();
        hctx.beginPath(); hctx.arc(handL.x, handL.y, Math.max(3, 0.035 * s), 0, Math.PI * 2); hctx.fill();
        hctx.beginPath(); hctx.arc(handR.x, handR.y, Math.max(3, 0.035 * s), 0, Math.PI * 2); hctx.fill();
      }

      /* head */
      if (head) {
        hctx.beginPath();
        hctx.ellipse(head.x, head.y, Math.max(4, 0.095 * s), Math.max(5, 0.125 * s), -0.08, 0, Math.PI * 2);
        hctx.fill();
      }

      /* face, only when it is close enough */
      if (dz < 2.5 && head) {
        hctx.fillStyle = 'rgba(178,162,143,.92)';
        hctx.beginPath();
        hctx.ellipse(head.x, head.y + 0.008 * s, 0.072 * s, 0.1 * s, -0.05, 0, Math.PI * 2);
        hctx.fill();
        hctx.fillStyle = '#050303';
        const eyeR = Math.max(1.5, 0.015 * s);
        hctx.beginPath(); hctx.ellipse(head.x - 0.03 * s, head.y - 0.004 * s, eyeR, eyeR * 1.7, 0, 0, Math.PI * 2); hctx.fill();
        hctx.beginPath(); hctx.ellipse(head.x + 0.028 * s, head.y - 0.004 * s, eyeR, eyeR * 1.7, 0, 0, Math.PI * 2); hctx.fill();
        hctx.beginPath(); hctx.ellipse(head.x - 0.001 * s, head.y + 0.055 * s, 0.014 * s, 0.04 * s, 0, 0, Math.PI * 2); hctx.fill();
      }
      hctx.restore();
    }
    /* fog + grade */
    const fog = hctx.createLinearGradient(0, 0, 0, CH);
    fog.addColorStop(0, 'rgba(0,0,0,.58)');
    fog.addColorStop(0.38, 'rgba(0,0,0,.04)');
    fog.addColorStop(0.78, 'rgba(0,0,0,.08)');
    fog.addColorStop(1, 'rgba(0,0,0,.72)');
    hctx.fillStyle = fog;
    hctx.fillRect(0, 0, CW, CH);

    if (hp > 0.72) {
      hctx.fillStyle = `rgba(20,0,0,${(hp - 0.72) * 0.18})`;
      hctx.fillRect(0, 0, CW, CH);
    }
  }

  const hallCopy = $('#hall-copy');
  const hallLines = $$('.hall-line');
  const hallDepth = $('#hall-depth');
  const hallHint = $('#hall-hint');
  let lastHallLine = -1;

  function updateHall(t) {
    const r = hall.getBoundingClientRect();
    if (r.bottom < -100 || r.top > innerHeight + 100) return;
    const span = hall.offsetHeight - innerHeight;
    const hp = clamp(-r.top / (span || 1), 0, 1);

    if (hp >= 0.96 && !scareDone) triggerScare();
    if (hp > 0.84) body.classList.add('hall-deep');
    else body.classList.remove('hall-deep');
    if (hp > 0.04) hallHint.style.opacity = '0';
    body.classList.toggle('hall-active', hp > 0.01);

    let idx = 0;
    hallLines.forEach((line, i) => {
      if (hp >= parseFloat(line.dataset.at)) idx = i;
    });
    if (idx !== lastHallLine) {
      lastHallLine = idx;
      hallLines.forEach((l, i) => l.classList.toggle('is-on', i === idx));
    }
    hallDepth.textContent = `CAM 01 · ${(Math.min(hp * 9.6, 9.6)).toFixed(1).padStart(4, '0')} m`;

    if (t - lastHallDraw > 28) {
      lastHallDraw = t;
      drawHall(hp, t / 1000);
    }
  }

  /* ------------------------------------------------------------
     scare
     ------------------------------------------------------------ */
  const scareOverlay = $('#scare');

  function triggerScare() {
    if (scareDone) return;
    scareDone = true;
    body.classList.add('is-scared');
    scareOverlay.classList.add('is-on');
    sound.sting();
    try { navigator.vibrate && navigator.vibrate([30, 40, 80]); } catch (e) {}
    chatSay('它看到你了。', 'agent', true);
    setTimeout(() => {
      if (params.get('scarehold') === '1') return;
      scareOverlay.classList.remove('is-on');
      body.classList.remove('is-scared');
      body.classList.add('post-scare');
      sound.breath();
    }, 380);
    setTimeout(() => {
      chatSay('别关灯。', 'agent', true);
    }, 4000);
  }

  /* ------------------------------------------------------------
     aftermath
     ------------------------------------------------------------ */
  const aftermath = $('#aftermath');
  const aftermathLines = $$('.aftermath-lines p');
  const finalRoom = $('#final-room');
  let finalVisible = false;

  function updateAftermath() {
    const r = aftermath.getBoundingClientRect();
    if (r.bottom < 0 || r.top > innerHeight) return;
    const span = aftermath.offsetHeight - innerHeight;
    const ap = clamp(-r.top / (span || 1), 0, 1);
    aftermathLines.forEach(p => {
      p.classList.toggle('is-on', ap >= parseFloat(p.dataset.at));
    });
    const showFinal = ap >= 0.7;
    if (showFinal !== finalVisible) {
      finalVisible = showFinal;
      body.classList.toggle('final-visible', showFinal);
    }
  }

  const installTime = $('#install-time');
  {
    const now = new Date();
    installTime.textContent = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  }

  const fakeClose = $('#fake-close');
  fakeClose.addEventListener('click', () => {
    body.classList.add('final-locked');
    document.title = '它记得你';
    sound.whisper();
    sound.breath();
    setTimeout(() => {
      const eye = document.createElement('div');
      eye.className = 'fake-eye';
      eye.innerHTML = '<span></span>';
      document.body.appendChild(eye);
      const move = (e) => {
        eye.style.left = (e.clientX - 26) + 'px';
        eye.style.top = (e.clientY - 26) + 'px';
      };
      window.addEventListener('pointermove', move);
      eye.style.left = (innerWidth / 2 - 26) + 'px';
      eye.style.top = (innerHeight / 2 - 26) + 'px';
    }, 1800);
  });

  $('#restart').addEventListener('click', () => {
    sound.stopBreath();
    location.href = location.pathname;
  });

  const eyeStyle = document.createElement('style');
  eyeStyle.textContent = `
    .fake-eye{position:fixed;width:52px;height:52px;z-index:4000;pointer-events:none;border-radius:50%;
      background:radial-gradient(circle at 50% 45%,#0a0807 0 48%,#2a0503 62%,#000 100%);
      box-shadow:0 0 30px rgba(160,30,20,.35);transition:left .14s linear,top .14s linear}
    .fake-eye span{position:absolute;left:50%;top:50%;width:17px;height:19px;transform:translate(-50%,-50%);
      border-radius:50%;background:radial-gradient(circle,#000 0 42%,#6d0e08 50%,#c02a1e 66%,#260402 100%);
      box-shadow:0 0 14px rgba(190,40,25,.55)}
  `;
  document.head.appendChild(eyeStyle);

  /* ------------------------------------------------------------
     cursor watcher
     ------------------------------------------------------------ */
  const watcher = $('#cursor-watcher');
  window.addEventListener('pointermove', (e) => {
    watcher.classList.add('is-active');
    watch.tx = e.clientX;
    watch.ty = e.clientY;
  }, { passive: true });

  function tickWatcher() {
    watch.x += (watch.tx - watch.x) * 0.1;
    watch.y += (watch.ty - watch.y) * 0.1;
    watcher.style.left = watch.x + 'px';
    watcher.style.top = watch.y + 'px';
  }

  /* ------------------------------------------------------------
     glitch events
     ------------------------------------------------------------ */
  function randomGlitch() {
    if (stage < 2 || reduced) return;
    const targets = $$('.m, .quote blockquote, .hall-line.is-on');
    if (!targets.length) return;
    const el = targets[Math.floor(Math.random() * targets.length)];
    el.classList.add('glitch');
    setTimeout(() => el.classList.remove('glitch'), 380);
    if (stage >= 3 && Math.random() > 0.6) {
      const r = document.documentElement;
      r.style.filter = 'invert(1) hue-rotate(180deg)';
      setTimeout(() => { r.style.filter = ''; }, 70);
    }
  }
  setInterval(randomGlitch, reduced ? 12000 : 4200);

  /* ------------------------------------------------------------
     debug / preview hooks (used for screenshots)
     ------------------------------------------------------------ */
  const debugSkipGate = params.get('skipgate') === '1';
  const debugStage = params.has('stage') ? parseInt(params.get('stage'), 10) : -1;
  const debugHp = params.has('hp') ? parseFloat(params.get('hp')) : -1;
  const debugAp = params.has('ap') ? parseFloat(params.get('ap')) : -1;

  if (params.get('debug') === '1') {
    const d = document.createElement('div');
    d.style.cssText = 'position:fixed;left:12px;top:76px;z-index:99999;background:#000;color:#0f0;font:12px monospace;padding:8px 10px;white-space:pre';
    document.body.appendChild(d);
    setInterval(() => {
      d.textContent = 'y=' + Math.round(scrollY) + ' docH=' + document.documentElement.scrollHeight + ' vh=' + innerHeight + ' stage=' + stage + ' target=' + (window.__dbgTarget || '-');
    }, 250);
  }

  if (debugSkipGate) {
    gate.remove();
    body.classList.remove('no-scroll');
    entered = true;
  }

  window.addEventListener('load', () => {
    setTimeout(() => {
      document.documentElement.style.scrollBehavior = 'auto';
      if (debugStage === 0) scrollTo(0, 0);
      else if (debugStage > 0) {
        const m = document.querySelector(`[data-stage-marker="${debugStage}"]`);
        if (m) { window.__dbgTarget = Math.round(m.getBoundingClientRect().top + scrollY - 70); scrollTo(0, window.__dbgTarget); }
      }
      if (debugHp >= 0) {
        const h = document.getElementById('hall');
        scrollTo(0, h.offsetTop + debugHp * (h.offsetHeight - innerHeight));
      }
      if (debugAp >= 0) {
        const a = document.getElementById('aftermath');
        scrollTo(0, a.offsetTop + debugAp * (a.offsetHeight - innerHeight));
      }
      if (params.get('scare') === '1') setTimeout(triggerScare, 700);
    }, 350);
  });

  /* ------------------------------------------------------------
     main loop
     ------------------------------------------------------------ */
  let lastStage = -1;
  function loop(t) {
    updateProgress();
    tickWatcher();

    const s = currentStage();
    if (s !== lastStage) {
      lastStage = s;
      applyStage(s);
    }

    updateHall(t);
    updateAftermath();

    requestAnimationFrame(loop);
  }

  resizeCanvas();
  applyStage(0, true);
  requestAnimationFrame(loop);

  /* start counters when numbers enters view */
  const numbers = $('.numbers');
  if ('IntersectionObserver' in window && numbers) {
    const nio = new IntersectionObserver((entries) => {
      entries.forEach(en => {
        if (en.isIntersecting) {
          startCounters();
          nio.disconnect();
        }
      });
    }, { threshold: 0.25 });
    nio.observe(numbers);
  } else {
    startCounters();
  }

  if (debugSkipGate) {
    // let the stage markers settle after the forced scroll
    setTimeout(() => { lastStage = -1; }, 600);
  }

  // keep the tab title honest when you come back
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && stage >= 3) {
      document.title = stageTitles[stage];
    }
  });

  // pause audio when the page is hidden
  document.addEventListener('visibilitychange', () => {
    if (!sound.ctx) return;
    if (document.hidden) sound.ctx.suspend && sound.ctx.suspend();
    else sound.ctx.resume && sound.ctx.resume();
  });

})();