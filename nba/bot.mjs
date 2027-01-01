// Runs on GitHub Actions. Saves each day's NBA plays before tip-off, grades them, and
// (when the PROPLINE_KEY secret exists) saves FanDuel and BetMGM prices. Usage: node nba/bot.mjs <data folder>
import fs from 'node:fs';
const here=new URL('.',import.meta.url),out=process.argv[2]||'data',now=()=>new Date();
const E=new Function(fs.readFileSync(new URL('engine.js',here),'utf8')+';return{loadSlate,loadLines,parlay,straights,gameStraights,topStraights,q1list,q1bet,setQ1,Q1S,mins,board,dec,avg,prices,am,hasPrices,lineMean,imp,grade,boxes,trackRow,J,SITE,TEAMS,STATS,et,setHist:h=>{HIST=h}}')();
E.setHist(JSON.parse(fs.readFileSync(new URL('history.json',here))));
const read=(f,d)=>{try{return JSON.parse(fs.readFileSync(`${out}/${f}`))}catch{return d}},write=(f,o)=>fs.writeFileSync(`${out}/${f}`,JSON.stringify(o,null,1));
try{E.setQ1(JSON.parse(fs.readFileSync(out+'/q1s.json')))}catch{console.log('no first quarter stats yet')}
const etd=k=>{const p=Object.fromEntries(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(Date.now()+k*864e5)).map(x=>[x.type,x.value]));return p.year+p.month+p.day};
const iso=d=>`${d.slice(0,4)}-${d.slice(4,6)}-${d.slice(6)}`;
const store=read('plays.json',{plays:[]}),before=JSON.stringify(store.plays);
const tk=read('track.json',{rows:[]}),tkBefore=JSON.stringify(tk.rows);

export const grade=E.grade,boxes=E.boxes;

async function savePlays(){const ds=etd(0),date=iso(ds),games=await E.board(ds);if(!games.length)return console.log('no games today');
  const first=Math.min(...games.map(g=>+new Date(g.d))),left=(first-Date.now())/36e5;
  if(left<=0||games.some(g=>g.st!=='pre'))return console.log('first game started, plays are locked');
  if(left>10)return console.log('too early to save plays');
  const D=await E.loadSlate(ds);await E.loadLines(D);D.books=bk.days[date]||null;if(!E.hasPrices(D))return console.log('no prices yet');if(D.bad)return console.log('team data incomplete, trying next run');
  if(Date.now()>=first)return console.log('games started while loading');
  const leg=x=>({id:x.p.id,p:x.p.n,t:x.p.t,o:(g=>g.h===x.p.t?g.a:g.h)(D.games.find(g=>g.id===x.G)),s:x.s,n:x.n,od:x.od,app:x.app,back:x.back,q:+x.q.toFixed(3),em:+E.mins(D,x.p).exp.toFixed(1),g:x.G,st:'pending'}),locked=now().toISOString(),L=[];
  const b=E.parlay(D);if(b)L.push({id:date+'-parlay',kind:'parlay',app:b.app,date,locked,status:'pending',call:b.ev>=1?'Bet':'Skip',u:b.ev>=1?.5:0,d:+b.d.toFixed(4),q:+b.q.toFixed(3),legs:b.legs.map(leg)});
  E.straights(D).forEach((x,i)=>L.push({id:date+'-s'+(i+1),kind:'straight',app:x.app,date,locked,status:'pending',call:x.ev>=1?'Bet':'Skip',u:x.ev>=1?.5:0,d:+E.dec(x.od).toFixed(4),q:+x.q.toFixed(3),legs:[leg(x)]}));
  const single=(x,id,kind)=>L.push({id:date+id,kind,app:x.app,date,locked,tip:games.find(g=>g.id===x.G).d,status:'pending',call:x.ev>=1?'Bet':'Skip',u:x.ev>=1?.5:0,d:+E.dec(x.od).toFixed(4),q:+x.q.toFixed(3),legs:[leg(x)]});
  E.gameStraights(D).filter(k=>k.x).forEach((k,i)=>single(k.x,'-g'+(i+1),'ladder'));E.topStraights(D).forEach((x,i)=>single(x,'-t'+(i+1),'top5'));
  // the first price given for each pick, kept even if the pick is swapped out later, so the tracker is fair
  let nw=0;for(const p of L)for(const l of p.legs){const r={d:date,id:l.id,p:l.p,s:l.s,n:l.n,app:p.kind==='parlay'?p.app:l.app||p.app,g:l.g,tip:games.find(g=>g.id===l.g).d,od:l.od,at:locked};if(r.app!=='DraftKings'&&D.books?.[r.app])r.at=D.books[r.app].at;if(!tk.rows.some(x=>x.d===r.d&&x.id===r.id&&x.s===r.s&&x.n===r.n&&x.app===r.app)){tk.rows.push(r);nw++}}console.log('tracking',nw,'new prices');
  if(left>5)return console.log('too early to save plays');
  if(L.length)store.plays=[...store.plays.filter(p=>p.date!==date||p.kind==='q1'),...L];console.log('saved',L.length,'plays for',date)}

// first-quarter picks lock game by game: the 15 most likely plus every Bet
async function saveQ1(){const ds=etd(0),date=iso(ds),open=(await E.board(ds)).filter(g=>g.st==='pre'&&new Date(g.d)>now()&&new Date(g.d)-now()<10*36e5);if(!open.length)return console.log('no games left for first-quarter picks');const D=await E.loadSlate(ds);await E.loadLines(D);if(!D.lines||D.bad)return console.log('first quarter: lines or team data missing');const L=E.q1list(D),at=now().toISOString(),ids=new Set(open.map(g=>g.id));
  const P=L.filter((x,i)=>ids.has(x.G)&&(i<15||E.q1bet(x))).map(x=>{const g=D.games.find(g=>g.id===x.G),bet=E.q1bet(x);return{id:`${date}-q-${x.p.id}-${x.s}`,kind:'q1',app:x.app,date,locked:at,tip:g.d,status:'pending',call:bet?'Bet':'Skip',u:bet?.25:0,d:+E.dec(x.od).toFixed(4),q:+x.q.toFixed(3),legs:[{id:x.p.id,p:x.p.n,t:x.p.t,o:x.o,s:x.s,n:x.n,od:x.od,app:x.app,back:x.back,q:+x.q.toFixed(3),em:+x.pm.toFixed(1),g:x.G,st:'pending'}]}});
  for(const p of P){const l=p.legs[0];if(p.call==='Bet'&&!tk.rows.some(x=>x.d===date&&x.id===l.id&&x.s===l.s&&x.n===l.n&&x.app===l.app))tk.rows.push({d:date,id:l.id,p:l.p,s:l.s,n:l.n,app:l.app,g:l.g,tip:p.tip,od:l.od,at})}
  store.plays=[...store.plays.filter(p=>!(p.kind==='q1'&&p.date===date&&ids.has(p.legs[0].g))),...P];console.log('first quarter: saved',P.length,'picks,',P.filter(p=>p.call==='Bet').length,'bets')}

// last price seen before each game starts, to compare with the price we took
async function closing(){const date=iso(etd(0)),rows=tk.rows.filter(r=>r.d===date&&new Date(r.tip)>now());if(!rows.length)return;const games=(await E.board(etd(0))).filter(g=>g.st==='pre'&&new Date(g.d)>now()&&rows.some(r=>r.g===g.id));if(!games.length)return;const D={games,books:bk.days[date]||null};await E.loadLines(D);let n=0;for(const r of rows){const g=games.find(g=>g.id===r.g);if(!g)continue;r.tip=g.d;const v=E.prices(D,{id:r.id,n:r.p},r.s,r.n)[r.app];if(v){r.cl=E.am(v);r.ct=r.app==='DraftKings'?now().toISOString():D.books[r.app].at;n++}}console.log('updated',n,'of',rows.length,'current prices')}

async function gradeAll(){const open=store.plays.filter(p=>['pending','live'].includes(p.status)||p.legs.some(l=>['pending','live'].includes(l.st)));const ids=[...new Set(open.flatMap(p=>p.legs.map(l=>l.g)))];if(!ids.length)return;const b=await boxes(ids);open.forEach(p=>grade(p,b));console.log('checked',ids.length,'games')}

const nk=s=>s.normalize('NFD').replace(/[^a-z]/gi,'').toLowerCase().replace(/(jr|sr|ii|iii)$/,'');
const MK={player_points:'PTS',player_rebounds:'REB',player_assists:'AST',player_threes:'3PM',player_points_rebounds_assists:'PRA',player_points_rebounds:'PR',player_points_assists:'PA'};
const mkt=k=>MK[String(k).replace(/_alternate$|^alternate_/,'')];
const usd=o=>{const v=parseFloat(o.price_american??o.price);return !v?0:Math.abs(v)>=100?Math.round(v):v>1?E.am(v):0}; // American or decimal in, American out
// sportsbooks licensed in New York that the feed carries, besides FanDuel, DraftKings and BetMGM
const NYX={betrivers:'BetRivers',fanatics:'Fanatics',ballybet:'Bally Bet',thescorebet:'theScore Bet'};
export function parsePropLine(events){const o={FanDuel:{},BetMGM:{},Market:{},Others:{}},M={};for(const ev of events)for(const b of ev.bookmakers||[]){const a={fanduel:'FanDuel',betmgm:'BetMGM'}[b.key],P={};for(const m of b.markets||[]){const s=mkt(m.key);if(!s||m.period||m.suspended_at)continue;for(const x of m.outcomes||[]){const n=x.description||x.player,l=parseFloat(x.point),od=usd(x),side=String(x.name||x.side||'').toLowerCase(),mile=side.match(/^(\d+)\+/);if(!n||!od)continue;
    if(l>0&&(side==='over'||side==='under')&&l%1){const k=s+'|'+nk(n)+'|'+l;(P[k]=P[k]||{})[side]=od}
    const N=mile?+mile[1]:side==='over'&&l>0?Math.floor(l)+1:0;if(NYX[b.key]&&N){const z=((o.Others[s]=o.Others[s]||{})[nk(n)]=o.Others[s][nk(n)]||{});(z[N]=z[N]||{})[NYX[b.key]]=od}
    if(a&&N)((o[a][s]=o[a][s]||{})[nk(n)]=o[a][s][nk(n)]||{})[N]=od}}
    const best={};for(const k in P){const{over,under}=P[k];if(!over||!under)continue;const t=E.imp(over)+E.imp(under);if(t<1.005||t>1.16)continue;const[s,n,l]=k.split('|'),q=s+'|'+n,g=Math.abs(E.imp(over)-E.imp(under));if(!best[q]||g<best[q][0])best[q]=[g,E.lineMean(s,+l,over,under)]}
    for(const q in best)(M[q]=M[q]||[]).push(best[q][1])}
  for(const q in M){const[s,n]=q.split('|'),v=M[q].sort((a,b)=>a-b),h=v.length>>1;(o.Market[s]=o.Market[s]||{})[n]=[+(v.length%2?v[h]:(v[h-1]+v[h])/2).toFixed(2),v.length]}return o}

const bk=read('books.json',{days:{}});bk.days=bk.days||{};
const day=d=>bk.days[d]=bk.days[d]||{};
// Robinhood event contracts trade on Kalshi, whose prices are public
export function parseKalshi(markets,out={}){const M=['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];for(const m of markets){const e=(m.event_ticker||'').match(/^KXNBA(PTS|REB|AST|3PT)-(\d\d)([A-Z]{3})(\d\d)/),t=(m.yes_sub_title||'').match(/^(.+): (\d+)\+$/),c=Math.round(parseFloat(m.yes_ask_dollars)*100);if(!e||!t||!(c>=3&&c<=97)||parseFloat(m.yes_ask_size_fp)<25)continue;const d=`20${e[2]}-${String(M.indexOf(e[3])+1).padStart(2,'0')}-${e[4]}`,s=e[1]==='3PT'?'3PM':e[1],o=out[d]=out[d]||{};((o[s]=o[s]||{})[nk(t[1])]=o[s][nk(t[1])]||{})[t[2]]=c}return out}
async function robinhood(){const all=[];for(const s of['PTS','REB','AST','3PT']){let cur='';for(let k=0;k<6;k++){const r=await fetch(`https://api.elections.kalshi.com/trade-api/v2/markets?series_ticker=KXNBA${s}&status=open&limit=1000${cur?'&cursor='+encodeURIComponent(cur):''}`);if(!r.ok)throw new Error('Kalshi '+r.status);const j=await r.json();all.push(...(j.markets||[]));cur=j.cursor;if(!cur)break}}const o=parseKalshi(all);for(const d in o)if(d>=iso(etd(0)))day(d).Robinhood={at:now().toISOString(),p:o[d]};console.log('Robinhood (Kalshi):',all.length,'markets for',Object.keys(o).join(', ')||'no days')}
async function sportsbooks(){const key=(process.env.PROPLINE_KEY||'').trim().replace(/^["']|["']$/g,'');if(!key)return console.log('no PROPLINE_KEY secret, skipping FanDuel and BetMGM');const get=async p=>{const r=await fetch('https://api.prop-line.com/v1/sports/basketball_nba/'+p,{headers:{'X-API-Key':key}});if(!r.ok)throw new Error('PropLine answered '+r.status+' '+(await r.text()).split(key).join('[key]').slice(0,300));return r.json()},list=j=>Array.isArray(j)?j:j.data||j.events||j.markets||[];
  console.log('key looks like:',key.length,'characters,',/\s/.test(key)?'has a space inside':'no spaces',/^https?:/.test(key)?', is a web address':'');
  const by={};for(const e of list(await get('events'))){const t=new Date(e.commence_time),d=iso(new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York'}).format(t).replace(/-/g,''));if(t>now()&&(d===iso(etd(0))||d===iso(etd(1))))(by[d]=by[d]||[]).push(e.id)}
  for(const d in by){const old=day(d).FanDuel;if(old&&day(d).Others&&Date.now()-new Date(old.at)<(process.env.DEBUG_PL==='1'?0:d!==iso(etd(0))?110:+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hourCycle:'h23'}).format(now())<16?44:14)*6e4)continue;const ev=[];for(const id of by[d]){const ks=Object.keys(MK);ev.push(await get(`events/${id}/odds?markets=${ks.join(',')}`));await new Promise(r=>setTimeout(r,250))}
    if(process.env.DEBUG_PL==='1')console.log('BOOKS',[...new Set(ev.flatMap(e=>(e.bookmakers||[]).map(b=>b.key)))].sort().join(' '));
    const o=parsePropLine(ev);for(const a of['FanDuel','BetMGM','Market','Others'])if(Object.keys(o[a]).length)day(d)[a]={at:now().toISOString(),p:o[a]};console.log('PropLine',d,ev.length,'games',['FanDuel','BetMGM'].map(a=>a+' '+Object.entries(o[a]).map(([s,v])=>s+':'+Object.values(v).reduce((q,z)=>q+Object.keys(z).length,0)).join(' ')).join(' | '),'| market lines',Object.values(o.Market).reduce((q,v)=>q+Object.keys(v).length,0))}}
const saveBooks=()=>{for(const d in bk.days)if(d<iso(etd(0)))delete bk.days[d];fs.writeFileSync(`${out}/books.json`,JSON.stringify(bk))};

// ---- NFL prices for index.html, matched to its bets by apps.js
const FM={player_pass_yds:'passing yards',player_pass_tds:'pass tds',player_pass_interceptions:'interceptions',player_pass_completions:'completions',player_pass_attempts:'pass attempts',player_rush_yds:'rushing yards',player_rush_attempts:'rush attempts',player_reception_yds:'receiving yards',player_receptions:'receptions',player_rush_reception_yds:'rushing + receiving yards',player_pass_rush_yds:'passing + rushing yards',player_anytime_td:'anytime td'};
const FB={fanduel:'FanDuel',draftkings:'DraftKings',betmgm:'BetMGM',...NYX};
const KT={ARI:'Cardinals',ATL:'Falcons',BAL:'Ravens',BUF:'Bills',CAR:'Panthers',CHI:'Bears',CIN:'Bengals',CLE:'Browns',DAL:'Cowboys',DEN:'Broncos',DET:'Lions',GB:'Packers',HOU:'Texans',IND:'Colts',JAC:'Jaguars',JAX:'Jaguars',KC:'Chiefs',LA:'Rams',LAR:'Rams',LAC:'Chargers',LV:'Raiders',MIA:'Dolphins',MIN:'Vikings',NE:'Patriots',NO:'Saints',NYG:'Giants',NYJ:'Jets',PHI:'Eagles',PIT:'Steelers',SEA:'Seahawks',SF:'49ers',TB:'Buccaneers',TEN:'Titans',WAS:'Commanders'};
export function parseNfl(ev){const g={id:ev.id,a:ev.away_team.split(' ').pop(),h:ev.home_team.split(' ').pop(),t:ev.commence_time,p:{}};for(const b of ev.bookmakers||[]){const a=FB[b.key];if(!a)continue;for(const m of b.markets||[]){const s=FM[m.key];if(!s||m.period||m.suspended_at)continue;for(const x of m.outcomes||[]){const n=x.description||x.player,l=parseFloat(x.point),od=usd(x),side=String(x.name||x.side||'').toLowerCase(),mi=side.match(/^(\d+)\+/);if(!n||!od)continue;const k=s==='anytime td'?(side==='no'||side==='under'||(l>0&&l!==.5)?'':'y'):mi?'o'+(mi[1]-.5):(side==='over'||side==='under')&&l>0?side[0]+l:'';if(!k)continue;const z=((g.p[s]=g.p[s]||{})[nk(n)]=g.p[s][nk(n)]||{});(z[k]=z[k]||{})[a]=od}}}return g}
export function addKalshi(games,markets){let c=0;const S={PASSYDS:'passing yards',RSHYDS:'rushing yards',RECYDS:'receiving yards',REC:'receptions',PASSTDS:'pass tds'};for(const m of markets){const e=(m.event_ticker||'').match(/^KXNFL([A-Z]+)-\d\d[A-Z]{3}\d\d([A-Z]+)$/),t=(m.yes_sub_title||'').match(/^(.+): (\d+)\+$/),v=Math.round(parseFloat(m.yes_ask_dollars)*100);if(!e||!S[e[1]]||!t||!(v>=3&&v<=97)||parseFloat(m.yes_ask_size_fp)<25)continue;const g=games.find(g=>{for(let i=2;i<=3;i++)if(KT[e[2].slice(0,i)]===g.a&&KT[e[2].slice(i)]===g.h)return 1});if(!g)continue;const s=S[e[1]],z=((g.p[s]=g.p[s]||{})[nk(t[1])]=g.p[s][nk(t[1])]||{}),k='o'+(t[2]-.5);(z[k]=z[k]||{}).Robinhood=v;c++}return c}
async function nflOdds(){const key=(process.env.PROPLINE_KEY||'').trim();if(!key)return;const old=read('nfl-odds.json',null);if(old&&Date.now()-new Date(old.at)<175*6e4)return console.log('NFL prices are under 3 hours old');const get=async p=>{const r=await fetch('https://api.prop-line.com/v1/sports/football_nfl/'+p,{headers:{'X-API-Key':key}});if(!r.ok)throw new Error('PropLine NFL answered '+r.status);return r.json()};const l=await get('events'),ev=(Array.isArray(l)?l:l.data||l.events||[]).filter(e=>new Date(e.commence_time)>now()&&new Date(e.commence_time)-now()<8*864e5),games=[];
  for(const e of ev){try{const r=await get(`events/${e.id}/odds?markets=${Object.keys(FM).join(',')}`);games.push(parseNfl({...e,...r}))}catch(x){console.log(x.message)}await new Promise(r=>setTimeout(r,250))}
  const mk=[];for(const s of['PASSYDS','RSHYDS','RECYDS','REC','PASSTDS']){try{let cur='';for(let k=0;k<6;k++){const r=await fetch(`https://api.elections.kalshi.com/trade-api/v2/markets?series_ticker=KXNFL${s}&status=open&limit=1000${cur?'&cursor='+encodeURIComponent(cur):''}`);if(!r.ok)break;const j=await r.json();mk.push(...(j.markets||[]));cur=j.cursor;if(!cur)break}}catch{}await new Promise(r=>setTimeout(r,700))}
  const c=addKalshi(games,mk);if(games.length)fs.writeFileSync(`${out}/nfl-odds.json`,JSON.stringify({at:now().toISOString(),games}));const n={};for(const g of games)for(const s in g.p)for(const p in g.p[s])for(const k in g.p[s][p])for(const a in g.p[s][p][k])n[a]=(n[a]||0)+1;console.log('NFL',games.length,'games',JSON.stringify(n),'Kalshi',c)}

if(process.argv[1]&&import.meta.url.endsWith('/bot.mjs')&&!process.env.BOT_TEST){for(const f of[gradeAll,robinhood,sportsbooks,saveBooks,savePlays,saveQ1,closing,nflOdds])try{await f()}catch(e){console.log(f.name,'failed:',e?.message||e);process.exitCode=1}
  if(JSON.stringify(store.plays)!==before){store.updated=now().toISOString();write('plays.json',store)}
  if(JSON.stringify(tk.rows)!==tkBefore){tk.updated=now().toISOString();fs.writeFileSync(`${out}/track.json`,JSON.stringify(tk).replace(/\},\{/g,'},\n{'))}
  // tell the watch loop to stop once nothing is left to save or grade
  try{const g=await E.board(etd(0)),h=+new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',hour:'numeric',hour12:false}).format(now())%24,open=store.plays.some(p=>p.legs.some(l=>['pending','live'].includes(l.st)));if(!open&&(h<9||!g.some(x=>x.st==='pre')))fs.writeFileSync('/tmp/nba-done','1')}catch{}}
