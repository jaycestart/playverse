/* RIFTARC 통합 계정: 포털과 모든 게임이 함께 쓰는 로그인.
   같은 주소(jaycestart.github.io) 아래의 게임은 로그인 상태를 함께 쓴다. 한 곳에서 로그인하면 모두 로그인되고, 로그아웃도 함께 된다.
   게임에서 쓰는 법은 README.md 의 "통합 계정" 참고. 이 파일을 고치면 모든 게임이 함께 바뀐다. */
(function(){
if(window.PV)return;
const FBC={apiKey:"AIzaSyCA3cHggCfBJEb6NKBWXNPfhNM0Ghqz6N0",authDomain:"mirinae-raid.firebaseapp.com",databaseURL:"https://mirinae-raid-default-rtdb.asia-southeast1.firebasedatabase.app",projectId:"mirinae-raid",storageBucket:"mirinae-raid.firebasestorage.app",messagingSenderId:"842653859376",appId:"1:842653859376:web:9d1be7a3ff99dab278f7f5"};
const DOM='@mirinae-raid.game',BAN=/^(nam|raidmaster)$/,FLAG='pv-acc',OLD=['mr-acc','skybase-acc'],SDK='https://www.gstatic.com/firebasejs/10.12.2/firebase-';
const BASE=new URL('.',document.currentScript.src).href;
const ls={get(k){try{return localStorage.getItem(k)}catch(e){return null}},set(k,v){try{localStorage.setItem(k,v)}catch(e){}},del(k){try{localStorage.removeItem(k)}catch(e){}}};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const js=u=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=u;s.onload=ok;s.onerror=()=>{s.remove();no(Error('net'))};document.head.append(s)});
const lim=(p,ms)=>Promise.race([p,new Promise((_,no)=>setTimeout(()=>no(Error('net')),ms))]);
const subs=[],hooks=[],syncs=[];let ini=null,au=null,db=null,off=0,why=null,first=true;
const PV=window.PV={user:null,state:'boot',privacy:BASE+'privacy.html',home:BASE};
const now=()=>Date.now()+off;PV.now=now;
// 한 판이 끝나면 게임이 부른다. arc.js 가 오기 전에 부른 것은 모아 두었다가 넘긴다
PV._pq=[];PV.play=o=>{PV._pq&&PV._pq.push(o)};PV.arcReady=new Promise(ok=>{PV._arcOk=ok});

/* ---- 로그인 상태 ---- */
function emit(w,old){for(const f of subs.slice())try{f(PV.user,w,old)}catch(e){console.error(e)}pillUI()}
// f(user, 이유): 이유는 boot(처음 확인) · login · signup · logout · delete · other(다른 탭에서 바뀜)
PV.on=f=>{subs.push(f);if(PV.state!=='boot')Promise.resolve().then(()=>f(PV.user,'boot'));return()=>{const i=subs.indexOf(f);if(i>=0)subs.splice(i,1)}};
PV.ready=new Promise(ok=>{PV._ok=ok});
// 로그인한 적이 없는 사람에게는 Firebase 를 내려받지 않는다. 필요할 때 부르면 된다
PV.init=()=>ini||(ini=(async()=>{
  if(!window.firebase||!firebase.initializeApp)await js(SDK+'app-compat.js');
  await Promise.all([firebase.auth||js(SDK+'auth-compat.js'),firebase.database||js(SDK+'database-compat.js')]);
  const app=firebase.apps.find(a=>a.name==='[DEFAULT]')||firebase.initializeApp(FBC);au=app.auth();db=app.database();
  db.ref('.info/serverTimeOffset').on('value',s=>{off=s.val()||0});
  await lim(new Promise(ok=>au.onAuthStateChanged(async u=>{
    // 예전 SKYBASE 로그인(따로 떼어 둔 것)을 한 번 옮겨 온다
    if(first&&!u&&ls.get('skybase-acc')&&!ls.get(FLAG)){try{const o=firebase.initializeApp(FBC,'skybase'),a=o.auth(),ou=await new Promise(r=>{const x=a.onAuthStateChanged(q=>{r(q);setTimeout(()=>x())})});ls.del('skybase-acc');if(ou){await au.updateCurrentUser(ou);return}}catch(e){console.warn(e)}}
    const old=PV.user;PV.user=u?{uid:u.uid,id:(u.email||'').split('@')[0].toLowerCase()}:null;
    if(u){ls.set(FLAG,PV.user.id);ls.del('skybase-acc')}else{ls.del(FLAG);OLD.forEach(ls.del)}
    const late=PV.state==='out';PV.state=u?'in':'out';
    if(first){first=false;PV._ok(PV.user);if(!late)emit('boot');else if(u)emit('other',null);ok();return}
    if((old&&old.uid)===(PV.user&&PV.user.uid))return;
    const w=why||(u?'other':'logout');why=null;emit(w,old)})),15000);
  return{firebase,auth:au,db}})().catch(e=>{ini=null;if(PV.state==='boot'){PV.state='out';PV._ok(null);emit('boot')}throw e}));
PV.db=()=>PV.init().then(f=>f.db);

// 관리자인지. 화면을 보일지만 정하고, 실제 권한은 Firebase 규칙이 정한다
PV.isAdmin=()=>!!PV.user&&BAN.test(PV.user.id);
// 마지막 접속 시각은 한 시간에 한 번만 적는다
subs.push(u=>{if(!u||why==='delete')return;const k='pv-seen',[id,t]=(ls.get(k)||'').split('|');if(id===u.uid&&Date.now()-t<36e5)return;ls.set(k,u.uid+'|'+Date.now());db.ref('users/'+u.uid).update({id:u.id,last:firebase.database.ServerValue.TIMESTAMP}).catch(()=>ls.del(k))});

/* ---- 로그아웃 · 계정 삭제 ---- */
// 로그아웃 전에 부를 일(저장 올리기). 실패하면 로그아웃을 멈추고 알린다
PV.beforeLogout=f=>{hooks.push(f);return()=>{const i=hooks.indexOf(f);if(i>=0)hooks.splice(i,1)}};
PV.logout=async(force)=>{if(!PV.user)return;if(!force)for(const h of hooks.slice())await lim(Promise.resolve().then(h),12000);why='logout';await PV.init();await au.signOut()};
async function removeAccount(pw){const u=PV.user;await PV.init();const cu=au.currentUser;if(!cu||cu.uid!==u.uid)throw Error('net');
  await cu.reauthenticateWithCredential(firebase.auth.EmailAuthProvider.credential(u.id+DOM,pw));
  const kids=p=>db.ref(p).once('value').then(s=>Object.keys(s.val()||{}),()=>[]);
  const fr=await kids('friends/'+u.uid),inv=await kids('invites/'+u.uid),inv2=await kids('invites2/'+u.uid),inv3=await kids('inv/'+u.uid);
  // 커뮤니티 글·댓글·리뷰·랭킹. 새 규칙이 아직 없는 서버에서는 읽기가 거절되고 지울 것도 없다
  const own=p=>db.ref(p).orderByChild('u').equalTo(u.uid).once('value').then(s=>Object.keys(s.val()||{}).map(k=>p+'/'+k),()=>[]);const po=await own('post'),cm=await own('cmt');
  await lim(db.ref('users/'+u.uid).remove(),12000);
  const ps=['users2/'+u.uid,'pub/'+u.uid,'pub2/'+u.uid,'fame/'+u.uid,'names/'+u.id];
  for(const f of fr)ps.push('friends/'+u.uid+'/'+f,'friends/'+f+'/'+u.uid);for(const f of inv)ps.push('invites/'+u.uid+'/'+f);for(const f of inv2)ps.push('invites2/'+u.uid+'/'+f);
  for(const f of inv3)ps.push('inv/'+u.uid+'/'+f);ps.push(...po,...cm);
  const gk=window.RG?(RG.all||RG.G).map(g=>g.k):[],soft=['wt/'+u.uid,'arc/'+u.uid,'arcp/'+u.uid,'on/'+u.uid];for(const g of gk){soft.push('rev/'+g+'/'+u.uid)}for(const p of['a','w0','w1','s0','s1'])for(const g of['_xp',...gk])soft.push(`rank/${p}/${g}/${u.uid}`);await lim(Promise.allSettled(soft.map(p=>db.ref(p).remove())),15000);
  const rs=await lim(Promise.allSettled(ps.map(p=>db.ref(p).remove())),15000);const bad=ps.filter((p,i)=>rs[i].status!=='fulfilled');
  if(bad.some(p=>/^users2/.test(p)))throw Error('net');
  await db.ref('users/'+u.uid).remove();why='delete';await cu.delete();return bad}

/* ---- 게임 기록 맞추기 ----
   S=PV.sync('게임키',{name,get,set,played,sum,reset}) 로 등록하고, 기록이 바뀔 때마다 S.touch() 를 부른다.
   기록은 users/<계정>/<게임키> 에 {s,ts} 로 둔다. 로그인 전 기록이 있고 계정에도 기록이 있으면 어느 쪽을 쓸지 묻는다. */
PV.sync=(key,o)=>{const M='pv-sync:'+key;let dirty=false,t=0,fly=null,ready=false,busyUid=null;
  const meta=()=>{try{return JSON.parse(ls.get(M)||'{}')||{}}catch(e){return{}}},put=m=>ls.set(M,JSON.stringify(m));
  const ref=()=>db.ref('users/'+PV.user.uid+'/'+key),mine=()=>PV.user&&meta().uid===PV.user.uid;
  const apply=v=>{let d=null;try{d=JSON.parse(v.s)}catch(e){}if(!d)return up();o.set(d);put({uid:PV.user.uid,syn:v.ts,ts:v.ts});dirty=false;ready=true};
  const up=()=>{const ts=now(),uid=PV.user.uid;put({uid,syn:meta().uid===uid?meta().syn:0,ts});dirty=true;ready=true;return flush()};
  function flush(){if(fly)return fly.then(flush);if(!dirty||!ready||!mine())return Promise.resolve();clearTimeout(t);t=0;const m=meta(),ts=now();dirty=false;
    const d={s:JSON.stringify(o.get()),ts};
    // 그사이 다른 기기가 저장했으면 덮어쓰지 않고 다시 맞춘다
    return fly=lim(ref().transaction(v=>!v||v.ts===(m.syn||0)||v.ts===ts?d:undefined,undefined,false),12000).then(r=>{if(!r.committed){dirty=true;ready=false;setTimeout(pull);return}const c=meta();if(c.uid===m.uid)put({uid:c.uid,syn:ts,ts:Math.max(ts,c.ts||0)})},e=>{dirty=true;throw e}).finally(()=>{fly=null})}
  const later=()=>{if(!t)t=setTimeout(()=>{t=0;flush().catch(()=>{later()})},4000)};
  async function pull(){const u=PV.user;if(!u||busyUid===u.uid)return;busyUid=u.uid;ready=false;
    try{const s=await lim(ref().once('value'),12000);if(PV.user!==u)return;const v=s.val(),m=meta(),mineLocal=(m.ts||0)>(m.syn||0);
      if(m.uid===u.uid){if(!v)up().catch(()=>{});else if(v.ts===m.syn){ready=true;if(mineLocal){dirty=true;later()}}else if(mineLocal&&!o.soft)pick(v);else apply(v)}
      else if(m.uid){if(v)apply(v);else{o.reset();put({uid:u.uid,syn:0,ts:0});ready=true}}
      else if(!v)up().catch(()=>{});
      else if(!o.soft&&o.played(o.get()))pick(v);else apply(v)}
    catch(e){console.warn('기록 맞추기 실패',key,e);setTimeout(()=>{if(PV.user===u){busyUid=null;pull()}},15000)}finally{if(busyUid===u.uid)busyUid=null}}
  function pick(v){let d=null;try{d=JSON.parse(v.s)}catch(e){}if(!d)return up();
    ask(`<h2>어느 기록으로 할까요?</h2><p>${esc(o.name)}: 이 기기와 계정에 서로 다른 기록이 있어요. 고르지 않은 쪽은 지워져요.</p><div class="pv-two"><button data-r="c"><b>계정 기록</b><span>${esc(o.sum(d))}</span></button><button data-r="m"><b>이 기기 기록</b><span>${esc(o.sum(o.get()))}</span></button></div>`,r=>{if(!PV.user)return;if(r==='m'){put({uid:PV.user.uid,syn:v.ts,ts:now()});up().catch(()=>{})}else apply(v)})}
  hooks.push(()=>{if(!PV.user||!ready)return;if(dirty||fly)return flush()});
  subs.push((u,w,old)=>{if(u)return pull();ready=false;dirty=false;clearTimeout(t);t=0;if(old&&meta().uid===old.uid){o.reset();ls.del(M)}});
  if(PV.state==='in')pull();
  addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'&&dirty)flush().catch(()=>{})});
  return{touch(){const m=meta();m.ts=now();put(m);if(mine()){dirty=true;if(ready)later()}},flush}};

/* ---- 화면 ---- */
const CSS=`.pv-bg{position:fixed;inset:0;z-index:2147483000;background:rgba(4,5,7,.76);display:flex;align-items:center;justify-content:center;padding:16px;overflow:auto;font:15px/1.5 'Pretendard','Malgun Gothic','Apple SD Gothic Neo',system-ui,sans-serif;color:#f4f6f8;-webkit-user-select:auto;user-select:auto;cursor:auto;touch-action:auto}
.pv-box{width:100%;max-width:384px;box-sizing:border-box;background:#14171b;border:0;border-radius:8px;padding:30px 28px 22px;box-shadow:0 24px 80px rgba(0,0,0,.6);text-align:left}
.pv-box *{box-sizing:border-box}.pv-box h2{margin:0 0 4px;font-size:24px;color:#fff;font-weight:700;letter-spacing:0}.pv-box p{margin:6px 0;color:#b4bcc5;font-size:14px}.pv-box .pv-br{font-size:13px;letter-spacing:.2em;color:#9aa3ad;font-weight:600}
.pv-tabs{display:flex;gap:22px;margin:16px 0 8px;border-bottom:1px solid #ffffff1c}.pv-tabs button{min-height:44px;padding:0;border:0;border-radius:0;background:none;color:#9aa3ad;font:inherit;font-weight:600;cursor:pointer}.pv-tabs button.on{color:#fff;box-shadow:inset 0 -2px #fff}
.pv-box label.pv-f{display:block;margin:10px 0 0;font-size:13px;color:#9aa3ad}.pv-box input.pv-i{display:block;width:100%;margin-top:4px;padding:11px 12px;border:1px solid transparent;border-radius:6px;background:#1d2126;color:#fff;font:16px/1.3 inherit;outline:0}.pv-box input.pv-i:focus{border-color:#a8d4f5}
.pv-ck{display:flex;gap:8px;align-items:flex-start;margin:12px 0 0;font-size:13px;color:#b4bcc5;cursor:pointer}.pv-ck input{margin-top:3px;flex:none;width:16px;height:16px}.pv-box a{color:#a8d4f5;text-decoration:underline}
.pv-msg{min-height:1.4em;margin:10px 0 0!important;color:#ff9a8a!important;font-size:13px!important}
.pv-go{display:block;width:100%;margin-top:8px;padding:12px;border:0;border-radius:6px;background:#fff;color:#0c0e11;font:inherit;font-weight:700;font-size:16px;cursor:pointer}.pv-go:disabled{opacity:.6;cursor:default}.pv-go.red{background:#d8453b;color:#fff}
.pv-sub{display:block;width:100%;margin-top:8px;padding:10px;border:0;border-radius:6px;background:#ffffff14;color:#f4f6f8;font:inherit;cursor:pointer}.pv-ft{margin-top:12px;display:flex;justify-content:space-between;gap:10px;font-size:12.5px}.pv-ft button{border:0;background:none;color:#9aa3ad;font:inherit;font-size:12.5px;padding:4px 0;cursor:pointer;text-decoration:underline}
.pv-two{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.pv-two button{padding:12px 10px;border:0;border-radius:6px;background:#1d2126;color:#f4f6f8;font:inherit;cursor:pointer;text-align:left}.pv-two b{display:block;color:#a8d4f5;margin-bottom:4px}.pv-two span{font-size:13px;color:#b4bcc5}
.pv-pill{position:fixed;top:10px;right:10px;z-index:2147482000;max-width:min(60vw,220px);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:7px 13px;border-radius:999px;border:0;background:rgba(12,14,17,.78);color:#fff;font:600 13px/1.3 'Pretendard','Malgun Gothic',system-ui,sans-serif;cursor:pointer;backdrop-filter:blur(6px)}@media (pointer:coarse){.pv-pill{min-height:44px;padding:0 16px;top:max(8px,env(safe-area-inset-top));right:max(8px,env(safe-area-inset-right))}}.pv-pill:hover{background:rgba(42,47,54,.92)}
.pv-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:2147483001;padding:10px 18px;border-radius:6px;background:#f4f6f8;border:0;color:#0c0e11;font:600 14px/1.4 'Pretendard','Malgun Gothic',system-ui,sans-serif;pointer-events:none}`;
let bg=null,queue=[],pill=null;
function css(){if(document.getElementById('pv-css'))return;const s=document.createElement('style');s.id='pv-css';s.textContent=CSS;document.head.append(s)}
const body=f=>document.body?f():addEventListener('DOMContentLoaded',f);
function show(html,cls){css();close(true);bg=document.createElement('div');bg.className='pv-bg';bg.innerHTML=`<div class="pv-box ${cls||''}" role="dialog" aria-modal="true">${html}</div>`;
  // 게임이 글자 입력이나 클릭을 가로채지 않게 막는다
  for(const e of['keydown','keyup','keypress','pointerdown','pointerup','mousedown','mouseup','click','touchstart','touchmove','touchend','wheel','contextmenu'])bg.addEventListener(e,q=>q.stopPropagation());
  bg.addEventListener('keydown',q=>{if(q.key==='Escape'&&bg&&bg.dataset.x)close()});document.body.append(bg);try{document.exitPointerLock&&document.pointerLockElement&&document.exitPointerLock()}catch(e){}
  PV.isOpen=true;return bg.firstChild}
// 창이 열려 있는데 초점이 게임 쪽에 있으면 게임이 키를 받지 않게 한다
for(const e of['keydown','keyup'])addEventListener(e,q=>{if(!bg||bg.contains(q.target))return;q.stopImmediatePropagation();if(e==='keydown'){if(q.key==='Escape'&&bg.dataset.x)close();else if(q.key==='Tab'){q.preventDefault();const f=bg.querySelector('input,button');f&&f.focus()}}},true)
function close(keep){if(!bg)return;bg.remove();bg=null;PV.isOpen=false;const f=PV.onclose;if(!keep){PV.onclose=null;f&&f(PV.user);if(queue.length)queue.shift()()}}
PV.close=()=>close();
function ask(html,f){const go=()=>{const b=show(html);b.querySelectorAll('[data-r]').forEach(x=>x.onclick=()=>{close(true);f(x.dataset.r);if(queue.length)queue.shift()()})};if(bg)queue.push(go);else body(go)}
PV.toast=t=>body(()=>{css();document.querySelectorAll('.pv-toast').forEach(x=>x.remove());const d=document.createElement('div');d.className='pv-toast';d.textContent=t;document.body.append(d);setTimeout(()=>d.remove(),2600)});
// 만 14세 미만은 보호자 동의 없이 가입시킬 수 없어 가입을 막는다. 생년월일은 나이만 재고 어디에도 저장하지 않는다.
// 막힌 기기는 하루 동안 다시 가입할 수 없고(YOUNG 에 막힌 때만 적는다), 로그인 없이는 계속 할 수 있다
const YOUNG='pv-young';PV.guestOk=()=>!!ls.get(YOUNG);
function ageOf(v){const m=/^(\d{4})(\d\d)(\d\d)$/.exec(v.replace(/[^0-9]/g,''));if(!m)return null;const y=+m[1],o=+m[2],d=+m[3],t=new Date(Date.UTC(y,o-1,d)),n=new Date(Date.now()+324e5);
  if(t.getUTCMonth()!==o-1||t.getUTCDate()!==d||y<1900||t>n)return null;return n.getUTCFullYear()-y-(n.getUTCMonth()+1<o||n.getUTCMonth()+1===o&&n.getUTCDate()<d?1:0)}
function young(){const b=show(`<div class="pv-br">RIFTARC</div><h2>지금은 가입할 수 없어요</h2><p>만 14세 미만은 계정을 만들 수 없어요. 입력한 생년월일은 저장하지 않았어요.</p><p><b>로그인하지 않아도 게임은 할 수 있어요.</b> 기록은 이 기기에만 저장돼요.</p><button class="pv-go" data-x>로그인 없이 하기</button>`);bg.dataset.x='1';b.querySelector('[data-x]').onclick=()=>close()}
function errT(e){const c=String(e&&e.code||''),m=String(e&&e.message||'');
  if(/already-in-use/.test(c))return'이미 있는 아이디예요. 다른 아이디를 고르거나 로그인하세요.';
  if(/invalid-cred|invalid-login|wrong-pass|user-not-found/.test(c))return'아이디나 비밀번호가 틀렸어요.';
  if(/weak-pass/.test(c))return'비밀번호는 6자 이상이어야 해요.';
  if(/too-many/.test(c))return'너무 여러 번 시도했어요. 잠시 뒤에 다시 해 주세요.';
  if(/network/.test(c)||m==='net')return'서버에 연결하지 못했어요. 인터넷 연결을 확인해 주세요.';
  return'문제가 생겼어요. 잠시 뒤에 다시 해 주세요.'+(c?` (${c})`:'')}
const PRIV=()=>`<a href="${PV.privacy}" target="_blank" rel="noopener">개인정보 안내</a>`;
PV.open=(tab,opt)=>new Promise(done=>body(()=>{PV.onclose=done;PV.user?panel():form(tab==='up'?'up':'in',opt&&opt.note)}));
function form(tab,note,keep){const up=tab==='up';if(up&&Date.now()-ls.get(YOUNG)<864e5)return young();const b=show(`<div class="pv-br">RIFTARC</div><h2>${up?'회원가입':'로그인'}</h2>${note?`<p>${esc(note)}</p>`:''}
<div class="pv-tabs"><button type="button" data-t="in" class="${up?'':'on'}">로그인</button><button type="button" data-t="up" class="${up?'on':''}">회원가입</button></div>
<p>${up?'아이디 하나로 RIFTARC의 모든 게임을 할 수 있어요. 지금까지의 기록도 계정에 저장돼요.':'미리내 레이드·미리내 2·SKYBASE 아이디로도 로그인할 수 있어요.'}</p>
<form novalidate><label class="pv-f">아이디<input class="pv-i" name="id" maxlength="16" autocomplete="username" autocapitalize="off" spellcheck="false" placeholder="영어 소문자·숫자 3~16자"></label>
<label class="pv-f">비밀번호<input class="pv-i" name="pw" type="password" maxlength="64" autocomplete="${up?'new-password':'current-password'}" placeholder="6자 이상"></label>
${up?`<label class="pv-f">비밀번호 한 번 더<input class="pv-i" name="p2" type="password" maxlength="64" autocomplete="new-password"></label><label class="pv-f">생년월일 (나이만 확인하고 저장하지 않아요)<input class="pv-i" name="bd" inputmode="numeric" maxlength="10" autocomplete="off" placeholder="8자리 숫자, 예: 20050131"></label><p>이메일을 받지 않아서 <b>비밀번호를 잊으면 되찾을 수 없어요.</b> 꼭 기억해 두세요.</p><label class="pv-ck"><input type="checkbox" name="ok"><span>${PRIV()}를 읽었고 동의해요.</span></label>`:''}
<p class="pv-msg"></p><button class="pv-go" type="submit">${up?'가입하기':'로그인'}</button><button class="pv-sub" type="button" data-x>닫기</button></form>`),f=b.querySelector('form'),msg=t=>{f.querySelector('.pv-msg').textContent=t},go=f.querySelector('.pv-go');
  bg.dataset.x='1';f.id.value=keep||'';b.querySelectorAll('[data-t]').forEach(x=>x.onclick=()=>x.dataset.t!==tab&&form(x.dataset.t,note,f.id.value));b.querySelector('[data-x]').onclick=()=>close();setTimeout(()=>(f.id.value?f.pw:f.id).focus(),30);
  f.onsubmit=async e=>{e.preventDefault();if(go.disabled)return;const id=f.id.value.trim().toLowerCase(),pw=f.pw.value;msg('');
    if(!/^[a-z0-9_]{3,16}$/.test(id))return msg('아이디는 영어 소문자, 숫자, _ 로 3~16자예요.');if(pw.length<6)return msg('비밀번호는 6자 이상이어야 해요.');
    if(up&&BAN.test(id))return msg('쓸 수 없는 아이디예요.');if(up&&pw!==f.p2.value)return msg('두 비밀번호가 서로 달라요.');if(up){const a=ageOf(f.bd.value);if(a==null)return msg('생년월일을 숫자 8자리로 써 주세요. 예: 20050131');if(a<14){f.reset();ls.set(YOUNG,Date.now());return young()}}
    if(up&&!f.ok.checked)return msg('개인정보 안내를 읽고 동의해 주세요.');
    go.disabled=true;go.textContent='잠시만 기다리세요…';
    try{await PV.init();if(PV.user)return close();why=up?'signup':'login';const c=await lim(up?au.createUserWithEmailAndPassword(id+DOM,pw):au.signInWithEmailAndPassword(id+DOM,pw),20000);
      ls.del(YOUNG);if(up){const T=firebase.database.ServerValue.TIMESTAMP;db.ref('users/'+c.user.uid).update({id,created:T,last:T}).catch(()=>{});db.ref('names/'+id).set(c.user.uid).catch(()=>{})}
      if(!PV.user)await new Promise(r=>{const un=PV.on(u=>{if(u){un();r()}})});
      if(bg&&bg.contains(f))close();PV.toast(up?`환영해요, ${id}님!`:`${id}님, 로그인했어요`)}
    catch(q){why=null;msg(errT(q));go.disabled=false;go.textContent=up?'가입하기':'로그인'}}}
function panel(){const b=show(`<div class="pv-br">RIFTARC</div><h2>${esc(PV.user.id)}님</h2><p>RIFTARC의 모든 게임에 이 아이디로 로그인되어 있어요. 로그아웃하면 모든 게임에서 함께 로그아웃돼요.</p><p class="pv-msg"></p><button class="pv-go" data-o>로그아웃</button><button class="pv-sub" data-x>닫기</button>${PV.isAdmin()?`<p><a href="${BASE}#/mod">관리자 화면 열기</a></p>`:''}<div class="pv-ft">${PRIV()}<button data-d>계정 삭제</button></div>`),msg=b.querySelector('.pv-msg'),o=b.querySelector('[data-o]');
  bg.dataset.x='1';b.querySelector('[data-x]').onclick=()=>close();b.querySelector('[data-d]').onclick=del;let force=false;
  o.onclick=async()=>{o.disabled=true;msg.textContent='';try{await PV.logout(force);close();PV.toast('로그아웃했어요')}catch(e){o.disabled=false;force=true;msg.textContent='아직 계정에 저장하지 못한 기록이 있어요. 인터넷을 확인하고 다시 누르거나, 그대로 로그아웃하려면 한 번 더 누르세요.';o.textContent='그래도 로그아웃'}}}
function del(){const b=show(`<div class="pv-br">RIFTARC</div><h2>계정 삭제</h2><p><b>${esc(PV.user.id)}</b> 계정과 모든 게임의 기록, 랭킹, 직접 쓴 글, 친구 목록이 서버에서 지워져요. <b>되돌릴 수 없어요.</b></p><form><label class="pv-f">비밀번호 확인<input class="pv-i" name="pw" type="password" autocomplete="current-password" maxlength="64"></label><p class="pv-msg"></p><button class="pv-go red" type="submit">영구 삭제</button><button class="pv-sub" type="button" data-x>취소</button></form>`),f=b.querySelector('form'),go=f.querySelector('.pv-go'),msg=f.querySelector('.pv-msg');
  bg.dataset.x='1';b.querySelector('[data-x]').onclick=()=>panel();setTimeout(()=>f.pw.focus(),30);
  f.onsubmit=async e=>{e.preventDefault();if(go.disabled)return;if(f.pw.value.length<6)return msg.textContent='비밀번호를 입력해 주세요.';go.disabled=true;go.textContent='지우는 중…';
    try{await removeAccount(f.pw.value);close();PV.toast('계정을 지웠어요')}catch(q){why=null;msg.textContent=errT(q);go.disabled=false;go.textContent='영구 삭제'}}}
// 화면 구석 로그인 단추. 게임은 메뉴 화면에서만 켠다: PV.pill(true) · PV.pill(false) · PV.pill(true,'top:8px;left:8px;right:auto')
PV.pill=(on,pos)=>body(()=>{css();if(on&&!pill){pill=document.createElement('button');pill.type='button';pill.className='pv-pill';pill.addEventListener('pointerdown',e=>e.stopPropagation());pill.onclick=e=>{e.stopPropagation();pill.blur();PV.open()};document.body.append(pill)}if(!pill)return;if(pos!=null)pill.style.cssText=pos;pill.style.display=on?'':'none';pillUI()});
// 조건이 맞는 화면에서만 단추를 보인다: PV.pillWhen(()=>메뉴 화면인가, 위치)
PV.pillWhen=(f,pos)=>{let on=null;const t=()=>{const v=!!f();if(v!==on){on=v;PV.pill(v,pos)}};t();setInterval(t,300)};
function pillUI(){if(pill)pill.textContent=PV.user?`👤 ${PV.user.id}`:PV.state==='boot'?'확인 중…':'RIFTARC 로그인'}

/* ---- 시작 ---- */
// 레벨·업적·랭킹(arc.js)은 게임이 뜬 뒤에 천천히 불러온다. 못 불러와도 로그인과 게임은 그대로 된다
if(!window.PV_NOARC)(window.RG?Promise.resolve():js(BASE+'games.js?v=4')).then(()=>js(BASE+'arc.js?v=4')).catch(()=>{PV._pq=null});
// 다른 탭에서 로그인하면 이 탭도 따라 로그인한다
addEventListener('storage',e=>{if(e.key===FLAG&&e.newValue&&!ini)PV.init().catch(()=>{})});
if([FLAG,...OLD].some(k=>ls.get(k)))PV.init().catch(()=>{});
else{PV.state='out';PV._ok(null);Promise.resolve().then(()=>emit('boot'))}
})();
