// Shared by every page
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const inr = n => '₹' + Number(n).toLocaleString('en-IN');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const waLink = t => `https://wa.me/${TNX.whatsapp}?text=${encodeURIComponent(t)}`;
const LABEL = { package: 'Holiday package', flight: 'Flight', hotel: 'Hotel', train: 'Train trip', bus: 'Bus', cab: 'Cab', callback: 'Trip plan' };

// 98765 43210, 09876543210, +91 98765-43210 -> +919876543210. Foreign numbers need the + code.
function cleanPhone(v) {
  const s = v.replace(/[\s()-]/g, '');
  const m = s.match(/^(?:\+?91|0)?([6-9]\d{9})$/);
  if (m) return '+91' + m[1];
  return /^\+(?!91)\d{10,14}$/.test(s) ? s : null;
}

function leadText(l) {
  return [`New enquiry: ${LABEL[l.service]}`, `Name: ${l.name}`, `Phone: ${l.phone}`,
    ...Object.entries(l.details).map(([k, v]) => `${k}: ${v}`)].join('\n');
}

async function saveLead(lead) {
  if (!TNX.supabaseUrl || !TNX.supabaseKey) return false;
  try {
    const r = await fetch(TNX.supabaseUrl + '/rest/v1/leads', {
      method: 'POST', keepalive: true, signal: AbortSignal.timeout(12000),
      headers: { apikey: TNX.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify(lead)
    });
    return r.ok;
  } catch { return false; }
}

// <form data-lead="hotel">. Every named field except name/phone goes into details.
function readLead(form) {
  const d = {}; let name = '', phone = '';
  for (const [k, v] of new FormData(form)) {
    const t = String(v).trim();
    if (!t || k === 'website') continue;
    if (k === 'name') name = t; else if (k === 'phone') phone = t; else d[k] = t.slice(0, 500);
  }
  return { service: form.dataset.lead, name: name.slice(0, 100), phone, details: d, page: (location.pathname + location.search).slice(0, 300) };
}

function showError(form, msg) {
  let e = $('.err', form);
  if (!e) { e = document.createElement('p'); e.className = 'err w4'; e.setAttribute('role', 'alert'); ($('.grid', form) || form).append(e); }
  e.textContent = msg;
}

function showDone(form, lead, saved) {
  const box = document.createElement('div');
  box.className = 'done'; box.tabIndex = -1;
  box.innerHTML = saved
    ? `<h3>Got it, ${esc(lead.name)}.</h3><p>Your request has reached us. We will contact you on ${esc(lead.phone)}. In a hurry? Message us now.</p>`
    : `<h3>One more step, ${esc(lead.name)}.</h3><p>Open WhatsApp and press Send. Your details are already typed in.</p>`;
  box.innerHTML += `<a class="btn wa" target="_blank" rel="noopener" href="${esc(waLink(leadText(lead)))}">${saved ? 'Message us on WhatsApp' : 'Open WhatsApp'}</a>`;
  form.replaceWith(box); box.focus();
}

document.addEventListener('submit', async e => {
  const form = e.target.closest('form[data-lead]');
  if (!form) return;
  e.preventDefault();
  if (form.elements.website?.value) return; // bots fill this hidden field
  const lead = readLead(form), live = SEARCH[form.dataset.lead];
  let url = null, phone = null;
  if (live) {
    url = live.url(form.elements);
    if (typeof url !== 'string') return showError(form, url.error);
  }
  const wrong = CHECK[form.dataset.lead]?.(form.elements);
  if (wrong) return showError(form, wrong);
  if (!live || lead.phone) {
    phone = cleanPhone(lead.phone);
    if (!phone) return showError(form, 'Check the phone number. It should have 10 digits.');
    if (!lead.name) return showError(form, 'Add your name so we know who to call.');
    lead.phone = phone;
  }
  if (live) openPartner(url); // before any await, or the browser blocks the new tab
  if (!phone) return showOpened(form, live.site, url); // contact details are optional for a live search
  const btn = $('[type=submit]', form); btn.disabled = true;
  const saved = await saveLead(lead);
  btn.disabled = false;
  showDone(form, lead, saved);
});

function openPartner(url) {
  const a = document.createElement('a');
  a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.append(a); a.click(); a.remove();
}

function showOpened(form, site, url) {
  $('.err', form)?.remove();
  let n = $('.opened', form);
  if (!n) { n = document.createElement('p'); n.className = 'opened w4'; n.setAttribute('role', 'status'); $('.grid', form).append(n); }
  n.innerHTML = `${esc(site)} is open in a new tab. <a href="${esc(url)}" target="_blank" rel="noopener">Open it again</a>. Nothing there that suits you? Add your name and number above and we will look for you.`;
}

/* ---- Live flight search and form checks ---- */
const norm = s => s.trim().toLowerCase().replace(/\s+/g, ' ');
const ALIAS = { bangalore: 'bengaluru', mysore: 'mysuru', allahabad: 'prayagraj', pondicherry: 'puducherry', vizag: 'visakhapatnam', trivandrum: 'thiruvananthapuram', cochin: 'kochi', banaras: 'varanasi', kashi: 'varanasi', bombay: 'mumbai', calcutta: 'kolkata', madras: 'chennai', 'new delhi': 'delhi', alappuzha: 'alleppey', baroda: 'vadodara', gurgaon: 'gurugram', dharamsala: 'dharamshala', poona: 'pune', simla: 'shimla', benares: 'varanasi', cawnpore: 'kanpur', hubli: 'hubballi', mangalore: 'mangaluru', belgaum: 'belagavi', trichy: 'tiruchirappalli', tuticorin: 'thoothukudi', waltair: 'visakhapatnam', saigon: 'ho chi minh city', bombai: 'mumbai', dilli: 'delhi', lukhnow: 'lucknow', singapur: 'singapore' };
const city = v => ALIAS[norm(v)] || norm(v);
// "Delhi (DEL)", "del", "Delhi" and "Goa" all find their code.
function findCode(list, v) {
  const t = v.trim(), m = t.match(/\(([A-Z]{1,5})\)$/);
  if (m) return m[1];
  const code = x => x.slice(x.lastIndexOf('(') + 1, -1), c = city(t);
  // the name first: "Goa" is a city here, but GOA is also the code of Genoa
  const hit = list.find(x => (plain(x) + ' ').startsWith(plain(c) + ' ')) || list.find(x => code(x) === t.toUpperCase());
  if (hit || nearCode(t)) return hit ? code(hit) : nearCode(t);
  const loose = c.length > 2 && list.find(x => x.toLowerCase().startsWith(c));
  return loose ? code(loose) : '';
}
const SAME = { error: 'From and To are the same place.' };
const SEARCH = {
  // /flights/DEL1501BOM20012 = DEL to BOM, 15 Jan to 20 Jan, 2 people
  flight: { site: 'Flight search', url: f => {
    const a = findCode(AIRPORTS, f.From.value), b = findCode(AIRPORTS, f.To.value), dm = s => s.slice(8, 10) + s.slice(5, 7);
    if (!a || !b) return { error: !a ? 'We could not find the From city. Pick one from the list.' : 'We could not find the To city. Pick one from the list.' };
    if (a === b) return city(f.From.value) === city(f.To.value) ? SAME : { error: 'Both places use the same airport. Try a train, bus or cab.' };
    if (f.Return.value && f.Return.value < f.Depart.value) return { error: 'The return date is before the departure date.' };
    return `https://booking.tripnestx.com/flights/${a}${dm(f.Depart.value)}${b}${f.Return.value ? dm(f.Return.value) : ''}${f.Travellers.value}`;
  } }
};
// Requests we answer ourselves. Returns a message when the form does not make sense.
const CHECK = {
  hotel: f => f['Check-out'].value <= f['Check-in'].value && 'The check-out date must be after the check-in date.',
  train: f => city(f.From.value) === city(f.To.value) && SAME.error,
  bus: f => city(f.From.value) === city(f.To.value) && SAME.error,
  cab: f => f['Trip type'].value !== 'Local sightseeing' && city(f.Pickup.value) === city(f.Drop.value) && 'Pickup and drop are the same. Choose Local sightseeing for a cab within one city.'
};
const AIRPORTS = 'Delhi (DEL)|Mumbai (BOM)|Bengaluru (BLR)|Hyderabad (HYD)|Chennai (MAA)|Kolkata (CCU)|Ahmedabad (AMD)|Pune (PNQ)|Goa Dabolim (GOI)|Goa Mopa (GOX)|Kochi (COK)|Thiruvananthapuram (TRV)|Kozhikode (CCJ)|Jaipur (JAI)|Udaipur (UDR)|Jodhpur (JDH)|Jaisalmer (JSA)|Lucknow (LKO)|Varanasi (VNS)|Ayodhya (AYJ)|Prayagraj (IXD)|Kanpur (KNU)|Gorakhpur (GOP)|Patna (PAT)|Gaya (GAY)|Ranchi (IXR)|Deoghar (DGH)|Bhubaneswar (BBI)|Raipur (RPR)|Bhopal (BHO)|Indore (IDR)|Jabalpur (JLR)|Khajuraho (HJR)|Nagpur (NAG)|Nashik (ISK)|Shirdi (SAG)|Aurangabad (IXU)|Surat (STV)|Vadodara (BDQ)|Rajkot (HSR)|Bhuj (BHJ)|Srinagar (SXR)|Jammu (IXJ)|Leh (IXL)|Amritsar (ATQ)|Chandigarh (IXC)|Dharamshala (DHM)|Kullu Manali (KUU)|Dehradun (DED)|Guwahati (GAU)|Bagdogra (IXB)|Shillong (SHL)|Dimapur (DMU)|Imphal (IMF)|Agartala (IXA)|Aizawl (AJL)|Port Blair (IXZ)|Agatti (AGX)|Visakhapatnam (VTZ)|Vijayawada (VGA)|Tirupati (TIR)|Madurai (IXM)|Coimbatore (CJB)|Tiruchirappalli (TRZ)|Mangaluru (IXE)|Hubballi (HBX)|Dubai (DXB)|Abu Dhabi (AUH)|Bangkok (BKK)|Phuket (HKT)|Singapore (SIN)|Kuala Lumpur (KUL)|Bali (DPS)|Male (MLE)|Colombo (CMB)|Kathmandu (KTM)|Paro (PBH)|Hanoi (HAN)|Ho Chi Minh City (SGN)|London (LHR)|Paris (CDG)|Zurich (ZRH)|Istanbul (IST)|Baku (GYD)|Athens (ATH)|Cairo (CAI)|Mauritius (MRU)|Tokyo (NRT)|Sydney (SYD)|Melbourne (MEL)|New York (JFK)|Toronto (YYZ)'.split('|');

const MAIN = AIRPORTS.length; // the airports people here use most
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const getJson = u => fetch(u).then(r => { if (!r.ok) throw Error(r.status); return r.json(); });
let siteData;
const loadData = () => siteData ||= getJson('/data/search.json').then(d => { d.trips = d.trips.filter(p => !p.departs || p.departs >= today()); return d; }); // past group trips drop off
const loadPackages = () => loadData().then(d => d.trips);
const longDate = d => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const cardHtml = p => `<a class="card" href="/trips/${encodeURIComponent(p.id)}.html"><div class="pic"><img loading="lazy" width="800" height="600" src="${esc(p.img.replace('w=800&h=500', 'w=640&h=480'))}" alt="${esc(p.destination)}"><span class="n">${p.duration.nights} nights</span></div><h3>${esc(p.name)}</h3><p class="pl">${p.departs ? 'Leaves Delhi on ' + longDate(p.departs) : esc(p.state || p.country)}</p><p class="pr">${p.departs ? '' : 'From '}<b>${inr(p.startPrice)}</b> per person</p></a>`;

/* ---- Search: places, sights, trips and flights ---- */
const plain = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/ı/g, 'i').replace(/[^a-z0-9]+/g, ' ').trim();
const SKIP = new Set('a an the in to of for and from trip trips tour tours package packages plan holiday holidays travel visit best cheap place places near me ka ke ki ko se hai jana ghumna ghumne jagah wala wali sasta flight flights ticket tickets booking book hotel hotels'.split(' '));
const WORDS = { banaras: 'varanasi', kashi: 'varanasi', benares: 'varanasi', bangalore: 'bengaluru', bombay: 'mumbai', calcutta: 'kolkata', madras: 'chennai', cochin: 'kochi', vizag: 'visakhapatnam', pondicherry: 'puducherry', mysore: 'mysuru', allahabad: 'prayagraj', alappuzha: 'alleppey', trivandrum: 'kovalam', orissa: 'odisha', simla: 'shimla', vaishnodevi: 'vaishno', chardham: 'char', andman: 'andaman', mandir: 'temple', temples: 'temple', samundar: 'beach', beaches: 'beach', sea: 'beach', pahad: 'hill', mountain: 'hill', mountains: 'hill', hills: 'hill', barf: 'snow', jungle: 'tiger', safari: 'tiger', kila: 'fort', qila: 'fort', forts: 'fort', jheel: 'lake', jharna: 'falls', waterfall: 'falls', waterfalls: 'falls', us: 'united', makkah: 'mecca', madina: 'medina', turkiye: 'turkey', swiss: 'switzerland', newyork: 'york', singapur: 'singapore', dilli: 'delhi', malaysiya: 'malaysia', thailend: 'thailand', wildlife: 'tiger', yatra: 'pilgrimage' };
const HINDI = { 'गोवा': 'goa', 'मनाली': 'manali', 'शिमला': 'shimla', 'कश्मीर': 'kashmir', 'श्रीनगर': 'srinagar', 'लद्दाख': 'ladakh', 'लेह': 'leh', 'दिल्ली': 'delhi', 'मुंबई': 'mumbai', 'आगरा': 'agra', 'ताजमहल': 'taj mahal', 'ताज महल': 'taj mahal', 'जयपुर': 'jaipur', 'उदयपुर': 'udaipur', 'जोधपुर': 'jodhpur', 'जैसलमेर': 'jaisalmer', 'राजस्थान': 'rajasthan', 'वाराणसी': 'varanasi', 'बनारस': 'varanasi', 'काशी': 'varanasi', 'अयोध्या': 'ayodhya', 'प्रयागराज': 'prayagraj', 'मथुरा': 'mathura', 'वृंदावन': 'vrindavan', 'लखनऊ': 'lucknow', 'हरिद्वार': 'haridwar', 'ऋषिकेश': 'rishikesh', 'केदारनाथ': 'kedarnath', 'बद्रीनाथ': 'badrinath', 'चार धाम': 'char dham', 'चारधाम': 'char dham', 'नैनीताल': 'nainital', 'मसूरी': 'mussoorie', 'उत्तराखंड': 'uttarakhand', 'वैष्णो देवी': 'vaishno devi', 'अमृतसर': 'amritsar', 'केरल': 'kerala', 'मुन्नार': 'munnar', 'ऊटी': 'ooty', 'रामेश्वरम': 'rameswaram', 'तिरुपति': 'tirupati', 'हैदराबाद': 'hyderabad', 'कोलकाता': 'kolkata', 'दार्जिलिंग': 'darjeeling', 'सिक्किम': 'sikkim', 'गंगटोक': 'gangtok', 'मेघालय': 'meghalaya', 'पुरी': 'puri', 'अंडमान': 'andaman', 'द्वारका': 'dwarka', 'सोमनाथ': 'somnath', 'गुजरात': 'gujarat', 'शिरडी': 'shirdi', 'उज्जैन': 'ujjain', 'खजुराहो': 'khajuraho', 'पटना': 'patna', 'बोधगया': 'bodh gaya', 'दुबई': 'dubai', 'बाली': 'bali', 'थाईलैंड': 'thailand', 'सिंगापुर': 'singapore', 'नेपाल': 'nepal', 'मालदीव': 'maldives', 'से': ' se ' };
const latin = q => /[\u0900-\u097f]/.test(q) ? Object.keys(HINDI).sort((a, b) => b.length - a.length).reduce((t, k) => t.split(k).join(' ' + HINDI[k] + ' '), q) : q;
let index;
async function searchIndex() {
  if (index) return index;
  const d = await loadData(), name = {};
  d.places.forEach(p => name[p.s] = p);
  const items = [
    ...d.places.map(p => ({ p, n: plain(p.n), st: plain(p.st), w: plain(p.w.join(' ')), k: plain(p.k) })),
    ...d.trips.map(t => ({ t, n: plain(t.name), st: plain([t.state, t.country, t.destination].join(' ')), w: plain(t.v.map(v => name[v].n).join(' ')), k: plain([t.k, t.region, t.tags.join(' ')].join(' ')) }))];
  const words = new Set(items.flatMap(i => [i.n, i.st, i.w, i.p ? '' : i.k].join(' ').split(' ')).filter(x => x.length > 3));
  return index = { d, items, words };
}
function distance(a, b, max) { // letters to change; swapped neighbours count as one
  if (Math.abs(a.length - b.length) > max) return 99;
  let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const r = [i];
    for (let j = 1; j <= b.length; j++) {
      r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1]));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) r[j] = Math.min(r[j], p2[j - 2] + 1);
    }
    p2 = p; p = r;
  }
  return p[b.length];
}
function rank(items, toks) {
  const full = toks.join(' '), at = (t, w) => (' ' + t).includes(' ' + w);
  return items.map(i => {
    let score = 0;
    for (const w of toks) {
      const v = at(i.n, w) ? 40 : at(i.st, w) ? 22 : at(i.w, w) ? 18 : at(i.k, w) ? 6 : 0;
      if (!v) return null;
      score += v;
    }
    return { ...i, score: score + (i.n === full ? 100 : i.n.startsWith(full) ? 40 : (' ' + i.w + ' ').includes(' ' + full + ' ') ? 15 : 0) };
  }).filter(Boolean).sort((a, b) => b.score - a.score);
}
async function findAll(q) {
  const ix = await searchIndex(), typed = plain(latin(q)).split(' ').filter(w => w && !SKIP.has(w));
  let toks = typed.map(w => WORDS[w] || w), fixed = '';
  if (!toks.length) return { toks, places: [], trips: [], fixed };
  let r = rank(ix.items, toks);
  if (toks.join() !== typed.join()) { // "Ram Mandir" as typed comes before the wider "temple" matches
    const own = rank(ix.items, typed), seen = new Set(own.map(x => x.p || x.t));
    if (own.length) toks = typed;
    r = [...own, ...r.filter(x => !seen.has(x.p || x.t))];
  }
  if (!r.length) {
    const near = toks.map(w => {
      if (w.length < 4 || ix.items.some(i => (' ' + [i.n, i.st, i.w, i.k].join(' ')).includes(' ' + w))) return w;
      const max = w.length > 6 ? 2 : 1, floor = w.length < 6 ? .4 : 1; let best = w, bd = max + floor;
      for (const x of ix.words) { const n = distance(w, x, max) + (x[0] === w[0] ? 0 : .5); if (n < bd) { bd = n; best = x; } }
      return best;
    });
    if (near.join() !== toks.join()) { r = rank(ix.items, near); if (r.length) { fixed = near.join(' '); toks = near; } }
    if (!r.length) { // "ladakh bike trip": keep the words we know
      const known = near.filter(w => w.length > 2 && ix.items.some(i => (' ' + [i.n, i.st, i.w].join(' ')).includes(' ' + w)));
      if (known.length) { r = rank(ix.items, known); if (r.length) { fixed = known.join(' '); toks = known; } }
    }
  }
  return { toks, fixed, places: r.filter(x => x.p).map(x => x.p), trips: r.filter(x => x.t).map(x => x.t) };
}
// 4,000 airports load only when someone needs a flight
let airportsReady;
const loadAirports = () => airportsReady ||= getJson('/data/airports.json').then(a => { const have = new Set(AIRPORTS.map(x => x.slice(-4, -1))); a.forEach(([c, code, land, name]) => have.has(code) || AIRPORTS.push(c + ', ' + land + (plain(name).includes(plain(c)) ? '' : ' - ' + name) + ' (' + code + ')')); }).catch(() => { airportsReady = null; });
// "Delhi to Goa", "delhi se goa flight" -> airport codes, using the nearest airport for places without one
async function flightFor(q) {
  const m = plain(latin(q)).replace(/\b(flights?|tickets?|booking|book|from|cheap|sasti|ki|ka)\b/g, ' ').replace(/ +/g, ' ').trim().match(/^(.+?) (?:to|se) (.+)$/);
  if (!m) return null;
  await loadAirports(); const { d } = await searchIndex();
  const code = v => { const w = WORDS[v] || v, p = d.places.find(x => plain(x.n).split(' and ').includes(w) || plain(x.n) === w); return AIRPORTS.find(x => plain(x).startsWith(w + ' '))?.slice(-4, -1) || p?.a || findCode(AIRPORTS, w); };
  const a = code(m[1]), b = code(m[2]);
  return a && b && a !== b ? { a, b, to: m[2], label: c => AIRPORTS.find(x => x.endsWith('(' + c + ')')) || c } : null;
}
const placeHtml = p => `<a class="tile" href="/places/${p.s}.html">${p.i ? `<img loading="lazy" src="${esc(p.i)}" alt="${esc(p.n)}" width="500" height="375">` : ''}<b>${esc(p.n)}</b><span>${esc(p.st)}</span></a>`;
// A sight name that matched, so "Hawa Mahal" explains why Jaipur is shown
const why = (p, toks) => plain(p.n).includes(toks[0]) ? '' : p.w.find(w => toks.every(t => plain(w).includes(t))) || '';

function searchPage() {
  const q = (new URLSearchParams(location.search).get('q') || '').trim().slice(0, 80), box = $('#res'), note = $('#note');
  $('.find input').value = q;
  if (!q) { $('.find input').focus(); return; }
  document.title = q + ' | TripNestX';
  Promise.all([findAll(q), flightFor(q)]).then(async ([r, fl]) => {
    if (fl) { r = await findAll(fl.to); }
    const only = !fl && r.places[0], n = r.places.length + r.trips.length;
    $('#plan [name=Destination]').value = fl ? fl.to : r.fixed || r.places[0]?.n && r.places.length < 3 ? r.places[0]?.n || q : q;
    track(q);
    note.textContent = fl ? '' : r.fixed ? 'Showing results for ' + r.fixed : n ? '' : 'We do not have a page for ' + q + ' yet. Send us your dates below and we will plan it for you.';
    box.innerHTML = (fl ? `<div class="fly"><div><h2>${esc(fl.label(fl.a))} to ${esc(fl.label(fl.b))}</h2><p>Pick your date to see live fares.</p></div><a class="btn" href="/?from=${fl.a}&to=${fl.b}#book">Search flights</a></div>` : '')
      + (r.places.length ? '<h2>Places</h2><div class="tiles">' + r.places.slice(0, 24).map(p => { const w = why(p, r.toks); return w ? placeHtml(p).replace('</span></a>', '</span><i>' + esc(w) + '</i></a>') : placeHtml(p); }).join('') + '</div>' : '')
      + (r.trips.length ? '<h2>Trips</h2><div class="cards">' + r.trips.slice(0, 12).map(cardHtml).join('') + '</div>' : '')
      + (only && !fl ? `<div class="fly"><div><h2>Flights to ${esc(only.n)}</h2><p>See live fares to ${esc(AIRPORTS.find(x => x.endsWith('(' + only.a + ')')) || only.n)}.</p></div><a class="btn" href="/?to=${only.a}#book">Search flights</a></div>` : '');
  }).catch(() => { note.textContent = 'Search could not load. Refresh the page or message us on WhatsApp.'; });
}

// Suggestions under a search box
function suggest(form) {
  const input = $('input', form), list = document.createElement('div'); let run = 0;
  list.className = 'sug'; list.hidden = true; form.append(list);
  const show = async () => {
    const q = input.value.trim(), me = ++run;
    if (q.length < 2) { list.hidden = true; return; }
    try {
      const r = await findAll(q); if (me !== run) return;
      const rows = [...r.places.slice(0, 5).map(p => [`/places/${p.s}.html`, p.n, why(p, r.toks) || p.st]), ...r.trips.slice(0, 3).map(t => [`/trips/${t.id}.html`, t.name, 'From ' + inr(t.startPrice)])];
      list.innerHTML = rows.map(([u, a, b]) => `<a href="${esc(u)}"><b>${esc(a)}</b><span>${esc(b)}</span></a>`).join('') + `<a class="all" href="/search.html?q=${encodeURIComponent(q)}">See everything for “${esc(q)}”</a>`;
      list.hidden = false;
    } catch { list.hidden = true; }
  };
  input.addEventListener('input', show); input.addEventListener('focus', show);
  form.addEventListener('keydown', e => {
    if (e.key === 'Escape') { list.hidden = true; input.focus(); return; }
    if (list.hidden || !['ArrowDown', 'ArrowUp'].includes(e.key)) return;
    e.preventDefault(); const a = [input, ...$$('a', list)], i = a.indexOf(document.activeElement);
    a[(i + (e.key === 'ArrowDown' ? 1 : -1) + a.length) % a.length].focus();
  });
  document.addEventListener('focusin', e => { if (!form.contains(e.target)) list.hidden = true; });
  document.addEventListener('click', e => { if (!form.contains(e.target)) list.hidden = true; });
}

/* ---- Place dropdown for every booking form: <input data-pick="air | india | all"> ---- */
const POPULAR = {
  air: ['DEL', 'BOM', 'BLR', 'CCU', 'MAA', 'HYD', 'GOI', 'PNQ', 'AMD', 'JAI', 'LKO', 'PAT', 'SXR', 'VNS', 'DXB', 'BKK', 'SIN', 'DPS', 'KTM', 'LHR'],
  india: 'Delhi|Mumbai|Bengaluru|Kolkata|Chennai|Hyderabad|Pune|Ahmedabad|Jaipur|Lucknow|Kanpur|Patna|Varanasi|Prayagraj|Agra|Bhopal|Indore|Chandigarh|Dehradun|Haridwar|Amritsar|Guwahati|Ranchi|Bhubaneswar'.split('|'),
  all: 'Goa|Manali|Srinagar|Shimla|Jaipur|Udaipur|Rishikesh|Varanasi|Leh|Munnar|Darjeeling|Ooty|Dubai|Bali|Singapore|Bangkok|Paris|London'.split('|')
};
const picks = {}; // rows: { v value typed into the box, a main line, b second line, c short code, n name to match, x other words to match }
let citiesIn, citiesWorld;
const getIn = () => citiesIn ||= getJson('/data/cities-in.json').catch(e => { citiesIn = null; throw e; });
const getWorld = () => citiesWorld ||= getJson('/data/cities-world.json').catch(e => { citiesWorld = null; throw e; });
const near = {}; // place name -> airport code
const nearCode = v => near[plain(v)] || near[city(v)] || '';
const placeName = (n, r) => !r || plain(n) === plain(r) ? n : n + ', ' + r;
function loadPicks(kind) {
  return picks[kind] ||= (async () => {
    const [d, ind, wor, air] = await Promise.all([loadData(), getIn(), kind === 'india' ? [] : getWorld(), kind === 'air' ? getJson('/data/airports.json') : [], kind === 'air' && loadAirports()]);
    const seen = new Set(), rows = [], abroad = new Set(d.places.filter(p => !/\bIndia\b/.test(p.k)).map(p => p.s));
    const add = r => { const k = r.c ? r.c : plain(r.v); if (!seen.has(k)) { seen.add(k); r.n = plain(r.n); r.x = plain(r.x || '') + ' ' + (r.h || ''); rows.push(r); } };
    if (kind === 'air') {
      const info = Object.fromEntries(air.map(x => [x[1], x])), label = {};
      AIRPORTS.forEach((x, k) => { const c = x.slice(-4, -1), i = info[c], a = x.slice(0, -6).split(',')[0].split(' - ')[0]; label[c] = a + ' (' + c + ')'; add({ v: x, a, b: i ? i[3] + ', ' + i[2] : '', c, top: k < MAIN, n: a, x: c + ' ' + (i ? i[0] + ' ' + i[3] + ' ' + i[2] : '') }); });
      const own = new Set(rows.filter(r => r.top || !/, India$/.test(r.b)).map(r => r.n)), full = {}; rows.forEach(r => full[r.c] = r.v);
      const town = (n, r, c, h) => { if (!full[c]) return; near[plain(n)] ||= c; near[plain(placeName(n, r))] ||= c; if (!own.has(plain(n))) { const k = plain(placeName(n, r)); if (!seen.has(k)) { seen.add(k); rows.push({ v: full[c], a: placeName(n, r), b: 'Use ' + label[c] + ' airport', n: plain(n), x: ' ' + (h || '') }); } } };
      d.places.forEach(p => p.n.split(' & ').forEach(n => town(n, p.st, p.a)));
      ind.forEach(([n, r, c, h]) => { if (own.has(plain(n)) && h) { const o = rows.find(x => x.n === plain(n)); if (o) o.x += ' ' + h; } town(n, r, c, h); });
      wor.forEach(([n, r, c]) => town(n, r, c));
    } else {
      const spots = d.places.filter(p => kind === 'all' || !abroad.has(p.s)), hindi = {};
      ind.forEach(([n, r, , h]) => { if (h) hindi[plain(placeName(n, r))] = h; });
      spots.forEach(p => p.n.split(' & ').forEach(n => add({ v: placeName(n, p.st), a: n, b: p.st, n, x: p.st, h: hindi[plain(placeName(n, p.st))] })));
      if (kind === 'all') new Set(d.places.map(p => p.st)).forEach(s => add({ v: s, a: s, b: 'Whole state or country', n: s }));
      ind.forEach(([n, r, , h]) => add({ v: placeName(n, r), a: n, b: r, n, h }));
      if (kind === 'all') wor.forEach(([n, r]) => add({ v: placeName(n, r), a: n, b: r, n }));
      spots.forEach(p => p.w.forEach(w => add({ v: placeName(w, p.n), a: w, b: p.n, n: w })));
    }
    return rows;
  })().catch(e => { picks[kind] = null; throw e; });
}
function pickMatches(rows, kind, text) {
  const hindi = /[\u0900-\u097f]/.test(text), typed = hindi ? text.trim() : plain(text);
  if (!typed) return POPULAR[kind].map(p => rows.find(r => kind === 'air' ? r.c === p : r.n === plain(p))).filter(Boolean);
  const qs = hindi ? [typed, plain(latin(text))].filter(Boolean) : [...new Set([typed, ALIAS[typed]].filter(Boolean))], out = [[], [], [], [], []];
  for (const r of rows) {
    let g = 9;
    for (const q of qs) g = Math.min(g, r.c && r.c.toLowerCase() === q ? (r.top ? 0 : 2) : r.n === q ? 0 : r.n.startsWith(q) ? 1 : (' ' + r.n).includes(' ' + q) ? 2 : (' ' + r.x).includes(' ' + q) ? 3 : 9);
    if (g < 9) out[g].push(r);
  }
  let hits = out.flat();
  if (!hits.length && typed.length > 3 && !hindi) { // small spelling mistakes
    const max = typed.length > 6 ? 2 : 1;
    hits = rows.map(r => [distance(typed, r.n, max) + (r.n[0] === typed[0] ? 0 : .5), r]).filter(x => x[0] <= max).sort((a, b) => a[0] - b[0]).map(x => x[1]);
  }
  return hits.slice(0, 40);
}
function picker(input) {
  const kind = input.dataset.pick, box = document.createElement('div'), label = input.closest('label'), id = 'pop' + $$('.pop').length; let on = -1, run = 0, rows = [];
  box.className = 'pop'; box.id = id; box.hidden = true; box.setAttribute('role', 'listbox'); label.append(box);
  const name = $('span', label).textContent; box.setAttribute('aria-label', name);
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-label': name, 'aria-autocomplete': 'list', 'aria-expanded': 'false', 'aria-controls': id, autocomplete: 'off', autocorrect: 'off', spellcheck: 'false' })) input.setAttribute(k, v);
  const close = () => { box.hidden = true; on = -1; run++; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const mark = i => { on = i; $$('[role=option]', box).forEach((o, k) => { o.setAttribute('aria-selected', k === i); if (k === i) { o.scrollIntoView({ block: 'nearest' }); input.setAttribute('aria-activedescendant', o.id); } }); };
  const choose = i => { if (!rows[i]) return; input.value = rows[i].v; close(); input.dispatchEvent(new Event('change', { bubbles: true })); };
  const show = async all => {
    const me = ++run; box.hidden = false; input.setAttribute('aria-expanded', 'true');
    if (!box.innerHTML) box.innerHTML = '<p>Loading places…</p>';
    try {
      const list = await loadPicks(kind); if (me !== run) return;
      rows = pickMatches(list, kind, all ? '' : input.value); on = -1; input.removeAttribute('aria-activedescendant');
      box.innerHTML = rows.map((r, i) => `<div role="option" id="${id}-${i}" aria-selected="false" data-i="${i}"><span><b>${esc(r.a)}</b><small>${esc(r.b)}</small></span>${r.c ? '<i>' + r.c + '</i>' : ''}</div>`).join('') || (kind === 'air' ? '<p>No airport found. Check the spelling.</p>' : '<p>Not in our list. Type the full name and we will still find it for you.</p>');
      box.scrollTop = 0;
    } catch { if (me === run) box.innerHTML = '<p>The list could not load. You can still type the place.</p>'; }
  };
  const open = () => { if (!box.hidden) return; input.select(); show(!!input.value); if (innerWidth < 760) input.scrollIntoView({ block: 'start' }); };
  input.addEventListener('focus', open); input.addEventListener('click', open);
  input.addEventListener('input', () => show());
  input.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (box.hidden) return show(); if (rows.length) mark((on + (e.key === 'ArrowDown' ? 1 : on < 0 ? rows.length : -1) + rows.length) % rows.length); }
    else if (e.key === 'Enter' && !box.hidden && on >= 0) { e.preventDefault(); choose(on); }
    else if (e.key === 'Escape' && !box.hidden) { e.preventDefault(); close(); }
    else if (e.key === 'Tab') close();
  });
  box.addEventListener('mousedown', e => e.preventDefault()); // keep the cursor in the box
  box.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const o = e.target.closest('[data-i]'); if (o) choose(+o.dataset.i); });
  document.addEventListener('pointerdown', e => { if (!label.contains(e.target)) close(); });
  document.addEventListener('focusin', e => { if (!label.contains(e.target)) close(); });
}

/* ---- Visitor count: no name, no IP address, no cookie. The visit number is forgotten when the tab closes. ---- */
// Robots open pages but never touch them, so a visit counts only after the first touch, mouse move, wheel or key.
const HUMAN = ['pointerdown', 'pointermove', 'touchstart', 'wheel', 'keydown'];
function track(search) {
  if (/bot|crawl|spider|slurp|inspection|lighthouse|headless|facebookexternalhit|whatsapp\/|preview/i.test(navigator.userAgent)) return;
  let done; const path = location.pathname;
  const go = e => { if (done || e && !e.isTrusted) return; done = 1; HUMAN.forEach(n => removeEventListener(n, go, true)); try { sessionStorage.human = 1; } catch { return; } send(path, search); };
  let known; try { known = sessionStorage.human; } catch { return; }
  if (known) go(); else HUMAN.forEach(n => addEventListener(n, go, { capture: true, passive: true }));
}
async function send(path, search, button) {
  if (!/(^|\.)tripnestx\.com$/.test(location.hostname) || sessionStorage.tnx || location.pathname.startsWith('/admin') || navigator.webdriver) return;
  try {
    const id = sessionStorage.visit ||= crypto.randomUUID();
    sessionStorage.source ||= source();
    if (!button && sessionStorage.city == null) sessionStorage.city = await fetch('/api/city', { signal: AbortSignal.timeout(1500) }).then(r => r.json()).then(r => r.city || '').catch(() => '');
    const city = sessionStorage.city;
    fetch(TNX.supabaseUrl + '/rest/v1/visits', { method: 'POST', keepalive: true, headers: { apikey: TNX.supabaseKey, 'Content-Type': 'application/json', Prefer: 'return=minimal' },
      body: JSON.stringify({ visit: id, path: path.slice(0, 200), source: sessionStorage.source, phone: matchMedia('(max-width:760px)').matches, ...(city && { city }), ...(button && { button }), ...(search && !/\d{6}|@/.test(search) && { search: search.toLowerCase().slice(0, 80) }) }) }).catch(() => {});
  } catch { /* storage is off in this browser: skip the count */ }
}
addEventListener('click', e => {
  const a = e.isTrusted && e.target.closest?.('a[href]'), b = a && (/^https:\/\/wa\.me\//.test(a.href) ? 'whatsapp' : a.protocol === 'tel:' ? 'call' : '');
  if (b) send(location.pathname, '', b);
}, true);
function source() {
  const u = new URLSearchParams(location.search).get('utm_source'), h = document.referrer && new URL(document.referrer).hostname.replace(/^www\./, '');
  const t = u || (h && !/(^|\.)tripnestx\.com$/.test(h) ? h : 'direct');
  return (/google/.test(t) ? 'Google' : /instagram|ig\b/.test(t) ? 'Instagram' : /facebook|fb/.test(t) ? 'Facebook' : /whatsapp|wa\.me/.test(t) ? 'WhatsApp' : /bing/.test(t) ? 'Bing' : t).slice(0, 60);
}

document.addEventListener('DOMContentLoaded', () => {
  track();
  $$('.find').forEach(suggest);
  $$('[data-pick]').forEach(picker);
  $$('[data-departs]').forEach(x => { if (x.dataset.departs < today()) x.remove(); });
  $$('[data-until]').forEach(x => { if (x.dataset.until < today()) x.innerHTML = '<h2>This trip has left</h2><p>Message us for the next group date.</p><a class="btn wa" data-wa="Hi TripNestX! When is the next group trip?">WhatsApp us</a>'; });
  $$('input[type=date]').forEach(i => i.min = today());
  $$('[data-wa]').forEach(a => { a.href = waLink(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });
  const m = $('.menu'), n = $('.top nav');
  if (m) { m.onclick = () => m.setAttribute('aria-expanded', n.classList.toggle('open')); n.onclick = () => { n.classList.remove('open'); m.setAttribute('aria-expanded', false); }; }
});
