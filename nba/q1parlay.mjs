// First-quarter parlay for one game: node nba/q1parlay.mjs data TEAM low high (decimal prices)
import fs from 'node:fs';
const[,,out,T,LO,HI]=process.argv,E=new Function(fs.readFileSync(new URL('engine.js',import.meta.url),'utf8')+';return{loadSlate,loadLines,setHist:h=>{HIST=h},setQ1,Q1S,q1rates,q1mean,q1chance,QM,lgt,sgm,imp,dec,am,mins,daysOff,avg,inj:D=>D.inj,Q:()=>Q1D}')();
E.setHist(JSON.parse(fs.readFileSync(new URL('history.json',import.meta.url))));E.setQ1(JSON.parse(fs.readFileSync(out+'/q1s.json')));
const day=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(new Date()),D=await E.loadSlate(day.replace(/-/g,''));await E.loadLines(D);
const G=D.games.find(g=>g.a===T||g.h===T),C=[];console.log('GAME',G.a,'@',G.h,G.d,'spread',JSON.stringify(G.sp??G.odds??''));
for(const p of D.players.filter(p=>p.t===G.a||p.t===G.h)){const x=E.Q().p[p.id],i=(D.inj[p.n]||{}).s,L=D.lines[p.id]||{};const has=['Q1P','Q1R','Q1A'].some(s=>L[s]?.m);if(!has)continue;if(!x){console.log('no 1st quarter history',p.n);continue}
  const st=x.l.slice(0,5).filter(g=>g[2]).length,home=G.h===p.t,o=home?G.a:G.h,net=E.mins(D,p).net,M=E.q1mean(x,E.q1rates(p),E.Q().def[o],home,Math.max(-10,Math.min(10,net/4)));
  console.log('PLAYER',p.n,p.t,i||'healthy','starts',st+'/5','Q1 min',M.pm.toFixed(1),'net',net.toFixed(0),'expects',M.mu.map(v=>v.toFixed(1)).join('/'),'def',E.Q().def[o].join('/'));
  ['Q1P','Q1R','Q1A'].forEach((s,j)=>{for(const[n,od]of(L[s]?.m||[])){const k=E.q1chance(x,M,j,n),q=E.sgm(E.QM.blend[0]*E.lgt(E.imp(od))+E.QM.blend[1]*E.lgt(k.c)+E.QM.blend[2]);if(n<=8)console.log('   ',s,n+'+',od,'q',q.toFixed(3),'model',k.c.toFixed(3),'h',k.h,k.H+'/'+k.N,'ev',(q*E.dec(od)).toFixed(3));if((!i||i==='Probable')&&st>=4&&k.h>=6&&od>-1300)C.push({p:p.n,s,n,od,q,h:k.h,H:k.H,N:k.N,mu:M.mu[j]})}})}
const R=[];const go=(i,L,d,q)=>{if(L.length>1&&d>=+LO&&d<=+HI)R.push({L:[...L],d,q});if(L.length>=6||d>+HI)return;for(let k=i;k<C.length;k++){if(L.some(z=>z.p===C[k].p))continue;go(k+1,[...L,C[k]],d*E.dec(C[k].od),q*C[k].q)}};go(0,[],1,1);
console.log('COMBOS',R.length);R.sort((a,b)=>b.q*b.d-a.q*a.d).slice(0,10).forEach(r=>console.log(E.am(r.d),'q',r.q.toFixed(3),'ev',(r.q*r.d).toFixed(3),'|',r.L.map(x=>`${x.p} ${x.s} ${x.n}+ ${x.od} (${x.h}/10, ${x.q.toFixed(2)})`).join(' + ')));
console.log('BY CHANCE');R.sort((a,b)=>b.q-a.q).slice(0,8).forEach(r=>console.log(E.am(r.d),'q',r.q.toFixed(3),'ev',(r.q*r.d).toFixed(3),'|',r.L.map(x=>`${x.p} ${x.s} ${x.n}+ ${x.od} (${x.h}/10, ${x.q.toFixed(2)})`).join(' + ')));
