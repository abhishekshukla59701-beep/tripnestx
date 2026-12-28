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
const ALIAS = { bangalore: 'bengaluru', mysore: 'mysuru', allahabad: 'prayagraj', pondicherry: 'puducherry', vizag: 'visakhapatnam', trivandrum: 'thiruvananthapuram', cochin: 'kochi', banaras: 'varanasi', kashi: 'varanasi', bombay: 'mumbai', calcutta: 'kolkata', madras: 'chennai', 'new delhi': 'delhi', alappuzha: 'alleppey', baroda: 'vadodara', gurgaon: 'gurugram', dharamsala: 'dharamshala' };
const city = v => ALIAS[norm(v)] || norm(v);
// "Delhi (DEL)", "del", "Delhi" and "Goa" all find their code.
function findCode(list, v) {
  const t = v.trim(), m = t.match(/\(([A-Z]{1,5})\)$/);
  if (m) return m[1];
  const code = x => x.slice(x.lastIndexOf('(') + 1, -1), c = city(t);
  const hit = list.find(x => code(x) === t.toUpperCase()) || (c.length > 2 && list.find(x => x.toLowerCase().startsWith(c)));
  return hit ? code(hit) : '';
}
const SAME = { error: 'From and To are the same place.' };
const SEARCH = {
  // /flights/DEL1501BOM20012 = DEL to BOM, 15 Jan to 20 Jan, 2 people
  flight: { site: 'Flight search', url: f => {
    const a = findCode(AIRPORTS, f.From.value), b = findCode(AIRPORTS, f.To.value), dm = s => s.slice(8, 10) + s.slice(5, 7);
    if (!a || !b) return { error: 'Choose both cities from the list.' };
    if (a === b) return SAME;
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

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const loadPackages = () => fetch('data/packages.json').then(r => { if (!r.ok) throw Error(r.status); return r.json(); }).then(d => d.filter(p => !p.departs || p.departs >= today())); // past group trips drop off
const longDate = d => new Date(d + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' });
const cardHtml = p => `<a class="card" href="package-detail.html?id=${encodeURIComponent(p.id)}"><div class="pic"><img loading="lazy" width="800" height="600" src="${esc(p.img.replace('w=800&h=500', 'w=640&h=480'))}" alt="${esc(p.destination)}"><span class="n">${p.duration.nights} nights</span></div><h3>${esc(p.name)}</h3><p class="pl">${p.departs ? 'Leaves Delhi on ' + longDate(p.departs) : esc(p.state || p.country)}</p><p class="pr">${p.departs ? '' : 'From '}<b>${inr(p.startPrice)}</b> per person</p></a>`;

document.addEventListener('DOMContentLoaded', () => {
  $$('input[type=date]').forEach(i => i.min = today());
  $$('[data-wa]').forEach(a => { a.href = waLink(a.dataset.wa); a.target = '_blank'; a.rel = 'noopener'; });
  const m = $('.menu'), n = $('.top nav');
  if (m) { m.onclick = () => m.setAttribute('aria-expanded', n.classList.toggle('open')); n.onclick = () => { n.classList.remove('open'); m.setAttribute('aria-expanded', false); }; }
});
