// ---------- sets.js : stage sets, props, icons and UI (badge, chips, meter, titles) for wikiHow reels ----------
// First built for the Sag x Scorpio reel (style target: flat 2D stage sets, wooden floor, curtains, gold badges, chunky captions).
const GOLD1 = '#ffd34d', GOLD2 = '#f2b02e', UI_INK = '#2a1a2e', YEL = '#ffd23a';
const FLOOR_Y = 1120;

// ---------- backdrops ----------
function vgrad(ctx, x, y, w, h, stops) {
  const g = ctx.createLinearGradient(0, y, 0, y + h); stops.forEach(([o, c]) => g.addColorStop(o, c)); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
}
// wooden stage floor in perspective
function woodFloor(ctx, y0 = FLOOR_Y, base = '#8a4a2e', dark = '#6a341f', light = '#a35c39') {
  vgrad(ctx, -400, y0, 1880, 1300, [[0, light], [1, base]]);
  ctx.save();
  // planks converging on a point far above
  const vx = 540, vy = -1400;
  for (let i = -14; i <= 14; i++) {
    const bx = 540 + i * 150; const k = (y0 - vy) / (2400 - vy);
    const tx = vx + (bx - vx) * k;
    line(ctx, tx, y0, bx, 2400, 4, dark);
  }
  // cross seams
  for (let r = 0; r < 9; r++) {
    const y = y0 + Math.pow(r / 8, 1.6) * 900; ctx.globalAlpha = .35; line(ctx, -400, y, 1480, y, 3, dark); ctx.globalAlpha = 1;
  }
  // front edge shadow + highlight lip
  ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.fillRect(-400, y0, 1880, 16);
  ctx.fillStyle = 'rgba(255,220,180,.25)'; ctx.fillRect(-400, y0 - 6, 1880, 6);
  ctx.restore();
}
// pleated curtains across the back wall
function curtains(ctx, col = '#6b2f5e', y0 = -200, y1 = FLOOR_Y, x0 = -300, x1 = 1380, pleat = 70) {
  ctx.fillStyle = col; ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
  for (let x = x0; x < x1; x += pleat) {
    const g = ctx.createLinearGradient(x, 0, x + pleat, 0);
    g.addColorStop(0, 'rgba(0,0,0,.28)'); g.addColorStop(.35, 'rgba(255,255,255,.10)'); g.addColorStop(.6, 'rgba(255,255,255,.04)'); g.addColorStop(1, 'rgba(0,0,0,.30)');
    ctx.fillStyle = g; ctx.fillRect(x, y0, pleat, y1 - y0);
  }
  // valance
  ctx.fillStyle = mix(col, '#000000', .25); ctx.fillRect(x0, y0, x1 - x0, 260 - y0);
  for (let x = x0; x < x1; x += 120) { ctx.beginPath(); ctx.arc(x + 60, 260, 60, 0, Math.PI); ctx.fill(); }
}
function spotlights(ctx, xs, col = 'rgba(255,240,200,', a = .22, top = 150, bottom = 1500) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  xs.forEach(x => {
    const g = ctx.createLinearGradient(0, top, 0, bottom); g.addColorStop(0, col + a + ')'); g.addColorStop(1, col + '0)');
    path(ctx, [[x - 40, top], [x + 40, top], [x + 260, bottom], [x - 260, bottom]]); ctx.fillStyle = g; ctx.fill();
    const r = ctx.createRadialGradient(x, bottom - 170, 10, x, bottom - 170, 300); r.addColorStop(0, col + (a * .9) + ')'); r.addColorStop(1, col + '0)');
    ctx.fillStyle = r; ctx.beginPath(); ctx.ellipse(x, bottom - 170, 300, 80, 0, 0, TAU); ctx.fill();
  });
  ctx.restore();
}
function bunting(ctx, y, cols = ['#ffd23a', '#4fd1c5', '#ff6b8b', '#ffffff'], t = 0) {
  ctx.save(); ctx.beginPath(); ctx.moveTo(-50, y); ctx.quadraticCurveTo(540, y + 50, 1130, y); ctx.lineWidth = 4; ctx.strokeStyle = '#3a2430'; ctx.stroke();
  for (let i = 0; i < 16; i++) {
    const u = i / 15; const x = -50 + u * 1180; const yy = y + 4 * u * (1 - u) * 50 * 1 + Math.sin(t * 2 + i) * 2;
    path(ctx, [[x - 30, yy], [x + 30, yy], [x, yy + 60]]); ctx.fillStyle = cols[i % cols.length]; ctx.fill();
  }
  ctx.restore();
}
function stringLights(ctx, y, t = 0) {
  ctx.save(); ctx.beginPath(); ctx.moveTo(-50, y); ctx.quadraticCurveTo(540, y + 70, 1130, y); ctx.lineWidth = 3; ctx.strokeStyle = '#2a1a22'; ctx.stroke();
  for (let i = 0; i < 18; i++) {
    const u = i / 17, x = -50 + u * 1180, yy = y + 4 * u * (1 - u) * 70 + 10;
    const tw = .7 + .3 * Math.sin(t * 3 + i * 1.7);
    ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, yy, 2, x, yy, 34); g.addColorStop(0, `rgba(255,220,140,${.6 * tw})`); g.addColorStop(1, 'rgba(255,200,120,0)'); ctx.fillStyle = g; ctx.fillRect(x - 40, yy - 40, 80, 80);
    ctx.globalCompositeOperation = 'source-over'; circle(ctx, x, yy, 9); ctx.fillStyle = '#ffe9a8'; ctx.fill();
  }
  ctx.restore();
}
function starSky(ctx, top = '#1b1442', bot = '#4a2d6e', t = 0, n = 90, seed = 7) {
  vgrad(ctx, -400, -400, 1880, FLOOR_Y + 400, [[0, top], [1, bot]]);
  const R = rng(seed);
  for (let i = 0; i < n; i++) { const x = R() * 1300 - 110, y = R() * (FLOOR_Y - 200) - 50, r = 1.5 + R() * 3.5; const a = .45 + .55 * Math.abs(Math.sin(t * (1 + R() * 2) + i)); ctx.globalAlpha = a; circle(ctx, x, y, r); ctx.fillStyle = '#fff6d8'; ctx.fill(); }
  ctx.globalAlpha = 1;
}
function hillsBack(ctx, base, col, amp, seed, step = 160) {
  const R = rng(seed); ctx.beginPath(); ctx.moveTo(-400, base + 400);
  for (let x = -400; x <= 1500; x += step) ctx.lineTo(x, base - amp * (.4 + R() * .6));
  ctx.lineTo(1500, base + 400); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
}
function mountains(ctx, base, col, seed, snow) {
  const R = rng(seed); const peaks = [];
  ctx.beginPath(); ctx.moveTo(-400, base);
  for (let x = -400; x <= 1500; x += 260) { const h = 220 + R() * 260; peaks.push([x + 130, base - h]); ctx.lineTo(x + 130, base - h); ctx.lineTo(x + 260, base - 40 - R() * 60); }
  ctx.lineTo(1500, base + 300); ctx.lineTo(-400, base + 300); ctx.closePath(); ctx.fillStyle = col; ctx.fill();
  if (snow) peaks.forEach(([x, y]) => { path(ctx, [[x, y], [x + 45, y + 60], [x + 15, y + 50], [x - 10, y + 70], [x - 45, y + 60]]); ctx.fillStyle = snow; ctx.fill(); });
}
function pine(ctx, x, y, s, col = '#24553f') {
  for (let i = 0; i < 3; i++) { const w = (1 - i * .25) * 60 * s, yy = y - i * 45 * s; path(ctx, [[x - w, yy], [x + w, yy], [x, yy - 90 * s]]); ctx.fillStyle = col; ctx.fill(); }
  ctx.fillStyle = '#4a2c1c'; ctx.fillRect(x - 8 * s, y, 16 * s, 30 * s);
}
function moon(ctx, x, y, r) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, r * .5, x, y, r * 3); g.addColorStop(0, 'rgba(255,240,200,.35)'); g.addColorStop(1, 'rgba(255,240,200,0)'); ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6); ctx.restore();
  circle(ctx, x, y, r); ctx.fillStyle = '#fff3cf'; ctx.fill(); circle(ctx, x - r * .3, y - r * .2, r * .18); ctx.fillStyle = '#efdcae'; ctx.fill(); circle(ctx, x + r * .3, y + r * .3, r * .12); ctx.fill();
}
function skyline(ctx, base, t = 0, col = '#2b2350', win = '#ffd77a', seed = 4) {
  const R = rng(seed); let x = -300;
  while (x < 1400) {
    const w = 90 + R() * 120, h = 180 + R() * 380; ctx.fillStyle = col; ctx.fillRect(x, base - h, w, h + 400);
    for (let wy = base - h + 25; wy < base - 20; wy += 42) for (let wx = x + 16; wx < x + w - 24; wx += 34) if (R() > .55) { ctx.fillStyle = win; ctx.globalAlpha = .8; ctx.fillRect(wx, wy, 16, 22); ctx.globalAlpha = 1; }
    x += w + 10;
  }
}
function jupiter(ctx, x, y, r, t = 0) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, r * .8, x, y, r * 2.2); g.addColorStop(0, 'rgba(255,200,150,.35)'); g.addColorStop(1, 'rgba(255,200,150,0)'); ctx.fillStyle = g; ctx.fillRect(x - r * 2.5, y - r * 2.5, r * 5, r * 5); ctx.restore();
  ctx.save(); circle(ctx, x, y, r); ctx.clip();
  const bands = ['#e9c9a0', '#c98e5c', '#f1dcc0', '#b7744a', '#ecd2ae', '#c2845a', '#e6c39a', '#a9643f', '#efd7b6'];
  bands.forEach((c, i) => { ctx.fillStyle = c; ctx.fillRect(x - r, y - r + i * (2 * r / bands.length), 2 * r, 2 * r / bands.length + 1); });
  ellipse(ctx, x + r * .3 + Math.sin(t * .4) * 4, y + r * .32, r * .22, r * .12); ctx.fillStyle = '#c0533a'; ctx.fill();
  ctx.fillStyle = 'rgba(40,10,40,.25)'; ctx.beginPath(); ctx.arc(x + r * .35, y + r * .2, r * 1.05, 0, TAU); ctx.arc(x - r * .2, y - r * .2, r * 1.05, 0, TAU, true); ctx.fill();
  ctx.restore();
  circle(ctx, x, y, r); ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(60,30,40,.6)'; ctx.stroke();
}
function cafeWall(ctx, t) {
  vgrad(ctx, -400, -400, 1880, FLOOR_Y + 400, [[0, '#2f6f73'], [1, '#3f8a86']]);
  // wainscot
  ctx.fillStyle = '#245a5d'; ctx.fillRect(-400, FLOOR_Y - 260, 1880, 260);
  for (let x = -380; x < 1480; x += 110) { rrect(ctx, x, FLOOR_Y - 235, 80, 200, 8); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fill(); }
  // window with night sky
  rrect(ctx, 330, 430, 420, 380, 20); ctx.fillStyle = '#f3e6cf'; ctx.fill();
  rrect(ctx, 350, 450, 380, 340, 12); const g = ctx.createLinearGradient(0, 450, 0, 790); g.addColorStop(0, '#22214f'); g.addColorStop(1, '#7a4f8e'); ctx.fillStyle = g; ctx.fill();
  ctx.save(); rrect(ctx, 350, 450, 380, 340, 12); ctx.clip(); moon(ctx, 640, 540, 38); skyline(ctx, 800, t, '#1a1838', '#ffd77a', 9); ctx.restore();
  ctx.fillStyle = '#f3e6cf'; ctx.fillRect(536, 450, 10, 340); ctx.fillRect(350, 615, 380, 10);
  // shelves with plants
  ctx.fillStyle = '#7a4a2c'; ctx.fillRect(40, 560, 230, 16); ctx.fillRect(810, 560, 230, 16);
  for (const [x, c] of [[90, '#e86a4a'], [180, '#f2c14e'], [860, '#7fc4e8'], [960, '#e86a9a']]) { rrect(ctx, x - 25, 500, 50, 60, 8); ctx.fillStyle = c; ctx.fill(); ellipse(ctx, x, 488, 34, 22); ctx.fillStyle = '#3fa35b'; ctx.fill(); }
}
function warmGlow(ctx, x, y, r, col = '255,200,120', a = .35) {
  ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(x, y, 10, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
}
function pendantLamp(ctx, x, y) {
  line(ctx, x, -200, x, y - 40, 4, '#1f1a22');
  ctx.beginPath(); ctx.moveTo(x - 70, y + 20); ctx.lineTo(x - 30, y - 40); ctx.lineTo(x + 30, y - 40); ctx.lineTo(x + 70, y + 20); ctx.closePath(); fillStroke(ctx, '#f2b02e', 5);
  warmGlow(ctx, x, y + 60, 360, '255,210,140', .35);
}
function cafeTable(ctx, x, y) {
  rrect(ctx, x - 16, y, 32, 210, 6); fillStroke(ctx, '#5a3420', 5);
  ellipse(ctx, x, y + 210, 90, 18); fillStroke(ctx, '#5a3420', 5);
  ellipse(ctx, x, y, 170, 34); fillStroke(ctx, '#f3e6cf', 6);
  for (const dx of [-70, 70]) { rrect(ctx, x + dx - 26, y - 62, 52, 58, 10); fillStroke(ctx, dx < 0 ? '#ff8a5c' : '#3b2b4f', 5); ctx.beginPath(); ctx.arc(x + dx + 30, y - 34, 14, -1.3, 1.3); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke(); }
}
function plinth(ctx, x, y, w = 200, h = 70) {
  rrect(ctx, x - w / 2, y - h, w, h, 6); fillStroke(ctx, '#f4efe6', 0); ctx.fillStyle = '#d9d1c4'; ctx.fillRect(x - w / 2, y - h, w, 14);
  ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x + w * .2, y - h, w * .3, h);
}

// ---------- icons ----------
function flameIcon(ctx, x, y, s, t = 0) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * (1 + Math.sin(t * 9) * .04));
  const f = (sc, col) => { ctx.beginPath(); ctx.moveTo(0, -60 * sc); ctx.bezierCurveTo(40 * sc, -20 * sc, 50 * sc, 20 * sc, 0, 50 * sc); ctx.bezierCurveTo(-50 * sc, 20 * sc, -35 * sc, -15 * sc, -10 * sc, -30 * sc); ctx.bezierCurveTo(-5 * sc, -10 * sc, 5 * sc, -35 * sc, 0, -60 * sc); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); };
  f(1.15, '#e2432a'); f(.85, '#ff8a2a'); ctx.translate(0, 14); f(.5, '#ffd84a');
  ctx.restore();
}
function dropIcon(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  ctx.beginPath(); ctx.moveTo(0, -62); ctx.bezierCurveTo(30, -20, 48, 5, 48, 22); ctx.arc(0, 22, 48, 0, Math.PI); ctx.bezierCurveTo(-48, 5, -30, -20, 0, -62); ctx.closePath(); fillStroke(ctx, '#3aa0e8', 6, '#163a66');
  ellipse(ctx, -18, 20, 9, 18, .3); ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fill();
  ctx.restore();
}
function heartPath(ctx, x, y, s) {
  ctx.beginPath(); ctx.moveTo(x, y + s * .35);
  ctx.bezierCurveTo(x - s * 1.1, y - s * .35, x - s * .5, y - s * 1.05, x, y - s * .45);
  ctx.bezierCurveTo(x + s * .5, y - s * 1.05, x + s * 1.1, y - s * .35, x, y + s * .35); ctx.closePath();
}
function heart(ctx, x, y, s, col = '#ff4d6d', lw = 0) { heartPath(ctx, x, y, s); fillStroke(ctx, col, lw || s * .09, '#5a1426'); ellipse(ctx, x - s * .38, y - s * .45, s * .13, s * .08, -.6); ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.fill(); }
// a small scorpion, the Scorpio emblem (drawn as a chest patch or a floating icon)
function scorpionIcon(ctx, x, y, s, col = '#ffd23a') {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = col; ctx.fillStyle = col; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  ellipse(ctx, 0, 6, 14, 20); ctx.fill();
  // tail curling up over the back
  ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(0, 22); ctx.bezierCurveTo(0, 46, 34, 40, 30, 6); ctx.bezierCurveTo(28, -14, 14, -26, 4, -18); ctx.stroke();
  path(ctx, [[4, -26], [-8, -16], [6, -12]]); ctx.fill();
  // claws
  ctx.lineWidth = 5;
  for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 8, -8); ctx.lineTo(sd * 22, -22); ctx.stroke(); ctx.beginPath(); ctx.arc(sd * 25, -28, 8, 0, TAU); ctx.fill(); }
  for (let i = 0; i < 3; i++) for (const sd of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sd * 10, 0 + i * 9); ctx.lineTo(sd * 24, 6 + i * 9); ctx.stroke(); }
  ctx.restore();
}
// Sag's bow and arrow, as a castFig prop
function sagBow(ctx, k, hand, ang, side) {
  if (k !== 'L') return;
  ctx.save(); ctx.translate(hand[0], hand[1]); ctx.rotate(ang - 1.57 + .2);
  ctx.beginPath(); ctx.arc(0, 0, .13, -1.3, 1.3); ctx.lineWidth = .024; ctx.strokeStyle = '#a8622a'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(Math.cos(-1.3) * .13, Math.sin(-1.3) * .13); ctx.lineTo(Math.cos(1.3) * .13, Math.sin(1.3) * .13); ctx.lineWidth = .007; ctx.strokeStyle = '#f4ead6'; ctx.stroke();
  ctx.restore();
}
function quiver(ctx, x, y, s, flip = 1) {
  // a quiver over the shoulder, drawn before the figure so it sits behind it; (x, y) = shoulder point
  ctx.save(); ctx.translate(x, y); ctx.scale(s * flip, s); ctx.rotate(-.45);
  rrect(ctx, -.045, -.10, .09, .26, .03); fillStroke(ctx, '#8a4a22', .012);
  for (let i = 0; i < 3; i++) { const ax = -.025 + i * .025; line(ctx, ax, -.10, ax, -.20, .008, '#5a3a20'); path(ctx, [[ax - .018, -.20], [ax + .018, -.20], [ax, -.235]]); ctx.fillStyle = ['#ff6b4a', '#ffd23a', '#7b3fc4'][i]; ctx.fill(); }
  ctx.restore();
}
function crystalBall(ctx, x, y, r, t) {
  warmGlow(ctx, x, y, r * 3.2, '170,120,255', .45);
  rrect(ctx, x - r * .7, y + r * .75, r * 1.4, r * .4, 8); fillStroke(ctx, '#3a2a4a', 5);
  circle(ctx, x, y, r); const g = ctx.createRadialGradient(x - r * .3, y - r * .3, 4, x, y, r); g.addColorStop(0, '#f4e8ff'); g.addColorStop(.5, '#b58cff'); g.addColorStop(1, '#5a3aa8'); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = '#2a1a44'; ctx.stroke();
  for (let i = 0; i < 3; i++) { const a = t * 2 + i * 2.1; sparkle(ctx, x + Math.cos(a) * r * .45, y + Math.sin(a) * r * .35, r * .18, .9); }
}
function bubble(ctx, x, y, w, h, tailX, tailY, fill = '#fff') {
  ctx.beginPath(); ctx.roundRect(x - w / 2, y - h / 2, w, h, Math.min(40, h / 2));
  ctx.moveTo(x - 20 + (tailX > x ? 30 : -30) * 0, y + h / 2 - 2); ctx.lineTo(tailX, tailY); ctx.lineTo(x + 26 * Math.sign(tailX - x || 1), y + h / 2 - 2);
  fillStroke(ctx, fill, 6);
}
function rope(ctx, x0, y0, x1, y1, sag = 60, cut = 0) {
  ctx.save(); ctx.lineWidth = 9; ctx.strokeStyle = '#c99a5a'; ctx.lineCap = 'round';
  const mx = (x0 + x1) / 2, my = Math.max(y0, y1) + sag;
  if (cut <= 0) { ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(mx, my, x1, y1); ctx.stroke(); ctx.setLineDash([10, 12]); ctx.lineWidth = 3; ctx.strokeStyle = '#8a6430'; ctx.stroke(); }
  else { // snapped: two ends drop
    ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + 60, y0 + 140 * cut, x0 + 120, y0 + 220 * cut); ctx.stroke();
  }
  ctx.restore();
}
function confetti(ctx, t, n = 60, seed = 5, a = 1) {
  if (a <= 0) return; const R = rng(seed); const cols = ['#ffd23a', '#ff6b8b', '#4fd1c5', '#7b3fc4', '#ffffff', '#ff8a2a'];
  ctx.save(); ctx.globalAlpha = a;
  for (let i = 0; i < n; i++) { const x = R() * 1200 - 60 + Math.sin(t * 2 + i) * 30, sp = 180 + R() * 260, y = ((R() * 2000 + t * sp) % 2100) - 150; ctx.save(); ctx.translate(x, y); ctx.rotate(t * (2 + R() * 4) + i); ctx.fillStyle = cols[i % cols.length]; ctx.fillRect(-9, -5, 18, 10); ctx.restore(); }
  ctx.restore();
}

// ---------- UI (screen space) ----------
function lil(ctx, str, x, y, size, fill = '#fff', stroke = UI_INK, sw = 0, align = 'center') {
  ctx.font = `${size}px "Lilita One"`; ctx.textAlign = align; ctx.textBaseline = 'middle';
  if (sw) { ctx.lineWidth = sw; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.strokeText(str, x, y); }
  ctx.fillStyle = fill; ctx.fillText(str, x, y);
}
function lilW(ctx, str, size) { ctx.font = `${size}px "Lilita One"`; return ctx.measureText(str).width; }
function popK(t, t0, d = .28) { return t < t0 ? 0 : backOut(clamp((t - t0) / d)); }
// the series tag, top left
function seriesTag(ctx, label = 'ZODIAC MATCH #1', x = 100, y = 250, k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
  const w = lilW(ctx, label, 30) + 40;
  rrect(ctx, 0, -24, w, 48, 14); ctx.fillStyle = 'rgba(30,14,34,.35)'; ctx.fill();
  rrect(ctx, 0, -27, w, 48, 14); const g = ctx.createLinearGradient(0, -27, 0, 21); g.addColorStop(0, GOLD1); g.addColorStop(1, GOLD2); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = UI_INK; ctx.stroke();
  lil(ctx, label, w / 2, -2, 30, UI_INK, UI_INK, 0);
  ctx.restore();
}
// gold circle badge with a score (reference: "#10" medallion)
function scoreBadge(ctx, x, y, r, main, small = '/10', k = 1) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate((1 - Math.min(1, k)) * -.4);
  circle(ctx, 4, 8, r); ctx.fillStyle = 'rgba(20,8,24,.35)'; ctx.fill();
  circle(ctx, 0, 0, r); const g = ctx.createRadialGradient(-r * .3, -r * .4, r * .1, 0, 0, r); g.addColorStop(0, '#fff0a8'); g.addColorStop(.6, GOLD1); g.addColorStop(1, GOLD2); ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = r * .09; ctx.strokeStyle = '#fff6d6'; ctx.stroke();
  circle(ctx, 0, 0, r * .84); ctx.lineWidth = r * .035; ctx.strokeStyle = 'rgba(160,100,20,.55)'; ctx.stroke();
  const ms = r * (small ? 0.95 : 1.05), ss = r * .42;
  const mw = lilW(ctx, main, ms), sw = small ? lilW(ctx, small, ss) : 0; const tot = mw + sw;
  lil(ctx, main, -tot / 2 + mw / 2, r * .04, ms, UI_INK);
  if (small) lil(ctx, small, -tot / 2 + mw + sw / 2, r * .25, ss, '#6a4a1a');
  ctx.restore();
}
// rounded chip; icon: 'heart' | 'check' | 'x' | 'star' | null
function chip(ctx, x, y, label, o = {}) {
  const k = o.k == null ? 1 : o.k; if (k <= 0) return 0;
  const size = o.size || 30, padL = o.icon ? size * 1.5 : size * .7, padR = size * .7;
  const w = lilW(ctx, label, size) + padL + padR, h = size * 1.6;
  const ax = o.align === 'center' ? x - w / 2 : x;
  ctx.save(); ctx.translate(ax + w / 2, y); ctx.scale(k, k); ctx.translate(-w / 2, 0);
  rrect(ctx, 3, -h / 2 + 5, w, h, h * .32); ctx.fillStyle = 'rgba(20,8,24,.35)'; ctx.fill();
  rrect(ctx, 0, -h / 2, w, h, h * .32); ctx.fillStyle = o.bg || '#ffffff'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = o.border || UI_INK; ctx.stroke();
  const ix = size * .8;
  if (o.icon === 'heart') heart(ctx, ix, size * .05, size * .48, '#ff4d6d', 3);
  else if (o.icon === 'check') { circle(ctx, ix, 0, size * .42); ctx.fillStyle = '#3fbf6a'; ctx.fill(); ctx.beginPath(); ctx.moveTo(ix - size * .2, 0); ctx.lineTo(ix - size * .04, size * .17); ctx.lineTo(ix + size * .22, -size * .17); ctx.lineWidth = size * .12; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.stroke(); }
  else if (o.icon === 'x') { circle(ctx, ix, 0, size * .42); ctx.fillStyle = '#e83a3a'; ctx.fill(); line(ctx, ix - size * .17, -size * .17, ix + size * .17, size * .17, size * .12, '#fff'); line(ctx, ix + size * .17, -size * .17, ix - size * .17, size * .17, size * .12, '#fff'); }
  else if (o.icon === 'star') star5(ctx, ix, 0, size * .45, 0, '#ffd23a');
  else if (o.icon === 'fire') flameIcon(ctx, ix, size * .05, size * .0085);
  else if (o.icon === 'drop') dropIcon(ctx, ix, size * .08, size * .0075);
  lil(ctx, label, padL + (w - padL - padR) / 2, 1, size, o.fg || UI_INK);
  ctx.restore();
  return w;
}
// category header: badge + title + sub + meter (screen space)
function header(ctx, t, t0, o) {
  const kb = popK(t, t0, .35), kt = clamp((t - t0 - .08) / .25), km = clamp((t - t0 - .25) / .9);
  scoreBadge(ctx, 182, 392, 74, String(o.score), '/10', kb);
  if (kt > 0) {
    ctx.save(); ctx.globalAlpha = kt; ctx.translate((1 - easeOut(kt)) * -40, 0);
    lil(ctx, o.title, 278, 358, 84, '#fff', UI_INK, 14, 'left');
    lil(ctx, o.sub, 282, 422, 38, '#fff', UI_INK, 8, 'left'); lil(ctx, o.sub, 282, 422, 38, '#fff', UI_INK, 0, 'left');
    ctx.restore();
  }
  if (km > 0) {
    const x0 = 280, w = 660, y = 470;
    rrect(ctx, x0, y - 15, w, 30, 15); ctx.fillStyle = 'rgba(20,8,24,.55)'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = UI_INK; ctx.stroke();
    const f = easeOut(km) * o.score / 10;
    rrect(ctx, x0 + 4, y - 11, Math.max(22, (w - 8) * f), 22, 11); const g = ctx.createLinearGradient(x0, 0, x0 + w, 0); g.addColorStop(0, '#ff6b8b'); g.addColorStop(1, '#ffd23a'); ctx.fillStyle = g; ctx.fill();
    for (let i = 1; i < 10; i++) { ctx.fillStyle = 'rgba(42,26,46,.35)'; ctx.fillRect(x0 + w * i / 10 - 1, y - 11, 2, 22); }
  }
}
// big multi-line title (hook / verdict / CTA). lines: [[text, colour], ...]
function bigTitle(ctx, lines, y, size, t, t0, gap) {
  gap = gap || size * 1.02;
  lines.forEach(([str, col], i) => {
    const k = popK(t, t0 + i * .12, .32); if (k <= 0) return;
    let s = size; const wmax = 800; const w = lilW(ctx, str, s); if (w > wmax) s = s * wmax / w;
    ctx.save(); ctx.translate(540, y + i * gap); ctx.scale(k, k);
    ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    lil(ctx, str, 0, 0, s, col, UI_INK, s * .16); ctx.shadowColor = 'transparent'; lil(ctx, str, 0, 0, s, col, UI_INK, 0);
    ctx.restore();
  });
}
function fadeIn(ctx, t, t0, d = .25) { const a = 1 - clamp((t - t0) / d); if (a > 0) darkness(ctx, a, '#120818'); }

// ---------- added for reuse (myth vs fact, steps, compatibility meter) ----------
// chip that never overflows the safe area: shrinks its font until it fits maxW (default 860 px)
function chipFit(ctx, x, y, label, o = {}) {
  const maxW = o.maxW || 860; let size = o.size || 30;
  const width = s => lilW(ctx, label, s) + (o.icon ? s * 1.5 : s * .7) + s * .7;
  while (size > 18 && width(size) > maxW) size -= 1;
  return chip(ctx, x, y, label, Object.assign({}, o, { size }));
}
// rubber stamp ("MYTH" / "FACT"), k = pop progress
function stamp(ctx, x, y, label, col, k = 1, rot = -.12, size = 76) {
  if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); const s = 1 + (1 - Math.min(1, k)) * 1.2; ctx.scale(s, s); ctx.globalAlpha = Math.min(1, k * 1.5);
  const w = lilW(ctx, label, size) + size * .8, h = size * 1.45;
  rrect(ctx, -w / 2, -h / 2, w, h, size * .24); ctx.fillStyle = '#fffaf0'; ctx.fill(); ctx.lineWidth = size * .13; ctx.strokeStyle = col; ctx.stroke();
  lil(ctx, label, 0, size * .05, size, col); ctx.restore();
}
// a card with wrapped text (myth / fact cards, step cards). Returns its height.
function textCard(ctx, x, y, w, str, o = {}) {
  const size = o.size || 40; ctx.font = `${size}px "Lilita One"`;
  const words = str.split(/\s+/), lines = []; let cur = '';
  words.forEach(wd => { const tryS = cur ? cur + ' ' + wd : wd; if (ctx.measureText(tryS).width > w - 60 && cur) { lines.push(cur); cur = wd; } else cur = tryS; });
  if (cur) lines.push(cur);
  const h = lines.length * size * 1.18 + 50, k = o.k == null ? 1 : o.k; if (k <= 0) return h;
  ctx.save(); ctx.translate(x, y + h / 2); ctx.scale(k, k); ctx.translate(0, -h / 2);
  rrect(ctx, -w / 2 + 4, 8, w, h, 26); ctx.fillStyle = 'rgba(20,8,24,.35)'; ctx.fill();
  rrect(ctx, -w / 2, 0, w, h, 26); ctx.fillStyle = o.bg || '#fff'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = o.border || UI_INK; ctx.stroke();
  lines.forEach((l, i) => lil(ctx, l, 0, 25 + size * .62 + i * size * 1.18, size, o.fg || UI_INK));
  ctx.restore(); return h;
}
// half-circle compatibility gauge, value 0..10, k = sweep progress
function gaugeMeter(ctx, x, y, r, value, k = 1, label = '') {
  ctx.save(); ctx.translate(x, y);
  const segs = ['#e8604a', '#f2b52a', '#ffd23a', '#9ad35a', '#3fbf6a'];
  segs.forEach((c, i) => { ctx.beginPath(); ctx.arc(0, 0, r, Math.PI + i * Math.PI / 5, Math.PI + (i + 1) * Math.PI / 5); ctx.lineWidth = r * .28; ctx.strokeStyle = c; ctx.stroke(); });
  ctx.beginPath(); ctx.arc(0, 0, r + r * .15, Math.PI, TAU); ctx.lineWidth = 6; ctx.strokeStyle = UI_INK; ctx.stroke();
  const a = Math.PI + Math.PI * clamp(value / 10 * easeOut(clamp(k)));
  line(ctx, 0, 0, Math.cos(a) * r * .95, Math.sin(a) * r * .95, 14, UI_INK); circle(ctx, 0, 0, 22); ctx.fillStyle = UI_INK; ctx.fill();
  if (label) { lil(ctx, label, 0, -r * .42, r * .34, '#fff', UI_INK, 10); lil(ctx, label, 0, -r * .42, r * .34, '#fff', UI_INK, 0); }
  ctx.restore();
}
function stepNumber(ctx, x, y, n, k = 1) { scoreBadge(ctx, x, y, 74, String(n), '', k); }
