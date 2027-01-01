// First-quarter stats for every player, worked out from ESPN play-by-play. Adds only finished games it does not have yet.
// Usage: node nba/q1.mjs <data folder> [firstDay] [lastDay] [file]. One game: id:[day,away,home,awayQ1,homeQ1,"playerId:team,started,minutes*10,pts,reb,ast,fouls;..."]
import fs from 'node:fs';
const S='https://site.api.espn.com/apis/site/v2/sports/basketball/nba/',C='https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/events/';
const J=async(u,k=3)=>{for(;;){try{const r=await fetch(u);if(!r.ok)throw r.status;return await r.json()}catch(e){if(--k<1||e===404)throw e;await new Promise(r=>setTimeout(r,1500))}}};
const each=async(a,n,f)=>{let i=0;await Promise.all([...Array(n)].map(async()=>{while(i<a.length){const x=a[i++];try{await f(x)}catch(e){console.log('skip',JSON.stringify(x).slice(0,60),e?.message||e)}}}))};
const clk=s=>{const p=String(s||'0').split(':').map(Number);return p.length>1?p[0]*60+p[1]:p[0]};
export function parse(s,Q=1){const P={},bx=s.boxscore?.players||[];for(const t of bx)for(const a of t.statistics?.[0]?.athletes||[]){if(a.stats?.length)P[a.athlete.id]={t:t.team.id,st:a.starter?1:0,sec:0,on:a.starter?720:null,pts:0,reb:0,ast:0,pf:0}}
  const pl=(s.plays||[]).filter(p=>p.period?.number===Q);if(pl.length<40)return null;
  for(const p of pl){const a=(p.participants||[]).map(x=>P[x.athlete?.id]),ty=p.type?.text||'',tx=p.text||'',c=clk(p.clock?.displayValue);
    if(ty==='Substitution'){const[i,o]=a;if(o&&o.on!=null){o.sec+=o.on-c;o.on=null}if(i&&i.on==null)i.on=c;continue}
    if(p.scoringPlay&&a[0]){a[0].pts+=p.scoreValue||0;if(a[1]&&/assists\)/.test(tx))a[1].ast++}
    if(/Rebound/.test(ty)&&a[0]&&!/team rebound/i.test(tx))a[0].reb++;
    if(/Foul/.test(ty)&&!/Technical|Turnover/.test(ty)&&a[0]&&/(Personal|Shooting|Loose Ball|Offensive) Foul/.test(ty))a[0].pf++}
  for(const k in P)if(P[k].on!=null)P[k].sec+=P[k].on;return P}
if(process.argv[1]?.endsWith('q1.mjs')){
const out=process.argv[2],f=out+'/'+(process.argv[5]||'q1.json'),et=new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}),today=et.format(new Date()),from=process.argv[3]||null,to=process.argv[4]||today;
let db={g:{}};try{db=JSON.parse(fs.readFileSync(f))}catch{}
const start=from||Object.values(db.g).map(g=>g[0]).sort().slice(-1)[0]||'2026-10-20',days=[];for(let d=new Date(start+'T12:00Z')-864e5*(from?0:2);d<=+new Date(to+'T12:00Z');d+=864e5)days.push(new Date(d).toISOString().slice(0,10));
const todo=[];await each(days,6,async d=>{const b=await J(S+'scoreboard?limit=50&dates='+d.replace(/-/g,''));for(const e of b.events||[]){if(e.season?.type!==2&&e.season?.type!==5||e.status.type.name!=='STATUS_FINAL'||db.g[e.id])continue;const c=e.competitions[0].competitors,h=c.find(x=>x.homeAway==='home'),a=c.find(x=>x.homeAway==='away');if(+h.team.id>30||+a.team.id>30)continue;todo.push({id:e.id,d,h,a})}});
console.log(days.length,'days,',todo.length,'new games');let tot=[0,0,0,0,0,0,0,0];
await each(todo,8,async({id,d,h,a})=>{const s=await J(S+'summary?event='+id),P=parse(s);if(!P)return console.log('no plays',id);const q=x=>+(x.linescores?.[0]?.value??0),T={[h.team.id]:h.team.abbreviation,[a.team.id]:a.team.abbreviation};
  db.g[id]=[d,a.team.abbreviation,h.team.abbreviation,q(a),q(h),Object.entries(P).filter(([,p])=>p.sec>0||p.st).map(([k,p])=>k+':'+[T[p.t],p.st,Math.round(p.sec/6),p.pts,p.reb,p.ast,p.pf].join()).join(';')];
  const V=Object.values(P);tot[0]++;tot[1]+=V.reduce((s,p)=>s+p.pts,0);tot[2]+=q(a)+q(h);tot[3]+=V.reduce((s,p)=>s+p.sec,0)/7200;
  if(process.env.CHECK&&tot[0]%8===0){const A={};for(let n=1;n<=(s.header.competitions[0].status.period||4);n++){const X=parse(s,n);for(const k in X||{}){const z=A[k]=A[k]||[0,0,0];z[0]+=X[k].pts;z[1]+=X[k].reb;z[2]+=X[k].ast}}for(const t of s.boxscore.players){const k=t.statistics[0],at=n=>k.labels.indexOf(n);for(const p of k.athletes)if(p.stats?.length&&A[p.athlete.id]){tot[4]++;const z=A[p.athlete.id];tot[5]+=z[0]===+p.stats[at('PTS')];tot[6]+=z[1]===+p.stats[at('REB')];tot[7]+=z[2]===+p.stats[at('AST')]}}}});
console.log('games',tot[0],'player Q1 points',tot[1],'scoreboard Q1 points',tot[2],'court time ratio',(tot[3]/tot[0]).toFixed(3));if(tot[4])console.log('full-game check: players',tot[4],'pts ok',tot[5],'reb ok',tot[6],'ast ok',tot[7]);
if(todo.length)fs.writeFileSync(f,JSON.stringify(db).replace(/\],"/g,'],\n"'));
// old first-quarter prices, for testing only
if(process.env.ODDS){const O={};const TY={'Points Milestones - 1st Quarter':'P','Rebounds Milestones - 1st Quarter':'R','Assists Milestones - 1st Quarter':'A'};await each(Object.keys(db.g),8,async id=>{const r=[];let sp=null;for(let p=1,n=1;p<=n;p++){const j=await J(`${C}${id}/competitions/${id}/odds/100/propBets?limit=1000&page=${p}`);n=j.pageCount||1;for(const i of j.items||[]){const t=TY[i.type?.name],m=i.athlete?.$ref?.match(/athletes\/(\d+)/);if(!t||!m)continue;const a=i.odds?.american||{},v=i.current?.target?.value??i.odds?.total?.value;r.push([t,m[1],v,i.open?.target?.value??'',parseInt(a.open)||0,parseInt(a.value)||0].join())}}if(r.length)O[id]=r.join(';')});console.log('games with 1st quarter prices',Object.keys(O).length,'prices',Object.values(O).reduce((s,x)=>s+x.split(';').length,0));fs.writeFileSync(out+'/q1odds.json',JSON.stringify(O).replace(/","/g,'",\n"'))}
}
