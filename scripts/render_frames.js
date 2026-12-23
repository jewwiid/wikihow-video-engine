// Frame renderer for a reel folder (adapted from the /stick-figure engine's tools/render.js, MIT, artemnovitckii/claude-animation-skills).
// Changes: waits for the "Lilita One" caption font; adds a `qa` mode; reads spans from window.SHOT_SPANS.
//   node render_frames.js stills 1.5,3.2       -> stills/s_1.50.jpg ...
//   node render_frames.js segments 0,4,8       -> seg/shot_00.mp4 ... (one x264 file per beat)
//   node render_frames.js qa [step=0.5]        -> qa_boxes.json (screen box of every text drawn, sampled every `step` s)
// Run from the reel folder with NODE_PATH pointing at a node_modules that has playwright (scripts/env.sh sets it).
const { chromium } = require('playwright');
const { spawn } = require('child_process');
const fs = require('fs');
(async () => {
  const mode = process.argv[2];
  const browser = await chromium.launch({ ...(process.env.CHROME ? { executablePath: process.env.CHROME } : {}), args: ['--allow-file-access-from-files'] });
  const page = await browser.newPage({ viewport: { width: 1080, height: 1920 } });
  page.on('console', m => console.log('[page]', m.text()));
  page.on('pageerror', e => console.log('[err]', e.message));
  await page.goto('file://' + process.cwd() + '/web/index.html');
  await page.evaluate(async () => { for (const f of ['700 40px Poppins', '700 40px Lora', '40px "Lilita One"']) await document.fonts.load(f).catch(() => {}); });
  const total = await page.evaluate(() => window.TOTAL_FRAMES);
  if (mode === 'stills') {
    const times = process.argv[3].split(',').map(Number);
    fs.mkdirSync('stills', { recursive: true });
    for (const t of times) {
      const d = await page.evaluate(f => { renderFrame(f); return grab(.9); }, Math.round(t * 30));
      fs.writeFileSync(`stills/s_${t.toFixed(2)}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
    }
  } else if (mode === 'segments') {
    const ids = process.argv[3].split(',').map(Number);
    const shots = await page.evaluate(() => window.SHOT_SPANS);
    fs.mkdirSync('seg', { recursive: true });
    for (const id of ids) {
      const f0 = Math.round(shots[id][0] * 30), f1 = id === shots.length - 1 ? total : Math.round(shots[id][1] * 30);
      const tmp = `seg/shot_${String(id).padStart(2, '0')}.part.mp4`, fin = tmp.replace('.part', '');
      const ff = spawn('ffmpeg', ['-y', '-v', 'error', '-f', 'image2pipe', '-framerate', '30', '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', '30', tmp], { stdio: ['pipe', 'inherit', 'inherit'] });
      for (let f = f0; f < f1; f++) {
        const d = await page.evaluate(f => { renderFrame(f); return grab(.95); }, f);
        if (!ff.stdin.write(Buffer.from(d.split(',')[1], 'base64'))) await new Promise(r => ff.stdin.once('drain', r));
      }
      ff.stdin.end(); const code = await new Promise(r => ff.on('close', r));
      if (code === 0) fs.renameSync(tmp, fin); else console.log('ffmpeg failed', id);
      console.log('done shot', id, f1 - f0, 'frames');
    }
  } else if (mode === 'qa') {
    const step = Number(process.argv[3] || .5), res = [];
    for (let f = 0; f < total; f += Math.max(1, Math.round(step * 30))) res.push({ t: f / 30, boxes: await page.evaluate(f => qaFrame(f), f) });
    const chunks = await page.evaluate(() => window.CHUNKS.map(c => ({ text: c.text, s: c.s, e: c.e })));
    const spans = await page.evaluate(() => window.SHOT_SPANS);
    fs.writeFileSync('qa_boxes.json', JSON.stringify({ frames: res, chunks, spans }));
    console.log('qa frames', res.length);
  }
  await browser.close();
})();
