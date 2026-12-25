// Top artists, albums, songs, genres and decades

/* ---------- Lists ---------- */
const expanded = new Set();
// What each copy button copies: one per line, best first
const copies = () => { const song = s => `${s.name} - ${s.artist}`; return {
  repeat: ['songs', data.repeat.map(song)], forgotten: ['songs', data.forgotten.map(song)], skipped: ['songs', data.skipped.map(song)],
  albums: ['albums', data.albums.map(song)], artists: ['artists', [...data.artists].filter(a => a.time).sort((a, b) => b.time - a.time).map(a => a.name)], pairs: ['duos', data.pairs.map(p => `${p.a} + ${p.b}`)] }; };
const copyLabel = id => { const [what, all] = copies()[id], n = id === 'forgotten' ? all.length : Math.min(50, all.length); return n === 1 ? `Copy 1 ${what.slice(0, -1)}` : `Copy ${n < all.length ? 'top' : 'all'} ${n} ${what}`; };
const lists = () => {
  const month = d => d.toLocaleDateString(undefined, {month: 'short', year: 'numeric'});
  const L = [
    ['artists', 'Top artists', 'By listening time, including songs they are featured on.', 'red', [...data.artists].sort((a, b) => b.time - a.time).filter(a => a.time).map(a => [a.name, '', a.time, hours(a.time), ['artist', a.name]])],
    ['albums', 'Albums you play the most', `Average plays per song, for albums with ${data.cuts.albums} or more songs in the library.`, 'yel', data.albums.map(a => [a.name, a.artist, a.each, a.each.toFixed(1) + ' plays', ['album', a.name, a.artist]])],
    ['repeat', 'On repeat', `Plays per month since you added the song, with at least ${data.cuts.repeat} plays. This is where newer favorites show up.`, 'pink', data.repeat.map(s => [s.name, s.artist, s.rate, s.rate.toFixed(1) + ' a month'])],
    ['forgotten', 'Forgotten favorites', `${data.cuts.forgotten} or more plays, but none in over a year.`, 'blue', data.forgotten.map(s => [s.name, `${s.artist}, last played ${month(s.last)}`, s.plays, fmt(s.plays) + ' plays'])],
    ['skipped', "Songs you can't get through", `Skipped most often, out of songs started ${data.cuts.skipped} or more times.`, 'red', data.skipped.map(s => [s.name, s.artist, s.rate, `${pct(s.rate)} skipped`])],
    ['pairs', 'Best duos', 'Plays of songs that credit both artists. Some labels and groups count as artists.', 'yel', data.pairs.map(p => [`${p.a} + ${p.b}`, '', p.plays, many(p.plays, 'play')])],
    ['genres', 'Genres', 'By listening time. Similar genres are grouped.', 'pink', data.genres.filter(g => g.time).map(g => [g.name, '', g.time, `${hours(g.time)}, ${share(g.time / data.total)}`])],
    ['decades', 'Decades', 'By listening time and release year. Remasters may count as newer.', 'blue', data.decades.map(d => [d.name, '', d.time, `${hours(d.time)}, ${share(d.time / data.total)}`])],
  ];
  $('lists').innerHTML = L.map(([id, title, sub, c, rows]) => {
    const max = Math.max(...rows.map(r => r[2])), shown = rows.slice(0, expanded.has(id) ? 30 : 10);
    return `<section><h2>${esc(title)}</h2><p>${esc(sub)}</p>${rows.length ? `<ol class="bars" style="--c:var(--${c})">${shown.map(r => `<li${pics && r[4] ? ' class="has"' : ''}>${pics && r[4] ? spot(...r[4]) + '<section>' : ''}<div><span>${esc(r[0])}${r[1] ? `<br><small>${esc(r[1])}</small>` : ''}</span><b>${esc(r[3])}</b></div><i style="width:${Math.max(1, r[2]/max*100)}%"></i>${pics && r[4] ? '</section>' : ''}</li>`).join('')}</ol>` : '<p>Nothing here yet for this library.</p>'}${rows.length > 10 ? `<button class="more" type="button" data-id="${id}">${expanded.has(id) ? 'Show 10' : `Show ${Math.min(30, rows.length)}`}</button>` : ''}${copies()[id] && rows.length ? `<button class="more" type="button" data-copy="${id}">${copyLabel(id)}</button>` : ''}</section>`;
  }).join('');
  fill($('lists'));
};
$('lists').addEventListener('click', async e => {
  const id = e.target.dataset.copy; if (!id) return;
  const b = e.target, text = copies()[id][1].slice(0, id === 'forgotten' ? undefined : 50);
  try { await navigator.clipboard.writeText(text.join('\n')); b.textContent = `Copied ${text.length}`; } catch { b.textContent = "Couldn't copy"; }
  setTimeout(() => b.textContent = copyLabel(id), 1800);
});
$('lists').addEventListener('click', e => { const id = e.target.dataset.id; if (!id) return; expanded.has(id) ? expanded.delete(id) : expanded.add(id); lists(); document.querySelector(`[data-id="${id}"]`)?.focus({preventScroll: true}); });
