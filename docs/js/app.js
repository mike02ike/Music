// Joining artist names, opening files, and starting the page

/* ---------- Name fixes on the page ---------- */
let library = null;
const fixUI = () => {
  const L = lookalikes(data.artists, data.pairs), D = Object.entries(fixes);
  $('maybe').innerHTML = L.length ? `<h3>Could these be the same?</h3><ul>${L.map((p, i) => `<li><span><b>${esc(p.small.name)}</b> (${many(p.small.plays, 'play')}) and <b>${esc(p.big.name)}</b> (${many(p.big.plays, 'play')})</span><button type="button" data-yes="${i}">Same artist</button><button type="button" data-no="${i}">Different</button></li>`).join('')}</ul>` : '';
  $('maybe').pairs = L;
  $('acts').innerHTML = data.bands.length || apart.length ? `<h3>Kept together as one act</h3><ul>${data.bands.map((b, i) => `<li><span><b>${esc(b)}</b></span><button type="button" data-split="${i}">Split into separate artists</button></li>`).join('')}${apart.map((k, i) => `<li><span>${esc(fixNames[k] || k)} is split into separate artists</span><button type="button" data-rejoin="${i}">Undo</button></li>`).join('')}</ul>` : '';
  $('done').innerHTML = D.length ? `<h3>Names you joined</h3><ul>${D.map(([k, to]) => `<li><span>${esc(fixNames[k] || k)} counts as <b>${esc(to)}</b></span><button type="button" data-undo="${esc(k)}">Undo</button></li>`).join('')}</ul>` : '';
};
const refresh = () => {
  keep(); const was = sel?.name, held = lock?.name, at = min, wide = [...expanded]; load(library); wide.forEach(x => expanded.add(x)); lists(); setMin(at); draw(); title();
  heldHeight = 0; const by = n => data.artists.find(a => n && spell(a.name) === (fixes[spell(n)] ? spell(fixes[spell(n)]) : spell(n))), a = by(held) || by(was); if (by(held)) lock = a; if (a) show(a);
};
const joinNames = (from, to) => { const k = spell(from); if (k === spell(to)) return false; fixes[k] = to; fixNames[k] = from; if (fixes[spell(to)] && spell(fixes[spell(to)]) === k) delete fixes[spell(to)]; refresh(); return true; };
$('join').addEventListener('submit', e => {
  e.preventDefault();
  const find = v => data.artists.find(a => spell(a.name) === spell(v)), a = find($('from').value), b = find($('to').value);
  const msg = !a || !b ? `${esc(!a ? $('from').value : $('to').value)} isn't in this library. Pick a name from the list.` : a === b ? 'Those are already the same artist.' : '';
  if (msg) { $('joined').innerHTML = msg; return; }
  joinNames(a.name, b.name); $('from').value = $('to').value = ''; $('joined').textContent = `Done. ${a.name} now counts as ${b.name}.`;
});
$('fix').addEventListener('click', e => {
  const d = e.target.dataset, L = $('maybe').pairs || [];
  if (d.yes) { const p = L[d.yes]; joinNames(p.small.name, p.big.name); }
  else if (d.no) { ignored.push(L[d.no].id); keep(); fixUI(); }
  else if (d.split) { const n = data.bands[d.split]; apart.push(spell(n)); fixNames[spell(n)] = n; refresh(); }
  else if (d.rejoin) { delete fixNames[apart[d.rejoin]]; apart.splice(d.rejoin, 1); refresh(); }
  else if (d.undo) { delete fixes[d.undo]; delete fixNames[d.undo]; refresh(); }
});

/* ---------- Loading ---------- */
const setMin = v => { min = +v; $('min').value = v; $('minv').textContent = v; };
const load = lib => {
  library = lib; data = analyze(lib); sel = lock = null;  expanded.clear(); $('find').value = '';
  setMin(data.artists.filter(a => a.plays >= 15).length >= 20 ? 15 : 3);
  $('names').innerHTML = [...data.artists].sort((a, b) => b.plays - a.plays).slice(0, 1500).map(a => `<option value="${esc(a.name)}">`).join('');
  $('nums').innerHTML = [[fmt(data.total/36e5), 'hours listened'], [fmt(data.count), data.count === 1 ? 'song in the library' : 'songs in the library'], [fmt(data.artists.length), data.artists.length === 1 ? 'artist' : 'different artists'], [fmt(data.half), data.half === 1 ? 'artist makes up half of the listening' : 'artists make up half of the listening']].map(n => `<div><b>${n[0]}</b>${n[1]}</div>`).join('');
  $('picbar').hidden = !own && !!window.claude;
  draw(); lists(); title(); fixUI(); vsDraw();
  show(null);
  if (pics !== (own && want)) setPics(own && want); else picLabel();
};
const say = (t, bad) => { $('status').textContent = t; $('status').className = bad ? 'bad' : ''; };
const take = async file => {
  if (!file) return;
  say('Reading your library…');
  await new Promise(r => setTimeout(r, 40));
  try {
    const lib = readLibrary(await file.text());
    if (!lib.songs.some(s => s.plays)) throw Error('That library has no music with play counts, so there is nothing to chart.');
    if (!own) { second = null; $('vsay').textContent = ''; } own = true; reword(); load(lib); $('sample').hidden = false; $('how').open = false;
    say(`Showing your library: ${many(lib.songs.length, 'song')}, exported ${lib.date.toLocaleDateString()}.${lib.left ? ` Left out ${fmt(lib.left)} podcasts, shows, movies or audiobooks.` : ''}${lib.songs.some(s => s.skips) ? '' : ' This library has no skips recorded, so nothing shows as skipped.'}`);
  } catch (err) { say(`${err.message || 'That file could not be read.'} Still showing ${own ? 'your last library' : 'the sample data'}.`, true); }
};
$('file').addEventListener('change', e => { take(e.target.files[0]); e.target.value = ''; });
$('sample').addEventListener('click', () => { own = false; second = null; $('vsay').textContent = ''; load(sampleLibrary()); $('sample').hidden = true; say('Showing sample data, with made-up artists and songs.'); });
$('min').addEventListener('input', e => { setMin(e.target.value); draw(); title(); if (sel) show(sel); });
$('find').addEventListener('input', e => { const k = spell(e.target.value), a = k && data.artists.find(a => spell(a.name) === k); if (a) hold(a); });
addEventListener('dragover', e => { e.preventDefault(); if (e.dataTransfer.types.includes('Files')) document.body.classList.add('over'); });
addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('over'); });
addEventListener('drop', e => { e.preventDefault(); document.body.classList.remove('over'); take(e.dataTransfer.files[0]); });

load(sampleLibrary());
let width = 0;
const ro = new ResizeObserver(() => { if (svg.clientWidth !== width) { width = svg.clientWidth; draw(); } }); ro.observe(svg);
document.fonts?.ready.then(draw);
window.playOrSkip = {analyze, readLibrary, friends, between, picture, vsPicture, sharedSongs, group, joinNames, get maybe() { return $('maybe').pairs.map(p => [p.small.name, p.big.name]); }, get data() { return data; }};
