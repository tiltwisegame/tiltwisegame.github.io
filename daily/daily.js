/*
 * Tiltwise web daily: today's three Daily Puzzles, the same boards as the app (days/YYYY-MM.js is exported from the
 * app's generator by scripts/export_dailies.sh). Rules come only from engine.js, the verified port of GameCore that the
 * playable ad uses. Drawing follows Rendering/TextureFactory.swift and BoardScene.swift; colors come from App/Theme.swift.
 *
 * No network requests besides this site's own files, no cookies, no analytics. The streak lives in localStorage only.
 */
(function () {
  'use strict';
  var TC = window.TiltCore, TD = window.TiltDaily;
  var $ = function (id) { return document.getElementById(id); };
  var KEY = 'tiltwise.daily.v1';
  var REDUCED = !!(window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);
  var IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var TOUCH = !!(window.matchMedia && matchMedia('(pointer: coarse)').matches);

  // ---------------------------------------------------------------- colors (App/Theme.swift)

  function rgb(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function lighter(c, t) { return mix(c, [1, 1, 1], t); }
  function darker(c, t) { return mix(c, [0, 0, 0], t); }
  function css(c, a) {
    return 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + (a == null ? 1 : a) + ')';
  }
  function lum(c) { return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; }

  var MARBLES = [0xE5652A, 0x56B4E9, 0xF0D83A, 0x1FA37A, 0xD17FB0, 0x2F6FC0].map(rgb);   // Palette.marbles (Okabe–Ito)
  var PORTALS = [0x9B6CFF, 0x2EC4B6, 0xFF9F1C, 0xFF5D8F].map(rgb);                        // TextureFactory.portalColors
  var CHANNELS = [0xF2B01E, 0x9B7BFF, 0x21C7B7, 0xFF6FB5].map(rgb);                       // TextureFactory.channelColors
  var WORLD_NAMES = ['Meadow', 'Beach', 'Candy', 'Desert', 'Arctic', 'Neon City', 'Deep Sea', 'Clockwork', 'Space', 'Crystal Palace'];
  function theme(skyTop, skyBottom, tray, floor, floorAlt, wall, accent, ink, dark, confetti) {
    return { skyTop: rgb(skyTop), skyBottom: rgb(skyBottom), tray: rgb(tray), floor: rgb(floor), floorAlt: rgb(floorAlt),
             wall: rgb(wall), accent: rgb(accent), ink: rgb(ink), dark: dark, confetti: confetti.map(rgb) };
  }
  // WorldTheme.all, in World order. A daily board's look is its `world` ((day number + tier) % 10), as in the app.
  var THEMES = [
    theme(0xBFE6C2, 0xF4EBC8, 0x8A5A34, 0xE9D3A8, 0xE2C996, 0x6E8B3D, 0x3E7D3A, 0x2F3B22, false, [0xF4C542, 0x7CC36A, 0xE86D5A, 0xFFFFFF]),
    theme(0x8FD8EC, 0xF7E3B5, 0xD8B47A, 0xF6E6C4, 0xF0DBB0, 0x3AA6B9, 0x1C7F95, 0x21485A, false, [0x3AC0D6, 0xFFD166, 0xFF8C69, 0xFFFFFF]),
    theme(0xFFC7DD, 0xFFF0C9, 0xE9739C, 0xFFF4F8, 0xFFE6EF, 0x9B7BE0, 0xD9437A, 0x5B2847, false, [0xFF6FA5, 0x9B7BE0, 0x6CD4C4, 0xFFE36E]),
    theme(0xF6C68A, 0xFBE8C8, 0x9C5B35, 0xE8C48E, 0xDFB77E, 0xB5653B, 0x8E3F1F, 0x4A2716, false, [0xE08A3C, 0xF3D27A, 0x6E9E86, 0xFFFFFF]),
    theme(0xBFE3F7, 0xF4FAFF, 0x6E9FC2, 0xEEF7FD, 0xE1EFF9, 0x9CCDEB, 0x2F7DB3, 0x1D3F59, false, [0xFFFFFF, 0x9CD7F5, 0xC9B8F2, 0x6FB3E0]),
    theme(0x1A1340, 0x2E1450, 0x120E2A, 0x241C4A, 0x2A2154, 0x3FE0D0, 0xFF4FD8, 0xF3EFFF, true, [0xFF4FD8, 0x3FE0D0, 0xFFE14F, 0x8C7BFF]),
    theme(0x0D4F6B, 0x062A3D, 0x0A3347, 0x1B6E86, 0x186479, 0xE07A6A, 0x7FE3D8, 0xE6FBFF, true, [0x7FE3D8, 0xF7F3E8, 0xE07A6A, 0xA8D8FF]),
    theme(0x3B2A1E, 0x5A3E26, 0x2E2016, 0xC9A46A, 0xBF9A5F, 0x8C6A3E, 0xE8B64C, 0xFBEFD9, true, [0xE8B64C, 0xC0763A, 0xF5E3B8, 0x9C9C9C]),
    theme(0x0B0A24, 0x241447, 0x181436, 0x2B2560, 0x302A69, 0x6A5AC8, 0xFFD36E, 0xECE9FF, true, [0xFFD36E, 0x9C8CFF, 0x6EE7FF, 0xFFFFFF]),
    theme(0xE7DDFB, 0xFDF7FF, 0x8E7CC3, 0xF7F2FF, 0xEFE7FD, 0xB9A6F0, 0x7A5FD1, 0x3A2C66, false, [0xB9A6F0, 0x8FE3F2, 0xF6B8E1, 0xFFFFFF])
  ];
  function onAccent(th) { return lum(th.accent) > 0.6 ? rgb(0x1E1A14) : [1, 1, 1]; }   // WorldTheme.onAccent

  var STAR = '<svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 2.6l2.9 6 6.5.8-4.8 4.5 1.2 6.5L12 17.2l-5.8 3.2 1.2-6.5L2.6 9.4l6.5-.8z"/></svg>';
  var CHECK = '<path d="M6.5 12.5l3.6 3.6 7.4-8"/>';

  // ---------------------------------------------------------------- save (localStorage only; every access guarded)

  function loadSave() {
    var raw = null;
    try { raw = JSON.parse(window.localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    return TD.normalize(raw);
  }
  function persist() {
    try { window.localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* private mode or storage off: play on */ }
  }

  var params;
  try { params = new URLSearchParams(location.search); } catch (e) { params = { get: function () { return null; } }; }
  var DAY = TD.localDay();
  var NUMBER = TD.dayNumber(DAY) + 1;
  var CT = TD.campaign(params.get('ref'));
  var save = TD.prune(loadSave(), DAY, 60);
  var rec = TD.record(save, DAY);

  // ---------------------------------------------------------------- sound (Audio/SoundSynth.swift `plop`)

  var audio = null, plopBuffer = null;
  function unlockAudio() {
    if (save.muted) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      if (!audio) {
        audio = new AC();
        var rate = audio.sampleRate, n = Math.floor(0.28 * rate), data = new Float32Array(n), peak = 0, i;
        for (i = 0; i < n; i++) {
          var t = i / rate;
          var f = 180 + 520 * Math.exp(-t * 28);
          var body = Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 16);
          var bf = 700 + 1400 * Math.min(1, t * 22);
          var bubble = t < 0.05 ? Math.sin(2 * Math.PI * bf * t) * (1 - t / 0.05) * 0.5 : 0;
          data[i] = body * 0.8 + bubble;
          peak = Math.max(peak, Math.abs(data[i]));
        }
        var k = 0.8 / peak, fade = Math.min(n >> 1, Math.floor(0.002 * rate));
        for (i = 0; i < n; i++) data[i] *= k;
        for (i = 0; i < fade; i++) { data[i] *= i / fade; data[n - 1 - i] *= i / fade; }
        plopBuffer = audio.createBuffer(1, n, rate);
        plopBuffer.getChannelData(0).set(data);
        var silent = audio.createBufferSource();
        silent.buffer = audio.createBuffer(1, 1, rate);
        silent.connect(audio.destination);
        silent.start(0);
      }
      if (audio.state === 'suspended') audio.resume();
    } catch (e) { audio = null; }
  }
  function plop(order) {
    if (save.muted || !audio || !plopBuffer || document.hidden) return;
    try {
      var src = audio.createBufferSource(), gain = audio.createGain();
      src.buffer = plopBuffer;
      src.playbackRate.value = (1 + 0.09 * order) * (1 + (Math.random() - 0.5) * 0.08);
      gain.gain.value = 0.55;
      src.connect(gain); gain.connect(audio.destination);
      src.start();
    } catch (e) { /* sound is optional */ }
  }
  document.addEventListener('visibilitychange', function () {
    if (!audio) return;
    try { if (document.hidden) audio.suspend(); else audio.resume(); } catch (e) { /* ignore */ }
  });

  // ---------------------------------------------------------------- canvas helpers

  var canvas = $('c'), g = canvas.getContext('2d');
  var W = 0, H = 0, dpr = 1;
  var lay = { cell: 40, ox: 0, oy: 0, bw: 0, bh: 0 };
  var boardLayer = null, sprites = {};

  function offscreen(wCss, hCss) {
    var cv = document.createElement('canvas');
    cv.width = Math.max(1, Math.ceil(wCss * dpr)); cv.height = Math.max(1, Math.ceil(hCss * dpr));
    var x = cv.getContext('2d');
    x.scale(dpr, dpr);
    return { canvas: cv, ctx: x, w: wCss, h: hCss };
  }
  function sprite(key, wCss, hCss, draw) {
    if (sprites[key]) return sprites[key];
    var o = offscreen(wCss, hCss);
    draw(o.ctx, wCss, hCss);
    sprites[key] = o.canvas;
    return o.canvas;
  }
  function rrect(x, px, py, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    x.moveTo(px + r, py);
    x.arcTo(px + w, py, px + w, py + h, r);
    x.arcTo(px + w, py + h, px, py + h, r);
    x.arcTo(px, py + h, px, py, r);
    x.arcTo(px, py, px + w, py, r);
    x.closePath();
  }
  function linear(x, x0, y0, x1, y1, stops) {
    var gr = x.createLinearGradient(x0, y0, x1, y1);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    return gr;
  }
  function radial(x, cx, cy, r, stops) {
    var gr = x.createRadialGradient(cx, cy, 0, cx, cy, r);
    stops.forEach(function (s) { gr.addColorStop(s[0], s[1]); });
    return gr;
  }

  // ---------------------------------------------------------------- tiles (TextureFactory)

  // Palette.glyphs ● ▲ ■ ◆ ★ ⬢ as paths, so they look the same everywhere.
  function glyphPath(x, kind, cx, cy, r) {
    x.beginPath();
    var i, a;
    switch (kind % 6) {
      case 0: x.arc(cx, cy, r * 0.8, 0, Math.PI * 2); break;
      case 1: x.moveTo(cx, cy - r); x.lineTo(cx + r * 0.95, cy + r * 0.7); x.lineTo(cx - r * 0.95, cy + r * 0.7); x.closePath(); break;
      case 2: x.rect(cx - r * 0.72, cy - r * 0.72, r * 1.44, r * 1.44); break;
      case 3: x.moveTo(cx, cy - r); x.lineTo(cx + r * 0.8, cy); x.lineTo(cx, cy + r); x.lineTo(cx - r * 0.8, cy); x.closePath(); break;
      case 4:
        for (i = 0; i < 10; i++) {
          a = -Math.PI / 2 + i * Math.PI / 5;
          var rr = i % 2 ? r * 0.45 : r * 1.05;
          if (i) x.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr); else x.moveTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
        }
        x.closePath(); break;
      default:
        for (i = 0; i < 6; i++) {
          a = Math.PI / 6 + i * Math.PI / 3;
          if (i) x.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); else x.moveTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
        }
        x.closePath();
    }
  }

  // hole ("classic"): dark recess, colored rim, rim highlight.
  function drawHole(x, px, py, s, color) {
    var cx = px + s / 2, cy = py + s / 2, ins = s * 0.06, rad = s / 2 - ins;
    x.save();
    x.beginPath(); x.arc(cx, cy, rad, 0, Math.PI * 2); x.clip();
    var gr = x.createRadialGradient(cx, cy + s * 0.08, 0, cx, cy + s * 0.08, s * 0.5);
    gr.addColorStop(0, '#05060A'); gr.addColorStop(0.7, '#1A1C24'); gr.addColorStop(1, css(darker(color, 0.55)));
    x.fillStyle = gr; x.fillRect(px, py, s, s);
    gr = x.createRadialGradient(cx, py + s * 0.1, 0, cx, py + s * 0.1, s * 0.45);
    gr.addColorStop(0, 'rgba(0,0,0,0.6)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = gr; x.fillRect(px, py, s, s);
    x.restore();
    var rimW = s * 0.09;
    x.strokeStyle = css(color); x.lineWidth = rimW;
    x.beginPath(); x.arc(cx, cy, rad - rimW / 2, 0, Math.PI * 2); x.stroke();
    x.strokeStyle = css(lighter(color, 0.45), 0.8); x.lineWidth = rimW * 0.35; x.lineCap = 'round';
    x.beginPath(); x.arc(cx, cy, rad - rimW * 0.6, Math.PI * 1.05, Math.PI * 1.6, false); x.stroke();
  }

  function drawPit(x, px, py, s, th) {
    var i = s * 0.05, w = s - 2 * i;
    x.save();
    x.beginPath(); rrect(x, px + i, py + i, w, w, s * 0.22); x.clip();
    x.fillStyle = linear(x, 0, py + i, 0, py + i + w, [[0, css(darker(th.floor, 0.55))], [0.35, '#0B0B10'], [1, '#000']]);
    x.fillRect(px, py, s, s);
    x.restore();
    x.save();
    x.strokeStyle = 'rgba(242,163,58,0.9)'; x.lineWidth = s * 0.05; x.setLineDash([s * 0.1, s * 0.08]);
    x.beginPath(); rrect(x, px + i + s * 0.02, py + i + s * 0.02, w - s * 0.04, w - s * 0.04, s * 0.2); x.stroke();
    x.restore();
  }

  function drawCrack(x, px, py, s, th) {
    x.save();
    x.strokeStyle = css(darker(th.floor, 0.5)); x.lineWidth = s * 0.035; x.lineCap = 'round'; x.lineJoin = 'round';
    [[[0.1, 0.2], [0.35, 0.4], [0.5, 0.35], [0.62, 0.6], [0.9, 0.72]], [[0.35, 0.4], [0.3, 0.7], [0.4, 0.9]], [[0.62, 0.6], [0.82, 0.3]]]
      .forEach(function (line) {
        x.beginPath();
        line.forEach(function (p, k) { if (k) x.lineTo(px + p[0] * s, py + p[1] * s); else x.moveTo(px + p[0] * s, py + p[1] * s); });
        x.stroke();
      });
    x.restore();
  }

  var GOO = rgb(0x8FD14F);
  function drawSticky(x, cx, cy, s) {
    s *= 0.95;
    x.save();
    x.beginPath();
    for (var k = 0; k <= 16; k++) {
      var a = k / 16 * Math.PI * 2, rad = s * (0.38 + 0.05 * Math.sin(a * 3) + 0.03 * Math.cos(a * 5));
      if (k) x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); else x.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    x.closePath();
    x.fillStyle = radial(x, cx - s * 0.1, cy - s * 0.12, s * 0.5, [[0, css(lighter(GOO, 0.35))], [0.6, css(GOO)], [1, css(darker(GOO, 0.3))]]);
    x.fill();
    x.fillStyle = 'rgba(255,255,255,0.55)';
    x.beginPath(); x.ellipse(cx - s * 0.14, cy - s * 0.18, s * 0.06, s * 0.04, 0, 0, Math.PI * 2); x.fill();
    x.beginPath(); x.ellipse(cx + s * 0.15, cy + s * 0.11, s * 0.03, s * 0.03, 0, 0, Math.PI * 2); x.fill();
    x.restore();
  }

  // stickyCollar: goo lapping over whatever rests on a pad (drawn over the piece, with a window for the marble).
  function collarSprite(s) {
    return sprite('collar' + s, s, s, function (x) {
      var c = s / 2;
      x.beginPath();
      for (var k = 0; k <= 24; k++) {
        var a = k / 24 * Math.PI * 2, rad = s * (0.445 + 0.016 * Math.sin(a * 5 + 0.6) + 0.01 * Math.cos(a * 7));
        if (k) x.lineTo(c + Math.cos(a) * rad, c + s * 0.025 + Math.sin(a) * rad); else x.moveTo(c + Math.cos(a) * rad, c + s * 0.025 + Math.sin(a) * rad);
      }
      x.closePath();
      x.moveTo(c + s * 0.36, c - s * 0.05);
      x.arc(c, c - s * 0.05, s * 0.36, 0, Math.PI * 2, true);
      x.fillStyle = radial(x, c - s * 0.12, c - s * 0.15, s * 0.6, [[0, css(lighter(GOO, 0.35))], [0.65, css(GOO)], [1, css(darker(GOO, 0.3))]]);
      x.fill('evenodd');
      x.strokeStyle = css(darker(GOO, 0.45), 0.7); x.lineWidth = s * 0.018; x.stroke();
      [[-0.13, 0.27, 0.075, 0.12], [0.14, 0.25, 0.06, 0.09], [0, 0.3, 0.05, 0.07]].forEach(function (d) {
        x.beginPath(); x.ellipse(c + s * d[0], c + s * d[1], s * d[2] / 2, s * d[3] / 2, 0, 0, Math.PI * 2);
        x.fillStyle = css(GOO); x.fill();
        x.strokeStyle = css(darker(GOO, 0.45), 0.6); x.lineWidth = s * 0.012; x.stroke();
      });
      x.fillStyle = 'rgba(255,255,255,0.6)';
      x.beginPath(); x.ellipse(c - s * 0.285, c + s * 0.245, s * 0.045, s * 0.025, 0, 0, Math.PI * 2); x.fill();
    });
  }

  function drawArrow(x, cx, cy, s, color, dir) {
    x.save();
    x.translate(cx, cy); x.rotate(dir * Math.PI / 2); x.scale(0.92, 0.92);
    x.beginPath(); rrect(x, -s / 2 + s * 0.08, -s / 2 + s * 0.08, s * 0.84, s * 0.84, s * 0.18);
    x.fillStyle = css(color, 0.18); x.fill();
    x.strokeStyle = css(color); x.lineWidth = s * 0.1; x.lineCap = 'round'; x.lineJoin = 'round';
    x.beginPath();
    for (var k = 0; k < 2; k++) {
      var y = -s / 2 + s * (0.32 + 0.24 * k);
      x.moveTo(-s * 0.2, y + s * 0.14); x.lineTo(0, y - s * 0.04); x.lineTo(s * 0.2, y + s * 0.14);
    }
    x.stroke();
    x.restore();
  }

  function portalSprite(s, pair) {
    return sprite('portal' + s + '-' + pair, s, s, function (x) {
      var color = PORTALS[pair % 4], c = s / 2;
      x.fillStyle = radial(x, c, c, s * 0.46, [[0, '#0A0620'], [0.55, css(darker(color, 0.4))], [0.85, css(color)], [1, css(color, 0)]]);
      x.fillRect(0, 0, s, s);
      x.strokeStyle = css(lighter(color, 0.5)); x.lineWidth = s * 0.045; x.lineCap = 'round';
      for (var k = 0; k < 3; k++) {
        var a0 = k / 3 * Math.PI * 2;
        x.beginPath(); x.arc(c, c, s * 0.3, a0, a0 + Math.PI * 0.45); x.stroke();
        x.beginPath(); x.arc(c, c, s * 0.18, a0 + 1, a0 + 1 + Math.PI * 0.35); x.stroke();
      }
    });
  }

  // Hazard stripes (a gate and its button share them, so the pair is easy to find).
  function stripes(x, px, py, w, h, color, s, alpha) {
    x.fillStyle = '#23201C'; x.fillRect(px, py, w, h);
    x.fillStyle = css(color, alpha == null ? 1 : alpha);
    for (var sx = px - h; sx < px + w + h; sx += s * 0.26) {
      x.beginPath();
      x.moveTo(sx, py + h); x.lineTo(sx + s * 0.13, py + h); x.lineTo(sx + s * 0.13 + h, py); x.lineTo(sx + h, py);
      x.closePath(); x.fill();
    }
  }

  function buttonSprite(s, ch, pressed) {
    return sprite('btn' + s + '-' + ch + '-' + pressed, s, s, function (x) {
      var color = CHANNELS[ch % 4], k = 0.9, o = s * (1 - k) / 2;
      x.translate(o, o); x.scale(k, k);
      var fr = s * 0.13, fw = s - 2 * fr;
      x.beginPath(); rrect(x, fr, fr, fw, fw, s * 0.1); x.fillStyle = 'rgba(0,0,0,0.3)'; x.fill();
      var lift = pressed ? 0 : s * 0.05, pl = fr + s * 0.05, pw = fw - s * 0.1, py = pl - lift;
      if (!pressed) { x.beginPath(); rrect(x, pl, py + s * 0.05, pw, pw, s * 0.08); x.fillStyle = css(darker(color, 0.5)); x.fill(); }
      x.save();
      x.beginPath(); rrect(x, pl, py, pw, pw, s * 0.08); x.clip();
      stripes(x, pl, py, pw, pw, pressed ? darker(color, 0.25) : color, s);
      x.restore();
      x.strokeStyle = css(pressed ? darker(color, 0.3) : lighter(color, 0.3)); x.lineWidth = s * 0.035;
      x.beginPath(); rrect(x, pl, py, pw, pw, s * 0.08); x.stroke();
    });
  }

  function gateSprite(s, ch, open) {
    return sprite('gate' + s + '-' + ch + '-' + open, s, s, function (x) {
      var color = CHANNELS[ch % 4], i = s * 0.04, w = s - 2 * i;
      if (open) {          // retracted: just the striped slot in the floor
        x.save();
        x.beginPath(); rrect(x, i + s * 0.02, i + s * 0.36, w - s * 0.04, w - s * 0.72, s * 0.06); x.clip();
        stripes(x, i + s * 0.02, i + s * 0.36, w - s * 0.04, w - s * 0.72, color, s, 0.55);
        x.restore();
        return;
      }
      x.save();
      x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = s * 0.08 * dpr; x.shadowOffsetY = s * 0.08 * dpr;
      x.beginPath(); rrect(x, i, i, w, w, s * 0.1); x.fillStyle = '#23201C'; x.fill();
      x.restore();
      x.save();
      x.beginPath(); rrect(x, i, i, w, w, s * 0.1); x.clip();
      stripes(x, i, i, w, w, color, s);
      x.fillStyle = linear(x, 0, i, 0, i + w, [[0, 'rgba(255,255,255,0.25)'], [0.5, 'rgba(255,255,255,0)'], [1, 'rgba(0,0,0,0.25)']]);
      x.fillRect(i, i, w, w);
      x.restore();
      x.strokeStyle = css(darker(color, 0.45)); x.lineWidth = s * 0.04;
      x.beginPath(); rrect(x, i, i, w, w, s * 0.1); x.stroke();
    });
  }

  var SPLAT = [0.42, 0.17, 0.88, 0.63, 0.05, 0.71, 0.29, 0.94, 0.51, 0.36, 0.8, 0.12, 0.58, 0.99, 0.24, 0.67, 0.45, 0.08, 0.76, 0.33, 0.42];
  function drawPaint(x, cx, cy, s, ci) {
    var color = MARBLES[ci % 6];
    s *= 0.9;
    x.save();
    x.fillStyle = css(color);
    x.beginPath();
    for (var k = 0; k <= 20; k++) {
      var a = k / 20 * Math.PI * 2, rad = s * (0.3 + SPLAT[k] * 0.1 + (k % 4 === 0 ? 0.07 : 0));
      if (k) x.lineTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad); else x.moveTo(cx + Math.cos(a) * rad, cy + Math.sin(a) * rad);
    }
    x.closePath(); x.fill();
    for (k = 0; k < 4; k++) {
      var b = k * 1.7;
      x.beginPath(); x.arc(cx + Math.cos(b) * s * 0.42, cy + Math.sin(b) * s * 0.42, s * 0.035, 0, Math.PI * 2); x.fill();
    }
    x.fillStyle = 'rgba(255,255,255,0.35)';
    x.beginPath(); x.ellipse(cx - s * 0.09, cy - s * 0.14, s * 0.07, s * 0.04, 0, 0, Math.PI * 2); x.fill();
    x.fillStyle = lum(color) > 0.55 ? 'rgba(26,26,26,0.6)' : 'rgba(255,255,255,0.65)';
    glyphPath(x, ci, cx, cy, s * 0.11); x.fill();
    x.restore();
  }

  function drawBumper(x, cx, cy, s, th, orientation) {
    var metal = rgb(0xD9DEE8);
    x.save();
    x.translate(cx, cy);
    if (orientation === 1) x.scale(-1, 1);
    x.rotate(-Math.PI / 4);
    var bx = -s * 0.56, by = -s * 0.11, bw = s * 1.12, bh = s * 0.22;
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = s * 0.05 * dpr; x.shadowOffsetX = s * 0.03 * dpr; x.shadowOffsetY = s * 0.05 * dpr;
    x.beginPath(); rrect(x, bx, by, bw, bh, s * 0.11); x.fillStyle = css(metal); x.fill();
    x.restore();
    x.beginPath(); rrect(x, bx, by, bw, bh, s * 0.11); x.clip();
    x.fillStyle = linear(x, 0, by, 0, by + bh, [[0, '#fff'], [0.5, css(metal)], [1, css(darker(metal, 0.35))]]);
    x.fillRect(bx, by, bw, bh);
    x.fillStyle = css(th.accent); x.fillRect(-s * 0.12, by, s * 0.24, bh);
    x.restore();
  }

  function drawGem(x, cx, cy, s) {
    s *= 0.7;
    var top = [cx, cy - s * 0.3], bottom = [cx, cy + s * 0.32], left = [cx - s * 0.28, cy - s * 0.06], right = [cx + s * 0.28, cy - s * 0.06], c = [cx, cy];
    [[[top, left, c], '#A8F0FF'], [[top, right, c], '#6ED8F5'], [[left, bottom, c], '#3BB6E0'], [[right, bottom, c], '#1F8EC2']].forEach(function (f) {
      x.beginPath(); x.moveTo(f[0][0][0], f[0][0][1]); x.lineTo(f[0][1][0], f[0][1][1]); x.lineTo(f[0][2][0], f[0][2][1]); x.closePath();
      x.fillStyle = f[1]; x.fill();
    });
  }

  // ---------------------------------------------------------------- pieces ("gumball" marble, crate)

  function marbleBase(color, d) {
    return sprite('mb' + color + '-' + d, d, d, function (x) {
      x.beginPath(); x.arc(d / 2, d / 2, d / 2, 0, Math.PI * 2); x.clip();
      x.fillStyle = linear(x, 0, 0, d, d, [[0, css(lighter(color, 0.18))], [0.55, css(color)], [1, css(darker(color, 0.22))]]);
      x.fillRect(0, 0, d, d);
    });
  }
  function marbleShade(d) {
    return sprite('ms' + d, d, d, function (x) {
      var gloss = 0.8, c = d / 2;
      x.beginPath(); x.arc(c, c, c, 0, Math.PI * 2); x.clip();
      var gr = x.createRadialGradient(c, c, 0, c, c, c);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.72, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.32)');
      x.fillStyle = gr; x.fillRect(0, 0, d, d);
      gr = x.createRadialGradient(c + d * 0.12, c + d * 0.16, 0, c + d * 0.2, c + d * 0.25, d * 0.62);
      gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.6, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,0.22)');
      x.fillStyle = gr; x.fillRect(0, 0, d, d);
      gr = x.createRadialGradient(d * 0.34, d * 0.3, 0, d * 0.34, d * 0.3, d * 0.34);
      gr.addColorStop(0, 'rgba(255,255,255,' + 0.85 * gloss + ')'); gr.addColorStop(0.35, 'rgba(255,255,255,' + 0.35 * gloss + ')');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = gr; x.fillRect(0, 0, d, d);
      x.fillStyle = 'rgba(255,255,255,' + 0.9 * gloss + ')';
      x.beginPath(); x.ellipse(d * 0.32, d * 0.25, d * 0.07, d * 0.05, 0, 0, Math.PI * 2); x.fill();
    });
  }
  function softShadow(d) {
    var s = d * 1.5;
    return sprite('sh' + d, s, s, function (x) {
      var gr = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, d * 0.7);
      gr.addColorStop(0, 'rgba(0,0,0,0.38)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.22)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = gr; x.fillRect(0, 0, s, s);
    });
  }
  function crateSprite(s) {
    return sprite('cr' + s, s, s, function (x) {
      var i = s * 0.06, w = s - 2 * i, wood = rgb(0xC8914E);
      x.beginPath(); rrect(x, i, i, w, w, s * 0.1); x.clip();
      x.fillStyle = linear(x, i, i, i + w, i + w, [[0, css(lighter(wood, 0.2))], [1, css(darker(wood, 0.15))]]);
      x.fillRect(i, i, w, w);
      x.strokeStyle = css(darker(wood, 0.35)); x.lineWidth = s * 0.035;
      x.beginPath();
      for (var k = 1; k < 4; k++) { var y = i + w * k / 4; x.moveTo(i, y); x.lineTo(i + w, y); }
      x.stroke();
      x.strokeStyle = css(darker(wood, 0.45)); x.lineWidth = s * 0.1;
      x.strokeRect(i + s * 0.04, i + s * 0.04, w - s * 0.08, w - s * 0.08);
      x.lineWidth = s * 0.09; x.lineCap = 'butt';
      x.beginPath(); x.moveTo(i + s * 0.08, i + s * 0.08); x.lineTo(i + w - s * 0.08, i + w - s * 0.08); x.stroke();
      x.strokeStyle = 'rgba(255,255,255,0.25)'; x.lineWidth = s * 0.03;
      x.beginPath(); x.moveTo(i + s * 0.05, i + s * 0.04); x.lineTo(i + w - s * 0.05, i + s * 0.04); x.stroke();
    });
  }
  var SPECKS = (function () {
    var s = 0x9E3779B9, out = [];
    function r() { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }
    for (var i = 0; i < 10; i++) out.push([r(), r()]);
    return out;
  })();

  // ---------------------------------------------------------------- puzzles

  var tiers = [];          // per tier: { level, board, engine, initial, states, history, backup }
  var cur = 0;
  var view = { pieces: [], disp: null, caps: {}, playback: null, queue: [], phase: 'play', intro: -1 };
  var clock = 0, effects = [], nudge = { dx: 0, dy: 0, t0: -1, wobble: false }, tilted = false;

  function makeTier(level) {
    var board = TC.makeBoard(level), initial = TC.makeInitialState(level, board);
    return { level: level, board: board, engine: new TC.Engine(board), initial: initial, states: [initial], history: [], backup: null };
  }
  function tierState(t) { return t.states[t.states.length - 1]; }
  function replay(t, moves) {
    t.states = [t.initial]; t.history = [];
    for (var i = 0; i < moves.length; i++) {
      var s = tierState(t);
      if (s.failed || TC.isSolved(s)) break;
      var out = t.engine.tilt(s, moves[i]);
      if (!out.changed) continue;
      t.history.push(moves[i]); t.states.push(out.state);
    }
  }
  function notation(moves) { return moves.map(function (d) { return TC.LETTERS[d]; }).join(''); }
  function saveProgress() {
    var t = tiers[cur];
    rec.progress[cur] = TC.isSolved(tierState(t)) ? '' : notation(t.history);
    persist();
  }

  function themeOf(t) { return THEMES[((t.level.world % 10) + 10) % 10]; }

  function selectTier(i, animate) {
    if (i < 0 || i > 2 || !tiers[i]) return;
    finishPlayback();
    cur = i;
    var t = tiers[i], th = themeOf(t), root = document.documentElement.style;
    root.setProperty('--ink', css(th.ink));
    root.setProperty('--sky', css(th.skyTop));
    root.setProperty('--accent', css(th.accent));
    root.setProperty('--on-accent', css(onAccent(th)));
    root.setProperty('--chip', th.dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.55)');
    root.setProperty('--chip-line', th.dark ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.06)');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', css(th.skyTop));
    view.phase = TC.isSolved(tierState(t)) ? 'won' : 'play';
    snap();
    updateChrome();
    layoutBoard();
    view.intro = animate ? clock : -1;
  }

  /** Pieces and tile states straight from the current game state (no animation). */
  function snap() {
    var t = tiers[cur], s = tierState(t), b = t.board;
    view.playback = null; view.queue = [];
    view.pieces = s.pieces.map(function (p) {
      return { kind: p.kind, color: p.color, visible: p.cell >= 0, x: p.cell % b.width, y: Math.floor(p.cell / b.width),
               rollX: 0, rollY: 0, exit: null, fall: null, squash: null, tp: 1 };
    });
    view.disp = { filledPits: s.filledPits, brokenCracks: s.brokenCracks, filledCracks: s.filledCracks, gems: s.gems };
    view.caps = {};
    b.holeCells.forEach(function (c, hi) { if (s.filledHoles & (1 << hi)) view.caps[c] = -9; });
  }

  // ---------------------------------------------------------------- moves and playback (BoardScene.play)

  function grid(c) { var w = tiers[cur].board.width; return { x: c % w, y: Math.floor(c / w) }; }
  function tickDuration(k) { return 1 / Math.min(14, 7 + 3.5 * k); }

  function tilt(dir) {
    if (sheetOpen()) return;
    if (view.phase === 'won') { toast('Solved! Tap restart to try for fewer tilts.'); pulse($('restart')); return; }
    if (view.phase !== 'play') return;
    if (view.playback) { if (view.queue.length < 2) view.queue.push(dir); return; }
    var t = tiers[cur], s = tierState(t);
    if (TC.isSolved(s)) return;
    if (s.failed) { toast('A marble fell in. Undo to try again.'); pulse($('undo')); return; }
    var out = t.engine.tilt(s, dir, true);
    if (!out.changed) { startNudge(dir, true); return; }
    t.history.push(dir); t.states.push(out.state); t.backup = null;
    if (!tilted) { tilted = true; $('coach').style.opacity = 0; }
    var frames = [], at = view.pieces.map(function (v) { return v.visible && !v.exit && !v.fall ? { x: v.x, y: v.y } : null; });
    out.ticks.forEach(function (tick, k) {
      var f = { from: at.slice(), to: at.slice(), tp: {}, end: [], dur: 0 }, rolled = false;
      tick.forEach(function (ev) {
        if (ev.t === 'roll') { f.to[ev.piece] = grid(ev.to); rolled = true; return; }
        if (ev.t === 'teleport') { f.tp[ev.piece] = { entry: f.to[ev.piece], exit: grid(ev.to) }; f.to[ev.piece] = grid(ev.to); return; }
        if (ev.t === 'impact') {           // the clack lands when the piece arrives: end of the previous frame
          if (frames.length) frames[frames.length - 1].end.push(ev); else f.end.unshift(ev);
          return;
        }
        f.end.push(ev);
      });
      f.dur = rolled ? tickDuration(k) : 0;
      at = f.to.slice();
      tick.forEach(function (ev) { if (ev.t === 'drop' || ev.t === 'pitFall' || ev.t === 'pitFill') at[ev.piece] = null; });
      frames.push(f);
    });
    view.playback = { frames: frames, index: 0, t: 0, end: out.state };
    saveProgress();
    updateHud();
  }

  function stepPlayback(dt) {
    var pb = view.playback;
    if (!pb) return;
    pb.t += dt;
    while (pb.index < pb.frames.length) {
      var f = pb.frames[pb.index];
      if (pb.t < f.dur) { place(f, pb.t / f.dur); return; }
      pb.t -= f.dur;
      place(f, 1);
      f.end.forEach(handleEvent);
      pb.index++;
    }
    commit();
  }

  function place(f, k) {
    f.to.forEach(function (to, i) {
      var from = f.from[i], v = view.pieces[i];
      if (!to || !from || v.exit || v.fall) return;
      var nx, ny, tp = f.tp[i];
      if (tp) {                         // into the entry portal for the first 60%, then out of the exit
        if (k < 0.6) { var q = k / 0.6; nx = from.x + (tp.entry.x - from.x) * q; ny = from.y + (tp.entry.y - from.y) * q; v.tp = 1 - 0.7 * q; }
        else { nx = tp.exit.x; ny = tp.exit.y; v.tp = 0.3 + 0.7 * (k - 0.6) / 0.4; }
        if (k >= 1) v.tp = 1;
      } else { nx = from.x + (to.x - from.x) * k; ny = from.y + (to.y - from.y) * k; }
      if (!tp) { v.rollX += nx - v.x; v.rollY += ny - v.y; }
      v.x = nx; v.y = ny;
    });
  }

  function commit() {
    var pb = view.playback;
    view.playback = null;
    var t = tiers[cur], s = pb.end, b = t.board;
    s.pieces.forEach(function (p, i) {
      var v = view.pieces[i];
      v.color = p.color; v.tp = 1;
      if (p.cell >= 0) { v.x = p.cell % b.width; v.y = Math.floor(p.cell / b.width); v.visible = true; }
    });
    view.disp = { filledPits: s.filledPits, brokenCracks: s.brokenCracks, filledCracks: s.filledCracks, gems: s.gems };
    if (TC.isSolved(s)) { onWin(); return; }
    if (s.failed) { view.queue = []; toast('A marble fell in. Undo to try again.'); pulse($('undo')); return; }
    if (view.queue.length) tilt(view.queue.shift());
  }

  /** Ends any roll at once (before undo, restart or switching puzzles). */
  function finishPlayback() {
    if (!view.playback) return;
    view.queue = [];
    var t = tiers[cur];
    view.playback = null;
    if (t) snap();
  }

  function handleEvent(ev) {
    var v = view.pieces[ev.piece], b = tiers[cur].board, d = view.disp;
    switch (ev.t) {
      case 'impact':
        if (v) v.squash = { dir: ev.dir, t0: clock };
        if (!ev.againstPiece) startNudge(ev.dir, false);
        break;
      case 'drop': {
        var c = grid(ev.cell), color = MARBLES[b.param[ev.cell] % 6];
        v.exit = { t0: clock, x: c.x, y: c.y, cell: ev.cell };
        effects.push({ kind: 'ring', t0: clock, life: 0.45, cell: ev.cell, color: color });
        for (var k = 0; k < 7; k++) {
          effects.push({ kind: 'puff', t0: clock, life: 0.45, cell: ev.cell, color: color,
                         a: Math.PI * 2 * k / 7 + Math.random() * 0.5, sp: 0.55 + Math.random() * 0.35 });
        }
        plop(ev.order);
        break;
      }
      case 'pitFall':
      case 'pitFill': {
        var p = grid(ev.cell);
        v.fall = { t0: clock, x: p.x, y: p.y };
        if (ev.t === 'pitFill') {
          if (b.kind[ev.cell] === TC.T.pit) d.filledPits |= 1 << b.pitIdx[ev.cell];
          else if (b.kind[ev.cell] === TC.T.cracked) d.filledCracks |= 1 << b.crackIdx[ev.cell];
        }
        break;
      }
      case 'crackBreak': d.brokenCracks |= 1 << b.crackIdx[ev.cell]; break;
      case 'gem': d.gems |= 1 << b.gemIdx[ev.cell]; break;
      case 'paint': if (v) v.color = ev.color; break;
    }
  }

  function startNudge(dir, wobble) { if (!REDUCED) nudge = { dx: TC.DX[dir], dy: TC.DY[dir], t0: clock, wobble: wobble }; }
  function nudgeOffset() {
    if (nudge.t0 < 0) return [0, 0];
    var t = clock - nudge.t0, m;
    if (nudge.wobble) {
      if (t < 0.05) m = 5 * t / 0.05;
      else if (t < 0.13) m = 5 - 8 * (t - 0.05) / 0.08;
      else if (t < 0.23) m = -3 + 3 * (t - 0.13) / 0.1;
      else m = 0;
    } else {
      if (t < 0.04) m = 2.5 * t / 0.04;
      else if (t < 0.16) m = 2.5 * (1 - (t - 0.04) / 0.12);
      else m = 0;
    }
    return [nudge.dx * m, nudge.dy * m];
  }

  function undo() {
    if (sheetOpen()) return;
    finishPlayback();
    var t = tiers[cur];
    if (!t) return;
    if (t.history.length) { t.history.pop(); t.states.pop(); }
    else if (t.backup) { replay(t, t.backup); t.backup = null; toast('Restart undone'); }
    else return;
    view.phase = 'play';
    snap(); saveProgress(); updateHud();
  }

  function restart() {
    if (sheetOpen()) return;
    finishPlayback();
    var t = tiers[cur];
    if (!t || !t.history.length) return;
    t.backup = t.history.slice();
    t.states = [t.initial]; t.history = [];
    view.phase = 'play';
    snap(); saveProgress(); updateHud();
    view.intro = clock;
  }

  // ---------------------------------------------------------------- win and results

  function onWin() {
    var t = tiers[cur], moves = t.history.length, par = t.level.par;
    view.phase = 'won';
    var counted = TD.recordWin(save, DAY, cur, moves, par);
    persist();
    confetti();
    updateChrome();
    setTimeout(function () {
      if (TD.allSolved(rec)) showDone(counted ? (TD.golden(rec) ? 'Golden day!' : 'All three solved!') : null);
      else showWin(moves, par);
    }, 650);
  }

  function firstUnsolved() { for (var i = 0; i < 3; i++) if (!rec.solved[i]) return i; return -1; }

  function nextUnsolved(from) {
    for (var k = 1; k <= 3; k++) { var i = (from + k) % 3; if (!rec.solved[i]) return i; }
    return -1;
  }

  function starsHtml(n) {
    var s = '';
    for (var k = 0; k < 3; k++) s += STAR.replace('<svg ', '<svg class="' + (k < n ? 'on' : 'off') + '" ');
    return s;
  }

  function showWin(moves, par) {
    var st = TC.stars(moves, par), next = nextUnsolved(cur);
    $('wintitle').textContent = moves <= par ? ['Perfect!', 'Genius!', 'Flawless!'][cur] : ['Nice!', 'Solved!', 'Got it!'][cur];
    $('winstars').innerHTML = starsHtml(st);
    $('winmoves').textContent = moves + (moves === 1 ? ' tilt' : ' tilts') + ' · par ' + par;
    $('winnote').textContent = moves <= par ? 'Right on par 🎯' : moves === par + 1 ? 'So close: 1 tilt over par' :
      (moves - par) + ' tilts over par';
    $('winnext').textContent = next >= 0 ? 'Next: ' + TD.TIERS[next] : "Today's results";
    $('winnext').dataset.next = next;
    $('winretry').hidden = moves <= par;
    $('winresults').hidden = next < 0;
    openSheet('win');
  }

  function shareText() {
    return TD.shareText(NUMBER, rec, tiers.map(function (t) { return t.level.par; }), TD.visibleStreak(save, DAY));
  }

  function showDone(headline) {
    $('donetitle').textContent = headline || "Today's results";
    $('donedate').textContent = 'Tiltwise Daily #' + NUMBER + ' · ' + TD.label(DAY);
    var html = '';
    for (var i = 0; i < 3; i++) {
      var t = tiers[i], solved = rec.solved[i], par = t.level.par, m = rec.moves[i];
      var ball = rec.atPar[i] ? 'par' : solved ? 'solved' : 'open';
      html += '<div class="res"><div class="ball ' + ball + '">' + (solved ? '<svg viewBox="0 0 24 24">' + CHECK + '</svg>' : '') + '</div>' +
        '<div class="name">' + TD.TIERS[i] + '</div>' +
        (solved ? '<div class="what"><b>' + m + '</b> ' + (m === 1 ? 'tilt' : 'tilts') + ' · ' + TD.versusPar(m, par) + '</div>'
                : '<button type="button" data-tier="' + i + '">Play ›</button>') + '</div>';
    }
    $('rows').innerHTML = html;
    var streak = TD.visibleStreak(save, DAY);
    $('donestreak').textContent = streak + '-day streak';
    $('donestreakmsg').textContent = TD.streakMessage(save, DAY);
    $('sharetext').textContent = shareText();
    $('share').hidden = TD.solvedCount(rec) === 0;
    $('sharetext').hidden = TD.solvedCount(rec) === 0;
    updateCountdown();
    openSheet('done');
  }

  function updateCountdown() {
    var ms = TD.msToMidnight(), stale = TD.localDay() !== DAY;
    var h = Math.floor(ms / 3600000), m = Math.floor(ms % 3600000 / 60000);
    $('countdown').textContent = stale ? 'New puzzles are ready!' : 'New puzzles in ' + (h ? h + ' h ' : '') + m + ' min';
    $('reload').hidden = !stale;
  }

  function doShare() {
    var text = shareText();
    if (navigator.share && TOUCH) {
      navigator.share({ text: text }).catch(function (e) { if (!e || e.name !== 'AbortError') copy(text); });
      return;
    }
    copy(text);
  }
  function copy(text) {
    function fallback() {
      try {
        var ta = document.createElement('textarea');
        ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        toast(ok ? 'Copied! Paste it anywhere.' : 'Select the text above to copy it.');
      } catch (e) { toast('Select the text above to copy it.'); }
    }
    try {
      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(text).then(function () { toast('Copied! Paste it anywhere.'); }, fallback);
        return;
      }
    } catch (e) { /* fall through */ }
    fallback();
  }

  // ---------------------------------------------------------------- sheets, toast, chrome

  var openName = null, sheetTimer = 0;
  function sheetOpen() { return openName !== null; }
  function openSheet(name) {
    if (openName && openName !== name) $(openName).hidden = true;
    openName = name;
    var el = $(name);
    clearTimeout(sheetTimer);
    el.hidden = false;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('show'); }); });
    var first = el.querySelector('.primary:not([hidden])') || el.querySelector('.close');
    if (first) setTimeout(function () { try { first.focus({ preventScroll: true }); } catch (e) { /* ignore */ } }, 60);
  }
  function closeSheet() {
    if (!openName) return;
    var el = $(openName);
    openName = null;
    el.classList.remove('show');
    sheetTimer = setTimeout(function () { el.hidden = true; }, 260);
  }

  var toastTimer = 0;
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('show'); }, 2200);
  }
  function pulse(el) {
    if (REDUCED || !el.animate) return;
    try { el.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], { duration: 420 }); } catch (e) { /* ignore */ }
  }

  function updateHud() {
    var t = tiers[cur];
    if (!t) return;
    var moves = t.history.length, par = t.level.par;
    $('moves').textContent = moves;
    $('unit').textContent = moves === 1 ? 'tilt' : 'tilts';
    $('par').textContent = 'Par ' + par;
    $('stars').innerHTML = starsHtml(TC.stars(moves, par));
    $('undo').disabled = !moves && !t.backup;
    $('restart').disabled = !moves;
  }

  function updateChrome() {
    var html = '';
    for (var i = 0; i < 3; i++) {
      var mark = rec.atPar[i] ? '<svg class="mark par" viewBox="0 0 24 24"><circle cx="12" cy="12" r="11"/>' + CHECK + '</svg>'
        : rec.solved[i] ? '<svg class="mark" viewBox="0 0 24 24">' + CHECK + '</svg>'
        : '<span class="dots">' + new Array(i + 2).join('<i></i>') + '</span>';
      var label = TD.TIERS[i] + (rec.atPar[i] ? ', solved at par' : rec.solved[i] ? ', solved' : '');
      html += '<button class="tab" type="button" role="tab" data-tier="' + i + '" aria-selected="' + (i === cur) + '" aria-label="' +
        label + '">' + TD.TIERS[i] + mark + '</button>';
    }
    $('tabs').innerHTML = html;
    var streak = TD.visibleStreak(save, DAY);
    $('streakn').textContent = streak;
    $('streak').classList.toggle('dim', streak === 0);
    $('streak').setAttribute('aria-label', streak + '-day streak');
    $('resultsbtn').hidden = TD.solvedCount(rec) === 0;
    var t = tiers[cur];
    if (t) $('sub').textContent = '#' + NUMBER + ' · ' + TD.label(DAY) + ' · ' + WORLD_NAMES[t.level.world % 10];
    $('mute').setAttribute('aria-pressed', save.muted ? 'true' : 'false');
    $('mute').setAttribute('aria-label', save.muted ? 'Sound is off. Turn sound on' : 'Sound is on. Turn sound off');
    updateHud();
  }

  // ---------------------------------------------------------------- layout

  function resize() {
    W = window.innerWidth; H = window.innerHeight;
    dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    layoutBoard();
  }

  function layoutBoard() {
    var t = tiers[cur];
    if (!t) return;
    var b = t.board, top, bottom, left, right;
    var landscape = !!(window.matchMedia && matchMedia('(orientation: landscape) and (max-height: 540px)').matches);
    var tr = $('top').getBoundingClientRect(), br = $('bar').getBoundingClientRect();
    if (landscape) { top = 8; bottom = H - 8; left = tr.right + 8; right = br.left - 8; }
    else { top = tr.bottom + 10; bottom = br.top - 10; left = 8; right = W - 8; }
    var maxCell = Math.min(W, H) > 700 ? 92 : 72;
    var cell = Math.floor(Math.min((right - left) / (b.width + 1.6), (bottom - top) / (b.height + 1.6), maxCell));
    cell = Math.max(cell, 14);
    lay.cell = cell;
    lay.bw = b.width * cell; lay.bh = b.height * cell;
    lay.ox = Math.round((left + right) / 2 - lay.bw / 2);
    lay.oy = Math.round((top + bottom) / 2 - lay.bh / 2);
    sprites = {};
    boardLayer = renderBoard();
    var coach = $('coach');
    // Under the board in portrait; in landscape, in the left column under the header.
    coach.style.top = Math.round(landscape ? tr.bottom + 14 : Math.min(lay.oy + lay.bh + cell * 0.9, br.top - 44)) + 'px';
    coach.style.left = landscape ? Math.round((tr.left + tr.right) / 2) + 'px' : '';
  }

  function cellCenter(c) {
    var w = tiers[cur].board.width;
    return { x: lay.ox + (c % w + 0.5) * lay.cell, y: lay.oy + (Math.floor(c / w) + 0.5) * lay.cell };
  }

  // TextureFactory.board: tray, checkered floor, raised walls; plus the tiles that never change.
  function renderBoard() {
    var t = tiers[cur], b = t.board, th = themeOf(t), cell = lay.cell, pad = cell * 0.8, T = TC.T;
    var o = offscreen(lay.bw + pad * 2, lay.bh + pad * 2), x = o.ctx;
    function playable(cx, cy) { return cx >= 0 && cy >= 0 && cx < b.width && cy < b.height && b.kind[cy * b.width + cx] !== T.void; }
    function rect(cx, cy) { return [pad + cx * cell, pad + cy * cell]; }
    var e = cell * 0.16;
    function trayPath() {
      x.beginPath();
      for (var cy = 0; cy < b.height; cy++) {
        for (var cx = 0; cx < b.width; cx++) {
          if (!playable(cx, cy)) continue;
          var r = rect(cx, cy);
          rrect(x, r[0] - e, r[1] - e, cell + 2 * e, cell + 2 * e, cell * 0.3);
          if (playable(cx + 1, cy)) x.rect(r[0] + cell / 2, r[1] - e, cell, cell + 2 * e);
          if (playable(cx, cy + 1)) x.rect(r[0] - e, r[1] + cell / 2, cell + 2 * e, cell);
          if (playable(cx + 1, cy) && playable(cx, cy + 1) && playable(cx + 1, cy + 1)) x.rect(r[0] + cell / 2, r[1] + cell / 2, cell, cell);
        }
      }
    }
    x.save();
    x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = cell * 0.3 * dpr; x.shadowOffsetY = cell * 0.14 * dpr;
    trayPath(); x.fillStyle = css(th.tray); x.fill('nonzero');
    x.restore();
    x.save();
    trayPath(); x.clip('nonzero');
    x.fillStyle = linear(x, 0, 0, 0, o.h, [[0, css(lighter(th.tray, 0.18))], [1, css(darker(th.tray, 0.18))]]);
    x.fillRect(0, 0, o.w, o.h);
    x.restore();
    var cx, cy, r, k, c;
    for (cy = 0; cy < b.height; cy++) {
      for (cx = 0; cx < b.width; cx++) {
        k = b.kind[cy * b.width + cx];
        if (!playable(cx, cy) || k === T.wall) continue;
        r = rect(cx, cy);
        var rx = r[0] + cell * 0.03, ry = r[1] + cell * 0.03, rw = cell * 0.94;
        x.beginPath(); rrect(x, rx, ry, rw, rw, cell * 0.12);
        x.fillStyle = css((cx + cy) % 2 === 0 ? th.floor : th.floorAlt); x.fill();
        x.save(); x.clip();
        x.fillStyle = linear(x, 0, ry, 0, ry + cell * 0.18, [[0, 'rgba(0,0,0,' + (th.dark ? 0.25 : 0.1) + ')'], [1, 'rgba(0,0,0,0)']]);
        x.fillRect(rx, ry, rw, cell * 0.18);
        x.restore();
      }
    }
    for (cy = 0; cy < b.height; cy++) {
      for (cx = 0; cx < b.width; cx++) {
        if (b.kind[cy * b.width + cx] !== T.wall) continue;
        r = rect(cx, cy);
        var bx = r[0] + cell * 0.02, by = r[1] + cell * 0.02, bs = cell * 0.96;
        x.save();
        x.shadowColor = 'rgba(0,0,0,0.35)'; x.shadowBlur = cell * 0.12 * dpr; x.shadowOffsetY = cell * 0.1 * dpr;
        x.beginPath(); rrect(x, bx, by, bs, bs, cell * 0.16); x.fillStyle = css(darker(th.wall, 0.3)); x.fill();
        x.restore();
        var ty = by - cell * 0.06, th2 = bs - cell * 0.08;
        x.save();
        x.beginPath(); rrect(x, bx, ty, bs, th2, cell * 0.16); x.clip();
        x.fillStyle = linear(x, bx, ty, bx + bs, ty + th2, [[0, css(lighter(th.wall, 0.22))], [1, css(th.wall)]]);
        x.fillRect(bx, ty, bs, th2);
        x.strokeStyle = 'rgba(255,255,255,0.35)'; x.lineWidth = cell * 0.04; x.lineCap = 'butt';
        x.beginPath(); x.moveTo(bx + cell * 0.14, ty + cell * 0.08); x.lineTo(bx + bs - cell * 0.14, ty + cell * 0.08); x.stroke();
        x.restore();
      }
    }
    // Tiles that never change look.
    for (c = 0; c < b.cellCount; c++) {
      r = rect(c % b.width, Math.floor(c / b.width));
      var mx = r[0] + cell / 2, my = r[1] + cell / 2;
      switch (b.kind[c]) {
        case T.hole: drawHole(x, r[0], r[1], cell, MARBLES[b.param[c] % 6]); break;
        case T.sticky: drawSticky(x, mx, my, cell); break;
        case T.arrow: drawArrow(x, mx, my, cell, th.accent, b.param[c]); break;
        case T.paint: drawPaint(x, mx, my, cell, b.param[c]); break;
        case T.bumper: drawBumper(x, mx, my, cell, th, b.param[c]); break;
      }
    }
    return o;
  }

  // ---------------------------------------------------------------- drawing

  function drawBackground() {
    var th = themeOf(tiers[cur]);
    g.fillStyle = linear(g, 0, 0, 0, H, [[0, css(th.skyTop)], [1, css(th.skyBottom)]]);
    g.fillRect(0, 0, W, H);
    var base = H * 0.86;
    g.fillStyle = css(th.dark ? lighter(th.skyBottom, 0.04) : darker(th.skyBottom, 0.035));
    g.beginPath(); g.moveTo(0, base);
    g.bezierCurveTo(W * 0.3, base - H * 0.06, W * 0.55, base + H * 0.03, W, base - H * 0.04);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
    g.fillStyle = css(th.dark ? lighter(th.skyBottom, 0.08) : darker(th.skyBottom, 0.07));
    g.beginPath(); g.moveTo(0, base + H * 0.06);
    g.bezierCurveTo(W * 0.4, base + H * 0.01, W * 0.7, base + H * 0.1, W, base + H * 0.05);
    g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fill();
  }

  function draw() {
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (!tiers[cur]) { g.fillStyle = '#BFE6C2'; g.fillRect(0, 0, W, H); return; }
    drawBackground();
    var cell = lay.cell, pad = cell * 0.8, off = nudgeOffset();
    g.save();
    g.translate(off[0], off[1]);
    if (view.intro >= 0 && clock - view.intro < 0.3) {
      var k = Math.max(0, (clock - view.intro) / 0.25), s = 0.92 + 0.08 * Math.min(1, k);
      g.globalAlpha = Math.min(1, (clock - view.intro) / 0.18);
      var cx = lay.ox + lay.bw / 2, cy = lay.oy + lay.bh / 2;
      g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy);
    }
    g.drawImage(boardLayer.canvas, lay.ox - pad, lay.oy - pad, boardLayer.w, boardLayer.h);
    drawDynamicTiles();
    drawHoleDecor();
    drawTether();
    drawPieces();
    drawCollars();
    drawEffects(true);
    g.restore();
    drawEffects(false);
  }

  /** Cells a visible, resting-or-rolling piece is on now (rounded), for buttons, gates and slime. */
  function occupied() {
    var w = tiers[cur].board.width, occ = {};
    view.pieces.forEach(function (v, i) {
      if (!v.visible || v.exit || v.fall) return;
      occ[Math.round(v.y) * w + Math.round(v.x)] = i;
    });
    return occ;
  }

  function drawDynamicTiles() {
    var t = tiers[cur], b = t.board, th = themeOf(t), cell = lay.cell, d = view.disp, T = TC.T, cs = Math.round(cell);
    var occ = occupied(), pressed = 0;
    b.buttonCells.forEach(function (c) { if (occ[c] != null) pressed |= 1 << b.param[c]; });
    for (var c = 0; c < b.cellCount; c++) {
      var k = b.kind[c];
      if (k === T.floor || k === T.wall || k === T.void || k === T.hole || k === T.sticky || k === T.arrow || k === T.paint || k === T.bumper) continue;
      var p = cellCenter(c), px = p.x - cell / 2, py = p.y - cell / 2;
      switch (k) {
        case T.pit:
          if (d.filledPits & (1 << b.pitIdx[c])) { g.globalAlpha = 0.75; g.drawImage(crateSprite(cs), px, py, cell, cell); g.globalAlpha = 1; }
          else drawPit(g, px, py, cell, th);
          break;
        case T.cracked: {
          var bit = 1 << b.crackIdx[c];
          if (d.filledCracks & bit) { g.globalAlpha = 0.75; g.drawImage(crateSprite(cs), px, py, cell, cell); g.globalAlpha = 1; }
          else if (d.brokenCracks & bit) drawPit(g, px, py, cell, th);
          else drawCrack(g, px, py, cell, th);
          break;
        }
        case T.portal:
          g.save(); g.translate(p.x, p.y); g.rotate(REDUCED ? 0 : clock * Math.PI * 2 / 3); g.scale(0.98, 0.98);
          g.drawImage(portalSprite(cs, b.param[c]), -cell / 2, -cell / 2, cell, cell);
          g.restore();
          break;
        case T.button: g.drawImage(buttonSprite(cs, b.param[c], occ[c] != null), px, py, cell, cell); break;
        case T.gate: g.drawImage(gateSprite(cs, b.param[c], occ[c] != null || (pressed & (1 << b.param[c])) !== 0), px, py, cell, cell); break;
      }
    }
    b.gemCells.forEach(function (c, gi) {
      if (d.gems & (1 << gi)) return;
      var p = cellCenter(c);
      drawGem(g, p.x, p.y + (REDUCED ? 0 : Math.sin(clock * Math.PI / 0.8) * cell * 0.025), cell);
    });
  }

  function drawHoleDecor() {
    var b = tiers[cur].board, cell = lay.cell;
    b.holeCells.forEach(function (c) {
      var p = cellCenter(c), ci = b.param[c] % 6, color = MARBLES[ci], capT = view.caps[c];
      if (capT == null) {
        g.fillStyle = css(color, 0.55);
        glyphPath(g, ci, p.x, p.y, cell * 0.1);
        g.fill();
        return;
      }
      var k = Math.min(1, (clock - capT) / 0.12), s = 0.6 + 0.4 * k, d = cell * 0.66 * s, dd = Math.round(cell * 0.66);
      g.drawImage(marbleBase(color, dd), p.x - d / 2, p.y - d / 2, d, d);
      g.drawImage(marbleShade(dd), p.x - d / 2, p.y - d / 2, d, d);
      g.fillStyle = 'rgba(0,0,0,0.25)';
      g.beginPath(); g.arc(p.x, p.y, d / 2, 0, Math.PI * 2); g.fill();
    });
  }

  // Glowing tether between twin marbles.
  function drawTether() {
    var cell = lay.cell, done = {};
    tierState(tiers[cur]).pieces.forEach(function (p, i) {
      if (p.kind !== TC.P.twin || done[i] || p.partner < 0) return;
      done[i] = done[p.partner] = true;
      var a = view.pieces[i], b = view.pieces[p.partner];
      if (!a.visible || !b.visible || a.exit || b.exit || a.fall || b.fall) return;
      var ax = lay.ox + (a.x + 0.5) * cell, ay = lay.oy + (a.y + 0.5) * cell, bx = lay.ox + (b.x + 0.5) * cell, by = lay.oy + (b.y + 0.5) * cell;
      g.save(); g.lineCap = 'round';
      g.strokeStyle = 'rgba(47,184,255,0.55)'; g.lineWidth = cell * 0.2;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,0.95)'; g.lineWidth = cell * 0.06;
      g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
      g.restore();
    });
  }

  function easeOut(t) { return 1 - (1 - t) * (1 - t); }

  function drawPieces() {
    var cell = lay.cell;
    for (var pass = 0; pass < 2; pass++) {          // crates first (lower), then marbles
      view.pieces.forEach(function (v) {
        var isCrate = v.kind === TC.P.crate;
        if ((pass === 0) !== isCrate || !v.visible) return;
        var cx = lay.ox + (v.x + 0.5) * cell, cy = lay.oy + (v.y + 0.5) * cell, scale = v.tp, alpha = 1, sx = 1, sy = 1, px = 0, py = 0, t;
        if (v.exit) {                               // spiral into the hole (BoardScene.dropAnimation)
          t = (clock - v.exit.t0) / 0.32;
          if (t >= 1) { view.caps[v.exit.cell] = clock; v.visible = false; v.exit = null; return; }
          var r = (1 - t) * cell * 0.08, a = t * Math.PI * 3;
          cx = lay.ox + (v.exit.x + 0.5) * cell + Math.cos(a) * r;
          cy = lay.oy + (v.exit.y + 0.5) * cell + Math.sin(a) * r;
          scale = 1 - 0.72 * t;
        }
        if (v.fall) {                               // into a pit
          t = (clock - v.fall.t0) / 0.34;
          if (t >= 1) { v.visible = false; v.fall = null; return; }
          cx = lay.ox + (v.fall.x + 0.5) * cell; cy = lay.oy + (v.fall.y + 0.5) * cell;
          scale = 1 - 0.75 * t; alpha = 1 - t * 0.9;
        }
        if (v.squash) {                             // PieceNode.squash
          var st = clock - v.squash.t0, kk = 0.15, m;
          if (st < 0.03) m = st / 0.03; else if (st < 0.06) m = 1; else if (st < 0.18) m = 1 - easeOut((st - 0.06) / 0.12); else { m = 0; v.squash = null; }
          if (v.squash && !REDUCED) {
            var dir = v.squash.dir, horiz = dir === TC.LEFT || dir === TC.RIGHT;
            sx = horiz ? 1 - kk * m : 1 + kk * 0.5 * m;
            sy = horiz ? 1 + kk * 0.5 * m : 1 - kk * m;
            px = TC.DX[dir] * cell * 0.78 * 0.06 * m; py = TC.DY[dir] * cell * 0.78 * 0.06 * m;
          }
        }
        g.save();
        g.globalAlpha = alpha;
        if (isCrate) {
          var d0 = Math.round(cell * 0.9);
          g.translate(cx, cy); g.scale(scale, scale);
          g.globalAlpha = alpha * 0.8;
          g.drawImage(softShadow(d0), cell * 0.05 - d0 * 0.625, cell * 0.09 - d0 * 0.625, d0 * 1.25, d0 * 1.25);
          g.globalAlpha = alpha;
          g.translate(px, py); g.scale(sx, sy);
          g.drawImage(crateSprite(Math.round(cell)), -cell / 2, -cell / 2, cell, cell);
          g.restore();
          return;
        }
        var d = cell * 0.78, di = Math.round(d), color = MARBLES[v.color % 6];
        g.translate(cx, cy); g.scale(scale, scale);
        g.drawImage(softShadow(di), cell * 0.05 - d * 0.625, cell * 0.09 - d * 0.625, d * 1.25, d * 1.25);
        g.translate(px, py); g.scale(sx, sy);
        g.drawImage(marbleBase(color, di), -d / 2, -d / 2, d, d);
        g.save();
        g.beginPath(); g.arc(0, 0, d / 2, 0, Math.PI * 2); g.clip();
        g.fillStyle = 'rgba(255,255,255,0.35)';
        var ox = ((v.rollX * cell) / d) % 1, oy = ((v.rollY * cell) / d) % 1;
        if (ox < 0) ox += 1;
        if (oy < 0) oy += 1;
        for (var tx = -1; tx <= 0; tx++) {
          for (var ty = -1; ty <= 0; ty++) {
            SPECKS.forEach(function (sp) {
              g.beginPath(); g.arc((sp[0] + ox + tx) * d - d / 2, (sp[1] + oy + ty) * d - d / 2, d * 0.035, 0, Math.PI * 2); g.fill();
            });
          }
        }
        g.restore();
        g.drawImage(marbleShade(di), -d / 2, -d / 2, d, d);
        g.restore();
      });
    }
  }

  // Slime over whatever rests on a sticky pad, so you can see it's stuck.
  function drawCollars() {
    var b = tiers[cur].board, cell = lay.cell, cs = Math.round(cell);
    view.pieces.forEach(function (v) {
      if (!v.visible || v.exit || v.fall) return;
      var rx = Math.round(v.x), ry = Math.round(v.y);
      if (Math.abs(v.x - rx) > 0.04 || Math.abs(v.y - ry) > 0.04) return;
      if (b.kind[ry * b.width + rx] !== TC.T.sticky) return;
      g.drawImage(collarSprite(cs), lay.ox + rx * cell, lay.oy + ry * cell, cell, cell);
    });
  }

  function confetti() {
    if (REDUCED) return;
    var cols = themeOf(tiers[cur]).confetti.concat(MARBLES.slice(0, 3));
    for (var i = 0; i < 80; i++) {
      effects.push({ kind: 'confetti', t0: clock + Math.random() * 0.15, life: 1.8 + Math.random() * 0.6,
                     x: W * (0.1 + Math.random() * 0.8), y: -20 - Math.random() * H * 0.15,
                     vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 220, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 12,
                     w: 6 + Math.random() * 6, h: 4 + Math.random() * 4, color: cols[i % cols.length] });
    }
  }

  function drawEffects(boardSpace) {
    var cell = lay.cell;
    effects = effects.filter(function (e) {
      var t = (clock - e.t0) / e.life;
      if (t < 0) return true;
      if (t >= 1) return false;
      if ((e.kind === 'confetti') === boardSpace) return true;
      if (e.kind === 'ring') {
        var p = cellCenter(e.cell), r = cell * 0.35 * (1 + 1.1 * t);
        g.strokeStyle = css(e.color, 1 - t); g.lineWidth = cell * 0.07 * (1 - t * 0.5);
        g.beginPath(); g.arc(p.x, p.y, r, 0, Math.PI * 2); g.stroke();
      } else if (e.kind === 'puff') {
        var q = cellCenter(e.cell), dist = cell * e.sp * easeOut(t);
        g.fillStyle = css(lighter(e.color, 0.25), 0.9 * (1 - t));
        g.beginPath(); g.arc(q.x + Math.cos(e.a) * dist, q.y + Math.sin(e.a) * dist, cell * 0.08 * (1 - 0.6 * t), 0, Math.PI * 2); g.fill();
      } else if (e.kind === 'confetti') {
        var tt = clock - e.t0, x = e.x + e.vx * tt, y = e.y + e.vy * tt + 160 * tt * tt;
        g.save(); g.translate(x, y); g.rotate(e.rot + e.vr * tt); g.scale(1, Math.cos(tt * 9 + e.rot));
        g.globalAlpha = t > 0.75 ? (1 - t) / 0.25 : 1;
        g.fillStyle = css(e.color); g.fillRect(-e.w / 2, -e.h / 2, e.w, e.h);
        g.restore();
      }
      return true;
    });
  }

  // ---------------------------------------------------------------- input

  var drag = null;
  function ignore(target) { return !!(target && target.closest && target.closest('button, a, .sheet, #msg')); }
  function onDown(e) {
    unlockAudio();
    if (ignore(e.target) || sheetOpen()) return;
    drag = { x: e.clientX, y: e.clientY, fired: false, id: e.pointerId };
  }
  function swipeDir(dx, dy) { return Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? TC.RIGHT : TC.LEFT) : (dy > 0 ? TC.DOWN : TC.UP); }
  function onMove(e) {
    if (!drag || drag.fired || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (dx * dx + dy * dy > 22 * 22) { drag.fired = true; tilt(swipeDir(dx, dy)); }
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    var dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (!drag.fired && dx * dx + dy * dy > 12 * 12) tilt(swipeDir(dx, dy));
    drag = null;
  }
  document.addEventListener('pointerdown', onDown);
  document.addEventListener('pointermove', onMove);
  document.addEventListener('pointerup', onUp);
  document.addEventListener('pointercancel', function () { drag = null; });
  document.addEventListener('touchend', unlockAudio);
  // No page scroll or zoom while swiping the board; the result sheets still scroll.
  document.addEventListener('touchmove', function (e) {
    if (!(e.target && e.target.closest && e.target.closest('.card'))) e.preventDefault();
  }, { passive: false });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });

  var KEYS = { ArrowUp: 0, ArrowRight: 1, ArrowDown: 2, ArrowLeft: 3, w: 0, d: 1, s: 2, a: 3, W: 0, D: 1, S: 2, A: 3 };
  document.addEventListener('keydown', function (e) {
    if (e.altKey) return;
    var mod = e.metaKey || e.ctrlKey;
    if (sheetOpen()) {
      if (e.key === 'Escape') { e.preventDefault(); closeSheet(); }
      return;
    }
    if (mod && (e.key === 'z' || e.key === 'Z')) { e.preventDefault(); undo(); return; }
    if (mod) return;
    unlockAudio();
    var k = KEYS[e.key];
    if (k != null) { e.preventDefault(); tilt(k); return; }
    if (e.key === 'z' || e.key === 'Z' || e.key === 'u' || e.key === 'U' || e.key === 'Backspace') { e.preventDefault(); undo(); return; }
    if (e.key === 'r' || e.key === 'R') { e.preventDefault(); restart(); return; }
    if (e.key === '1' || e.key === '2' || e.key === '3') { e.preventDefault(); selectTier(+e.key - 1, true); }
  });

  $('tabs').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tier]');
    if (b) selectTier(+b.dataset.tier, true);
  });
  $('undo').addEventListener('click', undo);
  $('restart').addEventListener('click', restart);
  $('mute').addEventListener('click', function () {
    save.muted = !save.muted;
    persist();
    if (!save.muted) unlockAudio();
    updateChrome();
  });
  $('streak').addEventListener('click', function () { showDone(null); });
  $('resultsbtn').addEventListener('click', function () { showDone(null); });
  $('winnext').addEventListener('click', function () {
    var next = +this.dataset.next;
    closeSheet();
    if (next >= 0) selectTier(next, true); else setTimeout(function () { showDone(null); }, 280);
  });
  $('winretry').addEventListener('click', function () { closeSheet(); restart(); });
  $('winresults').addEventListener('click', function () { showDone(null); });
  $('doneclose').addEventListener('click', closeSheet);
  $('rows').addEventListener('click', function (e) {
    var b = e.target.closest('[data-tier]');
    if (!b) return;
    closeSheet();
    selectTier(+b.dataset.tier, true);
  });
  $('share').addEventListener('click', doShare);
  $('reload').addEventListener('click', function () { location.reload(); });
  ['win', 'done'].forEach(function (id) {
    $(id).addEventListener('click', function (e) { if (e.target === this) closeSheet(); });   // tap outside the card
  });

  // ---------------------------------------------------------------- start

  var store = TD.storeUrl(CT, IOS);
  Array.prototype.forEach.call(document.querySelectorAll('#get, .cta'), function (a) { a.href = store; });
  $('openapp').hidden = !IOS;

  function unavailable(title, text) {
    $('msgtitle').textContent = title;
    $('msgtext').textContent = text;
    $('msg').hidden = false;
    $('app').hidden = true;
  }

  var last = 0, countdownAt = 0;
  function frame(now) {
    var dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    clock += dt;
    stepPlayback(dt);
    draw();
    if (openName === 'done' && clock > countdownAt) { countdownAt = clock + 15; updateCountdown(); }
    requestAnimationFrame(frame);
  }

  function start(data) {
    if (!data || !data.levels || data.levels.length !== 3) {
      unavailable("Today's puzzles aren't on the web yet",
        'Tiltwise Daily #' + NUMBER + ' (' + TD.label(DAY) + ') is waiting for you in the app, with 400 more levels.');
      return;
    }
    try {
      tiers = data.levels.map(makeTier);
    } catch (e) {
      unavailable('This puzzle needs the app', 'Something on today\'s board is new to the web version. Play it in Tiltwise.');
      return;
    }
    tiers.forEach(function (t, i) { replay(t, TC.parseMoves(rec.progress[i])); });   // resume where the player left off
    resize();
    selectTier(Math.max(0, firstUnsolved()), true);
    $('coach').textContent = TOUCH ? 'Swipe to tilt' : 'Arrow keys or swipe to tilt';
    $('coach').style.opacity = TD.solvedCount(rec) || tiers[cur].history.length ? 0 : 1;
    if (TD.allSolved(rec)) setTimeout(function () { showDone(null); }, 400);
    requestAnimationFrame(frame);
  }

  window.addEventListener('resize', resize);
  window.addEventListener('orientationchange', function () { setTimeout(resize, 120); });
  resize();

  // The day's boards: one small script per month, from this site (works from file:// too).
  (function load() {
    var month = DAY.slice(0, 7);
    var s = document.createElement('script');
    s.src = 'days/' + month + '.js';
    s.onload = function () { start((window.TILTWISE_DAYS || {})[DAY]); };
    s.onerror = function () { start(null); };
    document.head.appendChild(s);
  })();

  // Test hook (harmless): lets the headless checks drive the page without touch input.
  window.__tiltwiseDaily = {
    state: function () {
      var t = tiers[cur];
      return { day: DAY, number: NUMBER, tier: cur, level: t && t.level.id, par: t && t.level.par, moves: t && t.history.length,
               phase: view.phase, playing: !!view.playback, sheet: openName, solved: rec.solved.slice(), atPar: rec.atPar.slice(),
               best: rec.moves.slice(), streak: TD.visibleStreak(save, DAY), share: shareText(), store: store };
    },
    tilt: tilt,
    undo: undo,
    restart: restart,
    tier: function (i) { closeSheet(); selectTier(i, false); },
    /** Plays a move string ("URDL…") instantly; a solving string ends in the normal win flow. */
    play: function (moves) {
      closeSheet(); finishPlayback();
      tilted = true; $('coach').style.opacity = 0;
      var t = tiers[cur];
      TC.parseMoves(moves).forEach(function (d) {
        var s = tierState(t);
        if (s.failed || TC.isSolved(s)) return;
        var out = t.engine.tilt(s, d);
        if (out.changed) { t.history.push(d); t.states.push(out.state); }
      });
      snap(); saveProgress(); updateHud();
      if (TC.isSolved(tierState(t))) onWin();
    },
    close: closeSheet,
    showDone: function () { showDone(null); }
  };
})();
