// Shared helpers, artist name rules and genre groups

const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = n => Math.round(n).toLocaleString();
const pct = n => Math.round(n * 100) + '%';
const many = (n, one, more = one + 's') => `${fmt(n)} ${Math.round(n) === 1 ? one : more}`;
const share = n => n > 0 && n < .01 ? 'under 1%' : pct(n);

/* ---------- Artist names (same rules as the notebook) ---------- */
// Other names for the same artist. Keys must be lowercase.
const ALIASES = {'tyler, the creator':'Tyler, the Creator','freekey zekey':'Freekey Zeekey','beyoncé knowles':'Beyoncé','bnxn fka buju':'BNXN','bxnx fka buju':'BNXN','jay z':'JAY-Z','jaÿ-z':'JAY-Z','snoop doggy dogg':'Snoop Dogg','rio da young og':'Rio da Yung OG','young sinatra':'Logic','young jeezy':'Jeezy','pharrell':'Pharrell Williams','rihanna.':'Rihanna','zacari.':'Zacari','lil yachtyy':'Lil Yachty','rilo rodriguez':'Rylo Rodriguez','buju':'BNXN','dahi':'DJ Dahi','lil boosie':'Boosie Badazz','mpa duke':'Lil Duke','ysl duke':'Lil Duke','david jolicoeur':'Trugoy the Dove','francis & the lights':'Francis and the Lights'};
// Short names that could be anyone. Only change them when the song also credits one of these artists.
const NEARBY = {'tommy':['Tommy Villiers','piri'],'duke':['Lil Duke','Young Thug'],'baby':['Birdman','Lil Wayne'],'melissa':['Mellissa','Boj']};
// Single acts whose names contain a comma, "&" or "and"
const PROTECTED = ['Tyler, the Creator','Earth, Wind & Fire','Eric B. & Rakim','Polo & Pan','Peter Bjorn and John','Mouse and Level','Young T & Bugsey','Daryl Hall & John Oates','Lil Jon & The East Side Boyz','Simon & Garfunkel','Crosby, Stills & Nash','Crosby, Stills, Nash & Young','Emerson, Lake & Palmer','Blood, Sweat & Tears','Mumford & Sons','Iron & Wine','Above & Beyond','Brooks & Dunn','Kool & The Gang','Bob Marley & The Wailers','Hootie & The Blowfish','Tom Petty & The Heartbreakers','Sly & The Family Stone','Echo & The Bunnymen','Nick Cave & The Bad Seeds','Coheed and Cambria','Angus & Julia Stone','Ike & Tina Turner','Sam & Dave','Hall & Oates','Francis & The Lights','Francis and the Lights'];
const W = '[\\p{L}\\p{N}_]';
let byKey, HOLD;
const protect = names => { byKey = new Map(names.map(p => [p.toLowerCase(), p])); HOLD = new RegExp(`(?<!${W})(?:${[...byKey.values()].sort((a, b) => b.length - a.length).map(p => p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?!${W})`, 'giu'); };
protect(PROTECTED);
const SPLIT = /,(?!\s*Jr\b)\s*|\s+&\s+|\s+and\s+(?!the\b)|\s+x\s+|\s+(?:[Ff]eaturing|with|[Ff]eat\.?|[Ff]t\.?)\s+/;
const FEAT = /[(\[]\s*(?:(?:feat|ft)\.\s*|(?:feat|ft|featuring|with)\s+)([^)\]]+)[)\]]|\s(?:feat\.|ft\.|featuring)\s+([^(\[]+)/gi;

const splitArtists = text => {
  const held = [];
  text = text.replace(HOLD, m => { held.push(byKey.get(m.toLowerCase())); return `\u0000${held.length - 1}\u0000`; });
  return text.split(SPLIT).map(p => p.trim()).filter(Boolean)
    .map(p => p.replace(/\u0000(\d+)\u0000/g, (_, i) => held[i]))
    .map(p => Object.hasOwn(ALIASES, p.toLowerCase()) ? ALIASES[p.toLowerCase()] : p);
};
const credits = (artist, name) => {
  const out = splitArtists(artist);
  for (const m of name.matchAll(FEAT)) out.push(...splitArtists(m[1] || m[2]));
  const near = new Set(out.map(spell));
  return [...new Set(out.map(a => { const n = Object.hasOwn(NEARBY, a.toLowerCase()) && NEARBY[a.toLowerCase()]; return n && near.has(spell(n[1])) ? n[0] : a; }))];
};
// Ignore capitals, accents and punctuation when matching spellings, and read "Ma$e" as "Mase"
const spell = s => s.toLowerCase().replace(/(?<=\p{L})\$|\$(?=\p{L})/gu, 's').normalize('NFKD').replace(/[^\p{L}\p{N}]/gu, '') || s;

// Find bands with "&" or "and" in the name. A band's members don't turn up anywhere else in the library.
const SOLO_THE = /^the (weeknd|kid laroi|game|alchemist|chainsmokers|notorious|neptunes|roots|internet)\b/i;
const findBands = songs => {
  protect(PROTECTED);
  const seen = new Map(), credit = new Map();
  const note = (name, where) => { const k = spell(name); (seen.get(k) || seen.set(k, new Set()).get(k)).add(where); };
  for (const s of songs) {
    const parts = splitArtists(s.artist); parts.forEach(p => note(p, s.artist));
    if (parts.length > 1 && !/\s(x|with|featuring|feat\.?|ft\.?)\s/i.test(s.artist)) { const c = credit.get(s.artist) || credit.set(s.artist, {parts, n: 0, own: 0}).get(s.artist); c.n++; if (s.albumArtist === s.artist) c.own++; }
    credits('', s.name).forEach(p => note(p, 'feat'));
  }
  const bands = [];
  for (const [name, c] of credit) {
    const alone = p => seen.get(spell(p)).size === 1, last = name.split(/\s(?:&|and)\s/i).at(-1);
    const theBand = !name.includes(',') && /^the /i.test(last) && !SOLO_THE.test(last) && alone(c.parts.at(-1));
    if ((c.parts.every(alone) && c.n >= 2 && c.own || theBand) && !apart.includes(spell(name))) bands.push(name);
  }
  protect([...PROTECTED, ...bands]);
  return bands;
};

/* ---------- Genres ---------- */
const GENRES = Object.create(null);
for (const [to, from] of Object.entries({
  'Hip-Hop/Rap':'Rap|Hip-Hop|Gangsta Rap|Alternative Rap|Hip Hop/Rap|Dirty South|Hardcore Rap|Hardcore|Hip Hop|Hip-hop|Trap',
  'R&B/Soul':'Soul|R&B|Contemporary R&B|Neo-Soul','EDM':'Electronic|Electronica|Dance|House|Techno|Trance|Dubstep','Alternative':'Alt. Rock|Europe|Indie Rock|Singer/Songwriter|Punk|Grunge|Alternative & Punk|Indie','Country':'Contemporary Country|Traditional Country|Country & Folk',
  'Rock':'Metal|Hard Rock|Classic Rock|Heavy Metal|Rock & Roll','Afrobeats':'Amapiano|Afro-fusion|African|Alte|Afro-Beat|Afro-Pop|Highlife',
  'Latino':'Latin|Latin Urban|Reggaeton|Regional Mexican|Urbano latino|Música Mexicana','Pop':'Indie Pop|Pop/Rock','Other':'Soundtrack|New Wave|Holiday|TV Soundtrack'}))
  for (const g of from.split('|')) GENRES[g] = to;
// Labels that say little on their own. Use the artist's usual genre instead, if the library shows one.
const VAGUE = new Set(['Worldwide', 'World', 'International', 'Unknown', 'Other', 'Unclassifiable', 'General']);
// Artists whose "Worldwide" songs always count as Afrobeats
const AFRO = new Set(['Kelvyn Boy', 'Maleek Berry', 'Chief Stephen Osita Osadebe'].map(spell));
const usualGenres = (songs, lists) => {
  const by = new Map();
  songs.forEach((s, i) => { if (!VAGUE.has(s.genre)) for (const a of lists[i]) { const m = by.get(spell(a)) || by.set(spell(a), new Map()).get(spell(a)), g = GENRES[s.genre] || s.genre; m.set(g, (m.get(g) || 0) + 1); } });
  return (s, list) => {
    if (!VAGUE.has(s.genre)) return GENRES[s.genre] || s.genre;
    // Apple's catch-all "Worldwide" is Afrobeats only if one of the song's artists has other Afrobeats songs here, or is in AFRO
    if (s.genre === 'Worldwide') return list.some(a => AFRO.has(spell(a)) || by.get(spell(a))?.has('Afrobeats')) ? 'Afrobeats' : 'World';
    for (const a of list) { const m = by.get(spell(a)); if (m) return [...m].sort((x, y) => y[1] - x[1])[0][0]; }
    return s.genre === 'Unknown' || s.genre === 'World' ? s.genre : 'Other';
  };
};
