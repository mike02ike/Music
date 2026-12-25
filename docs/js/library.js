// Reads Library.xml, works out the numbers, and makes the sample data

/* ---------- Reading the file ---------- */
const readLibrary = text => {
  const doc = new DOMParser().parseFromString(text.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''), 'text/xml');
  const root = doc.querySelector('plist > dict');
  if (doc.querySelector('parsererror') || !root) throw Error("That doesn't look like a library file. Choose the Library.xml you exported from Music or iTunes.");
  const pairs = d => { const o = {}; for (let k = d.firstElementChild; k; k = k.nextElementSibling.nextElementSibling) { o[k.textContent] = k.nextElementSibling; if (!k.nextElementSibling) break; } return o; };
  const top = pairs(root);
  if (!top.Tracks) throw Error("That file has no songs in it. In Music, use File, Library, Export Library.");
  const songs = []; let left = 0;
  for (const d of top.Tracks.children) {
    if (d.tagName !== 'dict') continue;
    const t = pairs(d), s = k => t[k] ? t[k].textContent : '', n = k => Number(s(k)) || 0;
    if (!s('Name') || !s('Artist')) continue;
    if (['Podcast', 'Movie', 'TV Show', 'Audiobook', 'iTunesU'].some(k => t[k]?.tagName === 'true') || /^(podcasts?|audiobooks?|books & spoken|voice memos?)$/i.test(s('Genre'))) { left++; continue; } // not music
    songs.push({id: s('Persistent ID'), name: s('Name'), artist: s('Artist'), genre: s('Genre') || 'Unknown', plays: n('Play Count'), skips: n('Skip Count'), ms: n('Total Time'), last: s('Play Date UTC') ? new Date(s('Play Date UTC')) : null, added: s('Date Added') ? new Date(s('Date Added')) : null, year: n('Year'), album: s('Album'), albumArtist: s('Album Artist') || s('Artist')});
  }
  return {songs, left, date: top.Date ? new Date(top.Date.textContent) : new Date()};
};

/* ---------- Name fixes made by the viewer, remembered in this browser ---------- */
let fixes = Object.create(null), fixNames = Object.create(null), ignored = [], apart = [];
try { const v = JSON.parse(localStorage.getItem('play-or-skip-names') || '{}'); Object.assign(fixes, v.fixes); Object.assign(fixNames, v.names); ignored = v.ignored || []; apart = v.apart || []; } catch {}
const keep = () => { try { localStorage.setItem('play-or-skip-names', JSON.stringify({fixes, names: fixNames, ignored, apart})); } catch {} };
const words = s => s.toLowerCase().normalize('NFKD').replace(/[^\p{L}\p{N}\s]/gu, '').split(/\s+/).filter(Boolean);
const oneOff = (a, b) => { // same except for one added, dropped or changed letter
  if (a === b || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while (i < a.length && a[i] === b[i]) i++;
  let j = 0; while (j < a.length - i && j < b.length - i && a[a.length - 1 - j] === b[b.length - 1 - j]) j++;
  return Math.max(a.length, b.length) - i - j <= 1;
};
// Pairs that could be one artist: nearly the same spelling, or one name inside the other with a shared collaborator
const lookalikes = (artists, pairs) => {
  const mates = new Map(), out = [], add = (a, b) => (mates.get(a) || mates.set(a, new Set()).get(a)).add(b);
  pairs.forEach(p => { add(p.a, p.b); add(p.b, p.a); });
  const first = new Map(), list = artists.filter(a => a.plays).map(a => ({a, w: words(a.name), k: spell(a.name)}));
  const file = (k, x) => (first.get(k) || first.set(k, []).get(k)).push(x);
  list.forEach(x => { if (x.w.length > 1) { file('w' + x.w[0], x); if (x.w.at(-1) !== x.w[0]) file('w' + x.w.at(-1), x); } if (x.k.length > 5) { file('s' + x.k.slice(0, 3), x); } });
  const push = (x, y) => { const id = [x.k, y.k].sort().join('|'); if (!ignored.includes(id) && !out.some(o => o.id === id)) out.push(x.a.plays > y.a.plays ? {id, big: x.a, small: y.a} : {id, big: y.a, small: x.a}); };
  for (const x of list) {
    if (x.w.length === 1 && x.k.length > 2) for (const y of first.get('w' + x.w[0]) || []) { const m = mates.get(x.a.name), n = mates.get(y.a.name); if (m && n && !m.has(y.a.name) && [...m].some(c => n.has(c))) push(x, y); }
    if (x.k.length > 5) for (const y of first.get('s' + x.k.slice(0, 3)) || []) if (x !== y && !/\d/.test(x.k + y.k) && oneOff(x.k, y.k) && !mates.get(x.a.name)?.has(y.a.name)) push(x, y);
  }
  return out.sort((a, b) => b.small.plays - a.small.plays).slice(0, 12);
};

/* ---------- The numbers ---------- */
const score = (p, k, z = 1.96) => { // Wilson score: a good play/skip ratio, backed by enough plays
  const n = p + k, r = p / n;
  return (r + z*z/(2*n) - z * Math.sqrt(r*(1-r)/n + z*z/(4*n*n))) / (1 + z*z/n);
};
const median = a => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m-1] + s[m]) / 2; };
const tally = (map, key, make) => { let v = map.get(key); if (!v) map.set(key, v = make()); return v; };

// Start strict. If that leaves fewer than 5 results, loosen a step at a time for smaller libraries.
const loosen = (steps, find) => { let last; for (const cut of steps) { last = {cut, list: find(cut)}; if (last.list.length >= 5) return last; } return last; };

const analyze = ({songs, date}) => {
  const bands = findBands(songs), lists = songs.map(s => credits(s.artist, s.name)), counts = new Map(), genreOf = usualGenres(songs, lists);
  lists.flat().forEach(a => counts.set(a, (counts.get(a) || 0) + 1));
  const best = new Map();
  [...counts].sort((a, b) => b[1] - a[1]).forEach(([a]) => { if (!best.has(spell(a))) best.set(spell(a), a); });
  Object.values(ALIASES).forEach(a => best.set(spell(a), a));
  // Fixes the viewer made. Follow chains, so A to B to C ends at C.
  for (const from of Object.keys(fixes)) { let to = from, n = 0; while (fixes[spell(to)] && n++ < 20) to = fixes[spell(to)]; best.set(from, best.get(spell(to)) || to); }

  const artists = new Map(), pairs = new Map(), titles = new Map(), genres = new Map(), main = new Map(), decades = new Map(), albums = new Map(), repeat = [];
  let total = 0;
  songs.forEach((s, i) => {
    const time = s.ms * s.plays, who = [...new Set(lists[i].map(a => best.get(spell(a))))];
    total += time;
    for (const a of who) {
      const v = tally(artists, a, () => ({name: a, plays: 0, skips: 0, time: 0, songs: new Map()}));
      v.plays += s.plays; v.skips += s.skips; v.time += time;
      const t = tally(v.songs, s.name, () => ({name: s.name, plays: 0, skips: 0})); t.plays += s.plays; t.skips += s.skips;
    }
    const sorted = [...who].sort();
    sorted.forEach((a, x) => sorted.slice(x + 1).forEach(b => { tally(pairs, a + '\u0000' + b, () => ({a, b, plays: 0})).plays += s.plays; }));
    const t = tally(titles, s.artist + '\u0000' + s.name, () => ({name: s.name, artist: s.artist, plays: 0, skips: 0})); t.plays += s.plays; t.skips += s.skips;
    const g = genreOf(s, lists[i]); genres.set(g, (genres.get(g) || 0) + time);
    main.set(s.artist, (main.get(s.artist) || 0) + time);
    if (s.year) { const y = Math.floor(s.year / 10) * 10; decades.set(y, (decades.get(y) || 0) + time); }
    if (s.album) { const by = splitArtists(s.albumArtist)[0] || s.artist, who = best.get(spell(by)) || by, v = tally(albums, spell(who) + '\u0000' + s.album, () => ({name: s.album, artist: who, tracks: 0, plays: 0})); v.tracks++; v.plays += s.plays; }
    const months = s.added ? Math.floor((date - s.added) / 864e5) / 30.44 : 0;
    if (months >= 3 && s.plays >= 3) repeat.push({name: s.name, artist: s.artist, plays: s.plays, rate: s.plays / months});
  });
  for (const v of artists.values()) {
    v.rate = v.plays + v.skips ? v.skips / (v.plays + v.skips) : 0;
    v.best = [...v.songs.values()].filter(t => t.plays).sort((x, y) => score(y.plays, y.skips) - score(x.plays, x.skips) || y.plays - x.plays);
    v.top = v.best[0];
  }
  let half = 0, run = 0;
  for (const t of [...main.values()].sort((a, b) => b - a)) { if (run >= total / 2) break; run += t; half++; }
  const year = 365 * 864e5, all = [...titles.values()];
  const skippedBy = loosen([10, 5], c => all.filter(t => t.plays + t.skips >= c && t.skips).map(t => ({...t, rate: t.skips / (t.plays + t.skips)})).sort((x, y) => y.rate - x.rate || y.skips - x.skips));
  const forgottenBy = loosen([30, 20, 10, 5], c => songs.filter(s => s.plays >= c && s.last && date - s.last >= year + 864e5).sort((x, y) => y.plays - x.plays));
  const repeatBy = loosen([10, 5, 3], c => repeat.filter(s => s.plays >= c).sort((x, y) => y.rate - x.rate));
  const albumsBy = loosen([5, 3], c => [...albums.values()].filter(a => a.tracks >= c && a.plays).map(a => ({...a, each: a.plays / a.tracks})).sort((x, y) => y.each - x.each));
  return {
    bands, artists: [...artists.values()], half, total, count: songs.length, credits: main.size,
    pairs: [...pairs.values()].filter(p => p.plays).sort((x, y) => y.plays - x.plays),
    skipped: skippedBy.list, forgotten: forgottenBy.list, repeat: repeatBy.list, albums: albumsBy.list,
    cuts: {skipped: skippedBy.cut, forgotten: forgottenBy.cut, repeat: repeatBy.cut, albums: albumsBy.cut},
    decades: [...decades].map(([y, time]) => ({name: y + 's', time})).filter(d => d.time).sort((x, y) => y.name.localeCompare(x.name)),
    genres: [...genres].map(([name, time]) => ({name, time})).sort((x, y) => y.time - x.time),
  };
};

/* ---------- Sample data (invented) ---------- */
const sampleLibrary = (start = 11) => {
  let seed = start; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647, of = a => a[Math.floor(r() * a.length)];
  const A = ['Velvet','Paper','Neon','Lazy','Copper','Midnight','Plastic','Golden','Static','Hollow','Sugar','Concrete','Electric','Quiet'], B = ['Pelicans','Parade','Motel','Satellites','Orchard','Kid','Avenue','Tigers','Radio','Weather'];
  const C = ['Porch Light','Slow Elevator','Two Left Shoes','Parking Lot','Honey Tax','Wrong Bus','Cold Pizza','Sunroof','Voicemail','Late Checkout','Big Umbrella','Cul-de-sac','Tan Lines','Rearview','Extra Cheese','Night Shift'];
  const G = ['Hip-Hop/Rap','Pop','Alternative','R&B/Soul','EDM','Country','Rock'], date = new Date(2026, 11, 1), songs = [];
  const names = A.flatMap((a, i) => B.filter((_, j) => (i * 3 + j * 7) % 5 < 4).map(b => `${a} ${b}`)).sort(() => r() - .5).slice(0, 96);
  names.forEach((artist, i) => {
    const love = Math.pow(1 - i / 96, 2.6), dislike = .06 + r() * .34, genre = of(G), n = 2 + Math.round(love * 26 + r() * 4);
    for (let k = 0; k < n; k++) {
      const starts = 3 + Math.round(r() * r() * (20 + love * 60)), skips = Math.round(starts * Math.min(.85, dislike * (.3 + r() * 1.5))), guest = r() < .22 ? names[Math.floor(r() * r() * 40)] : '';
      songs.push({name: C[(k * 5 + i) % 16] + (k > 15 ? ' (Reprise)' : '') + (guest && guest !== artist ? ` (feat. ${guest})` : ''), artist, genre, plays: starts - skips, skips, ms: 150000 + r() * 110000, last: new Date(date - r() * r() * 900 * 864e5), added: new Date(date - (100 + r() * 1700) * 864e5), year: 2026 - Math.floor(r() * r() * 45), album: `${C[(i + Math.floor(k / 8)) % 16]} LP`, albumArtist: artist});
    }
  });
  return {songs, date};
};
