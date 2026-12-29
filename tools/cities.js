// Builds data/cities-in.json and data/cities-world.json from GeoNames (CC BY 4.0):
// node tools/cities.js <folder with cities5000.txt, admin1.txt> <airports.csv> <countries.csv>
// Row: [name, state or country, nearest airport code, Hindi name (India only)]
const fs=require('fs'),R=__dirname+'/../',[,,G,A,C]=process.argv;
const csv=t=>t.trim().split(/\r?\n/).map(l=>[...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m=>m[1].replace(/^"|"$/g,'')));
const [h,...rows]=csv(fs.readFileSync(A,'utf8')),g=k=>h.indexOf(k),land=Object.fromEntries(csv(fs.readFileSync(C,'utf8')).slice(1).map(x=>[x[1],x[2]]));
const main=new Set([...fs.readFileSync(R+'assets/app.js','utf8').match(/const AIRPORTS = '([^']*)'/)[1].matchAll(/\((\w{3})\)/g)].map(m=>m[1]));
const air=rows.filter(x=>x[g('scheduled_service')]==='yes'&&/^[A-Z]{3}$/.test(x[g('iata_code')])&&/large|medium/.test(x[g('type')])).map(x=>({c:x[g('iata_code')],la:+x[g('latitude_deg')],lo:+x[g('longitude_deg')],k:x[g('iso_country')],big:x[g('type')][0]==='l'})).filter(a=>a.k!=='IN'||main.has(a.c));
const by={};air.forEach(a=>(by[a.k]||=[]).push(a));
const km=(a,b,c,d)=>{const r=Math.PI/180,x=(d-b)*r*Math.cos((a+c)/2*r),y=(c-a)*r;return 6371*Math.hypot(x,y)};
const near=(la,lo,k)=>{let b='',m=1e9;for(const a of by[k]||[]){const d=km(la,lo,a.la,a.lo)*(a.big?.7:1);if(d<m){m=d;b=a.c}}return b}; // a big airport a little further away has far more flights
const st=Object.fromEntries(fs.readFileSync(G+'/admin1.txt','utf8').split('\n').map(l=>l.split('\t')).map(x=>[x[0],x[2]]));
const all=fs.readFileSync(G+'/cities5000.txt','utf8').split('\n').filter(Boolean).map(l=>l.split('\t')).filter(x=>x[7]!=='PPLX'&&x[7]!=='PPLH').sort((a,b)=>b[14]-a[14]);
const LAND={'United Arab Emirates':'UAE','Türkiye':'Turkey','Czechia':'Czech Republic','Myanmar (Burma)':'Myanmar'};
const seen=new Set,inn=[],world=[];
for(const x of all){const k=x[8],name=(k==='IN'?x[2]:x[1]).replace(/[`‘]/g,''),india=k==='IN';if(!india&&+x[14]<50000&&x[7]!=='PPLC')continue;
 const region=india?(st['IN.'+x[10]]||'India').replace('Jammu and','Jammu &').replace('Andaman and','Andaman &').replace('Laccadives','Lakshadweep').replace('National Capital Territory of Delhi','Delhi'):(LAND[land[k]]||land[k]||'');if(/\d/.test(name))continue;const id=name+'|'+region;if(seen.has(id))continue;seen.add(id);
 const row=[name,region,near(+x[4],+x[5],k)];
 if(india){const hi=x[3].split(',').filter(a=>/^[\u0900-\u097f ]+$/.test(a)).slice(0,5).join(' ');if(hi)row.push(hi);inn.push(row)}else world.push(row)}
const w=(f,a)=>{fs.writeFileSync(R+'data/'+f,'[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');console.log(f,a.length,fs.statSync(R+'data/'+f).size)};
w('cities-in.json',inn);w('cities-world.json',world);
console.log([...new Set(inn.map(x=>x[1]))].join(', '));for(const n of ['Shimla','Latur','Manali','Varanasi','Gorakhpur','Prayagraj','Allahabad','Bengaluru','Ayodhya','Gurugram','Noida','Rishikesh'])console.log(JSON.stringify(inn.filter(x=>x[0]===n)));
