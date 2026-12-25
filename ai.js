/* Trợ lý AI cho AC Hunter. Dùng CFG, me, team, ACS, SET, stars, standings có sẵn trong index.html.
   Gemini miễn phí qua Firebase AI Logic; hết lượt thì chuyển sang key dự phòng lưu ở Realtime Database (aiKeys). */
(()=>{
const SITE_KEY='6LeXN1AuAAAAAFKHmhsnB2Ck14_w50xwLOUTnLx8'; // reCAPTCHA Enterprise, khoá công khai
const SDK='https://www.gstatic.com/firebasejs/13.5.1/firebase-';
const GEMINI=['gemini-3.5-flash-lite','gemini-3.1-flash-lite','gemini-3.8-flash'];
const TYPES={gemini:'Gemini',groq:'Groq',openrouter:'OpenRouter',openai:'OpenAI',anthropic:'Claude (Anthropic)',custom:'Khác (kiểu OpenAI)'};
const URLS={groq:'https://api.groq.com/openai/v1',openrouter:'https://openrouter.ai/api/v1',openai:'https://api.openai.com/v1'};

const $=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
document.head.append($('style',{textContent:`
#ab{position:fixed;right:18px;bottom:82px;width:54px;height:54px;padding:0;border-radius:50%;z-index:15;font-size:26px;background:var(--card);border:1px solid var(--line);box-shadow:0 6px 20px #0004}
#aw{position:fixed;right:18px;bottom:146px;width:min(390px,calc(100vw - 24px));height:min(520px,calc(100vh - 170px));z-index:16;display:flex;flex-direction:column;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 40px #0005}
#aw[hidden],#ab[hidden],#al[hidden],#ak[hidden],#af[hidden],#ak form[hidden],#ak button[hidden]{display:none}
#ah{display:flex;gap:6px;align-items:center;padding:8px 10px;border-bottom:1px solid var(--line)}#ah b{flex:1}
#al,#ak{flex:1;overflow:auto;padding:10px}
.am{margin-bottom:10px;padding:8px 10px;border-radius:10px;border:1px solid var(--line);overflow-wrap:anywhere;white-space:pre-wrap}
.am.u{margin-left:40px;background:color-mix(in srgb,var(--blue) 14%,transparent)}
.am small{display:block;color:var(--mut);font-size:11px;margin-top:4px}
.ap{display:block;margin-top:6px;white-space:normal}.ap .r{margin-left:6px}.ap small{margin-top:2px}
#af{display:flex;gap:6px;padding:8px}#ai{flex:1;min-width:0}
#ak .k{display:flex;gap:6px;align-items:center;margin-bottom:6px}#ak .k span{flex:1;min-width:0;overflow-wrap:anywhere}
#ak form{display:grid;gap:6px;margin-top:12px}#ak p{color:var(--mut);font-size:12px;white-space:pre-wrap;overflow-wrap:anywhere}#ak .hide{-webkit-text-security:disc}`}));

const btn=$('button',{id:'ab',type:'button',hidden:true,title:'Trợ lý AI'},'🤖');
const list=$('div',{id:'al'}),panel=$('div',{id:'ak',hidden:true});
const input=$('input',{id:'ai',maxLength:500,placeholder:'Vd: cho mình bài 2000 dp chưa ai làm',autocomplete:'off'}),send=$('button',{textContent:'Gửi'});
const form=$('form',{id:'af'},input,send);
const gear=$('button',{type:'button',title:'API key dự phòng'},'⚙️');
const win=$('div',{id:'aw',hidden:true},$('div',{id:'ah'},$('b',{textContent:'🤖 Trợ lý AI'}),gear),list,panel,form);
document.body.append(win,btn);

/* ---------- Chỉ chủ repo được thêm/xoá key (chặn thật nằm ở Rules của Firebase) ---------- */
const OWNER_GH='235507127'; // id GitHub của ntnam168-ops
let isOwner=false,fbAuth;
function onUser(u){
  isOwner=!!u?.providerData.some(p=>p.providerId==='github.com'&&p.uid===OWNER_GH);
  intro.hidden=note.hidden=keyList.hidden=addForm.hidden=!isOwner;loginBtn.hidden=isOwner;
  drawList();
}
async function ownerLogin(){
  // Firebase đã tải sẵn khi mở cài đặt, nên popup không bị trình duyệt chặn
  if(!fbAuth)return;
  const {U,auth}=fbAuth;
  try{const {user}=await U.signInWithPopup(auth,new U.GithubAuthProvider());
    if(!isOwner)alert('Tài khoản GitHub này không phải chủ web.');
    else console.log('Firebase UID của chủ web:',user.uid);
  }catch(e){console.error(e);alert('Chưa đăng nhập được: '+e.code)}
}

/* ---------- Firebase: app riêng tên "ai" để không đụng tới chat ---------- */
let fbP;
function firebase(){
  return fbP??=(async()=>{
    const [A,U,D,C,G]=await Promise.all(['app','auth','database','app-check','ai'].map(n=>import(SDK+n+'.js')));
    const app=A.initializeApp(window.FIREBASE,'ai');
    C.initializeAppCheck(app,{provider:new C.ReCaptchaEnterpriseProvider(SITE_KEY),isTokenAutoRefreshEnabled:true});
    const auth=U.getAuth(app);
    await auth.authStateReady(); // giữ phiên GitHub đã đăng nhập, không bị ẩn danh ghi đè
    if(!auth.currentUser)await U.signInAnonymously(auth);
    fbAuth={U,auth};U.onAuthStateChanged(auth,onUser);
    const db=D.getDatabase(app);
    return{D,db,G,ai:G.getAI(app,{backend:new G.GoogleAIBackend()})};
  })().catch(e=>{fbP=null;throw e});
}

/* ---------- Key dự phòng ---------- */
let keys=[],watching=false,keysReady;
function watchKeys(){
  if(watching)return keysReady;watching=true;
  return keysReady=(async()=>{
    const {D,db}=await firebase();
    await new Promise(done=>D.onValue(D.ref(db,'aiKeys'),s=>{
      const a=[];s.forEach(c=>{a.push({id:c.key,...c.val()})});
      keys=a.sort((x,y)=>x.order-y.order);if(!panel.hidden)drawList();done();
    },e=>{console.error(e);keyError='Không đọc được key: hãy kiểm tra Rules đã Publish chưa.';if(!panel.hidden)drawList();done()}));
  })().catch(e=>{watching=false;console.error(e)});
}
let keyError='';
const keyList=$('div'),note=$('p');
function drawList(){
  note.textContent=keyError;
  keyList.replaceChildren(...(keys.length?keys.map((k,i)=>$('div',{className:'k'},
    $('span',{textContent:`${i+1}. ${TYPES[k.type]||k.type} · ${k.model} · …${String(k.key).slice(-4)}`}),
    ...(isOwner?[$('button',{type:'button',textContent:'↑',title:'Ưu tiên hơn',disabled:!i,onclick:()=>swap(i,i-1)}),
    $('button',{type:'button',textContent:'✕',title:'Xoá',onclick:()=>confirm('Xoá key này của cả web?')&&removeKey(k.id)})]:[]))):[$('div',{textContent:'Chưa có key dự phòng nào.'})]));
}
async function removeKey(id){try{const {D,db}=await firebase();await D.remove(D.ref(db,'aiKeys/'+id))}catch{alert('Chưa xoá được.')}}
async function swap(i,j){
  try{const {D,db}=await firebase(),a=keys[i],b=keys[j];
    await D.update(D.ref(db,'aiKeys'),{[a.id+'/order']:b.order,[b.id+'/order']:a.order})}catch{alert('Chưa đổi được thứ tự.')}
}
const type=$('select',{},...Object.entries(TYPES).map(([v,t])=>$('option',{value:v,textContent:t})));
const model=$('input',{placeholder:'Tên model (bắt buộc)',required:true,autocomplete:'off'});
const url=$('input',{placeholder:'URL, vd https://.../v1',hidden:true,type:'url'});
// không dùng type=password vì trình duyệt sẽ tự điền mật khẩu đăng nhập vào đây
const secret=$('input',{placeholder:'API key',required:true,className:'hide',name:'ai-api-key',autocomplete:'off',spellcheck:false});
const DEFAULT={gemini:'gemini-3.5-flash-lite',anthropic:'claude-haiku-5-5'};
const status=$('p'),saveBtn=$('button',{textContent:'Kiểm tra và lưu'});
type.onchange=()=>{url.hidden=type.value!=='custom';url.required=!url.hidden;model.value=DEFAULT[type.value]||'';status.textContent=''};
type.onchange();
const addForm=$('form',{},type,model,url,secret,saveBtn,status);
addForm.onsubmit=async e=>{e.preventDefault();
  const k={type:type.value,model:model.value.trim(),url:type.value==='custom'?url.value.trim():'',key:secret.value.trim()};
  if(/^(sk-|AIza|AQ\.|gsk_)/.test(k.model)||k.model.length>80){status.textContent='Ô "Tên model" đang giống một API key. Key phải dán vào ô "API key".';return}
  saveBtn.disabled=true;status.textContent='Đang gọi thử…';
  let note='Key hợp lệ, đã lưu.';
  try{await callKey(k,'Reply with one word: ok',[{role:'user',content:'ok'}])}
  catch(err){
    // 429: key đúng nhưng đang hết lượt, vẫn lưu
    if(err.status!==429){console.warn(err);status.textContent='Key không dùng được, chưa lưu.\n'+reason(err);saveBtn.disabled=false;return}
    note='Đã lưu. Key đang bị giới hạn (429): hết lượt hoặc tài khoản chưa có tiền.';
  }
  try{const {D,db}=await firebase();
    await D.push(D.ref(db,'aiKeys'),{...k,order:Date.now()});
    secret.value='';status.textContent=note;
  }catch(err){console.error(err);status.textContent='Chưa lưu được key. Kiểm tra Rules trên Firebase.'}
  saveBtn.disabled=false;
};
function reason(err){
  const t=String(err.message);
  if(!err.status)return 'Không gọi được (mạng, URL sai, hoặc dịch vụ chặn gọi từ trình duyệt).';
  const hint={400:'Key hoặc tên model sai.',401:'Sai API key.',403:'Key không có quyền dùng.',404:'Không có model này.'}[err.status]||'';
  return (hint+' '+t.slice(0,200)).trim();
}
const loginBtn=$('button',{type:'button',textContent:'Chủ web đăng nhập GitHub',onclick:ownerLogin});
const intro=$('p',{textContent:'Gemini miễn phí của web luôn được dùng trước. Key dưới đây chỉ dùng khi nó hết lượt. Cả hai team dùng chung và ai vào web cũng đọc được, nên chỉ dán key miễn phí.'});
panel.append(intro,note,keyList,loginBtn,addForm);
intro.hidden=note.hidden=keyList.hidden=addForm.hidden=true;

/* ---------- Gọi AI, tự chuyển khi hết lượt ---------- */
// giây còn lại tới nửa đêm giờ Thái Bình Dương (lúc Google reset lượt trong ngày)
function toPacificMidnight(){
  const [h,m,s]=new Date().toLocaleTimeString('en-GB',{timeZone:'America/Los_Angeles',hourCycle:'h23'}).split(':').map(Number);
  return 86400-(h*3600+m*60+s);
}
function waitFor(err){
  const s=err.status||0,t=String(err.message);
  if(s===429||/\b429\b|RESOURCE_EXHAUSTED|quota|rate.?limit/i.test(t)){
    if(/per ?day|PerDay|daily|\bRPD\b/i.test(t))return toPacificMidnight()*1000;
    const m=t.match(/retry(?:Delay)?\D{0,12}?([\d.]+)\s*s/i);
    return Math.max(err.retry||(m?+m[1]:60),5)*1000;
  }
  if([400,401,403,404].includes(s)||/\b(401|403|404)\b|API key|not found/i.test(t))return 600000;
  return 20000;
}
async function http(u,headers,body){
  const r=await fetch(u,{method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
  if(r.ok)return r.json();
  const e=Error(r.status+' '+(await r.text()).slice(0,600));e.status=r.status;e.retry=+r.headers.get('retry-after')||0;throw e;
}
const toGemini=msgs=>msgs.map(m=>({role:m.role==='assistant'?'model':'user',parts:[{text:m.content}]}));
async function callKey(k,system,msgs){
  if(k.type==='gemini'){
    const d=await http(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(k.model)}:generateContent`,{'x-goog-api-key':k.key},{systemInstruction:{parts:[{text:system}]},contents:toGemini(msgs)});
    return d.candidates?.[0]?.content?.parts?.map(p=>p.text||'').join('');
  }
  if(k.type==='anthropic'){
    const d=await http('https://api.anthropic.com/v1/messages',{'x-api-key':k.key,'anthropic-version':'2023-06-01','anthropic-dangerous-direct-browser-access':'true'},{model:k.model,max_tokens:2000,system,messages:msgs});
    return d.content?.map(p=>p.text||'').join('');
  }
  const base=(URLS[k.type]||k.url).replace(/\/+$/,'');
  const d=await http(base+'/chat/completions',{authorization:'Bearer '+k.key},{model:k.model,messages:[{role:'system',content:system},...msgs]});
  return d.choices?.[0]?.message?.content;
}
async function callFree(name,system,msgs){
  const {G,ai}=await firebase();
  const m=G.getGenerativeModel(ai,{model:name,systemInstruction:system});
  return (await m.generateContent({contents:toGemini(msgs)})).response.text();
}
async function ask(system,msgs){
  await Promise.race([watchKeys(),new Promise(r=>setTimeout(r,8000))]);
  const all=[...GEMINI.map(n=>({id:n,name:n,run:()=>callFree(n,system,msgs)})),
    ...keys.map(k=>({id:k.id,name:`${TYPES[k.type]||k.type} · ${k.model}`,run:()=>callKey(k,system,msgs)}))];
  const cool=load('ai-cool',{}),errors=[];
  for(const p of all){
    if(cool[p.id]>Date.now())continue;
    try{
      const text=await p.run();if(!text)throw Error('trả lời rỗng');
      delete cool[p.id];save('ai-cool',cool);
      return{text};
    }catch(e){
      console.warn(p.name,e);errors.push(`${p.name}: ${String(e.message).slice(0,160)}`);
      cool[p.id]=Date.now()+waitFor(e);save('ai-cool',cool);
    }
  }
  if(errors.length)throw Error('Không AI nào trả lời được.'+(isOwner?'\n'+errors.join('\n'):' Thử lại sau một lúc nhé.'));
  const next=Math.ceil((Math.min(...all.map(p=>cool[p.id]))-Date.now())/1000);
  throw Error(`Tất cả AI đang nghỉ, thử lại sau khoảng ${next>3600?Math.ceil(next/3600)+' giờ':next+' giây'}.${isOwner?' Có thể thêm key ở ⚙️.':''}`);
}

/* ---------- Dữ liệu của web ---------- */
const allTags=()=>[...new Set(SET.flatMap(p=>p.tags).filter(g=>g[0]!=='*'))].sort();
function summary(){
  const now=Date.now()/1000,score=Object.fromEntries(standings().map(x=>[x.u.h,x.score]));
  return JSON.stringify({today:new Date().toLocaleDateString('sv',{timeZone:'Asia/Ho_Chi_Minh'}),me:team[me].h,team:CFG.name,members:team.map((u,i)=>{
    const a=ACS[i],tag={},rating={},s=stars(i);
    for(const p of a){if(p.r)rating[p.r]=(rating[p.r]||0)+1;for(const g of p.g)tag[g]=(tag[g]||0)+1}
    return{handle:u.h,cfRating:u.rating,score:score[u.h],stars:s.n,streak:s.run,totalAC:a.length,
      ac7days:a.filter(p=>p.t>now-7*86400).length,ac30days:a.filter(p=>p.t>now-30*86400).length,acByTag:tag,acByRating:rating,
      recent:[...a].sort((x,y)=>y.t-x.t).slice(0,8).map(p=>`${p.k} ${p.n} (${p.r}) ${new Date(p.t*1000).toISOString().slice(0,10)}`)};
  })});
}
function search(q){
  const tags=allTags(),want=(Array.isArray(q.tags)?q.tags:[]).filter(g=>tags.includes(g));
  const lo=+q.min||800,hi=+q.max||3500,count=Math.max(1,Math.min(10,+q.count||3));
  const has=ACS.map(a=>({k:new Set(a.map(p=>p.k)),n:new Set(a.map(p=>p.n+'|'+p.r))}));
  const done=(p,i)=>has[i].k.has(p.contestId+p.index)||has[i].n.has(p.name+'|'+p.rating);
  const found=SET.filter(p=>{
    if(p.rating<lo||p.rating>hi)return false;
    if(want.length&&!(q.any?want.some(g=>p.tags.includes(g)):want.every(g=>p.tags.includes(g))))return false;
    if(q.who==='me')return !done(p,me);
    if(q.who==='teammates')return !done(p,me)&&has.some((_,i)=>done(p,i));
    return !has.some((_,i)=>done(p,i));
  });
  const total=found.length,out=[];
  if(q.newest)out.push(...found.sort((a,b)=>b.contestId-a.contestId).slice(0,count));
  else while(out.length<count&&found.length)out.push(...found.splice(Math.floor(Math.random()*found.length),1));
  return{out,total};
}
const system=()=>`Bạn là trợ lý của web luyện ICPC "AC Hunter". Trả lời ngắn gọn bằng ngôn ngữ người dùng đang dùng, văn bản thường, không dùng markdown.
Khi người dùng muốn tìm hoặc được gợi ý bài, CHỈ trả về một khối JSON, không kèm chữ nào khác:
{"search":{"min":800,"max":3500,"tags":[],"any":false,"who":"team","count":3,"newest":false},"say":"một câu giới thiệu ngắn"}
- min, max: khoảng rating; nói "bài 2000" thì min=max=2000.
- tags: chỉ lấy trong danh sách: ${allTags().join(', ')}. any=true nếu chỉ cần một trong các tag.
- who: "team" = chưa ai trong team làm; "me" = riêng mình chưa làm; "teammates" = đồng đội làm rồi mà mình chưa.
- "say" không được nêu tên hay mã bài: web tự chọn và hiện bài.
Câu hỏi khác thì trả lời dựa trên dữ liệu dưới đây. Không bịa tên bài hay số liệu; không biết thì nói không biết. Bạn không đọc được đề bài.
DỮ LIỆU: ${summary()}`;

/* ---------- Giao diện chat ---------- */
let history=[],busy=false;
const bubble=(cls,...c)=>{const e=$('div',{className:'am '+cls},...c);list.append(e);list.scrollTop=list.scrollHeight;return e};
bubble('',`Hỏi mình về bài chưa làm, tag đang yếu, tiến độ của team…`);
const card=p=>$('div',{className:'ap'},
  $('a',{href:`https://codeforces.com/problemset/problem/${p.contestId}/${encodeURIComponent(p.index)}`,target:'_blank',rel:'noopener',textContent:`${p.contestId}${p.index} ${p.name}`}),
  $('span',{className:'r',textContent:p.rating,style:'--c:'+color(p.rating)}),
  $('small',{textContent:p.tags.filter(g=>g[0]!=='*').join(', ')}));
function parse(text){
  const m=text.match(/\{[\s\S]*\}/);if(!m)return null;
  try{const j=JSON.parse(m[0]);return j.search?j:null}catch{return null}
}
form.onsubmit=async e=>{
  e.preventDefault();const text=input.value.trim();if(!text||busy)return;
  if(!team.length||!SET.length){bubble('','Web đang tải dữ liệu Codeforces, đợi một chút rồi gửi lại nhé.');return}
  busy=send.disabled=true;input.value='';bubble('u',text);
  const wait=bubble('','Đang nghĩ…');
  try{
    const msgs=[...history.slice(-8),{role:'user',content:text}];
    const res=await ask(system(),msgs),j=parse(res.text);
    let reply=res.text;
    if(j){
      const {out,total}=search(j.search);
      wait.replaceChildren(out.length?`${j.say||'Đây nhé:'} (${total} bài phù hợp)`:'Không có bài nào khớp điều kiện này.',...out.map(card));
      // lưu đúng dạng JSON để lần sau AI vẫn trả JSON, kèm các bài đã hiện để hỏi tiếp được
      reply=JSON.stringify({search:j.search,say:j.say,shown:out.map(p=>`${p.contestId}${p.index} ${p.name} (${p.rating})`)});
    }else wait.replaceChildren(res.text.trim());
    history.push({role:'user',content:text},{role:'assistant',content:reply});
  }catch(err){console.error(err);wait.textContent=err.message;input.value=text}
  busy=send.disabled=false;list.scrollTop=list.scrollHeight;
};

const view=settings=>{panel.hidden=!settings;list.hidden=form.hidden=settings;if(settings){drawList();watchKeys()}};
gear.onclick=()=>view(panel.hidden);
btn.onclick=()=>{win.hidden=!win.hidden;if(!win.hidden){view(false);input.focus();watchKeys()}};
window.addEventListener('pointerdown',e=>{const p=e.composedPath();if(!p.includes(win)&&!p.includes(btn))win.hidden=true},true);
// hiện nút sau khi đăng nhập
const main=document.querySelector('main'),check=()=>{const ok=!main.hidden&&CFG&&me>=0;btn.hidden=!ok;if(!ok)win.hidden=true};
new MutationObserver(check).observe(main,{attributes:true,attributeFilter:['hidden']});check();
})();
