// Builds data/airports.json from the public domain OurAirports lists: node airports.js airports.csv countries.csv
const fs=require('fs');
const csv=t=>t.trim().split(/\r?\n/).map(l=>[...l.matchAll(/("(?:[^"]|"")*"|[^,]*)(?:,|$)/g)].map(m=>m[1].replace(/^"|"$/g,'').replace(/""/g,'"')));
const [h,...r]=csv(fs.readFileSync(process.argv[2],'utf8')),c=Object.fromEntries(csv(fs.readFileSync(process.argv[3],'utf8')).slice(1).map(x=>[x[1],x[2]]));
const g=k=>h.indexOf(k),o={large_airport:0,medium_airport:1,small_airport:2};
const a=r.filter(x=>x[g('scheduled_service')]==='yes'&&/^[A-Z]{3}$/.test(x[g('iata_code')])&&x[g('type')] in o).sort((x,y)=>o[x[g('type')]]-o[y[g('type')]])
 .map(x=>[(x[g('municipality')]||x[g('name')]).replace(/ \(.*\)$/,''),x[g('iata_code')],c[x[g('iso_country')]]||'',x[g('name')]]);
fs.writeFileSync(__dirname+'/../data/airports.json','[\n'+a.map(x=>JSON.stringify(x)).join(',\n')+'\n]\n');
console.log(a.length,'airports');
