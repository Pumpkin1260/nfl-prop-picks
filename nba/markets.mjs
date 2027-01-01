// Lists what the free odds feed has for tonight's games, and any first-quarter player prices by sportsbook.
const key=(process.env.PROPLINE_KEY||'').trim(),P=async p=>{const r=await fetch('https://api.prop-line.com/v1/sports/basketball_nba/'+p,{headers:{'X-API-Key':key}});return[r.status,await r.json().catch(()=>null)]};
const [s,ev]=await P('events'),L=(Array.isArray(ev)?ev:ev?.data||ev?.events||[]).filter(e=>new Date(e.commence_time)>new Date()).sort((a,b)=>a.commence_time<b.commence_time?-1:1).slice(0,6);console.log('EVENTS',s,L.map(e=>e.id+' '+e.away_team+' @ '+e.home_team).join(' | '));
const all={};for(const e of L){const[,m]=await P(`events/${e.id}/markets`);for(const k of m||[])all[k.key]=(all[k.key]||0)+k.outcomes_count}
console.log('KEYS',Object.entries(all).map(([k,v])=>k+':'+v).join(' '));
const q=Object.keys(all).filter(k=>/q1|1q|quarter|qtr|period|first_q|1st/i.test(k));console.log('QUARTER KEYS',q.join(' ')||'none');
for(const e of L)for(let i=0;i<q.length;i+=8){const[st,o]=await P(`events/${e.id}/odds?markets=${q.slice(i,i+8).join(',')}`);for(const b of o?.bookmakers||[])for(const m of b.markets||[])console.log('ODDS',e.home_team,b.key,m.key,m.outcomes.length,m.outcomes.slice(0,60).map(x=>[x.description||'',x.name,x.point??'',x.price].join(',')).join('; '))}
