// Builds the whole site: node tools/build.js
// Edit places-*.txt (destinations), packages.json (trips), home.html (homepage), then run this again.
const fs=require('fs'),path=require('path'),T=__dirname+'/',R=path.join(__dirname,'..')+'/';
const SITE='https://www.tripnestx.com';
const read=f=>fs.readFileSync(f,'utf8'),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const inr=n=>'₹'+Number(n).toLocaleString('en-IN'),ascii=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ı/g,'i').replace(/ø/g,'o');
const slug=s=>ascii(s).toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const photos=JSON.parse(read(T+'photos.json')),skip=new Set(read(T+'photos-skip.txt').split(/\r?\n/).filter(Boolean));
const usable=t=>{const o=photos[t];return o&&o.src&&/jpeg/.test(o.mime)&&!skip.has(t)&&o.w>=600&&o.w/o.h>.5&&o.w/o.h<3.2?o:null};
const size=(o,w)=>/\/960px-/.test(o.src)&&o.w>w?o.src.replace('/960px-',`/${w}px-`):o.src;
const pair=s=>{const i=s.indexOf('=');return i<0?[s.trim(),s.trim()]:[s.slice(0,i).trim(),s.slice(i+1).trim()]};
const months='January February March April May June July August September October November December'.split(' ');
const cont={};for(const [k,v] of Object.entries({europe:'France|United Kingdom|Ireland|Switzerland|Italy|Spain|Portugal|Netherlands|Belgium|Germany|Austria|Czech Republic|Hungary|Greece|Croatia|Iceland|Norway|Sweden|Denmark|Finland|Russia|Turkey',africa:'Egypt|Morocco|Kenya|Tanzania|South Africa|Zimbabwe|Mauritius|Seychelles',asia:'Thailand|Indonesia|Singapore|Malaysia|Vietnam|Cambodia|Laos|Myanmar|Sri Lanka|Nepal|Bhutan|Maldives|Japan|South Korea|China|Hong Kong|Kazakhstan|Uzbekistan','middle east gulf':'UAE|Qatar|Oman|Jordan|Israel|Saudi Arabia|Turkey',america:'United States|Canada|Mexico|Cuba|Brazil|Peru|Argentina','usa america':'United States','uk england':'United Kingdom','australia pacific':'Australia|New Zealand|Fiji'}))v.split('|').forEach(c=>cont[c]=(cont[c]||'')+' '+k);

/* ---- data ---- */
const cols=f=>read(T+f).split(/\r?\n/).filter(l=>l&&l[0]!=='#').map(l=>l.split('|'));
const places=[...cols('places-india.txt').map(c=>[c,1]),...cols('places-world.txt').map(c=>[c,0])].map(([c,india])=>{
  const [name,title]=pair(c[0]);const p={name,title,state:c[1],group:c[2],airport:c[3],best:c[4],days:+c[5],about:c[7],india,slug:slug(name)};
  p.country=india?'India':c[1];
  p.sights=c[6].split(';').map(s=>{const [l,t]=pair(s);return{label:l[0].toUpperCase()+l.slice(1),title:t,photo:usable(t),desc:(photos[t]?.desc||'')}});
  const seen=new Set;p.sights.forEach(s=>{if(s.photo){if(seen.has(s.photo.file))s.photo=null;else seen.add(s.photo.file)}});
  p.photo=usable({Srinagar:'Dal Lake'}[name]||title)||p.sights.find(s=>s.photo)?.photo||null;p.own=!!usable(title);
  p.names=name.split(' & ').map(x=>x.trim());return p});
const dup=places.map(p=>p.slug).filter((s,i,a)=>a.indexOf(s)!==i);if(dup.length)throw Error('same slug '+dup);
const airports=JSON.parse(read(R+'data/airports.json'));
const trips=JSON.parse(read(T+'packages.json'));

const has=(text,w)=>w.length>2&&new RegExp('(^|[^\\p{L}])'+w.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'($|[^\\p{L}])','u').test(text);
const HUB=new Set('Delhi|Kolkata|Chennai|Mumbai|Guwahati|Chandigarh|Bengaluru|Haridwar|Raipur'.split('|'));
const ALSO={'Kochi':'Cochin','Mysuru':'Mysore','Leh':'Leh','Male':'Malé','Port Blair':'Port Blair','Havelock Island':'Havelock','Neil Island':'Neil','Pangong Lake':'Pangong','Nubra Valley':'Nubra','Statue of Unity':'Ekta Nagar','Visakhapatnam':'Vizag','Araku Valley':'Araku','Jim Corbett':'Corbett','Spiti Valley':'Kaza','Bastar':'Jagdalpur','Rann of Kutch':'Dhordo','Port Louis':'Mauritius','Ho Chi Minh City':'HCMC','Ha Long Bay':'Ha Long','Interlaken':'Interlaken','Lachung & Yumthang':'Yumthang','Kinnaur':'Kalpa','Muktinath':'Muktinath'};
for(const t of trips){
  const days=t.itinerary.map(d=>[d.title,d.stay,...d.plan.map(x=>x[1])].join('. '));
  t.visits=places.filter(p=>{
    if(p.india?t.country!=='India':!t.country.includes(p.country))return false;
    const text=HUB.has(p.name)&&t.state!==p.state?t.name:p.name==='Goa'?t.name:[t.name,...days].join('. ');
    return [...p.names,ALSO[p.name]].filter(Boolean).some(n=>has(text,n))});
  t.visits.forEach(p=>{const n=days.findIndex(d=>[...p.names,ALSO[p.name]].filter(Boolean).some(x=>has(d,x)));(t.first||={})[p.slug]=n<0?0:n});
  t.visits.sort((a,b)=>t.first[a.slug]-t.first[b.slug]);
  // photos that match what is written for each day
  const used=new Set,low=s=>' '+ascii(s).toLowerCase().replace(/[^a-z0-9]+/g,' ')+' ';
  const pool=t.visits.flatMap(p=>[...p.sights.filter(s=>s.photo).map(s=>({p,label:s.label,photo:s.photo,keys:[s.label,s.title.replace(/[,(].*/,'')]})),...(p.own&&!p.sights.some(s=>s.photo?.file===p.photo.file)?[{p,label:p.name,photo:p.photo,keys:[...p.names,ALSO[p.name]].filter(Boolean),town:1}]:[])]);
  t.itinerary.forEach(d=>{const text=low([d.title,...d.plan.map(x=>x[1])].join(' . '));
    d.pics=pool.filter(x=>x.keys.some(k=>{const q=low(k).trim();return q.length>3&&text.includes(' '+q+' ')})).filter(x=>!used.has(x.photo.file)).sort((a,b)=>(a.town||0)-(b.town||0));
    const f=new Set;d.pics=d.pics.filter(x=>!f.has(x.photo.file)&&f.add(x.photo.file)).slice(0,3);d.pics.forEach(x=>used.add(x.photo.file))});
}
places.forEach(p=>p.trips=trips.filter(t=>t.visits.includes(p)).sort((a,b)=>(b.state===p.state)-(a.state===p.state)||a.startPrice-b.startPrice));

/* ---- shell ---- */
const home=read(T+'home.html');
const foot=`<footer><div class="wrap"><a class="logo" href="/">TripNest<b>X</b></a><a href="/places/">All places</a><a href="/trips/">All trips</a><a href="https://www.instagram.com/tripnestx" target="_blank" rel="noopener">Instagram</a><a data-wa="Hi TripNestX!">WhatsApp</a><a href="tel:+919696171875">+91 96961 71875</a><a href="mailto:info@tripnestx.com">Email</a><a href="/privacy.html">Privacy policy</a><a href="/credits.html">Photo credits</a><a href="/admin.html" rel="nofollow">Owner login</a><p>© 2026 TripNestX</p></div></footer>`;
const shell=({url,title,desc,img,body,ld,index=true,cta='#quote',script=''})=>`<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${index?`<link rel="canonical" href="${SITE}${url}">`:'<meta name="robots" content="noindex">'}
<meta property="og:type" content="website"><meta property="og:site_name" content="TripNestX"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${SITE}${url}">${img?`<meta property="og:image" content="${esc(img)}"><meta name="twitter:card" content="summary_large_image">`:''}
<link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,700;12..96,800&family=Figtree:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="/assets/style.css">
<script src="/assets/config.js"></script>
<script src="/assets/app.js"></script>
${ld?`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g,'\\u003c')}</script>`:''}
</head>
<body>
<header class="top"><div class="wrap">
  <a class="logo" href="/">TripNest<b>X</b></a>
  <button class="menu" type="button" aria-expanded="false">Menu</button>
  <nav aria-label="Main"><a href="/search.html">Search</a><a href="/places/">Places</a><a href="/trips/">Trips</a><a href="/#book">Flights and hotels</a></nav>
  <a class="btn wa" data-wa="Hi TripNestX! I want to plan a trip.">WhatsApp us</a>
</div></header>
<main>${body}</main>
${foot}
<div class="bar"><a class="btn wa" data-wa="Hi TripNestX! I want to plan a trip.">WhatsApp</a><a class="btn" href="${cta}">Get a quote</a></div>
${script}</body>
</html>
`;
const out=(f,s)=>{fs.mkdirSync(path.dirname(R+f),{recursive:true});fs.writeFileSync(R+f,s)};
const crumbs=a=>({'@type':'BreadcrumbList',itemListElement:a.map(([n,u],i)=>({'@type':'ListItem',position:i+1,name:n,item:SITE+u}))});
const longDate=d=>`${+d.slice(8)} ${months[d.slice(5,7)-1]} ${d.slice(0,4)}`;
const ul=a=>'<ul>'+a.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>';
const pic=(o,alt,w=500,x='')=>`<img loading="lazy" src="${esc(size(o,w))}" alt="${esc(alt)}" width="${o.w}" height="${o.h}"${o.h>o.w?' class="tall"':''}${x}>`;
const placeCard=p=>`<a class="tile" href="/places/${p.slug}.html">${p.photo?pic(p.photo,p.name):''}<b>${esc(p.name)}</b><span>${esc(p.state)}</span></a>`;
const tripCard=t=>`<a class="card" href="/trips/${t.id}.html"${t.departs?` data-departs="${t.departs}"`:''}><div class="pic"><img loading="lazy" width="800" height="600" src="${esc(t.img.replace('w=800&h=500','w=640&h=480'))}" alt="${esc(t.destination)}"><span class="n">${t.duration.nights} nights</span></div><h3>${esc(t.name)}</h3><p class="pl">${t.departs?'Leaves Delhi on '+longDate(t.departs):esc(t.state||t.country)}</p><p class="pr">${t.departs?'':'From '}<b>${inr(t.startPrice)}</b> per person</p></a>`;
const allUsed=new Map;
const credit=list=>{const u=[...new Map(list.map(([n,o])=>[o.file,[n,o]])).values()];u.forEach(([n,o])=>allUsed.set(o.file,[n,o]));
  return u.length?`<details class="credits"><summary>Photo credits</summary><ul>${u.map(cred).join('')}</ul></details>`:''};
const cred=([n,o])=>`<li><a href="${esc(o.page)}" target="_blank" rel="noopener">${esc(n)}</a> by ${esc(o.by||'the author named on the photo page')}, ${o.licUrl?`<a href="${esc(o.licUrl)}" target="_blank" rel="noopener">${esc(o.lic)}</a>`:esc(o.lic||'see photo page')}</li>`;
const people=n=>`<select name="Travellers">${Array.from({length:20},(_,i)=>`<option${i+1===n?' selected':''}>${i+1}</option>`).join('')}</select>`;
const who='<label class="f"><span>Your name</span><input name="name" autocomplete="name" maxlength="100" required></label><label class="f"><span>Phone</span><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="98765 43210" required></label>';
const hp='<input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true">';

/* ---- trips ---- */
for(const t of trips){
  const url=`/trips/${t.id}.html`,where=t.state||t.country,n=t.duration.nights,dep=t.departs;
  const near=trips.filter(x=>x!==t&&(t.state?x.region===t.region:x.region==='International')).sort((a,b)=>(b.state===t.state)-(a.state===t.state)||Math.abs(a.startPrice-t.startPrice)-Math.abs(b.startPrice-t.startPrice)).slice(0,3);
  const used=t.itinerary.flatMap(d=>d.pics.map(x=>[x.label,x.photo]));
  const stops=t.visits.map(p=>`<a href="/places/${p.slug}.html">${p.photo?pic(p.photo,'',250):''}${esc(p.name)}</a>`).join('');
  t.visits.forEach(p=>p.photo&&used.push([p.name,p.photo]));
  const body=`
<div class="phero"><img src="${esc(t.img.replace('w=800&h=500','w=1600&h=800'))}" alt="${esc(t.destination)}" fetchpriority="high"><div class="wrap"><h1>${esc(t.name)}</h1><p>${esc(where)}, ${n} nights and ${t.duration.days} days, ${dep?'':'from '}${inr(t.startPrice)} per person</p></div></div>
<div class="wrap pbody"><div>
  <h2>About this trip</h2><p>${esc(t.overview)}</p>${ul(t.highlights)}
  ${stops?`<h2>Where you go</h2><div class="stops">${stops}</div>`:''}
  ${t.best?`<h2>Best time to go</h2><p>${esc(t.best)}</p>`:''}
  <h2>Day by day</h2><p class="hint">Drive times are estimates. The order can change with weather, traffic and opening hours.</p>
  ${t.itinerary.map(d=>`<div class="day"><b>Day ${d.day}</b><div><h3>${esc(d.title)}</h3><dl>${d.plan.map(([k,v])=>`<dt>${esc(k)}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${d.pics.length?`<div class="shots n${d.pics.length}">${d.pics.map(x=>`<figure>${pic(x.photo,x.label)}<figcaption>${esc(x.label)}</figcaption></figure>`).join('')}</div>`:''}${d.tip?`<p class="tip"><b>Tip</b> ${esc(d.tip)}</p>`:''}<p class="hint">${[d.meals&&'Meals: '+esc(d.meals),d.stay&&'Night: '+esc(d.stay)].filter(Boolean).join('. ')}</p></div></div>`).join('')}
  ${t.know?'<h2>Good to know</h2>'+ul(t.know):''}
  <div class="two"><div><h2>Included</h2>${ul(t.inclusions)}</div><div><h2>Not included</h2>${ul(t.exclusions)}</div></div>
  ${credit(used)}
</div>
<aside class="side" id="quote"${dep?` data-until="${dep}"`:''}><form data-lead="package"><input type="hidden" name="Package" value="${esc(t.name)}">${hp}
  <fieldset class="tier"><legend class="hint" style="margin-bottom:8px">${dep?'Price per person':'Starting estimate per person'}</legend>${Object.values(t.pricing).map((x,i)=>`<label><input type="radio" name="Hotel level" value="${esc(x.label)} (${dep?'':'from '}${inr(x.price)})"${i?'':' checked'}>${esc(x.label)}<b>${inr(x.price)}</b></label>`).join('')}</fieldset>
  <div class="grid">${who}
    ${dep?`<div class="f"><span>Leaves Delhi</span><b class="fix">${longDate(dep)}</b><input type="hidden" name="Travel date" value="${dep}"></div>`:'<label class="f"><span>Start date</span><input name="Travel date" type="date"></label>'}
    <label class="f"><span>Travellers</span>${people(2)}</label>
    ${dep?'':'<label class="f w4"><span>Pickup city</span><input name="Pickup city" data-pick="india" maxlength="80"></label>'}
    <button class="btn w4" type="submit">${dep?'Request my seat':'Get my quote'}</button>${dep?'<p class="hint w4">We will call you to confirm your seat, the pickup point and the time. Pay nothing until then.</p>':''}
  </div></form></aside></div>
<section class="states"><div class="wrap"><h2>You may also like</h2><div class="cards" style="margin-top:28px">${near.map(tripCard).join('')}</div></div></section>`;
  out(url.slice(1),shell({url,title:`${t.name}: ${n} nights ${dep?'at':'from'} ${inr(t.startPrice)} | TripNestX`,desc:`${t.name}, ${n} nights and ${t.duration.days} days in ${where}. ${t.highlights.slice(0,4).join(', ')}. Day-wise plan with photos and price.`.slice(0,300),img:t.img.replace('w=800&h=500','w=1200&h=630'),body,
    ld:{'@context':'https://schema.org','@graph':[{'@type':'TouristTrip',name:t.name,description:t.overview,image:t.img,url:SITE+url,provider:{'@type':'TravelAgency',name:'TripNestX',url:SITE+'/'},itinerary:{'@type':'ItemList',itemListElement:t.itinerary.map(d=>({'@type':'ListItem',position:d.day,name:d.title}))}},crumbs([['Home','/'],['Trips','/trips/'],[t.name,url]])]}}));
}

/* ---- places ---- */
for(const p of places){
  const url=`/places/${p.slug}.html`,shown=p.sights.filter(s=>s.photo),rest=p.sights.filter(s=>!s.photo&&s.title!==p.title);
  const near=places.filter(x=>x!==p&&x.state===p.state).concat(places.filter(x=>x!==p&&x.state!==p.state&&x.group===p.group&&x.india)).slice(0,6);
  const used=[...(p.photo?[[p.name,p.photo]]:[]),...shown.map(s=>[s.label,s.photo]),...near.filter(x=>x.photo).map(x=>[x.name,x.photo])];
  const hero=p.photo?size(p.photo,p.photo.w>1920?1920:p.photo.w>1280?1280:960):'';
  const names=p.sights.map(s=>s.label);
  const body=`
<div class="phero">${hero?`<img src="${esc(hero)}" alt="${esc(p.name)}" fetchpriority="high">`:''}<div class="wrap"><h1>${esc(p.name)}</h1><p>${esc(p.state)}${p.india?', India':''}</p></div></div>
<div class="wrap pbody"><div>
  <p class="intro">${esc(p.about)}</p>
  <dl class="facts"><div><dt>Best time</dt><dd>${esc(p.best)}</dd></div><div><dt>Keep</dt><dd>${p.days} ${p.days===1?'day':'days'}</dd></div><div><dt>Airport to use</dt><dd><a href="/?to=${p.airport}#book">${esc(airport(p.airport))}</a></dd></div></dl>
  <h2>What to see in ${esc(p.name)} and around</h2>
  <div class="sights">${shown.map(s=>`<figure>${pic(s.photo,s.label,500)}<figcaption><b>${esc(s.label)}</b>${s.desc?`<span>${esc(s.desc)}</span>`:''}</figcaption></figure>`).join('')}</div>
  ${rest.length?`<p class="also">Also here: ${esc(rest.map(s=>s.label).join(', '))}.</p>`:''}
  ${p.trips.length?`<h2>Trips that go to ${esc(p.name)}</h2><div class="cards c2">${p.trips.slice(0,4).map(tripCard).join('')}</div>`:`<h2>Plan it your way</h2><p>We do not have a ready plan for ${esc(p.name)} yet. Send your dates and we will make one for you, with the stay and local travel.</p>`}
  ${credit(used)}
</div>
<aside class="side" id="quote"><h2>Plan a trip to ${esc(p.name)}</h2><form data-lead="package"><input type="hidden" name="Destination" value="${esc(p.name)}">${hp}<div class="grid">${who}
  <label class="f"><span>Start date</span><input name="Travel date" type="date"></label><label class="f"><span>Travellers</span>${people(2)}</label>
  <label class="f w4"><span>Pickup city</span><input name="Pickup city" data-pick="india" maxlength="80"></label>
  <button class="btn w4" type="submit">Get my quote</button></div></form>
  <a class="btn line" href="/?to=${p.airport}#book">Search flights</a></aside></div>
${near.length?`<section class="states"><div class="wrap"><h2>More places nearby</h2><div class="tiles">${near.map(placeCard).join('')}</div></div></section>`:''}`.replace('More places nearby',p.india?'More places in this part of India':'More in '+esc(p.state));
  out(url.slice(1),shell({url,title:`${p.name} trip: places to see, best time and packages | TripNestX`,desc:`${p.about} See ${names.slice(0,5).join(', ')}. Best time: ${p.best}.`.slice(0,300),img:p.photo&&size(p.photo,1280),body,
    ld:{'@context':'https://schema.org','@graph':[{'@type':'TouristDestination',name:p.name,description:p.about,url:SITE+url,...(p.photo&&{image:p.photo.src}),includesAttraction:p.sights.map(s=>({'@type':'TouristAttraction',name:s.label}))},crumbs([['Home','/'],['Places','/places/'],[p.name,url]])]}}));
}
function airport(c){const a=airports.find(x=>x[1]===c);return ({DEL:'Delhi',KUU:'Kullu Manali',IXB:'Bagdogra',PGH:'Pantnagar',DPS:'Bali',GOI:'Goa',BLR:'Bengaluru',LHR:'London',CDG:'Paris'}[c]||a[0])+' ('+c+')'}

/* ---- pages for people starting from Delhi ---- */
const delhi=require('./delhi.js');
const delhiLinks='<div class="chips">'+delhi.map(g=>`<a class="chip" href="/${g.slug}/">${esc(g.nav)}</a>`).join('')+'</div>';
for(const g of delhi){
  const T=id=>{const t=trips.find(x=>x.id===id);if(!t)throw Error('no trip '+id);return t},money=x=>x.replace(/\{p:([\w-]+)\}/g,(m,id)=>inr(T(id).startPrice)),url=`/${g.slug}/`,img=T(g.cover).img;
  const body=`
<div class="phero"><img src="${esc(img.replace('w=800&h=500','w=1600&h=800'))}" alt="${esc(T(g.cover).destination)}" fetchpriority="high"><div class="wrap"><h1>${esc(g.h1)}</h1><p>${esc(g.sub)}</p></div></div>
<div class="wrap pbody"><div>
  <p class="intro">${esc(g.intro)}</p>
  <dl class="facts">${g.facts.map(([k,v])=>`<div><dt>${esc(k)}</dt><dd>${esc(money(v))}</dd></div>`).join('')}</dl>
  <h2>${esc(g.tripsTitle)}</h2><div class="cards c2">${g.trips.map(id=>tripCard(T(id))).join('')}</div>
  ${g.sections.map(([h,b])=>`<h2>${esc(h)}</h2>${money(b)}`).join('')}
  <div class="faq"><h2>Common questions</h2>${g.faq.map(([q,a])=>`<details><summary>${esc(q)}</summary><p>${a}</p></details>`).join('')}</div>
  <h2>More trips from Delhi</h2><div class="chips">${delhi.filter(x=>x!==g).map(x=>`<a class="chip" href="/${x.slug}/">${esc(x.nav)}</a>`).join('')}<a class="chip" href="/trips/">All trips</a></div>
</div>
<aside class="side" id="quote"><h2>Get a plan and price</h2><form data-lead="package"><input type="hidden" name="Page" value="${esc(g.nav)}">${g.place?`<input type="hidden" name="Destination" value="${esc(g.place)}">`:''}${hp}<div class="grid">${g.choose?`<label class="f w4"><span>Which trip?</span><select name="Package">${g.trips.map(id=>`<option>${esc(T(id).name)}</option>`).join('')}<option>Not sure yet</option></select></label>`:''}${who}
  <label class="f"><span>Start date</span><input name="Travel date" type="date"></label><label class="f"><span>Travellers</span>${people(2)}</label><input type="hidden" name="Pickup city" value="Delhi">
  <button class="btn w4" type="submit">Get my quote</button></div></form>
  <a class="btn wa" data-wa="Hi TripNestX! I want to know about: ${esc(g.nav)}.">Ask on WhatsApp</a></aside></div>`;
  out(g.slug+'/index.html',shell({url,title:g.title,desc:g.desc,img:img.replace('w=800&h=500','w=1200&h=630'),body,ld:{'@context':'https://schema.org','@graph':[{'@type':'ItemList',name:g.h1,itemListElement:g.trips.filter(id=>!T(id).departs).map((id,i)=>({'@type':'ListItem',position:i+1,name:T(id).name,url:SITE+'/trips/'+id+'.html'}))},crumbs([['Home','/'],[g.nav,url]])]}}));
}

/* ---- lists ---- */
const by=(a,k)=>a.reduce((o,x)=>((o[x[k]]||=[]).push(x),o),{});
const block=o=>Object.keys(o).sort().map(s=>`<h3 id="${slug(s)}">${esc(s)}</h3><div class="tiles">${o[s].map(placeCard).join('')}</div>`).join('');
const nI=places.filter(p=>p.india).length,nW=places.length-nI,countries=new Set(places.filter(p=>!p.india).map(p=>p.country)).size;
out('places/index.html',shell({url:'/places/',cta:'/#book',title:`${nI} places in India and ${nW} around the world | TripNestX`,desc:`Photos, best time and what to see for ${places.length} places across India and ${countries} countries.`,body:`<div class="wrap list"><h1>All places</h1>${find('Search a place, sight or country')}<h2>India</h2>${block(by(places.filter(p=>p.india),'state'))}<h2 id="world">World</h2>${block(by(places.filter(p=>!p.india),'state'))}</div>`}));
out('trips/index.html',shell({url:'/trips/',cta:'/#book',title:'All holiday packages with day-wise plans and prices | TripNestX',desc:`${trips.length} holiday packages in India and abroad, each with a day-wise plan, photos and a starting price.`,body:`<div class="wrap list"><h1>All trips</h1>${find('Search a trip or place')}<h2>Starting from Delhi</h2>${delhiLinks}<h2>India</h2><div class="cards">${trips.filter(t=>t.country==='India').map(tripCard).join('')}</div><h2>World</h2><div class="cards">${trips.filter(t=>t.country!=='India').map(tripCard).join('')}</div></div>`}));
function find(ph,big){return `<form class="find" action="/search.html" role="search"><input name="q" type="search" autocomplete="off" required maxlength="80" placeholder="${ph}" aria-label="${ph}"><button class="btn" type="submit">Search</button></form>`}
out('search.html',shell({url:'/search.html',index:false,cta:'#plan',title:'Search | TripNestX',desc:'Search places, trips and flights.',body:`<div class="wrap list"><h1>Search</h1>${find('Manali, Dubai, Taj Mahal, Delhi to Goa')}<p class="count" id="note" aria-live="polite"></p><div id="res"></div>
<section class="planit" id="plan"><div class="sheet"><h2 id="ph">Want us to plan it?</h2><form data-lead="package">${hp}<div class="grid"><label class="f w4"><span>Where to?</span><input name="Destination" data-pick="all" required maxlength="80"></label>${who}<label class="f"><span>Start date</span><input name="Travel date" type="date"></label><label class="f"><span>Travellers</span>${people(2)}</label><button class="btn w4" type="submit">Get my quote</button></div></form></div></section></div>`,script:'<script>searchPage();</script>\n'}));
out('404.html',shell({url:'/404.html',index:false,cta:'/#book',title:'Page not found | TripNestX',desc:'This page is not here.',body:`<div class="wrap list"><h1>This page is not here</h1><p>It may have moved. Search for the place or trip you wanted.</p>${find('Search a place or trip')}</div>`}));

/* ---- homepage ---- */
const pick=l=>l.split('|').map(n=>{const p=places.find(x=>x.name===n);if(!p)throw Error('no place '+n);return p});
const hi=pick('Srinagar|Manali|Goa|Jaipur|Varanasi|Munnar|Leh|Udaipur|Darjeeling|Havelock Island|Rishikesh|Amritsar'),hw=pick('Dubai|Bali|Singapore|Paris|Phuket|Tokyo|Interlaken|London|Istanbul|Rome|New York City|Sydney');
[...hi,...hw].forEach(p=>p.photo&&allUsed.set(p.photo.file,[p.name,p.photo]));
const fill={DELHI:delhiLinks,FIND:find('Manali, Dubai, Taj Mahal, Delhi to Goa'),INDIA:hi.map(placeCard).join(''),WORLD:hw.map(placeCard).join(''),NI:nI,NW:nW,NC:countries,NT:trips.filter(t=>t.country==='India'&&!t.departs).length,FOOT:foot};
let h=home.replace(/\{\{(\w+)\}\}/g,(m,k)=>{if(!(k in fill))throw Error(m);return fill[k]});out('index.html',h);
out('package-detail.html',shell({url:'/trips/',index:false,cta:'/#book',title:'Trip details | TripNestX',desc:'This page has moved.',body:'<div class="wrap doc"><h1>Opening your trip</h1><p><a href="/trips/">See all trips</a></p></div>',script:`<script>const i=new URLSearchParams(location.search).get('id');location.replace(/^[a-z0-9-]+$/.test(i||'')?'/trips/'+i+'.html':'/trips/');</script>\n`}));
for(const f of ['privacy.html','admin.html']){let s=read(R+f).replace(/<footer>.*<\/footer>/s,()=>foot).replace(/(href|src)="(assets|index|privacy)/g,'$1="/$2').replace(/\/index\.html/g,'/');out(f,s)}

/* ---- search data, sitemap, credits ---- */
out('data/search.json',JSON.stringify({
  places:places.map(p=>({s:p.slug,n:p.name,st:p.state,a:p.airport,i:p.photo?size(p.photo,500):'',w:p.sights.map(s=>s.label),k:[p.title,p.india?'India':'',ALSO[p.name]||'',cont[p.country]||'',p.group,p.about,...p.sights.map(s=>s.title)].filter(Boolean).join(' ')})),
  trips:trips.map(t=>({id:t.id,name:t.name,destination:t.destination,country:t.country,state:t.state,region:t.region,tags:t.tags,duration:t.duration,startPrice:t.startPrice,departs:t.departs,img:t.img,v:t.visits.map(p=>p.slug),k:t.highlights.join(' ')}))}));
out('sitemap.xml',`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/','/places/','/trips/',...delhi.map(g=>`/${g.slug}/`),...trips.filter(t=>!t.departs).map(t=>`/trips/${t.id}.html`),...places.map(p=>`/places/${p.slug}.html`)].map(u=>`<url><loc>${SITE}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
out('robots.txt',`User-agent: *\nDisallow: /admin.html\n\nSitemap: ${SITE}/sitemap.xml\n`);
out('credits.html',shell({url:'/credits.html',index:false,cta:'/#book',title:'Photo credits | TripNestX',desc:'Who took the photos on this site.',body:`<div class="wrap doc"><h1>Photo credits</h1><p>Trip cover photos come from Unsplash. Photos of places and sights come from Wikimedia Commons, shown resized and cropped, under the licences below. City names come from <a href="https://www.geonames.org/" target="_blank" rel="noopener">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>) and airports from OurAirports.</p><ul class="credlist">${[...allUsed.values()].sort((a,b)=>a[0].localeCompare(b[0])).map(cred).join('')}</ul></div>`}));
const wp=places.filter(p=>!p.photo).map(p=>p.name);
console.log(places.length,'places,',trips.length,'trips,',allUsed.size,'photos. No photo:',wp.join(', ')||'none','| thin places:',places.filter(p=>p.sights.filter(s=>s.photo).length<2).map(p=>p.name).join(', '));
console.log('days without photo',trips.flatMap(t=>t.itinerary).filter(d=>!d.pics.length).length,'of',trips.flatMap(t=>t.itinerary).length,'| trips without places:',trips.filter(t=>!t.visits.length).map(t=>t.id).join(', '));
