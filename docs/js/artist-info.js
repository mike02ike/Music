// Photos from Deezer and bios from Wikipedia

/* ---------- Pictures from Deezer, unless the viewer turns them off ---------- */
// Deezer answers with a script. It runs in a sealed-off frame, so it can never reach the library on this page.
let pics = false, frame = null, asks = 0, misses = 0;
const cache = new Map(), waiting = new Map(), line = [];
const FRAME = `<script>
let n = 0;
addEventListener('message', e => {
  const {id, url} = e.data, cb = 'cb' + n++, s = document.createElement('script');
  const end = d => { parent.postMessage({id, d}, '*'); delete window[cb]; s.remove(); };
  window[cb] = d => end(JSON.parse(JSON.stringify(d && d.data || [])));
  s.onerror = () => end(null);
  s.src = url + '&output=jsonp&callback=' + cb;
  document.body.append(s);
});
parent.postMessage({ready: 1}, '*');
<\/script>`;
addEventListener('message', e => {
  if (!frame || e.source !== frame.contentWindow) return;
  if (e.data.ready) { frame.ready = true; return; }
  const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(Array.isArray(e.data.d) ? e.data.d : null); }
});
const ask = url => new Promise(done => { line.push({url, done}); });
setInterval(() => { // about 7 a second, under Deezer's limit
  if (!frame?.ready || !line.length) return;
  const {url, done} = line.shift(), id = ++asks;
  waiting.set(id, done); setTimeout(() => { if (waiting.delete(id)) done(null); }, 9000);
  frame.contentWindow.postMessage({id, url}, '*');
}, 140);
const safe = u => { try { const x = new URL(u); return x.protocol === 'https:' && x.hostname.endsWith('.dzcdn.net') && !x.pathname.includes('//') ? x.href : ''; } catch { return ''; } };
const plain = t => spell(t.replace(/\s*[(\[][^)\]]*[)\]]/g, '')); // album name without "(Deluxe)" and the like
const lookup = (kind, name, artist, first) => {
  const key = kind + '\u0000' + spell(name) + '\u0000' + spell(artist || ''), url = `https://api.deezer.com/search/${kind}?limit=15&q=${encodeURIComponent(kind === 'artist' ? name : `artist:"${artist}" album:"${name.replace(/\s*[(\[][^)\]]*[)\]]/g, '')}"`)}`;
  if (!cache.has(key)) cache.set(key, ask(url).then(list => {
    if (!list) { cache.delete(key); misses++; if (misses === 4) $('picnote').textContent = "Deezer isn't answering right now, so some pictures are missing. Turn pictures off and on to try again."; return {url: '', failed: true}; }
    // Only an exact name counts. If two artists share it, take the one with more fans.
    const hits = kind === 'artist' ? list.filter(x => spell(String(x.name)) === spell(name)).sort((a, b) => b.nb_fan - a.nb_fan)
      : list.filter(x => plain(String(x.title)) === plain(name) && spell(String(x.artist?.name || '')) === spell(artist)).sort((a, b) => (spell(String(b.title)) === spell(name)) - (spell(String(a.title)) === spell(name)));
    return hits.length ? {url: safe(kind === 'artist' ? hits[0].picture_medium : hits[0].cover_medium), big: safe(hits[0].picture_big), id: hits[0].id} : {url: ''};
  }));
  const at = first ? line.findIndex(l => l.url === url) : -1; // the artist being pointed at skips the queue
  if (at > 0) line.unshift(...line.splice(at, 1));
  return cache.get(key);
};
const spot = (kind, name, artist) => `<span class="pic${kind === 'artist' ? ' round' : ''}" aria-hidden="true" data-kind="${kind}" data-name="${esc(name)}" data-artist="${esc(artist || '')}">${esc([...name.replace(/^[^\p{L}\p{N}]+/u, '') || name][0].toUpperCase())}</span>`;
const fill = root => {
  if (!pics) return;
  root.querySelectorAll('.pic:not([data-asked])').forEach(async p => {
    p.dataset.asked = 1;
    const hit = await lookup(p.dataset.kind, p.dataset.name, p.dataset.artist, !!p.closest('#pick')), url = p.closest('#pick') && hit.big || hit.url; if (!url || !pics || !p.isConnected) return;
    const img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.onload = () => p.replaceChildren(img); img.src = url;
  });
};

/* ---------- Bios from Wikidata and Wikipedia, for a clicked artist ---------- */
const bios = new Map(); // finished bios, so coming back from a peek shows them at once
const get = async url => { const x = await fetch(url, {credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout?.(9000)}); if (!x.ok) throw Error(x.status); return x.json(); };
const wikidata = q => get('https://www.wikidata.org/w/api.php?format=json&origin=*&' + new URLSearchParams(q));
const word = (o, ...langs) => { for (const l of langs) if (o?.[l]?.value) return String(o[l].value); return ''; };
// The most trusted values of a Wikidata property
const facts = (e, p) => { const all = (e.claims?.[p] || []).filter(c => c.rank !== 'deprecated' && c.mainsnak?.datavalue), best = all.filter(c => c.rank === 'preferred'); return (best.length ? best : all).map(c => c.mainsnak.datavalue.value); };
const dateOf = (e, p) => {
  const all = facts(e, p).filter(v => v.precision >= 9).map(v => ({y: +v.time.slice(1, 5), m: +v.time.slice(6, 8), d: +v.time.slice(9, 11), exact: v.precision >= 11}));
  if (!all.length || new Set(all.map(v => v.y)).size > 1) return null; // sources disagree on the year
  return all.find(v => v.exact) || all[0];
};
const years = (from, to) => to.y - from.y - (to.m < from.m || to.m === from.m && to.d < from.d ? 1 : 0);
const dated = v => v.exact ? new Date(v.y, v.m - 1, v.d).toLocaleDateString(undefined, {month: 'long', day: 'numeric', year: 'numeric'}) : String(v.y);
const findPerson = async (name, deezer) => {
  if (deezer) { const x = await wikidata({action: 'query', list: 'search', srlimit: 2, srprop: '', srsearch: `haswbstatement:P2722=${+deezer}`}), l = x.query?.search || []; if (l.length === 1) return l[0].title; }
  // No Deezer id on record: accept a musician only if exactly one has this name
  const x = await wikidata({action: 'query', list: 'search', srlimit: 20, srprop: '', srsearch: `inlabel:"${name.replace(/"/g, '')}" haswbstatement:P434`}), ids = (x.query?.search || []).map(i => i.title);
  if (!ids.length) return '';
  const e = (await wikidata({action: 'wbgetentities', ids: ids.join('|'), props: 'labels|aliases', languages: 'en|mul'})).entities || {};
  const same = Object.values(e).filter(v => [word(v.labels, 'en'), word(v.labels, 'mul'), ...(v.aliases?.en || []).map(a => a.value)].some(n => n && spell(n) === spell(name)));
  return same.length === 1 ? same[0].id : '';
};
const placeOf = async id => {
  const e = (await wikidata({action: 'wbgetentities', ids: id, props: 'labels|descriptions', languages: 'en|mul'})).entities?.[id], name = word(e?.labels, 'en', 'mul');
  const more = word(e?.descriptions, 'en').match(/\b(?:in|of) ([A-Z][^()]{2,60})$/)?.[1] || ''; // "city in Pennsylvania, United States"
  return name && more && !/ and |;/.test(more) && !more.includes(name) ? `${name}, ${more}` : name;
};
const bioOf = async name => {
  const hit = await lookup('artist', name, '', true); if (hit.failed) throw Error('Deezer');
  const id = await findPerson(name, hit.id); if (!id) return null;
  const e = (await wikidata({action: 'wbgetentities', ids: id, props: 'claims|descriptions|sitelinks', languages: 'en', sitefilter: 'enwiki'})).entities[id];
  const human = facts(e, 'P31').some(v => v.id === 'Q5'), born = human && dateOf(e, 'P569'), died = human && dateOf(e, 'P570'), gone = human && facts(e, 'P570').length > 0, began = !human && dateOf(e, 'P571');
  const spot = facts(e, human ? 'P19' : 'P740')[0]?.id, page = e.sitelinks?.enwiki?.title;
  const [place, wiki] = await Promise.all([spot ? placeOf(spot).catch(() => '') : '', page ? get('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(page.replace(/ /g, '_'))).catch(() => null) : null]);
  const t = new Date(), now = {y: t.getFullYear(), m: t.getMonth() + 1, d: t.getDate()}, bits = [], where = place ? ` in ${place}` : '';
  if (born && !gone) bits.push(born.exact ? `${years(born, now)} years old, born ${dated(born)}${where}` : `Born in ${born.y}${where}`);
  if (born && gone) bits.push(`Born ${dated(born)}${where}` + (died ? `, died ${dated(died)}${born.exact && died.exact ? ` at ${years(born, died)}` : ''}` : ''));
  if (!born && died) bits.push(`Died ${dated(died)}`);
  if (began) bits.push(`Formed in ${began.y}`);
  if (place && !born) bits.push(`${human ? 'Born in' : 'From'} ${place}`);
  let text = typeof wiki?.extract === 'string' && wiki.type === 'standard' ? wiki.extract : '';
  if (text.length > 280) { // whole sentences only, and "J. Cole" is not the end of one
    const parts = []; for (const x of text.match(/[^.!?]+[.!?]+["”')]*\s*|[^.!?]+$/g) || [text]) { const p = parts.at(-1); if (p && (/(?:\b\p{L}|\b(?:Jr|Sr|Dr|Mr|Mrs|Ms|St|vs|feat|No|Inc|Vol))\.\s*$/u.test(p) || !/\s$/.test(p) || !/^["“'(]?[\p{Lu}\d]/u.test(x))) parts[parts.length - 1] += x; else parts.push(x); }
     let out = ''; for (const x of parts) { if (out.length > 60 && (out + x).length > 340) break; out += x; } text = out.trim(); }
  if (!text) { const d = word(e.descriptions, 'en'); text = d ? d[0].toUpperCase() + d.slice(1) + '.' : ''; }
  return bits.length || text ? {bits, text, link: page && wiki ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(page.replace(/ /g, '_')) : 'https://www.wikidata.org/wiki/' + id, site: page && wiki ? 'Wikipedia' : 'Wikidata'} : null;
};
const bioHTML = b => b === null ? '<span>No bio found for this artist.</span>' : b === 'failed' ? "<span>Couldn't load a bio right now. Point at them again to retry.</span>" : !b ? '<span>Looking up a bio…</span>' : `${b.bits.length ? `<strong>${b.bits.map(x => esc(x) + '.').join(' ')}</strong>` : ''}<span>${esc(b.text)} <a href="${esc(b.link)}">${b.site === 'Wikipedia' ? 'Read more on Wikipedia' : 'See Wikidata'}</a></span>`;
let heldHeight = 0;
const fillBio = async a => {
  if (!bios.has(a.name)) {
    let b; try { b = await bioOf(a.name); bios.set(a.name, b); } catch { b = 'failed'; }
    if (!pics || sel !== a || !$('bio')) return;
    $('bio').innerHTML = bioHTML(b);
  }
  if (lock === a) heldHeight = $('pick').offsetHeight;
};

// Pictures start on. "want" is the viewer's choice. "pics" is on only while their own library is showing.
let want = !window.claude;
const picLabel = () => {
  if (window.claude) return;
  $('pics').setAttribute('aria-pressed', want); $('pics').textContent = want ? 'Hide pictures and bios' : 'Show pictures and bios';
  const see = 'Those sites see which artists and albums you look at, but not your file or your play counts.';
  $('picnote').innerHTML = pics ? `Pictures from <a href="https://www.deezer.com" style="color:inherit">Deezer</a>, bios from <a href="https://en.wikipedia.org" style="color:inherit">Wikipedia</a>. ${see} A colored initial means there was no exact match.`
    : want ? `When you open your library, artist photos and album covers load from Deezer and short bios load from Wikipedia. ${see}`
    : `Adds artist photos and album covers from Deezer, and each artist's age, hometown and a short bio from Wikipedia. ${see}`;
};
const setPics = on => {
  pics = on; misses = 0; picLabel();
  if (on && !frame) { frame = document.createElement('iframe'); frame.setAttribute('sandbox', 'allow-scripts'); frame.hidden = true; frame.title = ''; frame.srcdoc = FRAME; document.body.append(frame); }
  if (!on) { line.length = 0; cache.clear(); }
  lists(); show(sel);
};
const choosePics = on => { want = on; if (own) setPics(on); else picLabel(); };
$('pics').addEventListener('click', () => choosePics(!want));
if (window.claude) { $('pics').hidden = true; $('picnote').textContent = "Artist photos, album covers and bios work on the web version of this page. They can't load inside Claude."; }
