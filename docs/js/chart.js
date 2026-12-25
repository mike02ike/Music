// The four-color chart, its groups, the headline and the saved picture

/* ---------- Quadrant chart ---------- */
const svg = $('plot'), pen = document.createElement('canvas').getContext('2d'), DARK = '#1b1310';
const QUADS = [['Ignored & skipped','#a99bff'],['Popular but skipped','#ff86b0'],['Slow burners','#5fdccb'],['Favorites','#ffc93c']];
// One symbol per group, drawn in a 24 by 24 box: cross, skip button, gem, star
const SIGNS = ['M6 2 12 8 18 2 22 6 16 12 22 18 18 22 12 16 6 22 2 18 8 12 2 6Z', 'M2 4 10.5 12 2 20ZM10.5 4 19 12 10.5 20ZM19 4H22.5V20H19Z', 'M6.5 3H17.5L23 9.5 12 22 1 9.5Z', 'M12 1 15.3 8.2 23 9.1 17.3 14.4 18.8 22 12 18.2 5.2 22 6.7 14.4 1 9.1 8.7 8.2Z'];
const PAINT = ['#ff2e3f', '#fff', '#2b7dff', '#fff23d']; // red cross, white skip button, blue gem, yellow star
const sign = i => `<svg class="sign" viewBox="0 0 24 24" aria-hidden="true"><path d="${SIGNS[i]}" fill="${PAINT[i]}"/></svg>`;
const TITLE = '"Dela Gothic One",Impact,sans-serif', BODY = 'Figtree,system-ui,sans-serif';
let data, plotted = {dots: []}, sel = null, lock = null, // sel is on show now, lock is the one clicked
   min = 3, own = false;
const clip = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s;

// Sort artists into the four groups around the middle artist
const group = (artists = data.artists, least = min) => {
  const list = artists.filter(a => a.plays >= least);
  if (list.length < 4) return null;
  const mx = median(list.map(a => a.plays)), rates = list.map(a => a.rate), some = rates.filter(Boolean);
  // With few skips the middle can be 0%. Then any skipping at all counts as "skipped".
  const my = median(rates) || (some.length ? Math.min(...some) : .1);
  const sets = [[], [], [], []];
  list.forEach(a => sets[(a.rate >= my ? 0 : 2) + (a.plays >= mx ? 1 : 0)].push(a));
  sets.forEach(q => q.sort((a, b) => b.plays - a.plays));
  return {list, mx, my, sets};
};

const layout = (g, w, h, scale = 1) => {
  const {list, mx, my} = g, small = w < 620, pad = 26 * scale, foot = 30 * scale, L = Math.log, fs = (small ? 13 : 14) * scale, tick = 13 * scale;
  const hi = Math.max(...list.map(a => a.plays)), top = Math.max(...list.map(a => a.rate), my + .01);
  const cx = w * .36, cy = h * .54, lo = L(min), m = Math.max(L(mx), lo + .001), H = Math.max(L(hi), m + .001);
  const X = p => L(p) < m ? pad + (L(p) - lo) / (m - lo) * (cx - pad) : cx + (L(p) - m) / (H - m) * (w - 58 * scale - cx);
  const Y = r => r >= my ? cy - (r - my) / (top - my) * (cy - 62 * scale) : cy + (my - r) / my * (h - foot - 44 * scale - cy);
  const dots = list.map(a => ({a, x: X(a.plays), y: Y(a.rate), r: (small ? .7 : 1) * scale * (3 + 5 * (L(a.plays) - lo) / (H - lo)), far: Math.hypot((L(a.plays) - m) / (H - lo), (a.rate - my) / top)}));
  const stars = standouts(g);
  dots.forEach(d => { const i = stars.indexOf(d.a); if (i >= 0) { d.sign = i; d.r = (small ? 10 : 13) * scale; } });
  const rects = [[0,0,cx,cy],[cx,0,w-cx,cy],[0,cy,cx,h-cy],[cx,cy,w-cx,h-cy]].map((b, i) => [...b, QUADS[i][1]]);
  const texts = [], lines = [], boxes = [], marks = dots.map(d => [d.x - d.r, d.y - d.r, d.x + d.r, d.y + d.r]);
  const put = (t, x, y, size, weight = 400, align = 'start', face = BODY, dot) => texts.push({t, x, y, size, weight, align, face, dot});
  const hit = (b, l) => l.some(o => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1]);
  const qs = (small ? 14 : 22) * scale, g8 = 14 * scale;
  pen.font = `400 ${qs}px ${TITLE}`;
  QUADS.forEach((q, i) => {
    const x = i % 2 ? cx + g8 : g8, y = i < 2 ? 32 * scale : h - foot - 8 * scale, room = (i % 2 ? w - cx - 70 * scale : cx) - g8 * 1.6, full = pen.measureText(q[0]).width;
    put(q[0], x, y, Math.min(qs, qs * room / full), 400, 'start', TITLE);
    boxes.push([x - 4, y - qs, x + Math.min(full, room) + 6, y + 8 * scale]);
  });
  let lastX = -99;
  for (const t of [3,5,10,15,20,30,50,100,200,500,1000,2000,5000,10000]) if (t >= min && t <= hi && X(t) - lastX > 46 * scale && X(t) < w - 70 * scale) { lastX = X(t); put(t.toLocaleString(), lastX, h - 9 * scale, tick, 400, 'middle'); }
  put('plays', w - 10 * scale, h - 9 * scale, tick, 700, 'end');
  const used = [];
  for (const f of [0,.1,.2,.3,.4,.5,.6,.7,.8,.9]) { const y = Y(f); if (f <= top && y > 50 * scale && y < h - 60 * scale && !used.some(s => Math.abs(s - y) < 24 * scale)) { used.push(y); put(pct(f), w - 8 * scale, y + 4 * scale, tick, 400, 'end'); boxes.push([w - 40 * scale, y - 9 * scale, w, y + 9 * scale]); } }
  put(small ? 'skips' : 'skip rate', w - 10 * scale, 30 * scale, tick, 700, 'end');
  boxes.push([w - 74 * scale, 12 * scale, w, 36 * scale]);
  // The most played artists pick a label spot first, and may use one further away with a line
  pen.font = `600 ${fs}px ${BODY}`;
  const room = w / scale, lead = d => d.sign >= 0;
  const big = new Set([...dots].sort((a, b) => lead(b) - lead(a) || b.a.plays - a.a.plays).slice(0, small ? 6 : room < 1000 ? 10 : 20));
  for (const d of [...dots].sort((a, b) => big.has(b) - big.has(a) || (big.has(a) ? lead(b) - lead(a) || b.a.plays - a.a.plays : b.far - a.far))) {
    const t = clip(d.a.name, small ? 16 : 26), wd = pen.measureText(t).width, mid = d.x - wd / 2;
    const spots = [[mid, d.y - d.r - 5 * scale], [mid, d.y + d.r + fs], [d.x + d.r + 4 * scale, d.y + 4 * scale], [d.x - d.r - 4 * scale - wd, d.y + 4 * scale]];
    if (big.has(d)) for (let k = 20; k < (room < 1000 ? 60 : 110); k += 8) for (const j of [0, -24, 24, -48]) spots.push([mid + j * scale, d.y - d.r - k * scale], [mid + j * scale, d.y + d.r + (k + 8) * scale]);
    for (const [n, [x, y]] of spots.entries()) {
      const b = [x - 3 * scale, y - fs, x + wd + 3 * scale, y + 4 * scale];
      if (b[0] < 4 || b[2] > w - 4 || b[1] < 4 || b[3] > h - foot + 4 || hit(b, boxes) || hit(b, marks)) continue;
      if (n > 3) {
        const ex = x + wd / 2, ey = y < d.y ? y + 4 * scale : y - fs + 1, path = [];
        for (let q = 0; q <= 1; q += .1) { const px = d.x + (ex - d.x) * q, py = d.y + (ey - d.y) * q; path.push([px - 1, py - 1, px + 1, py + 1]); }
        if (path.some(p => hit(p, boxes))) continue; // never run a line through a name
        path.slice(2).forEach(p => boxes.push(p)); lines.push([d.x, d.y, ex, ey]);
      }
      boxes.push(b); put(t, x, y, fs, 600, 'start', BODY, d); break;
    }
  }
  return {w, h, scale, rects, lines, dots, texts};
};

const draw = () => {
  if (!data) return;
  const w = svg.clientWidth, h = Math.round(Math.min(740, Math.max(500, w * .56))), g = group();
  svg.setAttribute('viewBox', `0 0 ${w} ${h}`); svg.style.height = h + 'px';
  groups(g); $('card').disabled = !g;
  if (!g) { plotted = {dots: []}; svg.innerHTML = `<rect width="${w}" height="${h}" fill="${QUADS[3][1]}"/><text x="${w/2}" y="${h/2}" text-anchor="middle" font-size="17" font-weight="700">${min > 3 ? 'Not enough artists. Lower the play minimum.' : 'Not enough played artists for this chart.'}</text>`; return; }
  const p = plotted = layout(g, w, h);
  svg.innerHTML = p.rects.map(b => `<rect x="${b[0]}" y="${b[1]}" width="${b[2]}" height="${b[3]}" fill="${b[4]}"/>`).join('')
    + p.lines.map(l => `<line x1="${l[0]}" y1="${l[1]}" x2="${l[2]}" y2="${l[3]}" stroke="${DARK}" stroke-opacity=".6"/>`).join('')
    + p.dots.map(d => d.sign >= 0 ? '' : `<circle cx="${d.x}" cy="${d.y}" r="${d.r}" fill="${DARK}" fill-opacity=".72"/>`).join('')
    + p.dots.map(d => d.sign >= 0 ? stamp(d) : '').join('')
    + p.texts.map(t => `<text x="${t.x}" y="${t.y}" font-size="${t.size}" font-weight="${t.weight}" text-anchor="${t.align}"${t.face === TITLE ? ' class="q"' : ''}>${esc(t.t)}</text>`).join('') + '<g id="ring"></g>';
  ring();
};
const stamp = d => `<path d="${SIGNS[d.sign]}" transform="translate(${d.x - d.r} ${d.y - d.r}) scale(${d.r / 12})" fill="${PAINT[d.sign]}" stroke="${DARK}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"/>`;
const halo = d => `<circle cx="${d.x}" cy="${d.y}" r="${d.r + (d.sign >= 0 ? 6 : 3)}" fill="${DARK}" stroke="#fff" stroke-width="3"/>${d.sign >= 0 ? stamp(d) : ''}`;
// Ring around the chosen artist. The name tag only shows while pointing, so it never hides neighbors for long.
const ring = tag => {
  const g = $('ring'), d = plotted.dots.find(d => d.a === sel), held = lock !== sel && plotted.dots.find(d => d.a === lock); if (!g) return;
  let out = held ? halo(held) : '';
  if (!d) { g.innerHTML = out; return; }
  out += halo(d);
  if (tag) {
    pen.font = `700 16px ${BODY}`;
    const extra = sameSpot(d.a).length, t = clip(d.a.name, 26) + (extra ? ` and ${extra} more` : ''), wd = pen.measureText(t).width + 20, x = Math.max(6, Math.min(plotted.w - wd - 6, d.x - wd/2)), y = d.y > 80 ? d.y - d.r - 44 : d.y + d.r + 12;
    out += `<rect x="${x}" y="${y}" width="${wd}" height="32" fill="${DARK}"/><text x="${x+10}" y="${y+21}" font-size="16" font-weight="700" style="fill:#fff">${esc(t)}</text>`;
  }
  g.innerHTML = out;
};
const sameSpot = a => { const d = plotted.dots.find(d => d.a === a); return d ? plotted.dots.filter(o => o !== d && Math.hypot(o.x - d.x, o.y - d.y) < 2).map(o => o.a) : []; };
const hours = ms => { const h = ms / 36e5; return h >= 10 ? fmt(h) + ' h' : h >= 1 ? h.toFixed(1) + ' h' : Math.round(ms / 6e4) + ' min'; };
let pickTimer;
const show = (a, tag) => {
  sel = a; ring(tag);
  if (!a) { clearTimeout(pickTimer); $('pick').className = pics ? 'room' : ''; $('pick').style.minHeight = ''; $('pick').textContent = 'Hover over a dot to see an artist. Click one to keep it here.'; return; }
  const twins = sameSpot(a), low = a.plays < min ? ' Below your play minimum, so not on the chart.' : '';
  $('pick').className = pics ? 'has room' : '';
  $('pick').innerHTML = `${pics ? spot('artist', a.name) : ''}<span><b>${esc(a.name)}</b><br>${many(a.plays, 'play')}, skipped ${pct(a.rate)} of the time, ${hours(a.time)} of listening.${a.best.length ? ` Best songs for you: ${a.best.slice(0, 3).map(t => esc(t.name)).join('; ')}.` : ''}${low}${own && !window.claude && pics ? `<span class="bio" id="bio">${bioHTML(bios.get(a.name))}</span>` : ''}${lock === a && own && !window.claude && !pics ? '<span class="twins"><button type="button" id="more">Show photo and bio</button></span>' : ''}${twins.length ? `<span class="twins">Same spot on the chart: ${twins.slice(0, 8).map(t => `<button type="button" data-a="${esc(t.name)}">${esc(t.name)}</button>`).join('')}</span>` : ''}${lock === a ? '<span class="twins"><button type="button" id="unlock">Unlock</button></span>' : ''}</span>`;
  const settled = lock === a || bios.has(a.name);
  if (pics && settled) fillBio(a);
  $('pick').style.minHeight = lock && lock !== a && heldHeight ? heldHeight + 'px' : ''; // keeps the page still while peeking
  clearTimeout(pickTimer); pickTimer = setTimeout(() => { fill($('pick')); if (pics && !settled) fillBio(a); }, tag && lock !== a ? 450 : 0); // wait, so sweeping across dots doesn't look up everyone
};
// Click to lock an artist. Hovering over another is a peek, and moving away goes back to the locked one.
const hold = a => { lock = a; heldHeight = 0; show(a, true); };
const letGo = () => { lock = null; show(null); };
const rest = () => { if (sel !== lock) show(lock); else ring(); }; // the locked artist, or blank
const near = e => {
  const b = svg.getBoundingClientRect(), x = e.clientX - b.left, y = e.clientY - b.top, click = e.type === 'click';
  let found = null, dist = click && e.pointerType === 'mouse' ? 16 : 26;
  for (const d of plotted.dots) { const q = Math.hypot(d.x - x, d.y - y); if (q < dist) { dist = q; found = d; } }
  if (!found) { if (click) letGo(); else rest(); return; }
  const here = [found.a, ...sameSpot(found.a)], at = here.indexOf(lock);
  if (click) hold(at < 0 ? (here.includes(sel) ? sel : found.a) : here[(at + 1) % here.length]); // same spot again: next artist there
  else if (at >= 0) { if (sel !== lock) show(lock, true); else ring(true); }
  else if (here.includes(sel)) ring(true);
  else show(found.a, true);
};
svg.addEventListener('pointermove', near); svg.addEventListener('click', near); svg.addEventListener('pointerleave', rest);
addEventListener('keydown', e => { if (e.key === 'Escape' && lock) letGo(); });

/* ---------- The four groups as lists ---------- */
const groups = g => {
  const stars = g ? standouts(g) : [];
  $('usual').textContent = g ? ` (about ${pct(g.my)} of the time)` : '';
  $('groups').innerHTML = !g ? '' : [3, 1, 2, 0].map(i => {
    const set = g.sets[i], star = stars[i], first = star ? [star, ...set.filter(a => a !== star)] : set, often = i % 2 ? `Played ${many(Math.ceil(g.mx), 'time')} or more` : `Played fewer than ${many(Math.ceil(g.mx), 'time')}`;
    return `<section style="--c:${QUADS[i][1]}"><h2>${sign(i)}${esc(QUADS[i][0])}</h2><p>${often}, skipped ${i < 2 ? 'more' : 'less'} than usual for you. ${many(set.length, 'artist')}.</p>${first.slice(0, 6).map(a => `<button type="button" data-a="${esc(a.name)}"><span>${a === star ? sign(i) : ''}${esc(a.name)}</span>${pct(a.rate)}</button>`).join('')}</section>`;
  }).join('');
};
$('pick').addEventListener('click', e => { if (e.target.id === 'more') { choosePics(true); return; } if (e.target.id === 'unlock') { letGo(); $('find').focus({preventScroll: true}); return; } const b = e.target.closest('[data-a]'); if (b) { hold(data.artists.find(a => a.name === b.dataset.a)); $('pick').querySelector('button')?.focus({preventScroll: true}); } });
$('groups').addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b) { hold(data.artists.find(a => a.name === b.dataset.a)); svg.scrollIntoView({block: 'nearest'}); } });

/* ---------- Headline ---------- */
// The artist who best fits each group, in the same order as QUADS
const best = (list, value) => list.reduce((top, a) => !top || value(a) > value(top) ? a : top, null);
const standouts = g => {
  const [out, often, slow, love] = g.sets, most = often.slice(0, Math.max(5, Math.ceil(often.length / 4))), real = a => a && a.rate >= .05 ? a : null;
  return [real(best(out, a => score(a.skips, a.plays))), real(best(most, a => a.rate)), best(slow, a => score(a.plays, a.skips)), love[0] || null];
};
// Different ways to say it. A new mix is picked each time a file is opened.
const WORDS = [
  ["You're not into {}", "You pass on {}", "You've got no patience for {}", "You're over {}", "You can live without {}", "You don't have time for {}", "You're just not feeling {}"],
  ["You keep skipping {}", "You can't make up your mind about {}", "You run hot and cold on {}", "You play {}, then hit next", "You're picky about {}", "You need to be in the mood for {}", "You keep hitting next on {}"],
  ["You should play more {}", "You're sleeping on {}", "You don't play {} enough", "Your hidden gem is {}", "You owe {} more plays", "You could use more {}", "You're quietly into {}"],
  ["You love {}", "You can't get enough of {}", "You keep coming back to {}", "Your go-to is {}", "You've got a soft spot for {}", "You always have time for {}", "You're all about {}"]
];
const said = WORDS.map(() => 0);
const reword = () => WORDS.forEach((w, i) => said[i] = (said[i] + 1 + Math.floor(Math.random() * (w.length - 1))) % w.length); // never the same one twice in a row
const lines = () => {
  const g = group(), s = g ? standouts(g) : [];
  return [3, 1, 2, 0].filter(i => s[i]).map(i => { const t = WORDS[i][said[i]].replace('{}', () => s[i].name); return {i, a: s[i], text: /[.!?]$/.test(t) ? t : t + '.'}; });
};
const title = () => {
  const four = own ? lines() : [];
  $('title').className = four.length ? 'four' : '';
  if (four.length) $('title').innerHTML = four.map(l => `<span class="say"><i style="background:${QUADS[l.i][1]}">${sign(l.i)}</i><span>${esc(l.text)} <small>${many(l.a.plays, 'play')}, ${pct(l.a.rate)} skipped</small></span></span>`).join(' ');
  else $('title').textContent = own ? "Here's how you listen." : 'Which artists do you love, and which do you just skip?';
  $('lede').textContent = !own ? 'Drop in your Apple Music library file to find out. The file is read inside this page and never uploaded.' : four.length ? 'One standout from each group. Find their symbols on the chart.' : 'Your numbers are below.';
};

/* ---------- Picture to save ---------- */
const drawSign = (x, i) => { const s = new Path2D(SIGNS[i]); x.lineWidth = 4; x.lineJoin = 'round'; x.strokeStyle = DARK; x.stroke(s); x.fillStyle = PAINT[i]; x.fill(s); };
const picture = () => {
  const c = document.createElement('canvas'), W = c.width = 1080, H = c.height = 1350, x = c.getContext('2d'), g = group();
  x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.fillStyle = DARK;
  const wrap = (t, size, y, face, max, weight = 400) => {
    let rows; for (; ; size -= 3) { x.font = `${weight} ${size}px ${face}`; rows = ['']; for (const w of t.split(' ')) { const n = (rows.at(-1) + ' ' + w).trim(); x.measureText(n).width > W - 100 && rows.at(-1) ? rows.push(w) : rows[rows.length - 1] = n; } if (size < 24 || rows.length <= max && rows.every(r => x.measureText(r).width <= W - 100)) break; }
    rows.forEach((r, i) => x.fillText(r, 50, y + size + i * size * 1.12)); return y + rows.length * size * 1.12;
  };
  const four = own && lines();
  if (four?.length) four.forEach((l, i) => {
    const y = 40 + i * 54 + (4 - four.length) * 27; let size = 34; do x.font = `400 ${size--}px ${TITLE}`; while (size > 18 && x.measureText(l.text).width > W - 160);
    x.fillStyle = QUADS[l.i][1]; x.fillRect(50, y, 44, 44); x.fillStyle = DARK;
    x.save(); x.translate(58, y + 8); x.scale(28 / 24, 28 / 24); drawSign(x, l.i); x.restore(); x.fillText(l.text, 110, y + 34);
  });
  else wrap(own ? $('title').textContent : 'Sample results, with made-up artists', 58, 44, TITLE, 3);
  const top = 268, hh = 720;
  if (g) {
    const p = layout(g, W, hh, 1.45); x.save(); x.translate(0, top);
    p.rects.forEach(b => { x.fillStyle = b[4]; x.fillRect(b[0], b[1], b[2], b[3]); });
    x.strokeStyle = x.fillStyle = DARK; x.lineWidth = 1.5;
    p.lines.forEach(l => { x.beginPath(); x.moveTo(l[0], l[1]); x.lineTo(l[2], l[3]); x.stroke(); });
    x.globalAlpha = .72; p.dots.forEach(d => { if (d.sign >= 0) return; x.beginPath(); x.arc(d.x, d.y, d.r, 0, 7); x.fill(); }); x.globalAlpha = 1;
    p.dots.forEach(d => { if (!(d.sign >= 0)) return; x.save(); x.translate(d.x - d.r, d.y - d.r); x.scale(d.r / 12, d.r / 12); drawSign(x, d.sign); x.restore(); });
    p.texts.forEach(t => { x.font = `${t.weight} ${t.size}px ${t.face}`; x.textAlign = t.align === 'middle' ? 'center' : t.align; x.fillText(t.t, t.x, t.y); });
    x.restore();
  }
  x.fillStyle = DARK; x.textAlign = 'start';
  x.font = `400 30px ${TITLE}`; x.fillText('Top artists', 50, 1046);
  const five = [...data.artists].sort((a, b) => b.time - a.time).slice(0, 5);
  five.forEach((a, i) => { const y = 1092 + i * 40; x.font = `600 27px ${BODY}`; x.textAlign = 'start'; x.fillText(clip(a.name, 28), 50, y); x.fillStyle = QUADS[1][1]; x.fillRect(470, y - 20, 420 * a.time / (five[0].time || 1), 22); x.fillStyle = DARK; x.textAlign = 'end'; x.fillText(hours(a.time), W - 50, y); });
  x.textAlign = 'start'; x.font = `600 23px ${BODY}`; x.fillText(`Play or Skip: ${fmt(data.total / 36e5)} hours, ${many(data.count, 'song')}, ${many(data.artists.length, 'artist')}`, 50, H - 32);
  return new Promise(done => c.toBlob(done, 'image/png'));
};
const saveFile = async (filename, blob) => {
  if (saver) return saver.save({filename, data: blob});
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
};
let saver = null; // inside Claude the page saves through its own dialog; on a normal website, a plain download
if (window.claude?.use) { $('card').hidden = true; window.claude.use('downloads').then(d => { if (d) { saver = d; $('card').hidden = false; if (second) vsDraw(); } }).catch(() => {}); }
$('card').addEventListener('click', async () => {
  const b = $('card'), was = b.textContent;
  try {
    await saveFile('play-or-skip.png', await picture());
    b.textContent = 'Saved';
  } catch { b.textContent = 'Not saved'; }
  setTimeout(() => b.textContent = was, 1800);
});
