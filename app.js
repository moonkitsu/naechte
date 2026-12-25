(() => {
  const $ = id => document.getElementById(id);
  const N = window.NIGHTS, test = new URLSearchParams(location.search).has('test');
  const KEY = 'naechte-2026' + (test ? '-test' : '');
  const memory = new Map(); // falls der Speicher voll oder gesperrt ist
  const get = k => {
    if (memory.has(k)) return memory.get(k);
    try { return JSON.parse(localStorage.getItem(KEY + ':' + k)); } catch { return null; }
  };
  const set = (k, v) => {
    try { localStorage.setItem(KEY + ':' + k, JSON.stringify(v)); memory.delete(k); }
    catch { memory.set(k, v); }
    $('hinweis').textContent = memory.size ? 'Das konnte nicht gespeichert werden.' : '';
  };

  // Nacht n (1–12) geht am 24. Dezember + n um 17 Uhr Ortszeit auf.
  const opens = n => new Date(2026, 11, 24 + n, 17);
  const openCount = now => test && get('day') !== null ? get('day') : N.filter((_, i) => opens(i + 1) <= now).length;
  const label = n => opens(n).toLocaleDateString('de-DE', { day: 'numeric', month: 'long' });
  const calendarDays = (a, b) => Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);

  // Der Mond nimmt ab, auf der Nordhalbkugel bleibt also die linke Seite hell.
  function moon(c, k, state, seed) {
    const s = c.width, x = c.getContext('2d'), r = s * .36, m = s / 2;
    let q = seed * 7919 + 13; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    x.clearRect(0, 0, s, s);
    if (state === 'zu') {
      x.beginPath(); x.arc(m, m, r, 0, 7);
      x.fillStyle = 'rgba(12,12,38,.55)'; x.fill();
      x.strokeStyle = 'rgba(214,205,240,.42)'; x.lineWidth = s / 120; x.stroke();
      return;
    }
    const halo = x.createRadialGradient(m, m, r * .8, m, m, s / 2);
    halo.addColorStop(0, `rgba(255,232,190,${.12 + k * .3})`); halo.addColorStop(1, 'rgba(255,232,190,0)');
    x.fillStyle = halo; x.fillRect(0, 0, s, s);
    x.beginPath(); x.arc(m, m, r, 0, 7); x.fillStyle = '#25214d'; x.fill();
    x.save(); x.beginPath();
    x.arc(m, m, r, -Math.PI / 2, Math.PI / 2, true);
    x.ellipse(m, m, Math.abs(2 * k - 1) * r, r, 0, Math.PI / 2, -Math.PI / 2, k > .5);
    x.closePath(); x.clip();
    const g = x.createRadialGradient(m - r * .4, m - r * .4, 0, m, m, r * 1.2);
    g.addColorStop(0, '#fffaf0'); g.addColorStop(.6, '#f6e6c6'); g.addColorStop(1, '#d9bfa6');
    x.fillStyle = g; x.fillRect(0, 0, s, s);
    // Flecken wie Tusche in Wasser, auf jedem Mond an derselben Stelle
    for (let i = 0; i < 15; i++) {
      const a = rnd() * 6.3, d = Math.sqrt(rnd()) * r * .85, f = r * (.1 + rnd() * .3);
      const px = m + Math.cos(a) * d, py = m + Math.sin(a) * d, b = x.createRadialGradient(px, py, 0, px, py, f);
      b.addColorStop(0, 'rgba(122,100,140,.2)'); b.addColorStop(.75, 'rgba(122,100,140,.15)'); b.addColorStop(1, 'rgba(122,100,140,0)');
      x.fillStyle = b; x.fillRect(px - f, py - f, 2 * f, 2 * f);
    }
    x.restore();
  }

  let current = 0, fresh = 0, russian = false, toastTimer, timer;
  const toast = t => {
    $('toast').textContent = t; $('toast').classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('show'), 2600);
  };

  function render() {
    const now = new Date(), t = openCount(now);
    $('grid').textContent = '';
    N.forEach((night, i) => {
      const n = i + 1, li = document.createElement('li'), b = document.createElement('button'), c = document.createElement('canvas');
      b.className = 'night'; b.id = 'n' + n;
      if (n <= t) b.classList.add('offen');
      if (n === t) b.classList.add('heute');
      if (get('done:' + n)) b.classList.add('done');
      if (n === fresh) b.classList.add('frisch');
      c.width = c.height = 252; moon(c, night.k, n <= t ? 'offen' : 'zu', 3);
      const seal = document.createElement('span'); seal.className = 'siegel'; seal.textContent = '琴'; seal.setAttribute('aria-hidden', 'true');
      const d = document.createElement('span'); d.className = 'datum'; d.textContent = label(n);
      b.setAttribute('aria-label', `Nacht ${n}, ${label(n)}${n > t ? ', noch zu' : get('done:' + n) ? ', gesiegelt' : ''}`);
      b.append(c, seal, d); b.onclick = () => tap(n, b); li.append(b); $('grid').append(li);
    });
    fresh = 0;
    moon($('heroMoon'), N[Math.max(t, 1) - 1].k, 'offen', 3);
    $('hero').setAttribute('aria-label', t ? 'Die Nacht vom ' + label(t) + ' öffnen' : 'Die erste Nacht');
    const last = t === 12 && calendarDays(opens(12), now) > 0;
    $('status').textContent = !t ? 'Die erste Nacht beginnt am 25. Dezember um fünf.'
      : last && !test ? 'Alle zwölf Nächte sind offen. Der Mond hat schon wieder von vorn angefangen.'
      : get('done:' + t) ? `Die ${t}. Nacht trägt mein Siegel.`
      : get('seen:' + t) ? `Die ${t}. Nacht ist offen.` : `Die ${t}. Nacht wartet auf dich.`;
    if (test) { $('test').hidden = false; $('day').value = t; $('dayLabel').textContent = t; }
    clearTimeout(timer);
    const next = N.map((_, i) => opens(i + 1) - now).find(ms => ms > 0);
    if (next && !test) timer = setTimeout(render, Math.min(next + 500, 36e5));
  }

  function tap(n, el) {
    const now = new Date();
    if (n <= openCount(now)) return open(n);
    el.classList.remove('nein'); void el.offsetWidth; el.classList.add('nein');
    const d = test ? n - openCount(now) : calendarDays(now, opens(n));
    toast(d <= 0 ? 'Geduld. Die Nacht beginnt um fünf.' : d === 1 ? 'Morgen um fünf. Neugier steht dir gut.' : `Noch ${d} Tage. Ich habe dich gesehen.`);
  }

  function rows(el, list) {
    el.textContent = '';
    list.forEach(([de, ru]) => {
      const r = document.createElement('div'), a = document.createElement('dt'), b = document.createElement('dd');
      a.textContent = de; a.lang = 'de'; b.textContent = ru; b.lang = 'ru'; r.append(a, b); el.append(r);
    });
  }
  function fill() {
    const x = N[current - 1], ru = russian;
    $('text').textContent = '';
    (ru ? x.ru : x.text).forEach(t => { const p = document.createElement('p'); p.textContent = t; $('text').append(p); });
    $('text').lang = $('nach').lang = $('tunText').lang = ru ? 'ru' : 'de';
    const after = ru ? x.nachRu : x.nach;
    $('nach').textContent = after || ''; $('nach').hidden = !after;
    $('tun').hidden = !x.tun; $('tunText').textContent = (ru ? x.tunRu : x.tun) || '';
    $('lang').textContent = ru ? 'Auf Deutsch' : 'По-русски'; $('lang').lang = ru ? 'de' : 'ru';
  }
  function doneButton() {
    const on = !!get('done:' + current);
    $('done').classList.toggle('an', on); $('done').setAttribute('aria-pressed', on);
    $('doneText').textContent = on ? 'Gesiegelt' : N[current - 1].tun ? 'Gemacht' : 'Gelesen';
  }
  function open(n) {
    current = n; russian = false;
    const x = N[n - 1];
    $('wann').textContent = `${label(n)} · Nacht ${n}`;
    $('titel').textContent = x.titel; $('von').textContent = '— ' + x.von;
    rows($('liste'), x.liste || []); $('liste').hidden = !x.liste;
    rows($('words'), x.words); $('woerter').open = false;
    $('note').value = get('note:' + n) || '';
    $('export').hidden = n !== 12; $('exportText').hidden = true;
    fill(); doneButton(); set('seen:' + n, true);
    $('sheet').inert = false; $('sheet').classList.add('show'); $('sheet').scrollTop = 0;
    document.querySelector('main').inert = true; document.body.style.overflow = 'hidden';
    $('wann').focus({ preventScroll: true });
  }
  function close() {
    if (!current) return;
    const n = current; current = 0;
    $('sheet').classList.remove('show'); $('sheet').inert = true;
    document.querySelector('main').inert = false; document.body.style.overflow = '';
    render(); $('n' + n).focus({ preventScroll: true });
  }
  function exportText() {
    const out = ['Zwölf Nächte — meine Antworten', ''];
    N.forEach((x, i) => {
      const n = i + 1, note = (get('note:' + n) || '').trim(), done = get('done:' + n);
      if (!note && !done) return;
      out.push(`${label(n)}${done ? ' ✓' : ''} · ${x.titel}`);
      if (x.tun) out.push('Aufgabe: ' + x.tun);
      if (note) out.push('Ich: ' + note);
      out.push('');
    });
    if (out.length === 2) out.push('Noch keine Antworten.');
    return out.join('\n').trim();
  }

  $('sheet').inert = true;
  $('hero').onclick = () => { const t = openCount(new Date()); tap(Math.max(t, 1), t ? $('n' + t) : $('hero')); };
  $('lang').onclick = () => { russian = !russian; fill(); };
  $('note').oninput = e => { if (current) set('note:' + current, e.target.value); };
  $('done').onclick = () => { const on = !get('done:' + current); set('done:' + current, on); fresh = on ? current : 0; doneButton(); };
  $('close').onclick = close;
  $('sheet').onclick = e => { if (e.target === $('sheet')) close(); };
  addEventListener('keydown', e => { if (e.key === 'Escape') close(); });
  $('export').onclick = async () => {
    const t = exportText();
    try { await navigator.clipboard.writeText(t); toast('Kopiert.'); }
    catch { const a = $('exportText'); a.hidden = false; a.value = t; a.focus(); a.select(); toast('Markiert. Jetzt kopieren.'); }
  };
  const QUAK = ['Quak.', 'Quak quak.', 'Quak. (Sie meint Bel.)', 'Quaaak.', 'Sie sagt, du hast kalte Finger.', 'Quak? Quak.'];
  let quak = 0;
  $('kroete').onclick = () => {
    const k = $('kroete'); k.classList.remove('hopp'); void k.offsetWidth; k.classList.add('hopp');
    toast(QUAK[quak++ % QUAK.length]);
  };
  $('day').oninput = e => { set('day', +e.target.value); render(); };

  function stars() {
    const c = $('stars'), d = Math.min(devicePixelRatio || 1, 2), w = innerWidth, h = innerHeight, x = c.getContext('2d');
    c.width = w * d; c.height = h * d; x.scale(d, d);
    let q = 11; const rnd = () => (q = q * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < w * h / 4200; i++) {
      x.globalAlpha = .2 + rnd() * .6; x.fillStyle = '#efe9ff';
      x.beginPath(); x.arc(rnd() * w, rnd() ** 1.5 * h * .75, .3 + rnd() * .9, 0, 7); x.fill();
    }
  }
  stars(); addEventListener('resize', stars);
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !current) render(); });
  addEventListener('pageshow', e => { if (e.persisted && !current) render(); });
  render();
  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
