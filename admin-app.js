/* ===== RAKTIVA Admin logic (Firebase) — admin.html-এর জন্য ===== */
const S=window.RStore;
let apps=[],reqs=[],appType='all',openId=null,toastTimer,offs=[],busy=false;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const bn=n=>String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
const fmt=(v,t)=>{const d=new Date(v);if(isNaN(d))return esc(v||'—');return d.toLocaleString('bn-BD',t?{day:'numeric',month:'short',hour:'numeric',minute:'2-digit'}:{day:'numeric',month:'short',year:'numeric'})};
const ST={pending:['অপেক্ষমাণ','pending'],info:['তথ্য চাওয়া হয়েছে','pending'],approved:['অনুমোদিত','approved'],rejected:['বাতিল','rejected']};
const RST={pending:['অপেক্ষমাণ','pending'],approved:['সক্রিয়','approved'],fulfilled:['পূরণ হয়েছে','approved'],rejected:['বাতিল','rejected']};
const typeLabel=t=>t==='donor'?'ডোনার':'রক্তগ্রহীতা';
const pill=(m,k)=>{const x=m[k]||m.pending;return `<span class="status ${x[1]}">${x[0]}</span>`};
function toast(msg){const t=$('toast');t.textContent=msg;t.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>t.classList.remove('show'),3500)}
const onErr=e=>{console.error(e);toast(S.errMsg(e))};

/* ---------- UI ঠিকঠাক করা (Firebase মোড) ---------- */
$('aPw2Wrap').hidden=true;$('aPw2').required=false;
$('loginTitle').textContent='অ্যাডমিন লগইন';$('loginSub').textContent='RAKTIVA প্রশাসনিক প্যানেল';$('loginBtn').textContent='প্রবেশ করুন';
$('loginNote').textContent='শুধু অনুমোদিত অ্যাডমিন প্রবেশ করতে পারবেন। অ্যাডমিন অ্যাকাউন্ট Firebase Console থেকে তৈরি করা হয়।';
$('aId').placeholder='যেমন: admin';
{const q=document.querySelectorAll('#overview .quickrow');if(q[2]){q[2].firstElementChild.textContent='ডেটা সংরক্ষণ';q[2].lastElementChild.textContent='Firebase (ক্লাউড)'}
 const sec=document.querySelector('#overview .security');if(sec)sec.textContent='তথ্য এখন Firebase-এ নিরাপদে সংরক্ষিত হচ্ছে এবং লাইভ আপডেট হয়। NID ও ব্যক্তিগত তথ্য শুধু প্রয়োজনে দেখুন; স্ক্রিনশট বা ডাউনলোড করবেন না।'}
$('settings').innerHTML=`<div class="pagehead"><div><h1>সেটিংস</h1><p>অ্যাডমিন ও সিস্টেম কনফিগারেশন</p></div></div>
<div class="panel quick"><h3>ডেটা ব্যাকআপ</h3><div class="setrow"><button class="btn btn-line" onclick="exportData()">⬇ ব্যাকআপ (JSON, NID ছবি ছাড়া)</button></div>
<div class="security">ডেটা Firebase-এ থাকে। অ্যাডমিন পাসওয়ার্ড বদলাতে বা ডেটা মুছতে Firebase Console → Authentication / Firestore ব্যবহার করুন।</div></div>`;

/* ---------- auth ---------- */
S.onAuth('admin',async u=>{
 if(!u){showLogin();return}
 if(!(await S.isAdmin(u.uid))){await S.logout('admin');toast('এই অ্যাকাউন্টের অ্যাডমিন অনুমতি নেই।');return}
 enter(u);
}).catch(onErr);
function showLogin(){offs.forEach(f=>f());offs=[];apps=[];reqs=[];
 $('adminApp').hidden=true;$('mobilebar').hidden=true;$('headerAdmin').hidden=true;$('logoutBtn').hidden=true;$('loginView').hidden=false}
function enter(u){
 $('loginView').hidden=true;$('adminApp').hidden=false;$('mobilebar').hidden=false;$('headerAdmin').hidden=false;$('logoutBtn').hidden=false;
 $('avatar').textContent=(u.email||'A')[0];
 offs.forEach(f=>f());
 offs=[S.watchUsers(l=>{apps=l;render()},onErr),S.watchRequests(l=>{reqs=l;render()},onErr)];
 render()}
function logout(){S.logout('admin').catch(onErr);$('adminLogin').reset()}
$('adminLogin').addEventListener('submit',async e=>{e.preventDefault();
 const id=$('aId').value.trim(),pw=$('aPw').value,btn=$('loginBtn');btn.disabled=true;
 try{await S.login('admin',id,pw)}catch(err){toast(S.errMsg(err))}
 btn.disabled=false});

/* ---------- navigation ---------- */
function page(id){document.querySelectorAll('.content').forEach(x=>x.classList.toggle('active',x.id===id));document.querySelectorAll('.nav button,.mobilebar button').forEach(x=>x.classList.toggle('active',x.dataset.page===id));window.scrollTo({top:0,behavior:'smooth'})}
function appTab(k,el){appType=k;document.querySelectorAll('#appTabs button').forEach(x=>x.classList.remove('active'));el.classList.add('active');renderApps()}

/* ---------- data ---------- */
function refresh(manual){render();if(manual)toast('তথ্য লাইভ আপডেট হচ্ছে।')}
function render(){
const pa=apps.filter(a=>a.status==='pending').length,pr=reqs.filter(r=>r.status==='pending').length;
$('stTotal').textContent=bn(apps.length);$('stDonors').textContent=bn(apps.filter(a=>a.type==='donor'&&a.status==='approved').length);
$('stReqs').textContent=bn(reqs.filter(r=>r.status==='approved').length);$('stPending').textContent=bn(pa+pr);
$('qApps').textContent=bn(pa);$('qReqs').textContent=bn(pr);
[['bgApps',pa],['bgReqs',pr]].forEach(([id,n])=>{const b=$(id);b.hidden=!n;b.textContent=bn(n)});
$('recentRows').innerHTML=appRows(sorted(apps).slice(0,5),'এখনো কোনো আবেদন আসেনি।');
renderApps();renderDonors();renderReqs();$('userRows').innerHTML=appRows(sorted(apps),'এখনো কোনো ব্যবহারকারী নেই।')}
const sorted=a=>[...a].sort((x,y)=>(y.createdAt||0)-(x.createdAt||0));
function appRows(list,emptyMsg){if(!list.length)return `<tr><td colspan="7" class="empty">${emptyMsg}</td></tr>`;
return list.map(a=>`<tr><td><div class="person"><span class="personicon">${esc((a.name||'?')[0])}</span><div><b>${esc(a.name)}</b><small>${esc(a.mobile)}</small></div></div></td><td>${typeLabel(a.type)}</td><td>${a.blood?`<span class="blood">${esc(a.blood)}</span>`:'—'}</td><td>${esc(a.district)}</td><td>${fmt(a.createdAt)}</td><td>${pill(ST,a.status)}</td><td><div class="actions"><button class="btn btn-line btn-sm" onclick="openDetail('${esc(a.id)}')">দেখুন</button></div></td></tr>`).join('')}
function renderApps(){const q=$('searchApps').value.trim().toLowerCase(),sf=$('statusFilter').value;
const rows=sorted(apps).filter(a=>(appType==='all'||a.type===appType)&&(sf==='all'||a.status===sf)&&(!q||((a.name||'')+(a.mobile||'')).toLowerCase().includes(q)));
$('appRows').innerHTML=appRows(rows,apps.length?'কোনো ফলাফল পাওয়া যায়নি।':'এখনো কোনো আবেদন আসেনি। সাইট থেকে আবেদন জমা হলে এখানে দেখা যাবে।')}
function renderDonors(){const list=sorted(apps).filter(a=>a.type==='donor'&&a.status==='approved');
$('donorRows').innerHTML=list.length?list.map(a=>`<tr><td><div class="person"><span class="personicon">${esc((a.name||'?')[0])}</span><div><b>${esc(a.name)}</b><small>${esc(a.mobile)}</small></div></div></td><td><span class="blood">${esc(a.blood)}</span></td><td>${esc(a.district)} / ${esc(a.upazila)}</td><td>${esc(a.profession||'—')}</td><td>${a.available===false?'<span class="status rejected">না</span>':'<span class="status approved">হ্যাঁ</span>'}</td><td><button class="btn btn-line btn-sm" onclick="openDetail('${esc(a.id)}')">দেখুন</button></td></tr>`).join(''):'<tr><td colspan="6" class="empty">এখনো কোনো ডোনার অনুমোদিত হয়নি।</td></tr>'}
function renderReqs(){const f=$('reqFilter').value;const list=sorted(reqs).filter(r=>f==='all'||r.status===f);
$('reqRows').innerHTML=list.length?list.map(r=>{const b=(l,s,c)=>`<button class="btn ${c} btn-sm" onclick="setReq('${esc(r.id)}','${s}')">${l}</button>`;
let act='';if(r.status==='pending')act=b('অনুমোদন','approved','btn-green')+b('বাতিল','rejected','btn-red');else if(r.status==='approved')act=b('পূরণ হয়েছে','fulfilled','btn-green')+b('বাতিল','rejected','btn-red');else act=b('আবার সক্রিয়','approved','btn-line');
return `<tr><td><span class="blood">${esc(r.blood)}</span></td><td>${esc(r.hospital)}</td><td>${bn(r.bags)}</td><td>${fmt(r.when,true)}</td><td><div class="person"><div><b>${esc(r.ownerName||'—')}</b><small>${esc(r.ownerMobile||'')}</small></div></div></td><td>${pill(RST,r.status)}</td><td><div class="actions">${act}</div></td></tr>`}).join(''):'<tr><td colspan="7" class="empty">কোনো রক্তের অনুরোধ নেই।</td></tr>'}
async function setReq(id,status){try{await S.updateRequest(id,{status,updatedAt:Date.now()});toast('অনুরোধের অবস্থা: '+RST[status][0])}catch(e){onErr(e)}}

/* ---------- detail modal ---------- */
async function openDetail(id){const a=apps.find(x=>x.id===id);if(!a)return;openId=id;
 const d=(l,v,full)=>`<div class="detail${full?' full':''}"><small>${l}</small><b>${esc(v||'—')}</b></div>`;
 const draw=n=>{$('detailContent').innerHTML=`<div class="detailgrid">${d('নাম',a.name)}${d('মোবাইল',a.mobile)}${d('অ্যাকাউন্টের ধরন',typeLabel(a.type))}${d('স্ট্যাটাস',ST[a.status]?ST[a.status][0]:a.status)}${d('জন্মতারিখ',a.dob)}${d('NID নম্বর',n?n.nid:'লোড হচ্ছে…')}${a.type==='donor'?d('রক্তের গ্রুপ',a.blood)+d('পেশা',a.profession):''}${d('জেলা',a.district)}${d('উপজেলা / থানা',a.upazila)}${d('ঠিকানা',a.address,true)}${a.type==='donor'?d('রক্তদানে আগ্রহের কারণ',a.reason,true):''}${d('আবেদনের সময়',fmt(a.createdAt,true),true)}</div>
<div class="nidgrid"><figure>${n&&n.front?`<img src="${esc(n.front)}" alt="NID সামনে" onclick="zoom(this)">`:''}<figcaption>NID সামনে (ঝাপসা; ক্লিকে বড় হবে)</figcaption></figure><figure>${n&&n.back?`<img src="${esc(n.back)}" alt="NID পেছনে" onclick="zoom(this)">`:''}<figcaption>NID পেছনে</figcaption></figure></div>`};
 draw(null);$('decisionNote').value=a.note||'';$('detailModal').classList.add('open');
 try{const n=await S.getNid(id);if(openId===id)draw(n||{nid:'—'})}catch(e){if(openId===id)draw({nid:'—'});onErr(e)}}
function zoom(img){const lb=$('lightbox');lb.querySelector('img').src=img.src;lb.classList.add('open')}
function closeDetail(){$('detailModal').classList.remove('open');openId=null}
async function decision(status){if(!openId||busy)return;const note=$('decisionNote').value.trim();
 if(status!=='approved'&&!note&&!confirm('কোনো নোট ছাড়াই এগিয়ে যাবেন?'))return;
 busy=true;
 try{await S.updateUser(openId,{status,note,reviewedAt:Date.now(),updatedAt:Date.now()});closeDetail();
  toast(status==='approved'?'অ্যাকাউন্ট অনুমোদিত হয়েছে।':status==='info'?'আরও তথ্য চাওয়া হয়েছে।':'আবেদন বাতিল হয়েছে।')}
 catch(e){onErr(e)}
 busy=false}
$('detailModal').addEventListener('click',e=>{if(e.target.id==='detailModal')closeDetail()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){closeDetail();$('lightbox').classList.remove('open')}});

/* ---------- ব্যাকআপ ---------- */
function exportData(){const safe=apps.map(a=>({...a}));
 const b=new Blob([JSON.stringify({users:safe,requests:reqs},null,2)],{type:'application/json'});
 const u=URL.createObjectURL(b);const a=document.createElement('a');a.href=u;a.download='raktiva-backup-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),1000)}
