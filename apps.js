/* App price comparison, shared by index.html (NFL) and nba/index.html (NBA).
   Adds a FanDuel / DraftKings / Robinhood / BetMGM strip to each bet and marks the best price.
   It only reads the finished page, so a rebuild needs nothing but the <script src> tag. */
(()=>{
const APPS=['FanDuel','DraftKings','Robinhood','BetMGM'],NBA=/\/nba\//.test(location.pathname)||!!document.getElementById('parlay');
const css=document.createElement('style');css.textContent=`
.ap{--g:light-dark(#14743a,#5fdc92);margin:12px 0 4px;color:var(--ink);font-size:15px;line-height:1.4}
.pl>.ap,.lpc>.ap{margin:0;padding:12px 16px}
.ap .r4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
@media(max-width:560px){.ap .r4{grid-template-columns:repeat(2,minmax(0,1fr))}}
.ap .r4>button{all:unset;box-sizing:border-box;cursor:pointer;min-height:74px;padding:8px 10px;border:1px solid var(--rule);border-radius:10px;background:var(--card);display:flex;flex-direction:column;align-items:flex-start;color:var(--ink)}
.ap .r4>button:focus-visible{outline:3px solid var(--g);outline-offset:2px}
.ap .r4 b{font:700 22px/1.15 "Barlow Condensed",sans-serif}
.ap .r4 span,.ap .r4 em{font-size:13px;font-style:normal;color:var(--mut)}
.ap .r4 .best{border:2px solid var(--g)}.ap .r4 .best em{color:var(--g);font-weight:700}
.ap p{margin:8px 0 0!important;font-size:14px!important;color:var(--mut)!important;max-width:75ch}.ap p b{color:var(--ink)}
.ap form{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}
.ap form label{flex:1 0 100%;font-size:14px}
.ap input{width:110px;min-height:44px;font:600 16px Barlow,sans-serif;padding:6px 10px;border:1px solid var(--rule);border-radius:10px;background:var(--bg,var(--panel));color:var(--ink)}
.ap form button{min-height:44px;min-width:44px;padding:6px 14px;font:600 16px Barlow,sans-serif;border:1px solid var(--rule);border-radius:10px;background:var(--card);color:var(--ink);cursor:pointer}
.apsum{border:1px solid var(--rule);border-radius:14px;background:var(--card);color:var(--ink);padding:14px 16px;margin:0 0 18px}
.apsum h3{font:700 24px/1.1 "Barlow Condensed",sans-serif;margin:0 0 6px}.apsum p{margin:6px 0;max-width:75ch;font-size:15px}
.tops{margin:10px 0 0;padding:0;list-style:none;font-size:15px;max-width:460px}.tops li{display:grid;grid-template-columns:22px minmax(0,1fr) auto;gap:8px;padding:7px 0;border-top:1px solid var(--rule);align-items:baseline;color:var(--ink)}.tops li>b{font:700 19px/1 "Barlow Condensed",sans-serif;font-variant-numeric:tabular-nums}.tops i{font-style:normal;color:var(--mut)}.tops small{color:var(--mut);font-size:13px;margin-left:6px}.tops .me small{color:light-dark(#14743a,#5fdc92);font-weight:700}
.tline{font-size:14px;color:var(--ink);margin-top:4px}.tline summary{cursor:pointer;padding:8px 0;min-height:40px;font-weight:500;list-style-position:inside}
.apb{padding:14px 0;border-top:1px solid var(--rule)}.apb h4{margin:0;font:600 17px/1.3 Barlow,sans-serif}.apb small{color:var(--mut);font-size:14px}`;
document.head.append(css);
const dec=o=>o>0?1+o/100:1+100/-o,am=d=>{const v=d>=2?Math.round((d-1)*100):-Math.round(100/(d-1));return(v>0?'+':'−')+Math.abs(v)};
const num=s=>+String(s).replace('−','-').replace('+',''),h=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
let MEM={};try{MEM=JSON.parse(localStorage.getItem('app-prices')||'{}')}catch(e){}
for(const k in MEM)if(!(Date.now()-MEM[k].t<12*36e5))delete MEM[k];
const keep=()=>{try{localStorage.setItem('app-prices',JSON.stringify(MEM))}catch(e){}};
const ALLS=[];
/* every price for one bet, best first. mine: the four apps you have. oth: other New York sportsbooks */
const ranked=(mine,oth)=>[...Object.entries(mine).filter(x=>x[1]).map(([a,d])=>[a,d,1]),...Object.entries(oth||{}).filter(x=>x[1]).map(([a,d])=>[a,d,0])].sort((a,b)=>b[1]-a[1]||b[2]-a[2]);
const topList=R=>`<ol class="tops">${R.slice(0,5).map(([a,d,me],i)=>`<li class="${me?'me':''}"><i>${i+1}</i><span>${a}<small>${me?'you have this':'not yours'}</small></span><b>${a==='Robinhood'?'≈':''}${am(d)}</b></li>`).join('')}</ol>`;
const headline=R=>{if(!R.length)return'';const m=R.find(x=>x[2]),t=R[0];if(!m)return`None of your apps has this right now. Best in New York: <b>${t[0]} ${am(t[1])}</b> (not yours).`;if(m[1]>=t[1]-.0005)return`Your best: <b>${m[0]} ${am(m[1])}</b>${R.length>1?', the top price in New York':''}.`;return`Your best: <b>${m[0]} ${am(m[1])}</b>. Best in New York: <b>${t[0]} ${am(t[1])}</b> (not yours).`};
/* o: {key, kind:'straight'|'parlay', P:{app:{d,est,note}}, chance, same (same-game parlay), diff (apps list different lines)} */
function strip(o){
  const el=document.createElement('div');el.className='ap';el._o=o;ALLS.push(el);let open=null;
  const val=a=>{const m=MEM[o.key+'|'+a];return m?{d:m.d,mine:1}:o.P[a]&&o.P[a].d?o.P[a]:null};
  el._val=val;
  const draw=()=>{
    const v=APPS.map(a=>[a,val(a)]),have=v.filter(x=>x[1]),cmp=!o.diff&&have.length>1,mx=Math.max(...have.map(x=>x[1].d)),win=cmp?have.filter(x=>x[1].d>=mx-.0005).map(x=>x[0]):[];
    el._win=win;
    const miss=v.filter(x=>!x[1]).map(x=>x[0]),need=100/mx;let t='';
    if(o.diff)t='These apps list different lines, so their prices are not a fair match.';
    else if(win.length){
      const nx=have.filter(x=>!win.includes(x[0])).sort((a,b)=>b[1].d-a[1].d)[0],soft=have.some(x=>win.includes(x[0])&&x[1].est);
      t=`<b>${win.length>1?'Tie: '+win.join(' and '):win[0]+(soft?' looks best':' is best')}${miss.length?' so far':''}.</b>`+(nx?` A $10 win pays $${(10*(mx-1)).toFixed(2)} profit, against $${(10*(nx[1].d-1)).toFixed(2)} at ${nx[0]}.`:'');
    }else t=have.length?`Of your four apps, only ${have[0][0]} has a price right now.`:'No prices yet.';
    if(o.chance&&have.length&&!o.diff)t+=` Needs ${need.toFixed(0)}% to break even at the best price, and my estimate is ${Math.round(o.chance)}%.`+(o.chance<=need?' Still a skip on price.':'');
    if(o.kind==='parlay')t+=o.same?' These totals multiply the legs. Apps reprice same-game parlays, so type in each bet slip\'s real total before you choose.':' These totals multiply the legs, so check the total on the bet slip.';
    const RK=o.diff?[]:ranked(Object.fromEntries(have.map(([a,x])=>[a,x.d])),o.X);el.innerHTML=`<div class="r4">${v.map(([a,x])=>`<button type="button" data-a="${a}" class="${win.includes(a)?'best':''}" aria-label="${a}, ${x?am(x.d):'no price'}. Change price"><span>${a}</span><b>${x?(x.est?'≈':'')+am(x.d):'Add price'}</b><em>${win.includes(a)?(win.length>1?'Tied':'Best')+(x.mine||x.note?', ':''):''}${x?(x.mine?'you typed this':x.note||''):h((o.P[a]||{}).why||'not loaded')}</em></button>`).join('')}</div>`+
    (open?`<form><label for="apin">${open} price for this exact ${o.kind==='parlay'?'parlay':'bet'}${open==='Robinhood'?', in cents (like 62) or odds':''}</label>${`<button type="button" data-s aria-label="Switch plus or minus">${open==='Robinhood'?'¢':o.kind==='parlay'?'+':'−'}</button>`}<input id="apin" inputmode="numeric" autocomplete="off" placeholder="${open==='Robinhood'?'62':'115'}"><button>Save</button>${MEM[o.key+'|'+open]?'<button type="button" data-x>Remove mine</button>':''}</form>`:'')+(o.X&&Object.keys(o.X).length?`<p>${headline(RK)}</p>${topList(RK)}`:'')+`<p role="status">${t}</p>`;
    const f=el.querySelector('form');if(f){const sg=f.querySelector('[data-s]'),i=f.querySelector('input');
      sg.onclick=()=>{const c=open==='Robinhood'?['¢','−','+']:['−','+'];sg.textContent=c[(c.indexOf(sg.textContent)+1)%c.length];i.focus()};
      const x=f.querySelector('[data-x]');if(x)x.onclick=()=>{delete MEM[o.key+'|'+open];keep();open=null;draw();sum()};
      f.onsubmit=e=>{e.preventDefault();const raw=i.value.trim(),n=Math.abs(num(raw)),s=/^[+]/.test(raw)?'+':/^[−-]/.test(raw)?'−':sg.textContent;let d=0;if(s==='¢'){if(n>0&&n<100)d=100/n}else if(n>=100)d=dec(s==='+'?n:-n);
        if(!d){el.querySelector('p').textContent=s==='¢'?'Enter cents from 1 to 99.':'Odds need to be 100 or higher, like −115 or +180.';return}
        MEM[o.key+'|'+open]={d,t:Date.now()};keep();open=null;draw();sum()};}
    el.querySelectorAll('.r4>button').forEach(b=>b.onclick=()=>{open=open===b.dataset.a?null:b.dataset.a;draw();const i=el.querySelector('input');i&&i.focus()});
  };el._draw=draw;draw();return el}
/* what each app is winning right now */
function sum(){document.querySelectorAll('.apsum .tl').forEach(box=>{
  const live=ALLS.filter(e=>e.isConnected&&!e.closest('.gone')),seen=new Set(),L=live.filter(e=>!seen.has(e._o.key)&&seen.add(e._o.key));
  const line=(k,n)=>{const c=L.filter(e=>e._o.kind===k&&e._win.length);if(!c.length)return`<p><b>${n}:</b> no bet has two prices to compare yet.</p>`;
    const w=APPS.map(a=>[a,c.filter(e=>e._win.includes(a)).length,c.filter(e=>e._val(a)).length]).filter(x=>x[2]).sort((a,b)=>b[1]/b[2]-a[1]/a[2]);
    return`<p><b>${n}:</b> ${w.map(x=>`${x[0]} best on ${x[1]} of ${x[2]}`).join(', ')}.</p>`};
  box.innerHTML=line('straight','Straight bets')+line('parlay','Parlays, legs multiplied')})}
const sumBox=()=>{const d=document.createElement('div');d.className='apsum';d.innerHTML=`<h3>Which app to use</h3><div class="tl"></div><p>Tap any app to type in the price you see there, and the best one updates. Below them is the top price at every New York sportsbook I can see, including ones you don't have. Green is the best price found. Prices move, so open that app and confirm before you bet. Ties count for both apps.</p><p>Robinhood's fee of about 2¢ a contract costs more on long shots: it is 20% of a 10¢ contract, but about 3% of a 60¢ one. ≈ marks an estimate.</p>`;return d};
const multAll=L=>{const o={};if(L.length)for(const a in L[0])if(L.every(l=>l[a]))o[a]=L.reduce((x,l)=>x*l[a],1);return o};
const mult=(legs,a)=>legs.length&&legs.every(l=>l[a])?legs.reduce((x,l)=>x*l[a],1):0;

/* ---------- NFL: read the prices already printed on each card ---------- */
function find(txt){const P={};for(const a of['FanDuel','DraftKings']){const m=txt.match(new RegExp(a+' ([+−-]\\d{3,})'));if(m)P[a]=dec(num(m[1]))}const r=txt.match(/Robinhood should be near (\d+)¢/);if(r)P.Robinhood=100/r[1];return P}
const pack=P=>{const o={BetMGM:{why:'type it in'}};for(const a in P)if(P[a])o[a]={d:P[a],est:a==='Robinhood',note:a==='Robinhood'?'with fee':''};return o};
const pct=el=>{const m=(el.querySelector('.vd')||el).textContent.match(/(\d+)% chance/);return m?+m[1]:0};
let NO=null;const nk=s=>s.normalize('NFD').replace(/[^a-z]/gi,'').toLowerCase().replace(/(jr|sr|ii|iii)$/,'');
const ST=s=>{s=s.toLowerCase().trim();return{catches:'receptions',catch:'receptions',reception:'receptions','passing tds':'pass tds','passing touchdowns':'pass tds','pass td':'pass tds',carries:'rush attempts','rushing attempts':'rush attempts','passing attempts':'pass attempts',interception:'interceptions'}[s]||s};
/* "Malik Nabers 4+ catches" or "X over 58.5 rushing yards" -> [player, stat, key] */
function bet(t){t=t.replace(/^\d+\. /,'').replace(/\s+/g,' ').trim();let m;if(m=t.match(/^(.+?) (\d+)\+ (.+)$/))return[m[1],ST(m[3]),'o'+(m[2]-.5)];if(m=t.match(/^(.+?) (over|under) ([\d.]+) (.+)$/i))return[m[1],ST(m[4]),m[2][0].toLowerCase()+m[3]];if(m=t.match(/^(.+?) (?:anytime (?:TD|touchdown).*|to score a (?:TD|touchdown).*)$/i))return[m[1],'anytime td','y'];if(m=t.match(/^(.+?) to throw an interception$/i))return[m[1],'interceptions','o0.5'];if(m=t.match(/^(.+?) no interception$/i))return[m[1],'interceptions','u0.5'];return null}
function look(t,ctx){const b=bet(t);if(!NO||!b||Date.now()-new Date(NO.at)>6*36e5)return null;const g=NO.games.find(g=>new Date(g.t)>new Date()&&ctx.includes(g.a+' at '+g.h));if(!g)return null;const z=((g.p[b[1]]||{})[nk(b[0])]||{})[b[2]];if(!z)return null;const o={m:{},x:{}};for(const a in z)(APPS.includes(a)?o.m:o.x)[a]=a==='Robinhood'?100/(z[a]+2):dec(z[a]);return o}
const noAt=()=>new Date(NO.at).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
/* swap in fresher prices once nfl-odds.json has loaded */
function live(el){const o=el._o;if(!o.legs)return;const L=o.legs.map(l=>look(l[0],l[1]));if(!L.length||L.some(l=>!l))return;const M=multAll(L.map(l=>l.m)),X=multAll(L.map(l=>l.x));if(!Object.keys(M).length&&!Object.keys(X).length)return;o.X=X;o.diff=0;const n={};for(const a of APPS)n[a]=M[a]?{d:M[a],est:a==='Robinhood',note:noAt()}:o.legs.length===1?{why:'not offered'}:{why:`${L.filter(l=>l.m[a]).length} of ${L.length} legs offered`};o.P=n;el._draw()}
/* price list under each leg of a parlay */
function legLine(node,t,ctx){const q=look(t,ctx);if(!q||node.querySelector('.tline'))return;const R=ranked(q.m,q.x);if(!R.length)return;const d=document.createElement('details');d.className='tline';d.style.gridColumn='1/-1';d.innerHTML=`<summary>${headline(R)}</summary>${topList(R)}`;node.append(d)}
function nfl(){
  for(const c of document.querySelectorAll('#hub-top5 .td,#hub-straight .sl,#hub-td .td')){if(c.querySelector('.ap'))continue;const t=c.querySelector('.pk,.h b');if(!t)continue;const P=find([...c.querySelectorAll('small,p,.vd')].map(x=>x.textContent).join(' ; '));const td=c.closest('#hub-td');
    const bt=t.textContent.trim().replace(/^\d+\. /,'')+(td&&!/TD|touchdown/i.test(t.textContent)?' anytime TD':''),q=look(bt,c.textContent);if(!Object.keys(P).length&&!q)continue;c.append(strip({legs:[[bt,c.textContent]],key:t.textContent.replace(/^\d+\. /,'').trim()+(td?' TD':''),kind:'straight',P:pack(P),chance:pct(c)}))}
  for(const c of document.querySelectorAll('#hub-props .pc')){if(c.querySelector('.ap'))continue;const bk=c.querySelector('.bk');if(!bk)continue;const P={},ln={};let est={};
    for(const s of bk.children){const a=s.querySelector('b').textContent,x=s.textContent.slice(a.length),m=x.match(/([+−-]\d{3,})\s*$/);if(!m)continue;P[a]=dec(num(m[1]));ln[a]=(x.match(/(?:Over|Under) ([\d.]+)/)||[])[1]||'';est[a]=x.includes('≈')}
    const o=pack(P);for(const a in ln){o[a].note=ln[a]?'line '+ln[a]:'';o[a].est=est[a]}const u=new Set(Object.values(ln));o.Robinhood={why:'type it in'};
    bk.style.display='none';bk.after(strip({legs:[[c.querySelector('h3').firstChild.textContent.trim(),c.textContent]],key:c.querySelector('h3').firstChild.textContent.trim(),kind:'straight',P:o,chance:u.size>1?0:pct(c),diff:u.size>1}))}
  for(const c of document.querySelectorAll('#hub-safeparlays .pl,#hub-parlays .pl,#hub-ladder .lpc')){if(c.querySelector('.ap'))continue;
    const legs=[...c.querySelectorAll('.lg,.lpl')].map(l=>{const P=find([...l.querySelectorAll('small')].map(x=>x.textContent).join(' ; ')),r=l.querySelector('.r')||l.querySelector(':scope>span'),m=r&&r.textContent.match(/^\s*([+−-]\d{3,})/),a=l.matches('.lpl')?'FanDuel':r&&(r.querySelector('em')||{}).textContent;if(m&&APPS.includes(a))P[a]=dec(num(m[1]));return P});
    if(!legs.length)continue;const T={};for(const a of APPS){const d=mult(legs,a);if(d)T[a]=d}const o=pack(T);
    for(const a of APPS)if(!T[a]){const n=legs.filter(l=>l[a]).length;o[a]={why:n?`${n} of ${legs.length} legs priced`:'type it in'}}
    const nm=[...c.querySelectorAll('.lg b,.lpl div')].map(x=>x.firstChild.textContent.trim()).join(' + '),gm=new Set([...c.querySelectorAll('.lg small,.lpl small:first-of-type')].map(x=>x.textContent.split(' · ')[0]));
    const lt=[...c.querySelectorAll('.lg,.lpl')].map(l=>[l,(l.querySelector('b,div')||l).firstChild.textContent.trim(),l.textContent]);
    const s=strip({legs:lt.map(l=>[l[1],l[2]]),key:nm,kind:'parlay',P:o,chance:pct(c),same:gm.size<legs.length}),hd=c.querySelector('.ph,.lph');(c.querySelector('.vd')||hd).after(s)}
  for(const id of['hub-top5','hub-straight','hub-props','hub-safeparlays','hub-parlays','hub-ladder']){const m=document.getElementById(id);if(!m||m.querySelector('.apsum'))continue;const s=m.querySelector('section.band:not(.hero) .in');if(s&&m.querySelector('.ap')){const b=sumBox();s.id?s.before(b):s.prepend(b)}}
  if(NO){for(const e of ALLS)if(e.isConnected&&e._no!==NO.at){e._no=NO.at;live(e)}for(const l of document.querySelectorAll('#hub-safeparlays .lg,#hub-parlays .lg,#hub-ladder .lpl')){const b=l.querySelector('b,div');b&&b.firstChild&&legLine(l,b.firstChild.textContent.trim(),l.textContent)}}
  sum()}

/* ---------- NBA: DraftKings is live on the page, Robinhood comes from the saved Kalshi prices ---------- */
let RH=null;
const rhc=(n,s,k)=>{if(!RH||RH.date!==D.date||Date.now()-new Date(RH.at)>3*36e5)return 0;const p=RH.k[s]&&RH.k[s][nk(n)];return p&&p[k]?p[k]+2:0};
const rhAt=()=>new Date(RH.at).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
/* prices() and D.books come from nba/engine.js: DraftKings live, the others saved by nba/bot.mjs */
const legP=x=>{const o=D.lines||D.books?prices(D,x.p,x.s,x.n):{};if(!o.Robinhood){const c=rhc(x.p.n,x.s,x.n);if(c)o.Robinhood=100/c}return o};
const othP=x=>typeof others==='function'?others(D,x.p,x.s,x.n):{};
/* price list under legs, spots, saved plays and the line checker */
// 1st quarter lines: only DraftKings is in the feed, so the other apps are typed in
function decoQ(){for(const e of document.querySelectorAll('[data-q1]:not([data-done])')){e.dataset.done=1;const[id,s,n,c]=e.dataset.q1.split('|'),p=D.players.find(p=>p.id===id);if(!p)continue;const d=e.closest('details'),go=()=>{if(e.firstChild)return;const x={p,s,n:+n},P=nbaP({DraftKings:legP(x).DraftKings});for(const a of APPS)if(a!=='DraftKings'&&P[a]&&P[a].why)P[a].why='type it in';e.append(strip({key:D.date+id+s+n,kind:'straight',P,X:{},chance:+c}))};if(d&&!d.open)d.addEventListener('toggle',go,{once:true});else go()}}
function deco(){if(typeof D==='undefined'||!D)return;decoQ();for(const e of document.querySelectorAll('[data-odds]:not([data-done])')){e.dataset.done=1;const[id,s,n]=e.dataset.odds.split('|'),p=D.players.find(p=>p.id===id);if(!p)continue;const x={p,s,n:+n},R=ranked(legP(x),othP(x));if(!R.length)continue;e.innerHTML=`<details class="tline"><summary>${headline(R)}</summary>${topList(R)}</details>`}}
const at4=a=>new Date(D.books[a].at).toLocaleTimeString('en-US',{timeZone:'America/New_York',hour:'numeric',minute:'2-digit'});
const nbaP=P=>{const o={};for(const a of APPS){const b=(D.books||{})[a],on=a==='DraftKings'?D.lines:b;o[a]=P[a]?{d:P[a],est:a==='Robinhood',note:a==='DraftKings'?'live feed':(b?at4(a):rhAt())+(a==='Robinhood'?' with fee':'')}:{why:a==='DraftKings'&&!D.lines?'not posted yet':on?'line not offered':'type it in'}}return o};
const nm=x=>`${x.p.n} ${x.n}+ ${STATS[x.s].n.toLowerCase()}`;
function nba(){if(typeof D==='undefined'||!D)return;const S0=document.getElementById('parlay');if(S0.querySelector('.ap,.apsum'))return;
  const b=parlay(D),card=S0.dataset.live&&S0.querySelector('.pl');
  if(b&&card){const L=b.legs.map(legP),T={FanDuel:mult(L,'FanDuel'),BetMGM:mult(L,'BetMGM'),DraftKings:mult(L,'DraftKings'),Robinhood:mult(L,'Robinhood')};const o=nbaP(T),n=L.filter(l=>l.Robinhood).length;if(!T.Robinhood&&n)o.Robinhood.why=`${n} of ${L.length} legs priced`;
    (card.querySelector('.vd')||card.firstElementChild).after(strip({key:D.date+b.legs.map(nm).join(' + '),kind:'parlay',same:b.same,P:o,X:multAll(b.legs.map(othP)),chance:b.q*100}))}
  const box=document.createElement('div');box.className='box';const L=straightList(D,8);
  box.innerHTML='<h2>Most reliable straight bets</h2><p class="mu">The most reliable props: a 77% chance or better, 8+ hits in the last 10, and at least 4 of my 5 checks. Ranked by value at the best price I can find in any app.</p>'+(L.length?'':'<p>No straight bets pass my checks right now.</p>');
  for(const x of L){const d=document.createElement('div');d.className='apb';d.innerHTML=`<h4>${h(nm(x))}</h4><small>${x.p.t} vs ${oppOf(D,x.p.t)}. <b style="color:var(--ink)">Backed by ${x.back} of 5:</b> ${x.why.filter(k=>k[1]).map(k=>h(k[0])).join(', ')}.${x.app?` ${x.ev>=1?'<b style="color:light-dark(#14743a,#5fdc92)">Bet</b>':'<b>Skip</b>'} at ${am(dec(x.od))} on ${x.app}.`:''}</small>`;d.append(strip({key:D.date+nm(x),kind:'straight',P:nbaP(legP(x)),X:othP(x),chance:x.q*100}));box.append(d)}
  const sb=sumBox();const lastBox=[...S0.children].pop();if(lastBox)lastBox.after(sb);else S0.append(sb);sb.after(box);sum()}

if(NBA){const el=document.getElementById('parlay');const go=()=>{try{nba()}catch(e){console.error(e)}};new MutationObserver(go).observe(el,{childList:true});go();new MutationObserver(deco).observe(document.querySelector('main'),{childList:true,subtree:true});deco();
  fetch('robinhood.json').then(r=>r.json()).then(j=>{j.k={};for(const s in j.p){j.k[s]={};for(const n in j.p[s])j.k[s][nk(n)]=j.p[s][n]}RH=j;drawParlay()}).catch(()=>{});
}else{nfl();fetch('https://raw.githubusercontent.com/Pumpkin1260/nfl-prop-picks/nba-data/nfl-odds.json?t='+Math.floor(Date.now()/3e5)).then(r=>r.ok?r.json():Promise.reject()).then(j=>{NO=j;nfl()}).catch(()=>{});const m=document.getElementById('hub-props-lst');let q=0;m&&new MutationObserver(()=>{if(!q){q=1;requestAnimationFrame(()=>{q=0;nfl()})}}).observe(m,{childList:true})}
})();
