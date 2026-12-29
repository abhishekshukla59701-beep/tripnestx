// Finds one free photo (with author and licence) for every place and sight. Writes tools/photos.json. Safe to run again.
const fs=require('fs'),D=__dirname+'/';const UA={'User-Agent':'TravelSiteBuilder/1.0 (static site build)'};
const lines=['india','world'].flatMap(f=>fs.readFileSync(D+'places-'+f+'.txt','utf8').split(/\r?\n/).filter(l=>l&&l[0]!=='#'));
const pair=s=>{const i=s.indexOf('=');return i<0?[s.trim(),s.trim()]:[s.slice(0,i).trim(),s.slice(i+1).trim()]};
const want=new Set;for(const l of lines){const c=l.split('|');if(c.length!==8)throw Error('bad line '+l);want.add(pair(c[0])[1]);c[6].split(';').forEach(s=>want.add(pair(s)[1]))}
const out=fs.existsSync(D+'photos.json')?JSON.parse(fs.readFileSync(D+'photos.json')):{};
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
async function api(host,p){ // keeps to the service's own rate limit
 for(let i=0;i<12;i++){const r=await fetch(`https://${host}/w/api.php?format=json&formatversion=2&`+new URLSearchParams(p),{headers:UA});
  if(r.ok){const j=await r.json();if(j.error)throw Error(JSON.stringify(j.error));await sleep(3000);return j}
  await sleep((+r.headers.get('retry-after')||10)*1000+2000)}
 throw Error('still refused')}
const save=()=>fs.writeFileSync(D+'photos.json',JSON.stringify(out,null,0).replace(/\},"/g,'},\n"'));
const chunk=(a,n)=>Array.from({length:Math.ceil(a.length/n)},(_,i)=>a.slice(i*n,i*n+n));
const strip=h=>String(h||'').replace(/<[^>]*>/g,'').replace(/&amp;/g,'&').replace(/&[a-z#0-9]+;/g,' ').replace(/\s+/g,' ').trim().slice(0,80);
(async()=>{
 const todo=[...want].filter(t=>!out[t]);console.log(want.size,'titles,',todo.length,'to do');
 for(const c of chunk(todo,50)){
  const j=await api('en.wikipedia.org',{action:'query',prop:'pageimages|description|pageprops',piprop:'name',pilicense:'free',pilimit:50,titles:c.join('|'),redirects:1});
  const mv={};for(const k of ['normalized','redirects'])for(const x of j.query[k]||[])mv[x.from]=x.to;
  const pg={};j.query.pages.forEach(p=>pg[p.title]=p);
  for(const t of c){let e=t;for(let i=0;i<3&&mv[e];i++)e=mv[e];const p=pg[e];out[t]={title:e,missing:!p||!!p.missing||undefined,dis:p?.pageprops?.disambiguation!==undefined||undefined,desc:p?.description||'',file:p?.pageimage}}
  save();console.log('found',Object.keys(out).length);
 }
 const files=[...new Set(Object.values(out).filter(o=>o.file&&!o.src).map(o=>o.file))],info={};
 for(const c of chunk(files,50)){
  const j=await api('commons.wikimedia.org',{action:'query',prop:'imageinfo',iiprop:'url|size|mime|extmetadata',iiextmetadatafilter:'Artist|LicenseShortName|LicenseUrl',iiurlwidth:960,titles:c.map(f=>'File:'+f).join('|')});
  for(const p of j.query.pages){const i=p.imageinfo?.[0];if(i)info[p.title.slice(5).replace(/ /g,'_')]=i}
 }
 for(const o of Object.values(out)){const i=o.file&&!o.src&&info[o.file.replace(/ /g,'_')];if(!i)continue;const m=i.extmetadata||{};
  Object.assign(o,{src:i.thumburl.split('?')[0],w:i.width,h:i.height,mime:i.mime,page:i.descriptionurl,by:strip(m.Artist?.value),lic:strip(m.LicenseShortName?.value),licUrl:m.LicenseUrl?.value||''})}
 save();
 const v=Object.entries(out).filter(([t])=>want.has(t));
 console.log('missing/dis:',v.filter(([,o])=>o.missing||o.dis).map(([t])=>t).join(' ; '));
 console.log('no photo:',v.filter(([,o])=>!o.missing&&!o.dis&&!o.src).map(([t])=>t).join(' ; '));
 console.log('small/odd:',v.filter(([,o])=>o.src&&(o.w<640||!/jpeg|webp/.test(o.mime))).map(([t,o])=>t+' '+o.w+' '+o.mime).join(' ; '));
 console.log('with photo',v.filter(([,o])=>o.src).length);console.log(out['Hawa Mahal']);
})();
