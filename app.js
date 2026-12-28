const $ = id => document.getElementById(id);
const load = (s, k, d) => { try { return JSON.parse(s.getItem(k)) ?? d; } catch { return d; } };

let events = load(localStorage, 'events', []);
let auth = load(sessionStorage, 'auth', null);
let tokenClient, audio, activeId = null, synced = false;

const clock = t => new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });

function format(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  const mm = String(m).padStart(2, '0'), ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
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
  audio ??= new AudioContext();
  audio.resume();
  window.Notification?.requestPermission();
  if (!window.google) { $('msg').textContent = 'Google sign-in is still loading. Try again.'; return; }
  tokenClient ??= google.accounts.oauth2.initTokenClient({
    client_id: CONFIG.clientId,
    scope: 'https://www.googleapis.com/auth/calendar.events.readonly',
    callback: res => {
      if (res.error) { $('msg').textContent = 'Sign-in failed: ' + res.error; return; }
      auth = { token: res.access_token, expires: Date.now() + (res.expires_in - 60) * 1000 };
      sessionStorage.setItem('auth', JSON.stringify(auth));
      sync();
    }
  });
  tokenClient.requestAccessToken();
}

async function sync() {
  if (!auth || Date.now() > auth.expires) {
    synced = false;
    $('connect').hidden = false;
    $('connect').textContent = events.length ? 'Reconnect to get calendar changes' : 'Connect Google Calendar';
    return;
  }
  const from = new Date(); from.setHours(0, 0, 0, 0);
  const to = new Date(from); to.setDate(to.getDate() + 2);
  const query = new URLSearchParams({
    timeMin: from.toISOString(), timeMax: to.toISOString(),
    singleEvents: true, orderBy: 'startTime', maxResults: 100
  });
  try {
    const res = await fetch(`https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(CONFIG.calendarId)}/events?${query}`,
      { headers: { Authorization: 'Bearer ' + auth.token } });
    if (res.status === 401) { auth = null; return sync(); }
    if (!res.ok) throw new Error((await res.json()).error.message);
    const data = await res.json();
    events = data.items
      .filter(e => e.start?.dateTime)
      .filter(e => (e.summary || '').toLowerCase().includes(CONFIG.keyword.toLowerCase()))
      .filter(e => !e.attendees?.some(a => a.self && a.responseStatus === 'declined'))
      .map(e => ({
        id: e.id,
        title: e.summary || 'Busy',
        desc: new DOMParser().parseFromString(e.description || '', 'text/html').body.textContent,
        start: Date.parse(e.start.dateTime),
        end: Date.parse(e.end.dateTime)
      }));
    localStorage.setItem('events', JSON.stringify(events));
    synced = true;
    $('connect').hidden = true;
    $('msg').textContent = 'Synced at ' + clock(Date.now());
  } catch (err) {
    $('msg').textContent = 'Could not sync: ' + err.message;
  }
}

function tick() {
  const now = Date.now();
  const current = events.find(e => e.start <= now && now < e.end);
  const next = events.find(e => e.start > now);
  const shown = current || next;

  if (activeId && activeId !== current?.id) alertUser('Study block finished');
  if (current && activeId !== current.id) alertUser('Started: ' + current.title);
  activeId = current?.id ?? null;

  $('state').textContent = current ? `Now, until ${clock(current.end)}`
    : next ? `Next block at ${new Date(next.start).toLocaleString([], { weekday: 'short', hour: 'numeric', minute: '2-digit' })}. Starts in`
    : synced || events.length ? 'No more study blocks today or tomorrow.' : 'Connect your calendar to begin.';
  $('title').textContent = shown?.title ?? '';
  $('desc').textContent = shown?.desc ?? '';
  $('time').textContent = current ? format(current.end - now) : next ? format(next.start - now) : '--:--';
  $('bar').value = current ? (now - current.start) / (current.end - current.start) : 0;
  document.title = current ? `${$('time').textContent} · ${current.title}` : 'Study timer';

  const today = new Date().toDateString();
  $('list').replaceChildren(...events
    .filter(e => new Date(e.start).toDateString() === today)
    .map(e => {
      const li = document.createElement('li');
      li.textContent = `${clock(e.start)} – ${clock(e.end)}  ${e.title}`;
      li.className = e.end <= now ? 'past' : e === current ? 'on' : '';
      return li;
    }));
}

$('connect').onclick = connect;
sync();
tick();
setInterval(tick, 1000);
setInterval(sync, 60000);
