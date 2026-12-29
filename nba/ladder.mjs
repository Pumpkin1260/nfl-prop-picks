// DraftKings money ladder: the DraftKings-only play (1 to 6 legs) with the highest chance between -150 and +150.
import fs from 'node:fs';
const here=new URL('.',import.meta.url);
const E=new Function(fs.readFileSync(new URL('engine.js',here),'utf8')+';return{loadSlate,loadLines,pool,mins,dec,am,setHist:h=>{HIST=h}}')();
E.setHist(JSON.parse(fs.readFileSync(new URL('history.json',here))));
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date());
const D=await E.loadSlate(day.replace(/-/g,''));await E.loadLines(D);
try{D.books=JSON.parse(fs.readFileSync(process.argv[2]+'/books.json')).days[day]}catch{}
const nm=x=>`${x.p.n} (${x.p.t}) ${x.s} ${x.n}+ ${x.od} q${x.q.toFixed(3)} model${x.c.toFixed(3)} h${x.h} b${x.back} net${E.mins(D,x.p).net.toFixed(0)} min${E.mins(D,x.p).exp.toFixed(0)}`;
const P=E.pool(D,'DraftKings',false,true),S=E.pool(D,'DraftKings',true).filter(x=>x.h>=7&&x.back>=4);
const C=P.filter(x=>x.back>=4&&x.h>=8).sort((a,b)=>Math.log(a.q)/Math.log(E.dec(a.od))-Math.log(b.q)/Math.log(E.dec(b.od))).reverse().slice(0,26),R=S.map(x=>({L:[x],d:E.dec(x.od),q:x.q}));
const go=(i,L,d,q)=>{if(L.length&&d>=5/3-1e-6)R.push({L:[...L],d,q});if(L.length>=6)return;for(let k=i;k<C.length;k++){const x=C[k],y=d*E.dec(x.od);if(y>2.5||L.some(z=>z.p.id===x.p.id))continue;go(k+1,[...L,x],y,q*x.q)}};go(0,[],1,1);
console.log('LEGS');C.forEach(x=>console.log(' ',nm(x)));
console.log('TOP');R.filter(r=>r.d>=5/3-1e-6&&r.d<=2.5).sort((a,b)=>b.q-a.q).slice(0,12).forEach(r=>console.log(E.am(r.d),'q',r.q.toFixed(3),'ev',(r.q*r.d).toFixed(3),'|',r.L.map(x=>`${x.p.n} ${x.s} ${x.n}+ ${x.od}`).join(' + ')));
