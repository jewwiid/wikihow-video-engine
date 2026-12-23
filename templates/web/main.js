// ---------- main.js : compositor (beats -> frames), transitions, captions, grade, QA hooks ----------
// Reads STORY (story.js, from the story file) and TIMELINE (timeline.js, from scripts/timeline.py). No hard-coded times.
const canvas = document.getElementById('c'); canvas.width = W; canvas.height = H;
const out = canvas.getContext('2d');
const buf = document.createElement('canvas'); buf.width = W; buf.height = H; const bctx = buf.getContext('2d');

const SHOTS = TIMELINE.beats.map(B => ({ start: B.start, end: B.end, tr: B.tr || 'cut', B, draw: (ctx, lt, t) => (BEATS[B.type] || BEATS.score)(ctx, lt, t, B) }));
const DUR = TIMELINE.dur;
window.SHOT_SPANS = SHOTS.map((s, i) => [s.start, i === SHOTS.length - 1 ? DUR : s.end]);
const TOTAL_FRAMES = Math.round(DUR * FPS);

// grain tiles
const grains = [];
for (let k = 0; k < 4; k++) { const g = document.createElement('canvas'); g.width = g.height = 256; const gc = g.getContext('2d'); const id = gc.createImageData(256, 256); const R = rng(k + 11); for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (R() - .5) * 120; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; } gc.putImageData(id, 0, 0); grains.push(g); }

// ---------- captions: 2-3 word chunks, sentence case, the spoken word in yellow ----------
// STORY.caption_swaps turns spoken words into what the screen should show, e.g. {"sixty-nine percent": "69%"}.
const normW = w => w.toLowerCase().replace(/[^a-z0-9'-]/g, '');
const CWORDS = (() => {
  const swaps = Object.entries(STORY.caption_swaps || {}).map(([k, v]) => [k.toLowerCase().split(/\s+/).map(normW), v]);
  const res = []; let i = 0;
  while (i < WORDS.length) {
    let hit = null;
    for (const [ks, v] of swaps) if (ks.every((k, j) => WORDS[i + j] && normW(WORDS[i + j].w) === k)) { hit = [ks.length, v]; break; }
    if (hit) {
      const [n, v] = hit, last = WORDS[i + n - 1], punct = (last.w.match(/[.,?!]+$/) || [''])[0];
      if (v === '') { if (res.length) res[res.length - 1].e = last.e; } else res.push(Object.assign({}, WORDS[i], { w: v + punct, e: last.e }));
      i += n;
    } else { res.push(Object.assign({}, WORDS[i])); i++; }
  }
  return res;
})();
const CHUNKS = (() => {
  const ch = []; let cur = null;
  CWORDS.forEach((w, i) => {
    const prev = CWORDS[i - 1];
    const brk = !cur || cur.words.length >= 3 || (cur.text + ' ' + w.w).length > 18 || /[.,?!]$/.test(prev ? prev.w : '') || (prev && prev.line !== w.line);
    if (brk) { cur = { words: [w], text: w.w, s: w.s, e: w.e }; ch.push(cur); } else { cur.words.push(w); cur.text += ' ' + w.w; cur.e = w.e; }
  });
  ch.forEach((c, i) => { const n = ch[i + 1]; c.e = n && n.s - c.e < .6 ? n.s : c.e + .3; });
  return ch;
})();
window.CHUNKS = CHUNKS;
const CAP_Y = 1400, CAP_SIZE = 74;
function drawCaption(ctx, t) {
  const c = CHUNKS.find(c => t >= c.s && t < c.e); if (!c) return;
  const k = clamp((t - c.s) / .12); const sc = .86 + .14 * backOut(k);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.font = `${CAP_SIZE}px "Lilita One"`;
  const sp = ctx.measureText(' ').width; const ws = c.words.map(w => ctx.measureText(w.w).width);
  const tot = ws.reduce((a, b) => a + b, 0) + sp * (ws.length - 1);
  const fit = Math.min(1, 860 / tot);
  ctx.translate(540, CAP_Y); ctx.scale(sc * fit, sc * fit);
  let x = -tot / 2;
  c.words.forEach((w, i) => {
    const nx = c.words[i + 1]; const on = t >= w.s && (nx ? t < nx.s : true);
    const cx = x + ws[i] / 2;
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
    lil(ctx, w.w, cx, 0, CAP_SIZE, on ? YEL : '#fff', '#1a0f1e', 14);
    ctx.shadowColor = 'transparent'; lil(ctx, w.w, cx, 0, CAP_SIZE, on ? YEL : '#fff', '#1a0f1e', 0);
    x += ws[i] + sp;
  });
  ctx.restore();
}

// ---------- QA: record the screen box of every piece of text drawn (scripts/qa_frames.js reads it) ----------
window.QA_BOXES = null;
(function hookText() {
  const P = CanvasRenderingContext2D.prototype, orig = P.fillText;
  P.fillText = function (str, x, y, mw) {
    if (window.QA_BOXES && (this === out || this === bctx)) {
      const m = this.measureText(str), a = this.textAlign, w = m.width;
      const x0 = a === 'center' ? x - w / 2 : (a === 'right' || a === 'end') ? x - w : x;
      const asc = m.actualBoundingBoxAscent || 0, desc = m.actualBoundingBoxDescent || 0, T = this.getTransform();
      const pts = [[x0, y - asc], [x0 + w, y - asc], [x0, y + desc], [x0 + w, y + desc]].map(([px, py]) => [T.a * px + T.c * py + T.e, T.b * px + T.d * py + T.f]);
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      if (this.globalAlpha > .05 && Math.abs(T.a) > .05) window.QA_BOXES.push({ str: String(str), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) });
    }
    return orig.call(this, str, x, y, mw);
  };
})();

function renderShot(ctx, i, t) {
  const s = SHOTS[i];
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.filter = 'none';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save(); s.draw(ctx, t - s.start, t); ctx.restore();
}
function blit(src, dx, blur) {
  const n = blur > 2 ? 9 : 1;
  out.save(); out.setTransform(1, 0, 0, 1, 0, 0);
  for (let k = 0; k < n; k++) { const off = n > 1 ? (k / (n - 1) - .5) * blur : 0; out.globalAlpha = 1 / (k + 1); const x = dx + off; out.drawImage(src, x, 0); if (x > 0) out.drawImage(src, x - W, 0); if (x < 0) out.drawImage(src, x + W, 0); }
  out.restore();
}
function renderFrame(f) {
  const t = Math.min(f / FPS, DUR - 1e-3);
  let i = SHOTS.findIndex(s => t >= s.start && t < s.end); if (i < 0) i = SHOTS.length - 1;
  const s = SHOTS[i];
  const WT = .2; // whip half-length (6 frames)
  out.setTransform(1, 0, 0, 1, 0, 0); out.fillStyle = '#000'; out.fillRect(0, 0, W, H);
  let dx = 0, blur = 0;
  if (s.tr === 'whip' && i < SHOTS.length - 1 && t > s.end - WT) { const p = easeIn((t - (s.end - WT)) / WT); dx = -p * 420; blur = p * 260; }
  const prev = SHOTS[i - 1];
  if (prev && prev.tr === 'whip' && t < s.start + WT) { const p = 1 - easeOut((t - s.start) / WT); dx = p * 420; blur = p * 260; }
  renderShot(bctx, i, t);
  blit(buf, dx, blur);
  out.save(); out.setTransform(1, 0, 0, 1, 0, 0);
  const g = out.createRadialGradient(540, 900, 500, 540, 960, 1250); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(10,5,20,.32)'); out.fillStyle = g; out.fillRect(0, 0, W, H);
  out.globalCompositeOperation = 'overlay'; out.globalAlpha = .035; const gr = grains[f % 4]; const pat = out.createPattern(gr, 'repeat'); out.fillStyle = pat; out.translate((f * 37) % 256, (f * 91) % 256); out.fillRect(-256, -256, W + 512, H + 512);
  out.restore();
  out.setTransform(1, 0, 0, 1, 0, 0); if (STORY.series_tag) seriesTag(out, STORY.series_tag, 100, 250, 1);
  drawCaption(out, t);
}
window.renderFrame = renderFrame; window.TOTAL_FRAMES = TOTAL_FRAMES; window.DUR = DUR;
window.grab = (q = .93) => canvas.toDataURL('image/jpeg', q);
window.qaFrame = f => { window.QA_BOXES = []; renderFrame(f); const b = window.QA_BOXES; window.QA_BOXES = null; return b; };
