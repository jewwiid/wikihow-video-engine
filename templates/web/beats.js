// ---------- beats.js : reusable beat types for wikiHow reels ----------
// Every beat reads its times from TIMELINE (scripts/timeline.py), never from hard-coded seconds:
//   B.start / B.end   beat span in voiceover seconds
//   B.at.<cue>        absolute time of a cue word (story: "cues": {"heart": "attract"})
//   B.p               the beat's params from the story file
// Characters come from STORY.cast.A / .B (castfig options + persona/prop/emblem). See docs/story-format.md.
// Depends on lib.js, chars.js, env.js (upstream /stick-figure engine), cast.js (castfig) and sets.js.

const FEET = 1330, S = 630;
const C = (base, extra) => Object.assign({}, base, extra);
const IDLE = { L: [.3, -.1], R: [.3, -.1] };
const CROSS = { L: { ik: [.10, -.42] }, R: { ik: [-.10, -.44] } };
const BOW = { L: [.45, -.2], R: [.35, -.15] };
const walkLegs = (t, sp = 9, amp = .55) => ({ L: [Math.sin(t * sp) * amp + .05, -Math.max(0, Math.sin(t * sp + 1)) * .7], R: [-Math.sin(t * sp) * amp + .05, -Math.max(0, -Math.sin(t * sp + 1)) * .7] });
const walkArms = (t, sp = 9, amp = .6) => ({ L: [.3 - Math.sin(t * sp) * amp, -.3], R: [.3 + Math.sin(t * sp) * amp, -.3] });
const wave = t => [2.65 + Math.sin(t * 11) * .28, .35];
const bob = (t, p = 0) => Math.sin(t * 3.2 + p) * .004;
const NEVER = 1e9;
const at = (B, k, d = NEVER) => (B.at && B.at[k] != null ? B.at[k] : d);
const on = (t, B, k) => t > at(B, k);
const between = (t, B, a, b) => t > at(B, a) && t < at(B, b, B.end);

// ---------- cast ----------
const PROPS = { bow: typeof sagBow !== 'undefined' ? sagBow : null };
const EMBLEMS = {
  scorpion: (ctx, x, y, s, col) => scorpionIcon(ctx, x, y, s, col),
  flame: (ctx, x, y, s) => flameIcon(ctx, x, y, s * .55),
  drop: (ctx, x, y, s) => dropIcon(ctx, x, y, s * .5),
  heart: (ctx, x, y, s) => heart(ctx, x, y, 40 * s),
  star: (ctx, x, y, s, col) => star5(ctx, x, y, 34 * s, 0, col || '#ffd23a'),
};
const ICONS = {
  flame: (ctx, x, y, k, t) => flameIcon(ctx, x, y, .95 * k + .0001, t),
  drop: (ctx, x, y, k) => dropIcon(ctx, x, y, .95 * k + .0001),
  heart: (ctx, x, y, k) => heart(ctx, x, y, 70 * k + .01),
  star: (ctx, x, y, k) => star5(ctx, x, y, 70 * k + .01, 0, '#ffd23a'),
  scorpion: (ctx, x, y, k) => scorpionIcon(ctx, x, y, 2.2 * k + .001, '#ffd23a'),
};
function castOf(role) {
  const c = Object.assign({}, (STORY.cast || {})[role] || {});
  c.persona = c.persona || (role === 'A' ? 'bold' : 'cool');
  return c;
}
// rest pose + face per persona: bold = open, grinning; cool = arms crossed, half-lidded smirk
function restOf(c) {
  if (c.persona === 'cool') return { arms: CROSS, face: { eyes: 'half', mouth: 'smirk', browAng: .25 } };
  return { arms: c.prop === 'bow' ? BOW : IDLE, face: { mouth: 'grin' } };
}
function fig(ctx, t, role, o) {
  const c = castOf(role); const s = o.s || S;
  const flip = o.flip || (role === 'A' ? 1 : -1);
  const rest = restOf(c);
  const base = { build: c.build, skin: c.skin, hair: c.hair, hairCol: c.hairCol, beard: c.beard, outfit: c.outfit, cols: c.cols,
    earrings: c.earrings, earringCol: c.earringCol, glasses: c.glasses, prop: c.prop ? PROPS[c.prop] : undefined };
  if (c.prop === 'bow') quiver(ctx, o.x - flip * .12 * s, o.y - .52 * s + (o.lift || 0), s, flip);
  const face = Object.assign({}, rest.face, { look: [.4 * flip, 0] }, o.face || {});
  castFig(ctx, C(base, Object.assign({ s, t, bob: bob(t, role === 'A' ? 0 : 1.3), arms: rest.arms }, o, { flip, face })));
  if (c.emblem && !o.noPatch && EMBLEMS[c.emblem]) EMBLEMS[c.emblem](ctx, o.x + flip * .03 * s, o.y - .40 * s + (o.bob || 0) * s, s / 900, c.emblemCol || '#ffd23a');
}
const restArms = role => restOf(castOf(role)).arms;

function stageCam(lt, z0 = 1, z1 = 1.045) { return { x: 540, y: 1000, z: lerp(z0, z1, lt / 6), r: 0 }; }
function footnote(ctx, str) { if (!str) return; ctx.save(); ctx.font = '700 24px Poppins'; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.88)'; ctx.fillText(str, 540, 1485); ctx.restore(); }
const titleLines = arr => (arr || []).map(l => Array.isArray(l) ? [l[0], l[1] === 'yellow' ? YEL : l[1] === 'red' ? '#ff6b6b' : (l[1] || '#fff')] : [l, '#fff']);

// chips: [{text, at: cue, until: cue, row: 0.., x, y, align, size, icon, bg}]  (row 0 = y 550, +70 per row, left column x 280)
function drawChips(ctx, t, B, chips, defaults = {}) {
  (chips || []).forEach(c => {
    const t0 = c.at ? at(B, c.at) : B.start + .1; const t1 = c.until ? at(B, c.until) : NEVER;
    const k = popK(t, t0) * (t < t1 ? 1 : 0); if (k <= 0) return;
    const o = Object.assign({ size: 30 }, defaults, c);
    const x = o.x != null ? o.x : (o.align === 'center' ? 540 : 280);
    const y = (c.y != null ? c.y : (o.y != null ? o.y : 550)) + (c.y == null ? (c.row || 0) * 70 : 0);
    chipFit(ctx, x, y, c.text, { k, size: o.size, icon: o.icon, bg: o.bg, align: o.align, maxW: o.align === 'center' ? 860 : 980 - x });
  });
}

// ---------- sets ----------
const SETS = {
  stage(ctx, cam, t, p) { applyCam(ctx, cam, .5); curtains(ctx, p.curtain || '#5b2a6e'); if (p.lights !== false) stringLights(ctx, 560, t); applyCam(ctx, cam, 1); woodFloor(ctx); spotlights(ctx, [300, 780]); },
  campfire(ctx, cam, t) {
    applyCam(ctx, cam, .3); vgrad(ctx, -400, -400, 1880, FLOOR_Y + 400, [[0, '#ff7e5f'], [.6, '#ffb36b'], [1, '#ffd89a']]); drawSun(ctx, 760, 830, 70, t, .6);
    applyCam(ctx, cam, .45); mountains(ctx, 1000, '#8a4a6e', 3, '#f6e6f0'); hillsBack(ctx, 1080, '#5f7a4a', 60, 5);
    for (const [x, s] of [[60, 1.1], [150, .8], [930, 1.0], [1020, .8]]) pine(ctx, x, 1090, s);
    applyCam(ctx, cam, 1); vgrad(ctx, -400, FLOOR_Y, 1880, 1300, [[0, '#7cc16a'], [1, '#4e9a4a']]); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(-400, FLOOR_Y, 1880, 14);
    for (let i = 0; i < 2; i++) { ctx.save(); ctx.translate(540, 1270); ctx.rotate(i ? .5 : -.5); rrect(ctx, -70, -12, 140, 24, 10); fillStroke(ctx, '#7a4a2a', 5); ctx.restore(); }
    flameIcon(ctx, 540, 1215, .85, t); warmGlow(ctx, 540, 1200, 260, '255,170,80', .3);
  },
  night_city(ctx, cam, t) {
    applyCam(ctx, cam, .3); starSky(ctx, '#1a1440', '#5a3a7a', t, 70, 3); moon(ctx, 905, 650, 46);
    applyCam(ctx, cam, .5); skyline(ctx, FLOOR_Y, t, '#2a2150', '#ffd77a', 6);
    applyCam(ctx, cam, 1); vgrad(ctx, -400, FLOOR_Y, 1880, 1300, [[0, '#4a4060'], [1, '#2e2840']]);
    ctx.fillStyle = '#5c5276'; ctx.fillRect(-400, FLOOR_Y - 18, 1880, 22);
    for (let x = -380; x < 1480; x += 160) line(ctx, x, FLOOR_Y + 10, x - 120, 2400, 3, 'rgba(0,0,0,.2)');
  },
  jupiter(ctx, cam, t) {
    applyCam(ctx, cam, .3); starSky(ctx, '#0f0b2e', '#3a2a6e', t, 120, 11);
    applyCam(ctx, cam, .6); jupiter(ctx, 540, 800, 95, t);
    applyCam(ctx, cam, 1); woodFloor(ctx, FLOOR_Y, '#3e2a4e', '#2a1c36', '#5a3f6a');
  },
  cafe(ctx, cam, t) {
    applyCam(ctx, cam, .4); cafeWall(ctx, t);
    applyCam(ctx, cam, 1); woodFloor(ctx, FLOOR_Y, '#7a4a2c', '#5a3420', '#9a6a44'); pendantLamp(ctx, 540, 650); cafeTable(ctx, 540, 1120);
  },
  red_stage(ctx, cam, t) { applyCam(ctx, cam, .5); curtains(ctx, '#5a1424'); applyCam(ctx, cam, 1); woodFloor(ctx, FLOOR_Y, '#5a2e22', '#3e1c14', '#7a4030'); spotlights(ctx, [290, 790], 'rgba(255,120,120,', .2); },
  party(ctx, cam, t) { applyCam(ctx, cam, .5); curtains(ctx, '#a8457a'); bunting(ctx, 160, undefined, t); applyCam(ctx, cam, 1); woodFloor(ctx); },
};
function drawSet(ctx, name, cam, t, p) { (SETS[name] || SETS.stage)(ctx, cam, t, p || {}); }

// ---------- gags: small character actions keyed to cue words (score scenes and generic beats) ----------
// Each gag: {type, at: cue, until: cue?, ...}. They edit the pose of A/B before drawing and add props after.
function poseScene(ctx, t, B, gags, layout) {
  const swap = layout === 'swap';
  const P = { A: { x: swap ? 800 : 290, flip: swap ? -1 : 1, arms: restArms('A'), face: {} },
              B: { x: swap ? 290 : 800, flip: swap ? 1 : -1, arms: restArms('B'), face: {} } };
  P.A.face.look = [.5 * P.A.flip, 0]; P.B.face.look = [.6 * P.B.flip, 0];
  const after = [];
  (gags || []).forEach(g => {
    const t0 = at(B, g.at), t1 = g.until ? at(B, g.until) : NEVER, live = t > t0 && t < t1, past = t > t0;
    switch (g.type) {
      case 'jump': if (live) { const j = Math.abs(Math.sin((t - t0) * 6)) * .07; P.A.bob = bob(t) - j; P.A.arms = { L: [2.5, .3], R: [2.5, .3] }; if (j > .01) P.A.legs = { L: [.3, -.6], R: [.3, -.6] }; P.A.face = Object.assign(P.A.face, { eyes: 'happy', mouth: 'grin' }); } break;
      case 'b_skeptical': if (live) P.B.face = Object.assign(P.B.face, { eyes: 'half', mouth: 'flat', browAng: .45 }); break;
      case 'a_skeptical': if (live) P.A.face = Object.assign(P.A.face, { eyes: 'half', mouth: 'flat', browAng: .45 }); break;
      case 'step_together': { const d = easeOut(clamp((t - t0) / .5)); if (d > 0) {
        P.A.x = lerp(P.A.x, P.A.x + 55 * P.A.flip, d); P.B.x = lerp(P.B.x, P.B.x + 65 * P.B.flip, d);
        P.A.arms = { L: P.A.arms.L, R: { ik: [.28, -.43] } }; P.B.arms = { L: P.B.arms.L, R: { ik: [.28, -.43] } };
        P.B.face = Object.assign(P.B.face, { eyes: 'normal', mouth: d > .5 ? 'smile' : 'smirk' }); } } break;
      case 'float_heart': if (past) after.push(() => heart(ctx, 540, 900 - (t - t0) * 40, 60 * popK(t, t0))); break;
      case 'fall_heart': {   // a heart drops onto B: falls hard and fast
        const land = t0 + .55, fallT = clamp((t - t0) / .55), hx = P.B.x + 180 * P.B.flip;
        if (t > land) { P.B.arms = { L: [.6, -.8], R: [.6, -.8] }; P.B.face = { eyes: 'wide', mouth: 'o', browUp: 1, look: [.6 * P.B.flip, .4] }; P.B.blush = true; }
        if (past) after.push(() => {
          const hy = t > land ? 1235 : lerp(-100, 1235, fallT * fallT);
          const sq = t > land ? 1 - .25 * Math.exp(-(t - land) * 9) * Math.cos((t - land) * 30) : 1;
          ctx.save(); ctx.translate(hx, hy); ctx.scale(1 / sq, sq); heart(ctx, 0, 0, 80); ctx.restore();
          if (t > land && t < land + .5) { const k = clamp((t - land) / .4); burst(ctx, hx, 1235, 70 + 80 * k, 11, `rgba(255,210,60,${1 - k})`, 4); }
          for (let i = 0; i < 4; i++) { const u = ((t - t0) * .6 + i * .25) % 1; ctx.globalAlpha = 1 - u; heart(ctx, P.B.x - 50 + i * 40 + Math.sin(u * 6 + i) * 20, 760 - u * 200, 20); ctx.globalAlpha = 1; }
        });
      } break;
      case 'walk_in': {      // A arrives slowly from off-screen (lags behind)
        const dur = g.dur || 1.6, w = clamp((t - t0) / dur), from = P.A.x - 200 * P.A.flip;
        const target = P.A.x; P.A.x = t < t0 ? from : lerp(from, target, easeOut(w));
        if (t > t0 && t < t0 + dur) P.A.legs = walkLegs(t, 5, .35);
        if (!g.warm || t < at(B, g.warm)) P.A.face = Object.assign(P.A.face, { eyes: 'half', mouth: 'flat', look: [.5 * P.A.flip, .2] });
        else { P.A.arms = { L: P.A.arms.L, R: { ik: [.2, -.5] } }; P.A.face = Object.assign(P.A.face, { eyes: 'normal', mouth: 'smile' });
          const k = clamp((t - at(B, g.warm)) / 1.2), ax = P.A.x; after.push(() => heart(ctx, ax + .2 * S * P.A.flip, FEET - .55 * S, 10 + 26 * easeOut(k))); }
      } break;
      case 'point_up': if (live) { P.A.arms = { L: P.A.arms.L, R: [2.45, 0] }; P.A.face = Object.assign(P.A.face, { eyes: 'wide', look: [.6 * P.A.flip, -.8] }); } break;
      case 'crystal_ball': if (live) { P.B.arms = { L: { ik: [.13, -.40] }, R: { ik: [.22, -.40] } }; P.B.noPatch = true; P.B.face = { eyes: 'half', mouth: 'smirk', browAng: .2, look: [.4 * P.B.flip, .5] };
        const bx = P.B.x + .175 * S * P.B.flip; after.push(() => crystalBall(ctx, bx, FEET - .47 * S, 42 * popK(t, t0), t)); } break;
      case 'bubbles': if (live) { const [a, b] = g.texts || ['?', '!']; after.push(() => {
        const k1 = popK(t, t0), k2 = popK(t, t0 + .4); const wa = Math.max(200, lilW(ctx, a, 40) + 80), wb = Math.max(200, lilW(ctx, b, 40) + 80);
        ctx.save(); ctx.translate(P.A.x, 610); ctx.scale(k1, k1); bubble(ctx, 0, 0, wa, 96, 40 * P.A.flip, 120); lil(ctx, a, 0, 2, 40, UI_INK); ctx.restore();
        ctx.save(); ctx.translate(P.B.x, 610); ctx.scale(k2, k2); bubble(ctx, 0, 0, wb, 96, 40 * P.B.flip, 120); lil(ctx, b, 0, 2, 40, UI_INK); ctx.restore(); }); } break;
      case 'high_five': if (past) { P.A.arms = { L: P.A.arms.L, R: { ik: [.3, -.9] } }; P.B.arms = { L: P.B.arms.L, R: { ik: [.3, -.9] } };
        P.B.face = Object.assign(P.B.face, { eyes: 'happy', mouth: 'grin' }); P.B.noPatch = true;
        if (t < t0 + .55) { const k = clamp((t - t0) / .4); after.push(() => burst(ctx, 540, FEET - .9 * S - 15, 40 + 60 * k, 10, `rgba(255,220,80,${1 - k})`, 8)); } } break;
      case 'talk': if (live) { P.A.arms = { L: P.A.arms.L, R: [1.9 + Math.sin(t * 9) * .3, -.4] }; P.A.face = Object.assign(P.A.face, { eyes: 'happy', mouth: Math.sin(t * 18) > 0 ? 'o' : 'grin' }); } break;
      case 'heart_sleeve': if (past) { const ax = P.A.x; after.push(() => {
        heart(ctx, ax - .17 * S * P.A.flip, FEET - .47 * S, 42 * popK(t, t0));
        const k = popK(t, t0 - .4); ctx.save(); ctx.translate(ax + 30 * P.A.flip, 640); ctx.scale(k, k); bubble(ctx, 0, 0, 300, 110, 30 * P.A.flip, 150); for (let i = 0; i < 3; i++) heart(ctx, -80 + i * 80, 10 + Math.sin(t * 8 + i) * 6, 26); ctx.restore(); }); } break;
      case 'quiet': if (past) { P.B.arms = CROSS; P.B.face = { eyes: 'half', mouth: 'flat', look: [.5 * P.B.flip, .3] }; const bx = P.B.x;
        after.push(() => { const k = popK(t, t0); ctx.save(); ctx.translate(bx - 10 * P.B.flip, 650); ctx.scale(k, k); bubble(ctx, 0, 0, 150, 80, 20 * P.B.flip, 120); for (let i = 0; i < 3; i++) { circle(ctx, -30 + i * 30, 0, 8); ctx.fillStyle = UI_INK; ctx.fill(); } ctx.restore(); }); } break;
      case 'cheer': if (past) { P.A.arms = { L: P.A.arms.L, R: wave(t) }; P.B.arms = { L: [.3, -.1], R: wave(t + .5) }; P.A.face = Object.assign(P.A.face, { eyes: 'happy', mouth: 'grin' }); P.B.face = Object.assign(P.B.face, { eyes: 'normal', mouth: 'grin' }); } break;
      case 'blush': if (past) { P.A.blush = P.B.blush = true; } break;
    }
  });
  return { P, after };
}
function drawPair(ctx, t, P) {
  fig(ctx, t, 'A', Object.assign({ y: FEET }, P.A));
  fig(ctx, t, 'B', Object.assign({ y: FEET }, P.B));
}

// ---------- beat types ----------
const BEATS = {};

// HOOK on stage: two icons, the pair, title pair 1 then pair 2 at cue "title2", a heart at cue "heart".
BEATS.hook_stage = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  drawSet(ctx, p.set || 'stage', cam, t, p);
  const aHi = on(t, B, 'a_wave'), bHi = on(t, B, 'b_brow'), love = on(t, B, 'heart');
  fig(ctx, t, 'A', { x: 300, y: FEET, bob: bob(t) - (t > at(B, 'a_wave') && t < at(B, 'a_wave') + .5 ? Math.sin((t - at(B, 'a_wave')) / .5 * Math.PI) * .04 : 0),
    arms: aHi ? { L: restArms('A').L, R: wave(t) } : restArms('A'), face: love ? { eyes: 'happy', mouth: 'grin' } : { mouth: aHi ? 'grin' : 'smile', look: [.5, 0] }, blush: love });
  fig(ctx, t, 'B', { x: 780, y: FEET, face: love ? { eyes: 'normal', mouth: 'smile', look: [-.6, 0] } : { eyes: 'half', mouth: 'smirk', browAng: .3, browOne: bHi ? -1 : 0, look: [-.5, 0] }, blush: love });
  if (p.iconA && ICONS[p.iconA]) ICONS[p.iconA](ctx, 165, 840 + Math.sin(t * 2) * 8, popK(t, at(B, 'icon_a', B.start), .3), t);
  if (p.iconB && ICONS[p.iconB]) ICONS[p.iconB](ctx, 915, 840 + Math.sin(t * 2 + 1) * 8, popK(t, at(B, 'icon_b', B.start + .6), .3), t);
  if (love) { const k = popK(t, at(B, 'heart'), .35), pu = 1 + Math.sin(t * 8) * .06; heart(ctx, 540, 860, 70 * k * pu); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (t < at(B, 'title2')) bigTitle(ctx, titleLines(p.title), 350, p.titleSize || 100, t, B.start - .4);
  else bigTitle(ctx, titleLines(p.title2), 350, p.titleSize || 104, t, at(B, 'title2'));
};

// SPLIT: two-element backdrop (A side / B side), labels, a "rare pair" stamp, two titles, shared-value chips.
BEATS.split = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  const L = p.left || ['#7a1f2a', '#ff8a3c'], R = p.right || ['#0c2a5c', '#2f8fd8'];
  applyCam(ctx, cam, .5);
  vgrad(ctx, -400, -400, 940, FLOOR_Y + 400, [[0, L[0]], [1, L[1]]]);
  ctx.save(); path(ctx, [[540, -400], [1480, -400], [1480, FLOOR_Y], [540, FLOOR_Y], [580, 900], [500, 700], [580, 500], [500, 300], [560, -400]]); ctx.clip();
  vgrad(ctx, -400, -400, 1880, FLOOR_Y + 400, [[0, R[0]], [1, R[1]]]);
  for (let i = 0; i < 6; i++) { const y = 650 + i * 80; ctx.beginPath(); for (let x = 500; x < 1480; x += 10) { const yy = y + Math.sin(x * .02 + t * 2 + i) * 12; x === 500 ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.stroke(); }
  ctx.restore();
  if (p.leftDeco !== false) for (let i = 0; i < 5; i++) flameIcon(ctx, -20 + i * 120, 1060 - (i % 2) * 30, .8 + (i % 3) * .15, t + i);
  applyCam(ctx, cam, 1); woodFloor(ctx);
  const st = at(B, 'step'), step = easeOut(clamp((t - st) / .6)), close = t > st;
  const ax = lerp(290, 350, step), bx = lerp(790, 730, step);
  fig(ctx, t, 'A', { x: ax, y: FEET, arms: close ? { L: restArms('A').L, R: { ik: [.24, -.5] } } : restArms('A'), face: { mouth: 'grin', look: [.6, 0] } });
  fig(ctx, t, 'B', { x: bx, y: FEET, arms: close ? { L: { ik: [.24, -.5] }, R: CROSS.R } : restArms('B'), face: { eyes: close ? 'normal' : 'half', mouth: close ? 'smile' : 'smirk', browAng: .2, look: [-.6, 0] } });
  if (p.stamp && t > at(B, 'stamp') && t < st + .06) { const k = popK(t, at(B, 'stamp')) * (1 - clamp((t - st + .2) / .25)); ctx.save(); ctx.translate(540, 980); ctx.rotate(-.12); chip(ctx, 0, 0, p.stamp, { k, size: 40, bg: YEL, align: 'center', icon: 'star' }); ctx.restore(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bigTitle(ctx, titleLines(p.title), 345, 110, t, B.start);
  if (close && p.title2) bigTitle(ctx, titleLines(p.title2), 450, 110, t, st);
  if (p.labelA) chip(ctx, ax, 600, p.labelA, { k: popK(t, at(B, 'label_a', B.start + .3)), size: 34, align: 'center', icon: p.iconA || 'fire', bg: '#ffe2c4' });
  if (p.labelB) chip(ctx, bx, 600, p.labelB, { k: popK(t, at(B, 'label_b', B.start + .6)), size: 34, align: 'center', icon: p.iconB || 'drop', bg: '#d4ecff' });
  drawChips(ctx, t, B, p.chips, { align: 'center', size: 34, x: 540, icon: 'check' });
  fadeIn(ctx, t, B.start, .12);
};

// SCORE scene: header (badge + title + sub + meter), a set, chips, gags. Used for every ranked category.
BEATS.score = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  drawSet(ctx, p.set || 'stage', cam, t, p);
  const { P, after } = poseScene(ctx, t, B, p.gags, p.layout);
  drawPair(ctx, t, P); after.forEach(f => f());
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  header(ctx, t, B.start + .06, { score: p.score, title: p.title, sub: p.sub || '' });
  drawChips(ctx, t, B, p.chips);
};

// DEAL-BREAKER: B tugs A on a rope ("tug"), A snaps free and runs ("run"), B turns green ("jealous").
BEATS.deal_breaker = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt, 1, 1.06);
  drawSet(ctx, p.set || 'red_stage', cam, t, p);
  const tRun = at(B, 'run'), tTug = at(B, 'tug', tRun - .9), tJeal = at(B, 'jealous');
  const run = clamp((t - tRun) / 1.0), gone = run >= 1, aX = lerp(790, 1400, easeIn(run));
  const hand = [290 + .24 * S, FEET - .42 * S], waist = [aX - .06 * S, FEET - .32 * S], tug = t > tTug && t < tRun;
  if (t < tRun) rope(ctx, hand[0], hand[1], waist[0], waist[1], tug ? 10 : 70); else rope(ctx, hand[0], hand[1], 0, 0, 0, clamp((t - tRun) / .3));
  const jeal = t > tJeal;
  if (jeal) warmGlow(ctx, 290, FEET - .55 * S, 420, '90,220,90', .35 * clamp((t - tJeal) / .3));
  fig(ctx, t, 'B', { x: 290, y: FEET, flip: 1, lean: tug ? -.06 : 0, arms: t < tRun + .12 ? { L: [.4, -.2], R: { ik: [.24, -.42] } } : jeal ? CROSS : { L: [.4, -.2], R: [1.3, -.3] },
    face: jeal ? { eyes: 'half', mouth: 'frown', browAng: .5, look: [.8, 0] } : t > tRun ? { eyes: 'wide', mouth: 'o', browUp: 1, look: [.8, 0] } : { eyes: 'half', mouth: 'smirk', browAng: .35, look: [.6, 0] }, noPatch: jeal });
  if (!gone) fig(ctx, t, 'A', { x: aX, y: FEET, flip: run > 0 ? 1 : -1, lean: run > 0 ? .18 : (tug ? -.08 : 0), legs: run > 0 ? walkLegs(t, 16, .8) : undefined,
    arms: run > 0 ? walkArms(t, 16, .8) : restArms('A'), face: run > 0 ? { eyes: 'wide', mouth: 'grin', look: [.8, 0] } : { eyes: 'half', mouth: 'frown', browAng: -.3, look: [-.6, 0] } });
  if (run > 0) for (let i = 0; i < 4; i++) { const u = clamp((t - tRun - i * .12) / .6); if (u > 0 && u < 1) puff(ctx, lerp(790, 1300, i * .25) - 60, FEET - 20 - u * 40, 40 * (1 - u * .5), t, '#e8d8c8', 3 + i, 1 - u); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bigTitle(ctx, titleLines(p.title || [['THE DEAL-BREAKER', 'red']]), 345, 96, t, B.start + .06);
  if (p.main) chipFit(ctx, 540, 465, p.main, { k: popK(t, at(B, 'main', B.start + .8), .3), size: 54, icon: 'x', align: 'center' });
  drawChips(ctx, t, B, p.chips, { align: 'center', size: 34, x: 540, y: 565 });
  footnote(ctx, p.footnote);
};

// POLL: a reader-poll stat moment with a count-up (the ONE stat moment of the reel).
const READERS = [
  { x: 210, skin: 'deep', hair: 'bun', hairCol: 'black', outfit: 'knit', cols: ['#e8604a', '#e8604a'], build: 'curvy' },
  { x: 870, skin: 'olive', hair: 'crop', hairCol: 'darkBrown', outfit: 'hoodie', cols: ['#2f9e8f', '#2f9e8f'], build: 'athletic', glasses: 'round' },
  { x: 540, skin: 'fair', hair: 'bob', hairCol: 'ginger', outfit: 'tee', cols: ['#f2b52a', '#f2b52a'], build: 'petite' },
];
BEATS.poll = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  drawSet(ctx, p.set || 'party', cam, t, p);
  const yes = on(t, B, 'answer');
  READERS.forEach((r, i) => {
    const s = 520, ax = r.x, y = FEET - (i === 2 ? 40 : 0);
    castFig(ctx, C(r, { x: ax, y, s, t, bob: bob(t, i), arms: yes ? { L: IDLE.L, R: [2.6 + Math.sin(t * 10 + i) * .15, .3] } : IDLE, face: { eyes: yes ? 'happy' : 'normal', mouth: yes ? 'grin' : 'smile', look: [(540 - ax) / 400, 0] } }));
    if (p.emblem && EMBLEMS[p.emblem]) EMBLEMS[p.emblem](ctx, ax, y - .40 * s, s / 1000, '#2a1a2e');
  });
  rrect(ctx, 400, 1150, 280, 190, 14); fillStroke(ctx, '#2aa8b8', 6); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(560, 1152, 118, 186);
  rrect(ctx, 470, 1150, 140, 14, 6); ctx.fillStyle = UI_INK; ctx.fill(); lil(ctx, 'VOTE', 540, 1290, 46, '#fff');
  const tv = at(B, 'number') - .4; if (t > tv - .8 && t < tv + .4) { const u = (t - tv + .8) / 1.2; ctx.save(); ctx.translate(540, lerp(1000, 1150, u)); rrect(ctx, -40, -30, 80, 60, 6); fillStroke(ctx, '#fff', 4); ctx.restore(); }
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  chipFit(ctx, 540, 360, p.label || 'wikiHow READER POLL', { k: popK(t, B.start + .07), size: 38, align: 'center', bg: YEL });
  const tn = at(B, 'number', B.start + .5), n = Math.round(p.value * easeOut(clamp((t - tn - .16) / .9)));
  if (t > tn) {
    const k = popK(t, tn, .3), str = n + (p.suffix == null ? '%' : p.suffix);
    ctx.save(); ctx.translate(540, 535); ctx.scale(k, k); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 8;
    lil(ctx, str, 0, 0, 220, YEL, UI_INK, 26); ctx.shadowColor = 'transparent'; lil(ctx, str, 0, 0, 220, YEL, UI_INK, 0); ctx.restore();
  }
  const ts = at(B, 'sub', tn + 1.0);
  if (p.sub && t > ts) { ctx.save(); ctx.globalAlpha = clamp((t - ts) / .3); ctx.font = '700 40px Poppins'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineWidth = 10; ctx.strokeStyle = UI_INK; ctx.lineJoin = 'round'; ctx.strokeText(p.sub, 540, 665); ctx.fillStyle = '#fff'; ctx.fillText(p.sub, 540, 665); ctx.restore(); }
  if (p.answer) chipFit(ctx, 540, 750, p.answer, { k: popK(t, at(B, 'answer')), size: 36, align: 'center', icon: 'heart' });
  footnote(ctx, p.footnote);
};

// VERDICT: big score badge (labelled as opinion), a condition chip, confetti.
function finale(ctx, t, lt, conf) {
  const cam = stageCam(lt, 1.02, 1.0);
  applyCam(ctx, cam, .5); curtains(ctx, '#4a2a7a'); stringLights(ctx, 860, t);
  applyCam(ctx, cam, 1); woodFloor(ctx); spotlights(ctx, [540], 'rgba(255,240,200,', .3);
  if (conf < NEVER) confetti(ctx, t - conf, 70, 9, clamp((t - conf) / .2));
}
BEATS.verdict = (ctx, lt, t, B) => {
  const p = B.p, ts = at(B, 'score', B.start + .5); finale(ctx, t, lt, ts);
  const s = 560;
  fig(ctx, t, 'A', { x: 415, y: FEET, s, arms: { L: restArms('A').L, R: { ik: [.22, -.36] } }, face: { eyes: t > ts ? 'happy' : 'normal', mouth: 'grin', look: [.5, 0] } });
  fig(ctx, t, 'B', { x: 665, y: FEET, s, arms: { L: [.4, -.2], R: { ik: [.22, -.36] } }, face: { eyes: 'normal', mouth: 'smile', look: [-.5, 0] }, blush: on(t, B, 'chip') });
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bigTitle(ctx, titleLines(p.title || ['THE VERDICT']), 345, 100, t, B.start + .05);
  scoreBadge(ctx, 540, 540, 112, String(p.score), p.out == null ? '/10' : p.out, popK(t, ts, .4));
  if (p.chip) chipFit(ctx, 540, 695, p.chip, { k: popK(t, at(B, 'chip')), size: 32, align: 'center', icon: 'heart' });
  footnote(ctx, p.footnote || 'Scores are our opinion, not wikiHow\'s');
};

// CTA: mirrors the hook's set and pose so the loop back to frame 1 is seamless.
BEATS.cta = (ctx, lt, t, B) => {
  const p = B.p, V = TIMELINE.beats.find(b => b.type === 'verdict');
  // loop handoff: over the last .35 s everything eases back to the hook's frame 1 (same set, rest poses, its first title)
  const kl = p.loopTitle ? clamp((t - (B.end - .35)) / .35) : 0, back = kl > 0;
  if (p.set === 'hook') drawSet(ctx, 'stage', stageCam(0), t, p); else finale(ctx, t, lt, V ? at(V, 'score', NEVER) : NEVER);
  fig(ctx, t, 'A', back ? { x: 300, y: FEET, face: { mouth: 'smile', look: [.5, 0] } } : { x: 300, y: FEET, arms: { L: restArms('A').L, R: wave(t) }, face: { eyes: 'happy', mouth: 'grin' } });
  fig(ctx, t, 'B', back ? { x: 780, y: FEET, face: { eyes: 'half', mouth: 'smirk', browAng: .3, look: [-.5, 0] } } : { x: 780, y: FEET, arms: { L: [.3, -.1], R: wave(t + .5) }, face: { eyes: 'normal', mouth: 'grin', look: [-.4, 0] } });
  const ik = 1 - kl;
  if (ik > 0 && p.iconA && ICONS[p.iconA]) ICONS[p.iconA](ctx, 165, 840 + Math.sin(t * 2) * 8, .95 * ik, t);
  if (ik > 0 && p.iconB && ICONS[p.iconB]) ICONS[p.iconB](ctx, 915, 840 + Math.sin(t * 2 + 1) * 8, .95 * ik, t);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.save(); ctx.globalAlpha = 1 - kl; if (kl < 1) bigTitle(ctx, titleLines(p.title), 355, 112, t, B.start); ctx.restore();
  if (kl > 0) { ctx.save(); ctx.globalAlpha = kl; bigTitle(ctx, titleLines(p.loopTitle), 350, 100, 99, 0); ctx.restore(); }
};

// ---------- generic beats for other wikiHow formats (steps, myth vs fact, compatibility meter) ----------
// STEP: numbered how-to step. p: {n, title, sub?, set?, chips, gags}
BEATS.step = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  drawSet(ctx, p.set || 'stage', cam, t, p);
  const { P, after } = poseScene(ctx, t, B, p.gags, p.layout); drawPair(ctx, t, P); after.forEach(f => f());
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  stepNumber(ctx, 182, 392, p.n, popK(t, B.start + .06, .35));
  const kt = clamp((t - B.start - .14) / .25);
  if (kt > 0) { ctx.save(); ctx.globalAlpha = kt; lil(ctx, p.title, 278, 372, Math.min(84, 84 * 660 / Math.max(1, lilW(ctx, p.title, 84))), '#fff', UI_INK, 14, 'left'); ctx.restore(); }
  if (p.sub) { ctx.save(); ctx.globalAlpha = kt; lil(ctx, p.sub, 282, 436, 38, '#fff', UI_INK, 8, 'left'); lil(ctx, p.sub, 282, 436, 38, '#fff', UI_INK, 0, 'left'); ctx.restore(); }
  drawChips(ctx, t, B, p.chips);
};
// MYTH vs FACT: p: {myth, fact, set?}; cues: myth (card + MYTH stamp), fact (card + FACT stamp)
BEATS.myth_fact = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  drawSet(ctx, p.set || 'stage', cam, t, p);
  const tm = at(B, 'myth', B.start + .1), tf = at(B, 'fact');
  const { P, after } = poseScene(ctx, t, B, (p.gags || []).concat([{ type: 'a_skeptical', at: 'myth', until: 'fact' }]), p.layout); drawPair(ctx, t, P); after.forEach(f => f());
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  // cards stacked from y 360; the stamp sits on each card's top-left corner so it never covers the text
  const y1 = 360, h1 = textCard(ctx, 540, y1, 860, p.myth, { k: popK(t, tm), bg: t > tf ? '#e9e2ea' : '#fff', fg: t > tf ? '#8a7a8e' : UI_INK, size: 40 });
  stamp(ctx, 215, y1 - 6, 'MYTH', '#e83a3a', popK(t, tm + .35, .25), -.12, 50);
  if (t > tf) { const y2 = y1 + h1 + 60, h2 = textCard(ctx, 540, y2, 860, p.fact, { k: popK(t, tf), size: 40, bg: '#e6ffe9' }); stamp(ctx, 215, y2 - 6, 'FACT', '#2a9a4a', popK(t, tf + .35, .25), -.12, 50); }
};
// COMPATIBILITY METER: a big gauge that sweeps to the score at cue "score". p: {score, title, label?, chips}
BEATS.meter = (ctx, lt, t, B) => {
  const p = B.p, cam = stageCam(lt);
  drawSet(ctx, p.set || 'stage', cam, t, p);
  const { P, after } = poseScene(ctx, t, B, p.gags, p.layout); drawPair(ctx, t, P); after.forEach(f => f());
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  bigTitle(ctx, titleLines(p.title || ['COMPATIBILITY']), 295, 90, t, B.start + .05);
  const ts = at(B, 'score', B.start + .6);
  gaugeMeter(ctx, 540, 590, 180, p.score, clamp((t - ts) / 1.0), t > ts + .9 ? `${p.score}/10` : '');
  drawChips(ctx, t, B, p.chips, { align: 'center', x: 540, y: 648, size: 30 });
  footnote(ctx, p.footnote || 'Score is our opinion, not wikiHow\'s');
};
