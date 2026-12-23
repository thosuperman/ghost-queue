// Records the demo video's picture: the real game and crowd screen, captured with the Chromium screencast.
//   node tools/video/capture.mjs OUT_DIR TTS_DIR        (GQ_PLAYWRIGHT: path to a Playwright install; PW_CHANNEL=chrome)
// Steering is done with real key presses chosen by the game's own autopilot. Legs are cut short between scenes.
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const { chromium } = await import(process.env.GQ_PLAYWRIGHT ?? 'playwright');
const [OUT, TTS] = process.argv.slice(2);
const script = JSON.parse(readFileSync(join(ROOT, 'tools/video/script.json'), 'utf8'));
const AUDIO_DELAY = 0.5, TAIL = 0.9, PORT = 4177, URL0 = `http://127.0.0.1:${PORT}/`;
const sleep = ms => new Promise(r => setTimeout(r, ms));
const duration = f => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());

function captions(text, speech) {
  const chunks = [];
  for (const s of text.match(/[^.!?]+[.!?]+/g).map(s => s.trim())) {
    if (chunks.length && (chunks.at(-1) + ' ' + s).length <= 100) chunks[chunks.length - 1] += ' ' + s; else chunks.push(s);
  }
  const total = chunks.reduce((n, c) => n + c.length, 0);
  let t = AUDIO_DELAY;
  return chunks.map(c => { const at = t; t += speech * c.length / total; return [Number(at.toFixed(2)), c, Number(t.toFixed(2))]; });
}

mkdirSync(join(OUT, 'frames'), { recursive: true });
const server = spawn('npx', ['vite', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { cwd: ROOT, stdio: ['ignore', 'ignore', 'inherit'] });
server.on('exit', code => { if (code) { console.error('the game server stopped; is another dev server running for this project?'); process.exit(1); } });
for (let i = 0; !(await fetch(URL0).then(r => r.ok, () => false)); i++) { if (i > 120) throw new Error('game server did not start'); await sleep(250); }
process.on('exit', () => server.kill());
const browser = await chromium.launch(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {});
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
await page.route('**/director.html', r => r.fulfill({ contentType: 'text/html', body: readFileSync(join(ROOT, 'tools/video/director.html'), 'utf8') }));
await page.route('**/src/main.ts*', r => r.fulfill({ contentType: 'text/javascript', body: `import { Game } from '/src/game.ts'; window.__g = new Game(document.getElementById('game')); window.__g.start();` }));
await page.goto(URL0 + 'director.html');
const d = (fn, ...args) => page.evaluate(([fn, args]) => window.director[fn](...args), [fn, args]);
const frame = name => page.frames().find(f => f.name() === name);
const game = fn => frame('game').evaluate(fn);
const loadGame = async (query = '') => { await d('load', 'game', './index.html' + query); await frame('game').waitForFunction(() => window.__g); await frame('game').locator('#game').focus(); };
const loadBoard = () => d('load', 'board', './board.html');
const phase = () => game(() => window.__g.phase);

/** Hold the arrow keys the autopilot would choose, for `ms` or until the run ends. */
async function drive(ms) {
  const end = Date.now() + ms; let held = null;
  while (Date.now() < end && ['countdown', 'play'].includes(await phase())) {
    const s = await game(() => window.__g.phase === 'play' ? window.__g.autoSteer() : 0);
    const want = s > 0.25 ? 'ArrowRight' : s < -0.25 ? 'ArrowLeft' : null;
    if (want !== held) { if (held) await page.keyboard.up(held); if (want) await page.keyboard.down(want); held = want; }
    await sleep(25);
  }
  if (held) await page.keyboard.up(held);
}
/** Cut to the end of the leg: the same simulation, steered by the autopilot, without drawing it. */
const cutToResult = () => frame('game').evaluate(async () => {
  const m = await import('/src/sim.ts'); const g = window.__g;
  while (g.st.tick < m.RUN_TICKS) { const s = Math.round(g.autoSteer() * 127) | 0; g.inputs.push(s); m.step(g.st, g.course, s); }
});
async function clickGame(x, y) {
  const b = await page.locator('#game').boundingBox();
  await page.mouse.move(b.x + x / 1280 * b.width, b.y + y / 720 * b.height, { steps: 14 });
  await sleep(250); await page.mouse.click(b.x + x / 1280 * b.width, b.y + y / 720 * b.height);
}

// Before recording: play five linked autopilot turns so the ninth link in the video follows eight real ones.
await loadGame('?autoplay&fast');
await frame('game').waitForFunction(() => window.__g.data.nextId >= 10, null, { timeout: 120000, polling: 100 });
const eightLinks = await game(() => localStorage['ghostqueue.v2']);
if (JSON.parse(eightLinks).queue.at(-1).chain !== 8) throw new Error('expected a chain of eight');
await game(() => localStorage.clear());
await loadGame();

const frames = [];
const cdp = await page.context().newCDPSession(page);
cdp.on('Page.screencastFrame', async ({ data, metadata, sessionId }) => {
  const name = String(frames.length).padStart(6, '0') + '.jpg';
  writeFileSync(join(OUT, 'frames', name), Buffer.from(data, 'base64'));
  frames.push({ name, t: metadata.timestamp });
  await cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
});

const ACTIONS = {
  async hook() { await d('card', `<h1>You play for a minute.<br>Then you walk away.</h1><p class="y">What if the next stranger found something you left?</p>`); },
  async receive() { await d('card', null); await sleep(6300); await page.keyboard.press('Space'); await drive(9000); },
  async drive() { await drive(60000); },
  async give() {
    await cutToResult(); await sleep(3200);
    await clickGame(640 + 0.5 * 126 * -1, 402); await sleep(900);
    await frame('game').locator('#display-name').click(); await page.keyboard.type('Mina', { delay: 130 }); await page.keyboard.press('Enter'); await sleep(900);
    const p = await frame('game').evaluate(async () => (await import('/src/track.ts')).roadPos(0.16, -24));
    await clickGame(p.x, p.y);
  },
  async crowd() {
    await loadBoard(); await d('split', true); await sleep(500); await page.keyboard.press('Space');
    await sleep(2600); await frame('game').locator('#game').focus(); await page.keyboard.press('Space'); await drive(9000);
  },
  async nine() {
    await frame('game').evaluate(s => { localStorage['ghostqueue.v2'] = s; }, eightLinks);
    await loadGame('?autoplay&fast'); await loadBoard(); await d('tag', 'Autopilot, 6× speed');
    await frame('game').waitForFunction(() => window.__g.phase === 'celebration', null, { timeout: 30000, polling: 20 });
    await game(() => { window.__g.fast = false; window.__g.autoplay = false; });      // celebrate at normal speed
    await d('tag', ''); await d('split', false); await sleep(3600);
  },
  async build() {
    await d('card', `<h2>Built to run unattended</h2><ul><li>Fixed 60 Hz simulation. A ghost is its input log, replayed exactly.</li><li>Offline: no accounts, no network calls, no outside assets.</li><li>Unit tests for replay, gifts, scoring, the chain and the crowd screen.</li><li>JetBrains Junie, with IDE inspections, build and tests. Log: docs/ai-workflow.md</li></ul><p class="small">Steering in this video is the game's autopilot pressing the arrow keys. Legs are shortened.</p>`);
  },
  async close() { await d('card', `<h1>Ghost <span class="y">Queue</span></h1><p>Find a gift. Leave a gift.</p><p class="small">github.com/thosuperman/ghost-queue · Not affiliated with Cloud9, Riot Games, or JetBrains.</p>`); },
};

await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 88, maxWidth: 1920, maxHeight: 1080 });
await sleep(300);
const timeline = [];
for (const s of script.scenes) {
  const speech = duration(join(TTS, s.id + '.aiff')); const caps = captions(s.text, speech);
  const start = Date.now() / 1000; const until = Date.now() + (AUDIO_DELAY + speech + TAIL) * 1000;
  await d('scene', s.title, caps);
  // A scene lasts as long as its narration; driving stops when the narration does.
  const work = ACTIONS[s.id]();
  if (s.id === 'drive') { await sleep(until - Date.now()); await game(() => { window.__g.st.tick = Math.min(window.__g.st.tick, 3590); }); await cutToResult(); await work; }
  else { await work; if (Date.now() < until) await sleep(until - Date.now()); }
  timeline.push({ id: s.id, start, length: Date.now() / 1000 - start, captions: caps });
  console.log(s.id, (Date.now() / 1000 - start).toFixed(1), 's, speech', speech.toFixed(1), 'phase', await phase());
}
await cdp.send('Page.stopScreencast');
writeFileSync(join(OUT, 'frames.json'), JSON.stringify(frames)); writeFileSync(join(OUT, 'timeline.json'), JSON.stringify(timeline));
await browser.close(); server.kill();
console.log(frames.length, 'frames,', errors.length, 'page errors', errors);
process.exit(errors.length ? 1 : 0);
