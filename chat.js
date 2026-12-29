/* Chat nổi cho AC Hunter. Dùng CFG, me, team, SET có sẵn trong index.html.
   Đặt FIREBASE=null để chạy thử, khi đó tin chỉ đồng bộ giữa các tab trên cùng một máy */
(()=>{
const FIREBASE={
  apiKey:'AIzaSyDeZRhQIXkPpNNz11mZARNYdnPqQBZQIps',
  authDomain:'chat-f29c5.firebaseapp.com',
  databaseURL:'https://chat-f29c5-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId:'chat-f29c5',
  appId:'1:576145283738:web:9bbcf6b7e2f8c27dd45d23'
};
window.FIREBASE=FIREBASE; // ai.js dùng chung cấu hình
const $=(t,p={},...c)=>{const e=Object.assign(document.createElement(t),p);e.append(...c);return e};
const css=$('style',{textContent:`
#cb{position:fixed;right:18px;bottom:18px;width:54px;height:54px;border-radius:50%;z-index:15;font-size:24px;background:var(--card);border:1px solid var(--line);box-shadow:0 6px 20px #0004;cursor:pointer}
#cb b{position:absolute;top:-4px;right:-4px;background:#e5484d;color:#fff;border-radius:10px;font-size:12px;padding:1px 6px}
#cw{position:fixed;right:18px;bottom:146px;width:min(350px,calc(100vw - 24px));height:min(480px,calc(100vh - 170px));z-index:15;display:flex;flex-direction:column;background:var(--card);color:var(--fg);border:1px solid var(--line);border-radius:12px;box-shadow:0 12px 40px #0005}
#cw[hidden],#cb[hidden],#cs[hidden]{display:none}
#ct{display:flex;gap:6px;padding:8px;border-bottom:1px solid var(--line)}#ct button{flex:1}#ct .on{background:var(--fg);color:var(--card)}
#cl{flex:1;overflow:auto;padding:10px}
.cm{display:flex;gap:8px;margin-bottom:8px;padding:4px;border-radius:8px}.cm img,.cm i{width:28px;height:28px;border-radius:50%;background:var(--line);flex:none;object-fit:cover;display:grid;place-items:center;font-style:normal;font-size:12px}
.cm div{min-width:0;overflow-wrap:anywhere;white-space:pre-wrap}.cm small{color:var(--mut);margin-left:6px}.cm.hit{background:#f5b30033}.cm a,.at{color:var(--blue)}.at{font-weight:700}
#cs{display:flex;flex-wrap:wrap;gap:4px;padding:6px 8px 0}
#cf{display:flex;gap:6px;padding:8px}#ci{flex:1;min-width:0}`});
document.head.append(css);

const btn=$('button',{id:'cb',type:'button',hidden:true,title:'Chat'}),win=$('div',{id:'cw',hidden:true}),tabs=$('div',{id:'ct'}),list=$('div',{id:'cl'}),sug=$('div',{id:'cs',hidden:true}),input=$('input',{id:'ci',maxLength:500,placeholder:'Nhắn tin, @ để gọi tên, 620E để gửi bài',autocomplete:'off'}),form=$('form',{id:'cf'},input,$('button',{textContent:'Gửi'}));
win.append(tabs,list,sug,form);document.body.append(win,btn);

let room='team',handle='',data={team:[],all:[]},read={},stop=[],store,started=false;
const everyone=()=>window.CONFIG.teams.flatMap(t=>t.members).map(m=>m.handle);
const names=()=>room==='team'?CFG.members.map(m=>m.handle):everyone();
const path=r=>r==='all'?'all':'team-'+CFG.name.replace(/[.#$\[\]\/]/g,'_');
const hit=m=>m.text.toLowerCase().split(/\s+/).some(w=>{w=w.replace(/[^\w@-]+$/,'');return w==='@'+handle.toLowerCase()||w==='@all'});
const key=r=>'chat-read:'+handle+':'+path(r);

async function backend(){
  if(!FIREBASE){
    const k=r=>'chat-demo:'+path(r),get=r=>load(k(r),[]),subs={};
    addEventListener('storage',()=>Object.entries(subs).forEach(([r,f])=>f(get(r))));
    return{listen:(r,f)=>{subs[r]=f;f(get(r));return()=>delete subs[r]},send:async(r,m)=>{save(k(r),[...get(r),{...m,ts:Date.now()}].slice(-50));subs[r]?.(get(r))}};
  }
  const u='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const [A,U,D]=await Promise.all(['app','auth','database'].map(n=>import(u+n+'.js')));
  const app=A.initializeApp(FIREBASE),{user}=await U.signInAnonymously(U.getAuth(app)),db=D.getDatabase(app),ref=r=>D.ref(db,'chat/'+path(r));
  return{listen:(r,f)=>D.onValue(D.query(ref(r),D.limitToLast(50)),s=>{const a=[];s.forEach(c=>{a.push(c.val())});f(a)}),send:(r,m)=>D.push(ref(r),{...m,uid:user.uid,ts:D.serverTimestamp()})};
}

function rich(text){
  return text.split(/(@[\w-]+|\b\d{1,4}[A-Za-z]\d?\b)/).map((s,i)=>{
    if(!(i%2))return s;
    if(s[0]==='@')return $('span',{className:'at',textContent:s});
    const [,c,x]=s.toUpperCase().match(/^(\d+)(.+)$/),p=SET.find(p=>p.contestId==c&&p.index===x);
    return p?$('a',{href:`https://codeforces.com/problemset/problem/${c}/${x}`,target:'_blank',rel:'noopener',textContent:`${c}${x} ${p.name}`}):s;
  });
}
function draw(){
  const open=!win.hidden;
  if(open&&!document.hidden){const last=data[room].at(-1);if(last){read[room]=Math.max(read[room],last.ts);save(key(room),read[room])}}
  const un=r=>(data[r]||[]).filter(m=>m.ts>read[r]&&m.name!==handle);
  const all=Object.keys(data).flatMap(un),at=all.some(hit);
  const count=a=>a.length?` (${a.some(hit)?'@ ':''}${a.length})`:'';
  btn.replaceChildren('💬',...(all.length?[$('b',{textContent:(at?'@ ':'')+all.length})]:[]));
  const tab=(t,r)=>$('button',{type:'button',className:room===r?'on':'',textContent:t+count(un(r)),onclick:()=>{room=r;sug.hidden=true;draw()}});
  tabs.replaceChildren(tab('Team','team'),tab('Chung','all'));
  list.replaceChildren(...data[room].map(m=>$('div',{className:'cm'+(hit(m)?' hit':'')},avSrc(m.name)?$('img',{src:avSrc(m.name),alt:''}):$('i',{textContent:m.name.charAt(0).toUpperCase()}),$('div',{},$('b',{textContent:m.name}),$('small',{textContent:new Date(m.ts).toLocaleTimeString('vi',{hour:'2-digit',minute:'2-digit'})}),$('br'),...rich(m.text)))));
  list.scrollTop=list.scrollHeight;
}

function suggest(){
  const q=input.value.slice(0,input.selectionStart).match(/(^|\s)@([\w-]*)$/);
  const found=q?[...names(),'all'].filter(n=>n!==handle&&n.toLowerCase().startsWith(q[2].toLowerCase())).slice(0,6):[];
  sug.hidden=!found.length;
  sug.replaceChildren(...found.map(n=>$('button',{type:'button',textContent:'@'+n,onclick:()=>{
    const end=input.selectionStart,head=input.value.slice(0,end-q[2].length-1)+'@'+n+' ';
    input.value=head+input.value.slice(end);input.focus();input.setSelectionRange(head.length,head.length);sug.hidden=true}})));
}
input.oninput=suggest;
input.onkeydown=e=>{if(e.key==='Tab'&&!sug.hidden){e.preventDefault();sug.firstChild.click()}if(e.key==='Escape')sug.hidden=true};

form.onsubmit=async e=>{e.preventDefault();const text=input.value.trim();if(!text||!store)return;input.value='';sug.hidden=true;
  try{await store.send(room,{name:handle,img:'',text})}catch{input.value=text;alert('Chưa gửi được tin, thử lại nhé.')}};
btn.onclick=()=>{win.hidden=!win.hidden;if(!win.hidden){window.Notification&&Notification.permission==='default'&&Notification.requestPermission();input.focus()}draw()};
window.addEventListener('pointerdown',e=>{const p=e.composedPath();if(!win.hidden&&!p.includes(win)&&!p.includes(btn)){win.hidden=true;draw()}},true);
document.addEventListener('visibilitychange',()=>started&&draw());

async function start(){
  started=true;handle=CFG.members[me].handle;
  const rooms=['team','all'];
  for(const r of rooms){data[r]=[];read[r]=load(key(r),Date.now());save(key(r),read[r])}
  try{store=await backend()}catch(err){console.error(err);list.textContent='Không kết nối được chat. Kiểm tra cấu hình Firebase.';btn.textContent='💬';return}
  for(const r of rooms){let first=true,seen=0;stop.push(store.listen(r,a=>{
    const fresh=a.filter(m=>m.ts>seen&&m.name!==handle&&hit(m));
    if(!first&&document.hidden&&window.Notification?.permission==='granted')fresh.forEach(m=>new Notification(m.name+' gọi bạn',{body:m.text}));
    first=false;seen=Math.max(seen,...a.map(m=>m.ts));data[r]=a;draw()}))}
  draw();
}
// hiện nút chat sau khi đăng nhập
const main=document.querySelector('main'),check=()=>{const ok=!main.hidden&&CFG&&me>=0;btn.hidden=!ok;if(!ok)win.hidden=true;else if(!started)start()};
new MutationObserver(check).observe(main,{attributes:true,attributeFilter:['hidden']});check();
})();

// Ảnh đại diện: lưu tại avatars/<handle> trên Firebase, mỗi người chỉ đổi được ảnh của tài khoản đang đăng nhập
(()=>{
const el=id=>document.getElementById(id),main=document.querySelector('main'),say=t=>el('avMsg').textContent=t;
let fb;
const connect=()=>fb??=(async()=>{
  const u='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
  const [A,U,D]=await Promise.all(['app','auth','database'].map(n=>import(u+n+'.js')));
  const app=A.initializeApp(window.FIREBASE,'avatar');
  await U.signInAnonymously(U.getAuth(app));
  return {D,db:D.getDatabase(app)};
})().catch(e=>{fb=undefined;throw e});

// cắt vuông ở giữa, thu về 256×256 để nhẹ
async function shrink(file){
  const img=await createImageBitmap(file),n=Math.min(img.width,img.height),c=document.createElement('canvas'),x=c.getContext('2d');
  c.width=c.height=256;x.fillStyle='#fff';x.fillRect(0,0,256,256);
  x.drawImage(img,(img.width-n)/2,(img.height-n)/2,n,n,0,0,256,256);
  return c.toDataURL('image/jpeg',.85);
}
async function write(value){
  say('Đang lưu…');
  try{
    const {D,db}=await connect();
    await D.set(D.ref(db,'avatars/'+avKey(CFG.members[me].handle)),value);
    say(value?'Đã đổi ảnh.':'Đã xoá ảnh.');
  }catch(e){console.error(e);say(/permission/i.test(e.message)?'Firebase chưa cho phép ghi vào avatars (cần sửa Rules).':'Chưa lưu được, thử lại nhé.')}
}
el('avUp').onclick=()=>el('avFile').click();
el('avDel').onclick=()=>write(null);
el('avFile').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  let url;
  try{url=await shrink(file)}catch{say('Không đọc được ảnh này, hãy chọn file JPG hoặc PNG.');return}
  write(url);
};
// bấm vào ảnh của chính mình ở thanh team cũng mở hộp chọn ảnh
el('team').addEventListener('click',e=>{if(e.target.closest('[data-av]')?.dataset.av==me)el('avFile').click()});

let started=false;
const start=async()=>{
  if(started||main.hidden)return;started=true;
  try{const {D,db}=await connect();D.onValue(D.ref(db,'avatars'),s=>setAvatars(s.val()),e=>console.error(e))}
  catch(e){console.error(e);started=false}
};
new MutationObserver(start).observe(main,{attributes:true,attributeFilter:['hidden']});start();
})();

// Tự cập nhật: 2 phút hỏi version.txt một lần. Có bản mới thì tab đang ẩn tự tải lại, tab đang xem hiện nút.
(()=>{
let first,stale=false,bar;
const busy=()=>!!document.querySelector('#ci')?.value.trim();
const apply=()=>{
  if(!stale)return;
  if(document.hidden&&!busy()){location.reload();return}
  if(bar)return;
  bar=Object.assign(document.createElement('button'),{type:'button',textContent:'Có bản mới, bấm để tải lại',onclick:()=>location.reload()});
  bar.style.cssText='position:fixed;left:50%;top:10px;transform:translateX(-50%);z-index:99;padding:8px 16px';
  document.body.append(bar);
};
const check=async()=>{
  try{
    const res=await fetch('version.txt?t='+Date.now(),{cache:'no-store'});
    if(res.ok){const v=(await res.text()).trim();first??=v;stale=v!==first}
  }catch{}
  apply();
};
check();setInterval(check,120000);
document.addEventListener('visibilitychange',apply);
})();
