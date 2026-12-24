// Lưu các ngày làm đủ 3 nhiệm vụ của mọi team vào data/history.js (dùng đúng hàm của index.html)
import fs from 'node:fs';
const read=f=>fs.readFileSync(f,'utf8'),load=f=>{const window={};new Function('window',read(f))(window);return window};
const {teams}=load('config/members.js').CONFIG,old=load('data/history.js').HISTORY,html=read('index.html');
const line=a=>html.split('\n').find(l=>l.startsWith(a));
const code=html.slice(html.indexOf('const dayOf='),html.indexOf('const badge='));
const make=new Function('team','ACS','CFG',[line('const R='),line('const base='),code,'return {solve,today,dayOf,iso,dedupe}'].join('\n'));
const days={...old.days};
let ok=0;

async function acsOf(h){
  await new Promise(r=>setTimeout(r,2500));
  const d=await (await fetch('https://codeforces.com/api/user.status?handle='+encodeURIComponent(h))).json();
  if(d.status!=='OK')throw Error(d.comment);
  const ac=new Map();
  for(const s of d.result){const p=s.problem;if(s.verdict!=='OK'||!p.contestId||p.contestId>=1e5)continue;
    const k=p.contestId+p.index;ac.set(k,{k,c:p.contestId,n:p.name,r:p.rating||0,g:p.tags.filter(g=>g[0]!=='*'),t:Math.min(s.creationTimeSeconds,ac.get(k)?.t??Infinity)})}
  return [...ac.values()];
}

// một team lỗi (sai handle, Codeforces lỗi) không làm hỏng các team còn lại
for(const CFG of teams){
  try{
    const team=CFG.members.map(m=>({h:m.handle})),ACS=[];
    for(const {h} of team)ACS.push(await acsOf(h));
    const {solve,today,dayOf,iso,dedupe}=make(team,ACS,CFG);
    dedupe(ACS);
    team.forEach(({h},i)=>{const key=h.toLowerCase(),set=new Set(days[key]);
      for(let d=dayOf(Date.parse(CFG.start+'T00:00:00+07:00')/1000);d<=today();d++)if(solve(i,d).every(q=>q.done))set.add(iso(d));
      days[key]=[...set].sort()});
    ok++;
  }catch(e){console.log('::warning::'+CFG.name+': '+e.message)}
}
if(teams.length&&!ok)throw Error('Không lưu được team nào');
fs.writeFileSync('data/history.js','window.HISTORY='+JSON.stringify({days})+';\n');
console.log(days);
