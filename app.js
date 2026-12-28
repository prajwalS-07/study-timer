const $ = id => document.getElementById(id);
const load = (s, k, d) => { try { return JSON.parse(s.getItem(k)) ?? d; } catch { return d; } };

let events = load(localStorage, 'events', []);
let auth = load(sessionStorage, 'auth', null);
let audio, activeId = null, synced = false;

const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function format(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// Splits "3x (20m study / 2m break) + ..." descriptions into blocks
function segments(e) {
  const out = [];
  let t = e.start, n = 0;
  const add = (mins, rest) => {
    const end = Math.min(e.end, t + mins * 60000);
    if (end > t) out.push({ start: t, end, rest, name: rest ? 'Break' : `Focus ${++n}` });
    t = end;
  };
  for (const [, times, work, pause] of (e.desc || '').matchAll(/(\d+)\s*x\s*\(\s*(\d+)\s*m[^/)]*\/\s*(\d+)\s*m/gi)) {
    for (let i = 0; i < Math.min(+times, 20); i++) { add(+work, false); add(+pause, true); }
  }
  const rest = /break|free|lunch|dinner/i.test(e.title);
  if (!out.length) return [{ start: e.start, end: e.end, rest, name: rest ? 'Break' : 'Focus' }];
  if (t < e.end) out.push({ start: t, end: e.end, rest: true, name: 'Buffer' });
  return out;
}

const el = (tag, text = '', cls = '') => Object.assign(document.createElement(tag), { textContent: text, className: cls });
const name = e => e.title.replace(/\s*\(Pomodoro\)/i, '');
const opened = new Set();
let drawn = '';

function renderList(now, current) {
  const today = new Date().toDateString();
  $('list').replaceChildren(...events.filter(e => new Date(e.start).toDateString() === today).map(e => {
    const box = el('details', '', e.end <= now ? 'past' : e === current ? 'on' : '');
    box.open = opened.has(e.id);
    box.ontoggle = () => box.open ? opened.add(e.id) : opened.delete(e.id);
    const head = el('summary');
    head.append(el('time', clock(e.start)), el('span', name(e)));
    box.append(head);
    for (const s of segments(e)) {
      const row = el('div', '', 'row' + (s.rest ? ' rest' : '') + (s.start <= now && now < s.end ? ' live' : ''));
      row.append(el('time', `${clock(s.start)} – ${clock(s.end)}`), el('span', s.name));
      box.append(row);
    }
    if (e.desc) box.append(el('p', e.desc));
    return box;
  }));
}

function alertUser(text) {
  if (audio) {
    const o = audio.createOscillator();
    o.connect(audio.destination);
    o.start();
    o.stop(audio.currentTime + 0.7);
  }
  if (window.Notification?.permission === 'granted') new Notification(text);
}

function connect() {
  const url = prompt('Paste your Apps Script URL');
  if (url) { localStorage.setItem('feed', url.trim()); sync(); }
}

async function sync() {
  const url = localStorage.getItem('feed');
  $('connect').hidden = !!url;
  if (!url) return;
  try {
    const all = await (await fetch(url)).json();
    events = all.filter(e => e.title.toLowerCase().includes(CONFIG.keyword.toLowerCase()));
    localStorage.setItem('events', JSON.stringify(events));
    synced = true;
    $('msg').textContent = 'Synced at ' + clock(Date.now());
  } catch {
    $('connect').hidden = false;
    $('msg').textContent = 'Could not sync. Click Connect to paste the URL again.';
  }
}

// Browsers need one click before they allow the beep
document.addEventListener('click', () => {
  audio ??= new AudioContext();
  audio.resume();
  window.Notification?.requestPermission();
}, { once: true });

function tick() {
  const now = Date.now();
  const current = events.find(e => e.start <= now && now < e.end);
  const next = events.find(e => e.start > now);
  const shown = current || next;
  const parts = current ? segments(current) : [];
  const i = parts.findIndex(s => now < s.end);
  const part = parts[i];

  const key = part ? current.id + i : null;
  if (activeId && activeId !== key) alertUser(part ? `${part.name}: ${name(current)}` : 'Session finished');
  else if (!activeId && key) alertUser(`${part.name}: ${name(current)}`);
  activeId = key;

  $('state').textContent = part ? `Until ${clock(part.end)}`
    : next ? `Starts at ${clock(next.start)}`
    : synced || events.length ? 'Nothing else scheduled' : 'Connect your calendar to begin';
  $('title').textContent = shown ? name(shown) : '';
  $('phase').textContent = part ? part.name : next ? 'Up next' : '';
  $('time').textContent = part ? format(part.end - now) : next ? format(next.start - now) : '--:--';
  $('arc').style.strokeDashoffset = part ? 100 * (now - part.start) / (part.end - part.start) : 100;
  document.body.classList.toggle('resting', !!part?.rest);
  document.title = part ? `${$('time').textContent} · ${part.name}` : 'Study timer';
  $('steps').replaceChildren(...(parts.length > 1 ? parts : []).map((s, n) => {
    const bar = el('i', '', n < i ? 'done' : n === i ? 'live' : '');
    bar.style.flexGrow = s.end - s.start;
    return bar;
  }));

  const sig = JSON.stringify([events, key, new Date().toDateString(), events.filter(e => e.end <= now).length]);
  if (sig !== drawn) { drawn = sig; renderList(now, current); }
}
$('connect').onclick = connect;
sync();
tick();
setInterval(tick, 1000);
setInterval(sync, 60000);

function setWide(wide) {
  document.querySelector('main').classList.toggle('wide', wide);
  $('toggle').textContent = wide ? 'Show schedule' : 'Hide schedule';
  localStorage.setItem('wide', wide);
}

if ($('toggle')) {
  $('toggle').onclick = () => setWide(!document.querySelector('main').classList.contains('wide'));
  setWide(localStorage.getItem('wide') === 'true');
}