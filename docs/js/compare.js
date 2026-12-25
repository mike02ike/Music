// Compares two libraries

/* ---------- Compare two libraries ---------- */
let second = null; // the other library
// Same person? Their songs carry the same ids in every export.
const sameLibrary = (a, b) => { const ids = new Set(a.songs.map(s => s.id).filter(Boolean)), n = b.songs.filter(s => ids.has(s.id)).length; return n >= 3 && n >= Math.min(ids.size, b.songs.length) * .3; };

const friends = (mine, theirs) => {
  const side = list => {
    const least = list.filter(a => a.plays >= 15).length >= 20 ? 15 : 3, g = group(list, least), sum = list.reduce((t, a) => t + a.time, 0) || 1, m = new Map();
    for (const a of list) { const k = spell(a.name), v = m.get(k); if (!v || a.plays > v.plays) m.set(k, {...a, share: a.time / sum, love: !!g && a.plays >= g.mx && a.rate < g.my, skip: !!g && a.plays + a.skips >= 5 && a.rate >= g.my}); }
    return m;
  };
  const A = side(mine), B = side(theirs), both = [...A].filter(([k]) => B.has(k)).map(([k, a]) => ({name: a.name, a, b: B.get(k)}));
  const rank = (l, f) => l.sort((x, y) => f(y) - f(x)).slice(0, 6), played = both.filter(x => x.a.plays && x.b.plays);
  const only = (X, Y) => rank([...X].filter(([k, x]) => x.love && !(Y.get(k)?.plays > 2)).map(([, x]) => x), x => x.plays);
  return {
    overlap: both.reduce((t, x) => t + Math.min(x.a.share, x.b.share), 0), shared: played.length,
    love: rank(played.filter(x => x.a.love && x.b.love), x => Math.min(x.a.share, x.b.share)),
    iLove: rank(both.filter(x => x.a.love && x.b.skip && x.b.rate - x.a.rate >= .05), x => x.a.share * x.b.rate), theyLove: rank(both.filter(x => x.b.love && x.a.skip && x.a.rate - x.b.rate >= .05), x => x.b.share * x.a.rate),
    forMe: only(B, A), forThem: only(A, B),
  };
};
const between = (one, two) => {
  const [old, now] = one.date <= two.date ? [one, two] : [two, one], key = s => s.id || s.artist + '\u0000' + s.name, before = new Map(old.songs.map(s => [key(s), s]));
  const songs = now.songs.map(s => { const b = before.get(key(s)); return {...s, plays: Math.max(0, s.plays - (b?.plays || 0)), skips: Math.max(0, s.skips - (b?.skips || 0))}; });
  const moved = songs.filter(s => s.plays || s.skips);
  // Where artists stood before, against where they stand in just this stretch
  const sum = moved.some(s => s.plays) ? analyze({songs: moved, date: now.date}) : null, place = l => new Map(l.filter(a => a.plays).sort((a, b) => b.plays - a.plays).map((a, i) => [spell(a.name), {rank: i + 1, plays: a.plays, name: a.name}]));
  const was = place(analyze(old).artists), is = sum ? place(sum.artists) : new Map(), up = [], down = [];
  for (const [k, n] of is) { const o = was.get(k); if (n.rank <= 40 && n.plays >= 5 && (!o || o.rank - n.rank >= 5)) up.push({name: n.name, was: o?.rank, is: n.rank, by: o ? Math.log(o.rank / n.rank) : Math.log((was.size + 1) / n.rank)}); }
  for (const [k, o] of was) { const n = is.get(k); if (o.rank <= 40 && (!n || n.rank - o.rank >= 5)) down.push({name: o.name, was: o.rank, is: n?.rank, by: Math.log((n?.rank || is.size + 1) / o.rank)}); }
  const newIds = new Set(now.songs.map(key));
  return {old, now, up: up.sort((a, b) => b.by - a.by).slice(0, 6), down: down.sort((a, b) => b.by - a.by).slice(0, 6), removed: old.songs.filter(s => !newIds.has(key(s))).length, added: now.songs.filter(s => !before.has(key(s))).length, songs: moved, sum};
};
// Songs both have played: same title (ignoring features) and same main artist
const sharedSongs = (one, two) => {
  const list = lib => { const m = new Map(); for (const s of lib.songs) if (s.plays) { const k = plain(s.name.replace(/\s(?:feat\.|ft\.).*$/i, '')) + '|' + spell(splitArtists(s.artist)[0] || s.artist), v = m.get(k); if (v) { v.plays += s.plays; } else m.set(k, {name: s.name, artist: s.artist, plays: s.plays}); } return m; };
  const A = list(one), B = list(two), all = [...A].filter(([k]) => B.has(k)).map(([k, a]) => ({name: a.name, artist: a.artist, a: a.plays, b: B.get(k).plays}));
  return all.sort((x, y) => Math.min(y.a, y.b) - Math.min(x.a, x.b) || y.a + y.b - x.a - x.b);
};
// Everything the comparison says, used by both the page and the picture
let vsData = null;
const compare = () => {
  const day = d => d.toLocaleDateString(undefined, {month: 'short', day: 'numeric', year: 'numeric'}), six = l => l.slice(0, 6);
  if (sameLibrary(library, second)) {
    const d = between(library, second), from = day(d.old.date), to = day(d.now.date);
    if (!d.sum) return {self: true, title: 'No new plays between these two exports.', sub: `They're from ${from} and ${to}. Export again after some listening and compare then.`, parts: []};
    const rank = m => m.was && m.is ? `Was #${m.was}, now #${m.is}` : m.is ? `New at #${m.is}` : `Was #${m.was}, no plays since`;
    return {self: true, title: `${hours(d.sum.total)} of listening from ${from} to ${to}`, sub: `${many(d.songs.reduce((t, s) => t + s.plays, 0), 'play')}, ${many(d.added, 'song')} added, ${fmt(d.removed)} removed. Plays of removed songs can't be counted.`, parts: [
      ['Top artists in that time', six([...d.sum.artists].sort((a, b) => b.time - a.time).filter(a => a.plays)).map(a => [a.name, `${many(a.plays, 'play')}, ${hours(a.time)}`])],
      ['Top songs in that time', six([...d.songs].filter(s => s.plays).sort((a, b) => b.plays - a.plays)).map(s => [s.name, `${s.artist}, ${many(s.plays, 'play')}`])],
      ['On the way up, by plays', d.up.map(m => [m.name, rank(m)]), 'Nobody has climbed much yet.'],
      ['Cooling off, by plays', d.down.map(m => [m.name, rank(m)]), 'Nobody has dropped much yet.'],
      ['Most skipped in that time', six([...d.songs].filter(s => s.skips).sort((a, b) => b.skips - a.skips)).map(s => [s.name, `${s.artist}, ${many(s.skips, 'skip')}`]), 'No skips recorded.'],
    ]};
  }
  const other = analyze(second), f = friends(data.artists, other.artists), songs = sharedSongs(library, second), a = $('na').value.trim(), b = $('nb').value.trim(), A = a || 'You', B = b || 'Them';
  const loves = a ? `${a} loves` : 'You love', skips = a ? `${a} skips` : 'you skip', bLoves = b ? `${b} loves` : 'They love', bSkips = b ? `${b} skips` : 'they skip';
  const both = x => `${A}: ${many(x.a.plays, 'play')}. ${B}: ${many(x.b.plays, 'play')}.`, clash = x => `${A} skip${a ? 's' : ''} ${pct(x.a.rate)}. ${b || 'They'} skip${b ? 's' : ''} ${pct(x.b.rate)}.`, solo = x => `${many(x.plays, 'play')}, skipped ${pct(x.rate)} of the time`;
  return {self: false, title: f.shared ? `${share(f.overlap)} of ${a && b ? `${a} and ${b}'s` : 'your'} listening overlaps` : `${a && b ? `${a} and ${b}` : 'You'} have no artists in common`, sub: f.shared ? `You've both played ${many(f.shared, 'artist')} and ${many(songs.length, 'song')}. 100% would mean you split your time between the same artists in the same way.` : 'Use the last two lists to introduce each other to something new.', parts: [
    [a && b ? `${a} and ${b} both love` : 'You both love', f.love.map(x => [x.name, both(x)]), 'No shared favorites yet.'],
    [`${loves}, ${bSkips}`, f.iLove.map(x => [x.name, clash(x)]), 'Nothing to fight about here.'],
    [`${bLoves}, ${skips}`, f.theyLove.map(x => [x.name, clash(x)]), 'Nothing to fight about here.'],
    ['Songs you both play', six(songs).map(x => [x.name, `${x.artist}. ${A}: ${fmt(x.a)}. ${B}: ${fmt(x.b)}.`]), 'No songs in common.'],
    [`${b || 'They'} should play ${a || 'you'}`, f.forMe.map(x => [x.name, solo(x)]), `${a || 'You'} already know${a ? 's' : ''} their favorites.`],
    [`${a || 'You'} should play ${b || 'them'}`, f.forThem.map(x => [x.name, solo(x)]), `${b || 'They'} already know${b ? 's' : ''} your favorites.`],
  ]};
};
const vsRows = ([title, rows, none]) => `<section><h4>${esc(title)}</h4>${rows.length ? `<ul>${rows.map(r => `<li><span>${esc(r[0])}</span><small>${esc(r[1])}</small></li>`).join('')}</ul>` : `<p>${esc(none || 'Nothing yet.')}</p>`}</section>`;
const vsDraw = () => {
  $('vsoff').hidden = !second; $('demo').hidden = own || !!second; vsData = second ? compare() : null;
  $('vsnames').hidden = !second || vsData.self; $('vscard').hidden = !vsData?.parts.length || !!(window.claude && !saver);
  $('vsout').innerHTML = vsData ? `<h3>${esc(vsData.title)}</h3><p>${esc(vsData.sub)}</p><div class="vgrid">${vsData.parts.map(vsRows).join('')}</div>` : '';
};
let nameTimer;
for (const id of ['na', 'nb']) $(id).addEventListener('input', () => { clearTimeout(nameTimer); nameTimer = setTimeout(() => { if (second) vsDraw(); }, 250); });
const vsPicture = () => {
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d'), M = 54, colors = [QUADS[3][1], QUADS[1][1], QUADS[0][1], '#fff'];
  x.fillStyle = QUADS[2][1]; x.fillRect(0, 0, W, H); x.fillStyle = DARK;
  const fit = (t, size, face, weight, max) => { x.font = `${weight} ${size}px ${face}`; if (x.measureText(t).width <= max) return t; while (t.length > 1 && x.measureText(t + '…').width > max) t = t.slice(0, -1); return t.trimEnd() + '…'; };
  let size = 60, rows; for (; ; size -= 3) { x.font = `400 ${size}px ${TITLE}`; rows = ['']; for (const w of vsData.title.split(' ')) { const n = (rows.at(-1) + ' ' + w).trim(); x.measureText(n).width > W - M * 2 && rows.at(-1) ? rows.push(w) : rows[rows.length - 1] = n; } if (size < 30 || rows.length <= 3) break; }
  rows.forEach((t, i) => x.fillText(t, M, 100 + i * size * 1.12));
  const top = 290, gap = 24, bw = (W - M * 2 - gap) / 2, bh = 470;
  vsData.parts.slice(0, 4).forEach(([title, list, none], i) => {
    const bx = M + i % 2 * (bw + gap), by = top + (i >> 1) * (bh + gap);
    x.fillStyle = colors[i]; x.fillRect(bx, by, bw, bh); x.fillStyle = DARK;
    const words = title.split(' '), lines = ['']; x.font = `400 27px ${TITLE}`; for (const w of words) { const n = (lines.at(-1) + ' ' + w).trim(); x.measureText(n).width > bw - 48 && lines.at(-1) ? lines.push(w) : lines[lines.length - 1] = n; }
    lines.slice(0, 2).forEach((t, k) => x.fillText(fit(t, 27, TITLE, 400, bw - 48), bx + 24, by + 48 + k * 32));
    const y0 = by + 62 + Math.min(2, lines.length) * 32; if (!list.length) { x.fillText(fit(none || 'Nothing yet.', 22, BODY, 600, bw - 48), bx + 24, y0 + 20); return; }
    list.slice(0, 4).forEach((r, k) => { const y = y0 + 16 + k * 84; x.fillText(fit(r[0], 28, BODY, 700, bw - 48), bx + 24, y); x.fillText(fit(r[1], 21, BODY, 400, bw - 48), bx + 24, y + 30); });
  });
  x.fillText(fit(`Play or Skip${own ? '' : ', with made-up sample data'}`, 25, BODY, 700, W - M * 2), M, H - 40);
  return new Promise(done => c.toBlob(done, 'image/png'));
};
$('vscard').addEventListener('click', async () => {
  const b = $('vscard'), was = 'Save this comparison as a picture';
  try { await saveFile('play-or-skip-compare.png', await vsPicture()); b.textContent = 'Saved'; } catch { b.textContent = 'Not saved'; }
  setTimeout(() => b.textContent = was, 1800);
});
$('file2').addEventListener('change', async e => {
  const file = e.target.files[0]; e.target.value = ''; if (!file) return;
  $('vsay').textContent = 'Reading…'; await new Promise(r => setTimeout(r, 40));
  try {
    const next = readLibrary(await file.text());
    if (!next.songs.some(s => s.plays)) throw Error('That library has no music with play counts.');
    $('nb').value = '';
    second = next; vsDraw(); $('vsay').textContent = own ? '' : 'Compared with the sample data. Choose your own library at the top for a real comparison.';
  } catch (err) { $('vsay').textContent = err.message || 'That file could not be read.'; }
});
$('demo').addEventListener('click', () => { second = sampleLibrary(77); vsDraw(); $('vsay').textContent = 'Both sides are made up.'; });
$('vsoff').addEventListener('click', () => { second = null; $('vsay').textContent = ''; vsDraw(); $('file2').focus(); });
