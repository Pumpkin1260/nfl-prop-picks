// Runs on GitHub Actions. Saves each day's NBA plays before tip-off, grades them, and
// (when the SGO_KEY secret exists) saves FanDuel and BetMGM prices. Usage: node nba/bot.mjs <data folder>
import fs from 'node:fs';
const here=new URL('.',import.meta.url),out=process.argv[2]||'data',now=()=>new Date();
const E=new Function(fs.readFileSync(new URL('engine.js',here),'utf8')+';return{loadSlate,loadLines,parlay,straights,mins,board,dec,avg,prices,am,J,SITE,TEAMS,STATS,et,setHist:h=>{HIST=h}}')();
E.setHist(JSON.parse(fs.readFileSync(new URL('history.json',here))));
const read=(f,d)=>{try{return JSON.parse(fs.readFileSync(`${out}/${f}`))}catch{return d}},write=(f,o)=>fs.writeFileSync(`${out}/${f}`,JSON.stringify(o,null,1));
const etd=k=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(Date.now()+k*864e5)).map(x=>[x.type,x.value]));return p.year+p.month+p.day};
const iso=d=>`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}`;
const store=read('plays.json',{plays:[]}),before=JSON.stringify(store.plays);

export function grade(play,box){ // box[gameId]={state,p:{athleteId:{min,PTS,REB,AST,3PM}}}
  for(const l of play.legs){const b=box[l.g];if(!b||['won','lost','void'].includes(l.st))continue;const x=b.p[l.id],f={PTS:['PTS'],REB:['REB'],AST:['AST'],'3PM':['3PM'],PRA:['PTS','REB','AST'],PR:['PTS','REB'],PA:['PTS','AST']}[l.s];
    if(x&&x.min>0){l.m=x.min;l.v=f.reduce((a,k)=>a+x[k],0)}
    if(b.state==='post')l.st=l.v==null?'void':l.v>=l.n?'won':'lost';else if(b.state==='in')l.st='live';else if(b.state==='gone')l.st='void'}
  const s=play.legs.map(l=>l.st),live=play.legs.filter(l=>l.st!=='void');
  play.d=live.reduce((a,l)=>a*E.dec(l.od),1)||play.d;
  play.status=s.includes('lost')?'lost':s.every(x=>x==='void')?'void':s.every(x=>x==='won'||x==='void')?'won':s.some(x=>x&&x!=='pending')?'live':'pending';
  return play}

async function boxes(ids){const o={};for(const id of ids){let j;try{j=await E.J(E.SITE+'summary?event='+id)}catch{continue}const st=j.header?.competitions?.[0]?.status?.type||{};const b=o[id]={state:/POSTPONED|CANCELED/.test(st.name||'')?'gone':st.state,p:{}};
  for(const t of j.boxscore?.players||[]){const k=t.statistics?.[0];if(!k)continue;const at=n=>k.labels.indexOf(n);for(const a of k.athletes){if(!a.stats?.length)continue;const n=i=>parseInt(a.stats[at(i)])||0;b.p[a.athlete.id]={min:n('MIN'),PTS:n('PTS'),REB:n('REB'),AST:n('AST'),'3PM':n('3PT')}}}
  if(b.state==='post'&&!Object.keys(b.p).length)delete o[id]}return o}

async function savePlays(){const ds=etd(0),date=iso(ds),games=await E.board(ds);if(!games.length)return console.log('no games today');
  const first=Math.min(...games.map(g=>+new Date(g.d))),left=(first-Date.now())/36e5;
  if(left<=0||games.some(g=>g.st!=='pre'))return console.log('first game started, plays are locked');
  if(left>5)return console.log('too early to save plays');
  const D=await E.loadSlate(ds);await E.loadLines(D);D.books=bk.days[date]||null;if(!D.lines)return console.log('no DraftKings props yet');if(D.bad)return console.log('team data incomplete, trying next run');
  if(Date.now()>=first)return console.log('games started while loading');
  const leg=x=>({id:x.p.id,p:x.p.n,t:x.p.t,o:(g=>g.h===x.p.t?g.a:g.h)(D.games.find(g=>g.id===x.G)),s:x.s,n:x.n,od:x.od,app:x.app,back:x.back,q:+x.q.toFixed(3),em:+E.mins(D,x.p).exp.toFixed(1),g:x.G,st:'pending'}),locked=now().toISOString(),L=[];
  const b=E.parlay(D);if(b)L.push({id:date+'-parlay',kind:'parlay',app:b.app,date,locked,status:'pending',call:b.ev>=1?'Bet':'Skip',u:b.ev>=1?.5:0,d:+b.d.toFixed(4),q:+b.q.toFixed(3),legs:b.legs.map(leg)});
  E.straights(D).forEach((x,i)=>L.push({id:date+'-s'+(i+1),kind:'straight',app:x.app,date,locked,status:'pending',call:x.ev>=1?'Bet':'Skip',u:x.ev>=1?.5:0,d:+E.dec(x.od).toFixed(4),q:+x.q.toFixed(3),legs:[leg(x)]}));
  if(L.length)store.plays=[...store.plays.filter(p=>p.date!==date),...L];console.log('saved',L.length,'plays for',date)}

// last price seen before each game starts, to compare with the price we took
async function closing(){const legs=store.plays.flatMap(p=>p.legs).filter(l=>l.st==='pending');if(!legs.length)return;const games=(await E.board(etd(0))).filter(g=>g.st==='pre'&&new Date(g.d)>now()&&legs.some(l=>l.g===g.id));if(!games.length)return;const D={games,books:bk.days[iso(etd(0))]||null};await E.loadLines(D);let n=0;for(const l of legs){if(!games.some(g=>g.id===l.g))continue;const r=E.prices(D,{id:l.id,n:l.p},l.s,l.n)[l.app||'DraftKings'];if(r){l.cl=E.am(r);n++}}console.log('updated',n,'current prices')}

async function gradeAll(){const open=store.plays.filter(p=>['pending','live'].includes(p.status)||p.legs.some(l=>['pending','live'].includes(l.st)));const ids=[...new Set(open.flatMap(p=>p.legs.map(l=>l.g)))];if(!ids.length)return;const b=await boxes(ids);open.forEach(p=>grade(p,b));console.log('checked',ids.length,'games')}

const nk=s=>s.normalize('NFD').replace(/[^a-z]/gi,'').toLowerCase().replace(/(jr|sr|ii|iii)$/,'');
const SID={points:'PTS',rebounds:'REB',assists:'AST',threepointersmade:'3PM','points+rebounds+assists':'PRA','points+assists+rebounds':'PRA','points+rebounds':'PR','points+assists':'PA'};
export function parseBooks(events){const o={FanDuel:{},BetMGM:{}},unk={};for(const ev of events)for(const q of Object.values(ev.odds||{})){if(q.betTypeID!=='ou'||q.sideID!=='over'||q.periodID!=='game'||!q.playerID)continue;const s=SID[String(q.statID).toLowerCase()];if(!s){unk[q.statID]=1;continue}const pl=(ev.players||{})[q.playerID],n=pl&&(pl.name||`${pl.firstName} ${pl.lastName}`);if(!n)continue;
  for(const[k,a]of[['fanduel','FanDuel'],['betmgm','BetMGM']]){const b=(q.byBookmaker||{})[k];if(!b)continue;for(const r of[b,...(b.altLines||[])]){const l=parseFloat(r.overUnder),od=parseInt(r.odds);if(r.available===false||!(l>0)||!od)continue;((o[a][s]=o[a][s]||{})[nk(n)]=o[a][s][nk(n)]||{})[Math.floor(l)+1]=od}}}return{p:o,unknown:Object.keys(unk)}}
const bk=read('books.json',{days:{}});bk.days=bk.days||{};
const day=d=>bk.days[d]=bk.days[d]||{};
// Robinhood event contracts trade on Kalshi, whose prices are public
export function parseKalshi(markets,out={}){const M=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];for(const m of markets){const e=(m.event_ticker||'').match(/^KXNBA(PTS|REB|AST|3PT)-(\d\d)([A-Z]{3})(\d\d)/),t=(m.yes_sub_title||'').match(/^(.+): (\d+)\+$/),c=Math.round(parseFloat(m.yes_ask_dollars)*100);if(!e||!t||!(c>=3&&c<=97)||parseFloat(m.yes_ask_size_fp)<25)continue;const d=`20${e[2]}-${String(M.indexOf(e[3])+1).padStart(2,'0')}-${e[4]}`,s=e[1]==='3PT'?'3PM':e[1],o=out[d]=out[d]||{};((o[s]=o[s]||{})[nk(t[1])]=o[s][nk(t[1])]||{})[t[2]]=c}return out}
async function robinhood(){const all=[];for(const s of['PTS','REB','AST','3PT']){let cur='';for(let k=0;k<6;k++){const r=await fetch(`https://api.elections.kalshi.com/trade-api/v2/markets?series_ticker=KXNBA${s}&status=open&limit=1000${cur?'&cursor='+encodeURIComponent(cur):''}`);if(!r.ok)throw new Error('Kalshi '+r.status);const j=await r.json();all.push(...(j.markets||[]));cur=j.cursor;if(!cur)break}}const o=parseKalshi(all);for(const d in o)if(d>=iso(etd(0)))day(d).Robinhood={at:now().toISOString(),p:o[d]};console.log('Robinhood (Kalshi):',all.length,'markets for',Object.keys(o).join(', ')||'no days')}
async function sportsbooks(){const key=process.env.SGO_KEY;if(!key)return console.log('no SGO_KEY secret, skipping FanDuel and BetMGM');let ds=etd(0),games=(await E.board(ds)).filter(g=>g.st==='pre');if(!games.length)return console.log('no games left today');const old=day(iso(ds)).FanDuel;if(old&&Date.now()-new Date(old.at)<115*6e4)return console.log('prices are under 2 hours old');const z=Math.max(...games.map(g=>+new Date(g.d)))+6e5,ev=[];let cur='';
  do{const u=`https://api.sportsgameodds.com/v2/events?leagueID=NBA&oddsAvailable=true&includeAltLines=true&bookmakerID=fanduel,betmgm&limit=20&startsAfter=${now().toISOString()}&startsBefore=${new Date(z).toISOString()}${cur?'&cursor='+encodeURIComponent(cur):''}`;const r=await fetch(u,{headers:{'x-api-key':key}});if(!r.ok)throw new Error('odds service answered '+r.status);const j=await r.json();ev.push(...(j.data||[]));cur=j.nextCursor}while(cur&&ev.length<30);
  const b=parseBooks(ev);console.log('odds for',ev.length,'games; unused stats:',b.unknown.join(', ')||'none');if(ev.length)for(const a of['FanDuel','BetMGM'])day(iso(ds))[a]={at:now().toISOString(),p:b.p[a]}}
const saveBooks=()=>{for(const d in bk.days)if(d<iso(etd(0)))delete bk.days[d];write('books.json',bk)};

if(process.argv[1]&&import.meta.url.endsWith('/bot.mjs')&&!process.env.BOT_TEST){for(const f of[gradeAll,robinhood,sportsbooks,saveBooks,savePlays,closing])try{await f()}catch(e){console.log(f.name,'failed:',e?.message||e);process.exitCode=1}
  if(JSON.stringify(store.plays)!==before){store.updated=now().toISOString();write('plays.json',store)}}
