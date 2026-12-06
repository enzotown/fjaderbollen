/* Fjäderbollen — håll fjäderbollen i luften. Barn 4–7 år.
   Kotten sparkar upp fjäderbollen; barnet trycker när den kommer ner och håller den i luften.
   Rösten räknar varje spark, en stjärna tänds var åttonde spark och tre stjärnor ger fest.
   Ingen förlust: faller bollen studsar den på gräset, säger "Oj, den föll!" och leken börjar om.
   Den fysiska leken är jianzi (Kina/Vietnam) — en fjäderboll som hålls uppe med foten. */
'use strict';

// Skolappar's snippet (kotten.js from skolappar.org) counts rounds for class mode; nothing else is sent.
const report = (name, value) => window.skolappar?.event(name, value);

const cv = document.getElementById('c');
const ctx = cv.getContext('2d');
const DPR = Math.min(window.devicePixelRatio || 1, 2);
let W = 0, H = 0, LAY = {};

const COL = {
  ink: '#4a3a26', dim: '#7b6a51', cream: '#fff8ec',
  sky1: '#ffe9bb', sky2: '#ffc57e', sky3: '#efa05b',
  sun: '#fff4cd', hill1: '#dba26c', hill2: '#bb7f48',
  grass1: '#9ac271', grass2: '#5f8d47', grassD: '#3f6b33',
  wood: '#b9753f', woodD: '#8a5227', leaf: '#5f9a45',
  star: '#ffcf4a', starEdge: '#d99a1f',
  play: '#7fc47c', ring: '#ffe9a8', cork: '#f4e5c6', corkD: '#dcc59c'
};

/* Röstens räkneord. Fler tal än tjugo räknas bara i siffrorna i HUD:en. */
const ORD = ['noll', 'ett', 'två', 'tre', 'fyra', 'fem', 'sex', 'sju', 'åtta', 'nio', 'tio',
  'elva', 'tolv', 'tretton', 'fjorton', 'femton', 'sexton', 'sjutton', 'arton', 'nitton', 'tjugo'];

const STJARN_MAL = 8;          // en stjärna var åttonde spark
const REKORD_NYCKEL = 'fjader-rekord';

const G = {
  mode: 'intro',              // intro | spel | fest
  count: 0, total: 0, best: 0,
  phase: 'nere',              // nere | luft
  boll: { x: 0, y: 0, vx: 0, vy: 0, r: 14 },
  kickT: 0, waveT: 0, nereT: 0, skak: 0,
  hintT: -99, plan: false, festSagd: false, nyttRekord: 0,
  startBtn: null, igenBtn: null,
  konfetti: [], queue: [], t: 0, blink: 0
};

/* ---------- ljud ---------- */
let audioCtx = null;
function unlockAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { audioCtx = null; }
  }
  if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
}
function tone(f, dur, vol, type, slide, delay) {
  if (!audioCtx) return;
  const t0 = audioCtx.currentTime + (delay || 0);
  try {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(60, slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol || 0.16, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(t0); o.stop(t0 + dur + 0.03);
  } catch (e) {}
}
function say(text, nu) { if (window.__rost && window.__rost(text, !!nu)) return; }
function sparkLjud(n) { tone(430 + Math.min(n, 20) * 16, 0.11, 0.11, 'sine', 780); }
function fallLjud() { tone(200, 0.16, 0.10, 'sine', 120); }
function stjarnLjud() { [659, 880, 1175].forEach((f, i) => tone(f, 0.20, 0.10, 'sine', f * 1.01, i * 0.09)); }
function festLjud() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 0.10, 'sine', f * 1.01, i * 0.10)); }

/* ---------- layout ---------- */
function layout() {
  W = Math.max(300, window.innerWidth);
  H = Math.max(320, window.innerHeight);
  cv.width = Math.round(W * DPR);
  cv.height = Math.round(H * DPR);
  cv.style.width = W + 'px';
  cv.style.height = H + 'px';

  const land = W > H;
  const s = Math.max(0.66, Math.min(1.35, Math.min(W, H) / 760));
  const topBar = Math.max(62, H * (land ? 0.13 : 0.115));
  const groundY = H * (land ? 0.80 : 0.83);

  LAY = { land: land, s: s, topBar: topBar, groundY: groundY };
  LAY.kx = W * 0.32;
  LAY.foot = { x: LAY.kx + 82 * s, y: groundY };
  LAY.kw = 150 * s;
  LAY.br = 15 * s;
  const rum = Math.max(120, groundY - topBar - 20 * s);
  LAY.A = Math.max(150 * s, Math.min(330 * s, rum * 0.72));   // bollens högsta höjd
  LAY.g = 3.55 * LAY.A;                                      // falltid ca 1,5 s
  LAY.zoneTop = groundY - LAY.A * 0.66;                      // här går det att sparka
  LAY.stars = { x: 84 + 15 * s, y: topBar * 0.5, r: 15 * s, gap: 36 * s };   // till höger om Kottens hörn (80 × 80)
  LAY.rekord = { x: W - 15 - 20 * s, y: topBar * 0.5 };

  /* Efter en vridning: håll bollen innanför scenen och hindra att den far iväg. */
  const b = G.boll;
  b.r = LAY.br;
  b.x = Math.min(Math.max(b.x || LAY.foot.x, b.r + 8), W - b.r - 8);
  if (b.y) b.y = Math.min(b.y, groundY - b.r - 2);
  const vmax = Math.sqrt(2 * LAY.g * LAY.A);
  if (Math.abs(b.vy) > vmax) b.vy = -vmax;

  G.startBtn = null;
  stallaUpp();
}

function stjarnor() { return Math.min(3, Math.floor(G.total / STJARN_MAL)); }

/* ---------- spel ---------- */
function schedule(delay, fn) { G.queue.push({ t: delay, fn: fn }); }

function kanSparka() {
  const b = G.boll;
  return G.phase === 'luft' && b.vy > 0 && b.y > LAY.zoneTop && b.y < LAY.groundY + 5 * LAY.s;
}

function startLuft() {
  const b = G.boll;
  const A = LAY.A * (0.9 + Math.random() * 0.2);
  b.x = LAY.foot.x + (Math.random() * 2 - 1) * 20 * LAY.s;
  b.y = LAY.groundY - 8 * LAY.s;
  b.vx = (Math.random() * 2 - 1) * 40 * LAY.s;
  b.vy = -Math.sqrt(2 * LAY.g * A);
  G.phase = 'luft';
  G.plan = false;
}

function sparka() {
  const b = G.boll;
  const A = LAY.A * (0.88 + Math.random() * 0.26);
  b.vy = -Math.sqrt(2 * LAY.g * A);
  const tx = LAY.foot.x + (Math.random() * 2 - 1) * 70 * LAY.s;
  b.vx = (tx - b.x) * 0.55;
  if (b.y > LAY.groundY - 7 * LAY.s) b.y = LAY.groundY - 7 * LAY.s;
  G.kickT = 0.20; G.waveT = 0.34;
  G.count++; G.total++;
  sparkLjud(G.count);
  if (G.count <= 20) say(ORD[G.count]);

  if (G.total % STJARN_MAL === 0 && G.total / STJARN_MAL <= 3) {
    konfetti(20);
    stjarnLjud();
    const n = G.total / STJARN_MAL;
    if (G.mode === 'spel') report('level', n);
    say(n === 1 ? 'En stjärna!' : n === 2 ? 'En stjärna till!' : 'Åh, tre stjärnor!', true);
    if (n === 3 && G.mode === 'spel') schedule(1.25, tillFest);
  }
  if (G.count > G.best) {
    G.best = G.count;
    G.nyttRekord = 1.6;
    try { localStorage.setItem(REKORD_NYCKEL, String(G.best)); } catch (e) {}
  }
}

function landa() {
  const b = G.boll;
  b.y = LAY.groundY - b.r;
  b.vy = -Math.abs(b.vy) * 0.30;
  b.vx *= 0.3;
  G.phase = 'nere'; G.nereT = 0; G.skak = 0.30;
  fallLjud();
  say(G.count > 0 ? 'Oj, den föll!' : 'Håll den i luften!', true);
  G.count = 0;
  if (G.mode === 'spel') report('hint'); // the ball fell: another try
  if (G.mode !== 'intro' && !G.plan) {
    G.plan = true;
    schedule(1.35, function () { G.plan = false; if (G.phase === 'nere' && G.mode !== 'intro') startLuft(); });
  }
}

function sparkaOm() {
  if (kanSparka()) { sparka(); return; }
  if (G.phase === 'luft' && G.boll.vy < 0 && G.t - G.hintT > 9) {
    G.hintT = G.t;
    say('Vänta tills den kommer ner!');
  }
}

function startSpel() {
  G.mode = 'spel'; G.count = 0; G.total = 0; G.festSagd = false;
  G.msg = ''; G.msgT = 0; G.konfetti.length = 0;
  startLuft();
  report('round_start');
  say('Håll fjäderbollen i luften!', true);
}

function tillFest() {
  if (G.mode === 'spel') report('round_done', 100); // three stars: the task is done
  G.mode = 'fest'; G.festSagd = true;
  konfetti(70); festLjud();
  say('Nu sparkar vi fritt!', true);
}

function konfetti(n) {
  const f = ['#ffcf4a', '#7fc47c', '#f08a6c', '#7bc7e8', '#fff8ec'];
  for (let i = 0; i < n; i++) {
    G.konfetti.push({
      x: Math.random() * W, y: -20 - Math.random() * H * 0.4,
      vx: (Math.random() * 2 - 1) * 90, vy: 40 + Math.random() * 120,
      w: 6 + Math.random() * 8, h: 8 + Math.random() * 10,
      col: f[i % f.length], tr: 0, vr: (Math.random() * 2 - 1) * 6
    });
  }
}

/* ---------- uppdatering ---------- */
function update(dt) {
  G.t += dt;
  if (G.kickT > 0) G.kickT -= dt;
  if (G.waveT > 0) G.waveT -= dt;
  if (G.skak > 0) G.skak -= dt;
  if (G.nyttRekord > 0) G.nyttRekord -= dt;
  G.blink += dt;

  for (let i = G.queue.length - 1; i >= 0; i--) {
    G.queue[i].t -= dt;
    if (G.queue[i].t <= 0) { const f = G.queue[i].fn; G.queue.splice(i, 1); f(); }
  }
  for (let i = G.konfetti.length - 1; i >= 0; i--) {
    const k = G.konfetti[i];
    k.vy += 800 * dt; k.x += k.vx * dt; k.y += k.vy * dt; k.tr += k.vr * dt;
    if (k.y > H + 40) G.konfetti.splice(i, 1);
  }

  if (G.phase === 'luft') {
    const b = G.boll;
    b.vy += LAY.g * dt;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    const m = b.r + 8;
    if (b.x < m) { b.x = m; b.vx = Math.abs(b.vx) * 0.5; }
    if (b.x > W - m) { b.x = W - m; b.vx = -Math.abs(b.vx) * 0.5; }
    if (b.vy > 0 && b.y + b.r >= LAY.groundY) landa();
  } else {
    G.nereT += dt;
    /* bollen rullar mjukt till ro vid foten medan vi väntar */
    const b = G.boll;
    b.x += (LAY.foot.x - b.x) * Math.min(1, dt * 3);
    b.y = Math.min(LAY.groundY - b.r, b.y + 600 * dt);
    b.vy = 0;
  }
}

/* ---------- ritning ---------- */
function rect(x, y, w, h, col) { ctx.fillStyle = col; ctx.fillRect(x, y, w, h); }
function px(x, y, size, col) { rect(x, y, size, size, col); }
function tri(x1, y1, x2, y2, x3, y3, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.lineTo(x3, y3); ctx.closePath(); ctx.fill();
}
function circle(x, y, r, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.3); ctx.fill(); }

function drawScen() {
  const g = ctx.createLinearGradient(0, 0, 0, LAY.groundY);
  g.addColorStop(0, COL.sky1); g.addColorStop(0.6, COL.sky2); g.addColorStop(1, COL.sky3);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, LAY.groundY);

  /* sol */
  const sx = W * 0.78, sy = LAY.topBar * 1.5;
  ctx.globalAlpha = 0.35; circle(sx, sy, 74 * LAY.s, COL.sun); ctx.globalAlpha = 1;
  circle(sx, sy, 46 * LAY.s, COL.sun);

  /* kullar */
  const hy = LAY.groundY - 46 * LAY.s;
  ctx.fillStyle = COL.hill1;
  ctx.beginPath(); ctx.ellipse(W * 0.18, hy + 22 * LAY.s, W * 0.38, 74 * LAY.s, 0, 0, 6.3); ctx.fill();
  ctx.fillStyle = COL.hill2;
  ctx.beginPath(); ctx.ellipse(W * 0.86, hy + 30 * LAY.s, W * 0.34, 64 * LAY.s, 0, 0, 6.3); ctx.fill();

  /* tallar */
  tall(W * 0.10, LAY.groundY, 210 * LAY.s);
  tall(W * 0.24, LAY.groundY, 150 * LAY.s);
  tall(W * 0.92, LAY.groundY, 236 * LAY.s);
  tall(W * 0.76, LAY.groundY, 158 * LAY.s);

  /* gräset */
  const gg = ctx.createLinearGradient(0, LAY.groundY, 0, H);
  gg.addColorStop(0, COL.grass1); gg.addColorStop(1, COL.grass2);
  ctx.fillStyle = gg; ctx.fillRect(0, LAY.groundY, W, H - LAY.groundY);
  rect(0, LAY.groundY, W, 3 * LAY.s, COL.grassD);

  /* tuvar och blommor — samma varje bildruta (fröade ur index) */
  const s = LAY.s;
  for (let i = 0; i < 26; i++) {
    const fx = (i * 137.5) % W;
    const fy = LAY.groundY + 10 * s + ((i * 53) % Math.max(1, H - LAY.groundY - 26 * s));
    px(fx, fy, 3 * s, 'rgba(63,107,51,.35)');
    if (i % 5 === 0) {
      px(fx + 6 * s, fy - 8 * s, 4 * s, '#f6e27a');
      px(fx + 6 * s, fy - 4 * s, 4 * s, '#f08a6c');
    }
  }
}

function tall(x, baseY, h) {
  const stam = Math.max(5, h * 0.075);
  rect(x - stam / 2, baseY - h * 0.24, stam, h * 0.24, COL.woodD);
  for (let i = 0; i < 3; i++) {
    const yy = baseY - h * 0.20 - i * h * 0.20;
    const ww = h * 0.46 * (1 - i * 0.24);
    tri(x - ww / 2, yy, x + ww / 2, yy, x, yy - h * 0.34, i === 1 ? '#4f8a3c' : COL.leaf);
  }
}

function kottenPlats() {
  const intro = G.mode === 'intro';
  return {
    x: intro ? W * (LAY.land ? 0.20 : 0.22) : LAY.kx,
    kw: intro ? LAY.kw * 0.9 : LAY.kw
  };
}

/* På startsidan står Kotten vid sidan och bollen vilar vid hennes fot,
   så att titel, knapp och den korta raden får mitten fri. */
function stallaUpp() {
  if (G.mode !== 'intro') return;
  const k = kottenPlats();
  G.boll.x = k.x + 74 * LAY.s;
  G.boll.y = LAY.groundY - G.boll.r;
  G.boll.vx = 0; G.boll.vy = 0;
  G.phase = 'nere';
}

function drawKotten() {
  const p = kottenPlats();
  const bob = (G.mode === 'fest') ? Math.abs(Math.sin(G.t * 3.1)) * 5 * LAY.s : 0;
  KOTTEN.drawAtFeet(ctx, p.x, LAY.groundY + bob, p.kw, { wave: G.waveT > 0 ? 1 : 0 });
}

function drawBoll() {
  const b = G.boll, r = b.r, s = LAY.s;
  const hojd = Math.max(0, LAY.groundY - b.y);
  const k = Math.min(1, 0.22 + hojd / (LAY.A * 1.4));

  /* skugga på gräset */
  ctx.globalAlpha = 0.22 * k;
  ctx.fillStyle = '#2f4d24';
  ctx.beginPath(); ctx.ellipse(b.x, LAY.groundY + 3 * s, r * (1.5 - k * 0.6), r * 0.42, 0, 0, 6.3); ctx.fill();
  ctx.globalAlpha = 1;

  /* ring när det går att sparka */
  if (kanSparka()) {
    const puls = 1 + 0.09 * Math.sin(G.t * 9);
    ctx.strokeStyle = COL.ring; ctx.lineWidth = 5 * s;
    ctx.beginPath(); ctx.arc(b.x, b.y, (r + 20 * s) * puls, 0, 6.3); ctx.stroke();
    ctx.globalAlpha = 0.30; ctx.strokeStyle = COL.ring; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(b.x, LAY.groundY); ctx.lineTo(b.x, b.y + r + 6 * s); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  /* fjädrarna */
  ctx.save();
  ctx.translate(b.x, b.y);
  const v = Math.max(-1, Math.min(1, b.vx / 220));
  ctx.rotate(v * 0.35);
  ctx.fillStyle = COL.cream;
  for (let i = -2; i <= 2; i++) {
    const dx = i * r * 0.34;
    ctx.beginPath();
    ctx.moveTo(dx - r * 0.16, -r * 0.55);
    ctx.lineTo(dx + r * 0.16, -r * 0.55);
    ctx.lineTo(dx + i * r * 0.30 + r * 0.30, -r * 2.5);
    ctx.lineTo(dx + i * r * 0.30 - r * 0.30, -r * 2.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = 'rgba(180,160,120,.5)'; ctx.lineWidth = 1; ctx.stroke();
  }
  /* korken */
  circle(0, 0, r, COL.cork);
  ctx.fillStyle = COL.corkD;
  ctx.beginPath(); ctx.arc(0, 0, r, 0.5, 2.6); ctx.fill();
  circle(-r * 0.34, -r * 0.34, r * 0.26, 'rgba(255,255,255,.75)');
  ctx.restore();
}

function drawStjarna(x, y, r, fylld) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5;
    const rr = (i % 2 === 0) ? r : r * 0.46;
    const px2 = x + Math.cos(a) * rr, py2 = y + Math.sin(a) * rr;
    if (i === 0) ctx.moveTo(px2, py2); else ctx.lineTo(px2, py2);
  }
  ctx.closePath();
  if (fylld) { ctx.fillStyle = COL.star; ctx.fill(); ctx.strokeStyle = COL.starEdge; ctx.lineWidth = 2; ctx.stroke(); }
  else { ctx.globalAlpha = 0.32; ctx.fillStyle = COL.cream; ctx.fill(); ctx.globalAlpha = 1; }
}

function drawHud() {
  const s = LAY.s;
  const n = stjarnor();
  for (let i = 0; i < 3; i++) {
    const x = LAY.stars.x + i * LAY.stars.gap;
    drawStjarna(x, LAY.stars.y, LAY.stars.r, i < n);
  }

  if (G.mode !== 'intro') {
    const txt = String(G.count);
    ctx.font = 'bold ' + Math.round(46 * s) + 'px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const cy = LAY.topBar * 0.5;
    ctx.lineWidth = 6 * s; ctx.strokeStyle = 'rgba(74,58,38,.55)';
    ctx.strokeText(txt, W * 0.5, cy);
    ctx.fillStyle = COL.cream;
    ctx.fillText(txt, W * 0.5, cy);
  }

  /* rekordflaggan uppe till höger */
  if (G.best > 0) {
    const x = LAY.rekord.x, y = LAY.rekord.y, r = 13 * s;
    const lys = G.nyttRekord > 0;
    ctx.strokeStyle = COL.woodD; ctx.lineWidth = 3 * s;
    ctx.beginPath(); ctx.moveTo(x - r * 0.9, y - r * 1.5); ctx.lineTo(x - r * 0.9, y + r * 1.5); ctx.stroke();
    ctx.fillStyle = lys ? COL.star : '#f08a6c';
    ctx.beginPath();
    ctx.moveTo(x - r * 0.9, y - r * 1.4);
    ctx.lineTo(x + r * 1.5, y - r * 0.75);
    ctx.lineTo(x - r * 0.9, y - r * 0.1);
    ctx.closePath(); ctx.fill();
    ctx.font = 'bold ' + Math.round(15 * s) + 'px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'right'; ctx.textBaseline = 'middle';
    ctx.fillStyle = COL.cream;
    ctx.fillText(String(G.best), x - r * 1.3, y + r * 1.6);
  }
}

function drawIntro() {
  const s = LAY.s;
  const cy = H * (LAY.land ? 0.30 : 0.32);
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold ' + Math.round(58 * s) + 'px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 8 * s; ctx.strokeStyle = 'rgba(74,58,38,.5)';
  ctx.strokeText('Fjäderbollen', W * 0.5, cy);
  ctx.fillStyle = COL.cream;
  ctx.fillText('Fjäderbollen', W * 0.5, cy);

  ctx.font = 'bold ' + Math.round(25 * s) + 'px "Trebuchet MS", sans-serif';
  ctx.fillStyle = 'rgba(74,58,38,.85)';
  ctx.fillText('Håll den i luften!', W * 0.5, cy + 46 * s);

  const r = 42 * s;
  const by = H * (LAY.land ? 0.50 : 0.52);
  G.startBtn = drawVidareCtx(ctx, W * 0.5, by, G.t, 'play', COL.play, r);

  /* den korta raden i en ljus pill — den sitter under knappen */
  const tw = ctx.measureText('Tryck när bollen kommer ner').width;
  ctx.font = 'bold ' + Math.round(15 * s) + 'px "Trebuchet MS", sans-serif';
  const tw2 = ctx.measureText('Tryck när bollen kommer ner').width;
  const pw = Math.max(tw, tw2) + 26 * s, ph = 30 * s;
  const py = by + r * 2.2 + 6 * s;
  ctx.fillStyle = 'rgba(255,248,236,.9)';
  rr(W * 0.5 - pw / 2, py, pw, ph, ph / 2);
  ctx.fillStyle = COL.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('Tryck när bollen kommer ner', W * 0.5, py + ph / 2);
}

function rr(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawVidareCtx(c, cx, cy, time, typ, tint, r) {
  r = r || 46;
  const k = 1 + 0.035 * Math.sin(time * 6.2), R = r * k;
  c.save();
  c.fillStyle = 'rgba(0,0,0,.10)';
  c.beginPath(); c.ellipse(cx, cy + R * 0.14, R * 2.08, R * 2.0, 0, 0, 6.3); c.fill();
  c.fillStyle = '#fff';
  c.beginPath(); c.arc(cx, cy, R * 2.2, 0, 6.3); c.fill();
  c.fillStyle = tint || '#63bda8';
  c.beginPath(); c.arc(cx, cy, R * 2.0, 0, 6.3); c.fill();
  c.fillStyle = '#fff';
  if (typ === 'play') {
    c.beginPath();
    c.moveTo(cx - R * 0.28, cy - R * 0.40);
    c.lineTo(cx - R * 0.28, cy + R * 0.40);
    c.lineTo(cx + R * 0.50, cy);
    c.closePath(); c.fill();
  } else if (typ === 'again') {
    c.strokeStyle = '#fff'; c.lineWidth = R * 0.2; c.lineCap = 'round';
    c.beginPath(); c.arc(cx, cy, R * 0.66, -2.9, 2.0); c.stroke();
    c.fillStyle = '#fff';
    c.beginPath();
    c.moveTo(cx + R * 0.22, cy - R * 0.86);
    c.lineTo(cx + R * 1.0, cy - R * 0.6);
    c.lineTo(cx + R * 0.42, cy - R * 0.16);
    c.closePath(); c.fill();
  } else {
    c.fillRect(cx - R * 0.44, cy - R * 0.105, R * 0.66, R * 0.21);
    c.beginPath();
    c.moveTo(cx + R * 0.14, cy - R * 0.42);
    c.lineTo(cx + R * 0.14, cy + R * 0.42);
    c.lineTo(cx + R * 0.56, cy);
    c.closePath(); c.fill();
  }
  c.restore();
  return { x: cx - R - 12, y: cy - R - 12, w: (R + 12) * 2, h: (R + 12) * 2 };
}

function drawFest() {
  const s = LAY.s;
  const r = 34 * s;
  const textH = 26 * s;
  /* knappen och raden under ska båda rymmas över nederkanten (och ovanför Lgr22-märket) */
  const x = W - r * 2.4 - 22 * s;
  const y = H - 14 * s - textH - r * 2.25;
  G.igenBtn = drawVidareCtx(ctx, x, y, G.t, 'again', '#f0a05c', r);
  ctx.font = 'bold ' + Math.round(14 * s) + 'px "Trebuchet MS", sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  const tw = ctx.measureText('Börja om').width + 22 * s;
  ctx.fillStyle = 'rgba(255,248,236,.9)';
  rr(x - tw / 2, y + r * 2.2, tw, textH, textH / 2);
  ctx.fillStyle = COL.ink;
  ctx.fillText('Börja om', x, y + r * 2.2 + textH / 2);
}

function drawKonfetti() {
  for (let i = 0; i < G.konfetti.length; i++) {
    const k = G.konfetti[i];
    ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.tr);
    rect(-k.w / 2, -k.h / 2, k.w, k.h, k.col);
    ctx.restore();
  }
}

function draw() {
  try {
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sh = G.skak > 0 ? Math.sin(G.t * 70) * G.skak * 9 : 0;
    ctx.save(); ctx.translate(sh, 0);
    drawScen();
    drawKotten();
    drawBoll();
    ctx.restore();
    drawHud();
    if (G.mode === 'intro') drawIntro();
    else if (G.mode === 'fest') drawFest();
    drawKonfetti();
  } catch (e) {
    (window.__errs = window.__errs || []).push(String(e && e.message));
  }
}

/* ---------- inmatning ---------- */
function pos(e) {
  const r = cv.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}
function iRuta(p, b) {
  return !!b && p.x > b.x && p.x < b.x + b.w && p.y > b.y && p.y < b.y + b.h;
}

cv.addEventListener('pointerdown', function (e) {
  unlockAudio();
  e.preventDefault();
  const p = pos(e);
  if (G.mode === 'intro') { if (iRuta(p, G.startBtn)) startSpel(); return; }
  if (G.mode === 'fest') { if (iRuta(p, G.igenBtn)) { startSpel(); return; } sparkaOm(); return; }
  sparkaOm();
}, { passive: false });

window.addEventListener('resize', layout);
window.addEventListener('orientationchange', function () { setTimeout(layout, 250); });

/* ---------- loop ---------- */
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

/* rekordet kommer ihåg på enheten */
try { G.best = parseInt(localStorage.getItem(REKORD_NYCKEL) || '0', 10) || 0; } catch (e) { G.best = 0; }

layout();
requestAnimationFrame(frame);

/* ---------- testkrok ---------- */
window.__fj = {
  state: function () {
    return {
      mode: G.mode, count: G.count, total: G.total, stars: stjarnor(), best: G.best,
      phase: G.phase, kan: kanSparka(), plan: G.plan,
      boll: { x: Math.round(G.boll.x), y: Math.round(G.boll.y), vy: Math.round(G.boll.vy) },
      A: Math.round(LAY.A), g: Math.round(LAY.g), zoneTop: Math.round(LAY.zoneTop),
      groundY: Math.round(LAY.groundY), foot: { x: Math.round(LAY.foot.x), y: Math.round(LAY.groundY) },
      errs: (window.__errs || []).slice(-4)
    };
  },
  start: function () { startSpel(); return G.mode; },
  tap: function () { sparkaOm(); return { count: G.count, kan: kanSparka() }; },
  tick: function (n) { for (let i = 0; i < (n || 30); i++) update(0.033); return G.mode; },
  boll: function (x, y, vx, vy) { G.boll.x = x; G.boll.y = y; G.boll.vx = vx; G.boll.vy = vy; G.phase = 'luft'; return kanSparka(); },
  slapp: function () { G.boll.y = LAY.groundY - 4; G.boll.x = LAY.foot.x; G.boll.vy = 120; G.phase = 'luft'; update(0.033); return G.mode; },
  fest: function () { tillFest(); return G.mode; },
  layout: function () { layout(); return { W: W, H: H, A: Math.round(LAY.A) }; },
  rects: function () {
    return {
      W: W, H: H, land: !!LAY.land, s: LAY.s,
      groundY: Math.round(LAY.groundY), kx: Math.round(LAY.kx), kw: Math.round(LAY.kw),
      topBar: Math.round(LAY.topBar),
      start: G.startBtn ? { x: Math.round(G.startBtn.x), y: Math.round(G.startBtn.y), w: Math.round(G.startBtn.w), h: Math.round(G.startBtn.h) } : null,
      igen: G.igenBtn ? { x: Math.round(G.igenBtn.x), y: Math.round(G.igenBtn.y), w: Math.round(G.igenBtn.w), h: Math.round(G.igenBtn.h) } : null,
      stars: { x: Math.round(LAY.stars.x), y: Math.round(LAY.stars.y), gap: Math.round(LAY.stars.gap) }
    };
  }
};
