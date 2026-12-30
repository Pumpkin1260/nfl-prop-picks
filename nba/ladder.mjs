// DraftKings money ladder: the DraftKings-only play (1 to 6 legs) with the highest chance between -150 and +150.
import fs from 'node:fs';
const here=new URL('.',import.meta.url);
const E=new Function(fs.readFileSync(new URL('engine.js',here),'utf8')+';return{loadSlate,loadLines,pool,mins,mean,hits,defense,CP,avg,dec,am,setHist:h=>{HIST=h}}')();
E.setHist(JSON.parse(fs.readFileSync(new URL('history.json',here))));
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date());
const D=await E.loadSlate(day.replace(/-/g,''));await E.loadLines(D);
try{D.books=JSON.parse(fs.readFileSync(process.argv[2]+'/books.json')).days[day]}catch{}
const nm=x=>`${x.p.n} (${x.p.t}) ${x.s} ${x.n}+ ${x.od} q${x.q.toFixed(3)} model${x.c.toFixed(3)} h${x.h} b${x.back} net${E.mins(D,x.p).net.toFixed(0)} min${E.mins(D,x.p).exp.toFixed(0)}`;
// a set number of legs near one price: LEGS=8 LOW=5.6 HIGH=6.5, tried at each sportsbook
if(+process.env.LEGS){const N=+process.env.LEGS,lo=+process.env.LOW,hi=+process.env.HIGH;for(const app of['DraftKings','FanDuel','BetMGM']){const C=E.pool(D,app,false,true).filter(x=>x.back>=4&&x.h>=8);let B=[{L:[],d:1,q:1}];const T=Math.pow((lo+hi)/2,1/N);
  // beam search: keep the best partial parlays at each price level
  for(let k=0;k<N;k++){const M=new Map();for(const b of B)for(const x of C){if(b.L.some(z=>z.p.id===x.p.id)||b.L.filter(z=>z.G===x.G).length>=2)continue;const d=b.d*E.dec(x.od);if(d>hi)continue;const L=[...b.L,x],key=L.map(z=>z.p.id+z.s+z.n).sort().join();M.has(key)||M.set(key,{L,d,q:b.q*x.q})}const G={};for(const b of M.values()){const g=Math.round(Math.log(b.d)*12);(G[g]=G[g]||[]).push(b)}B=Object.values(G).flatMap(a=>a.sort((x,y)=>y.q-x.q).slice(0,120))}
  console.log('LEGS',app,C.length,'props');B.filter(b=>b.d>=lo).sort((a,b)=>b.q*b.d-a.q*a.d).slice(0,3).forEach(b=>{console.log('  TOTAL',E.am(b.d),'q',b.q.toFixed(3),'ev',(b.q*b.d).toFixed(3));b.L.sort((x,y)=>+new Date(D.games.find(g=>g.id===x.G).d)-new Date(D.games.find(g=>g.id===y.G).d)).forEach(x=>console.log('    ',D.games.find(g=>g.id===x.G).d.slice(11,16),D.games.find(g=>g.id===x.G).a+'@'+D.games.find(g=>g.id===x.G).h,nm(x),(D.inj[x.p.n]||{}).s||''));if(b===B[0]||!b.done)b.done=1;b.L.forEach(x=>{const g=D.games.find(g=>g.id===x.G),o=g.h===x.p.t?g.a:g.h;console.log('      INFO',x.p.n,'proj',E.mean(D,x.p,x.s).toFixed(1),'season',E.hits(x.p.g,x.s,x.n)+'/'+x.p.g.length,'vs',o,E.CP[x.s].map(c=>{const d=E.defense(D,o,c);return d?c+' allowed rank '+d.rank:''}).join(', '),'|',x.why.map(w=>(w[1]?'+':'-')+w[0]).join('; '))})})}process.exit()}
const P=E.pool(D,'DraftKings',false,true),S=E.pool(D,'DraftKings',true).filter(x=>x.h>=7&&x.back>=4);
const C=P.filter(x=>x.back>=4&&x.h>=8).sort((a,b)=>Math.log(a.q)/Math.log(E.dec(a.od))-Math.log(b.q)/Math.log(E.dec(b.od))).reverse().slice(0,26),R=S.map(x=>({L:[x],d:E.dec(x.od),q:x.q}));
const go=(i,L,d,q)=>{if(L.length&&d>=5/3-1e-6)R.push({L:[...L],d,q});if(L.length>=6)return;for(let k=i;k<C.length;k++){const x=C[k],y=d*E.dec(x.od);if(y>2.5||L.some(z=>z.p.id===x.p.id))continue;go(k+1,[...L,x],y,q*x.q)}};go(0,[],1,1);
console.log('LEGS');C.forEach(x=>console.log(' ',nm(x)));
console.log('TOP');R.filter(r=>r.d>=5/3-1e-6&&r.d<=2.5).sort((a,b)=>b.q-a.q).slice(0,12).forEach(r=>console.log(E.am(r.d),'q',r.q.toFixed(3),'ev',(r.q*r.d).toFixed(3),'|',r.L.map(x=>`${x.p.n} ${x.s} ${x.n}+ ${x.od}`).join(' + ')));
