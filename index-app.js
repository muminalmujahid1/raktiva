/* ===== RAKTIVA app logic (Firebase) — index.html-এর জন্য ===== */
(function(){
const S=window.RStore;
Object.assign(EN,{
'পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)':'Password (at least 6 characters)','পাসওয়ার্ড আবার দিন':'Confirm password',
'আবেদনে দেওয়া মোবাইল নম্বরই আপনার Login ID।':'The mobile number you applied with is your Login ID.',
'আমার প্যানেলে যান':'Go to my panel','অ্যাকাউন্টের ধরন':'Account type','রক্তদাতা (রক্ত দিন)':'Blood donor (Give blood)','রক্তগ্রহীতা (রক্ত নিন)':'Blood requester (Need blood)',
'আমার আবেদন':'My Requests','কীভাবে কাজ করে':'How it works','অ্যাকাউন্ট খুলুন':'Create an account','NID দিয়ে পরিচয় জমা দিন':'Submit your identity with NID','যাচাই ও অনুমোদন':'Verification & approval','অ্যাডমিন তথ্য যাচাই করে অনুমোদন দেন':'The admin verifies and approves','রক্ত দিন বা নিন':'Give or get blood','অনুমোদিত অনুরোধে সরাসরি যোগাযোগ করুন':'Contact directly on approved requests','সব রক্তের গ্রুপের রক্তদাতা ও রক্তগ্রহীতা এক জায়গায়। আপনার তথ্য নিরাপদ।':'Donors and requesters of every blood group in one place. Your data is safe.',
'আপনার তথ্য নিরাপদ সার্ভারে সংরক্ষিত থাকে। মোবাইল নম্বরই আপনার Login ID।':'Your data is stored on a secure server. Your mobile number is your Login ID.',
'আপনার NID ও ব্যক্তিগত তথ্য প্রকাশ্যে দেখানো হবে না; শুধু অ্যাডমিন যাচাইয়ের জন্য দেখতে পারবেন।':'Your NID and personal information are never shown publicly; only the admin can view them for verification.'
});
/* ডিফল্ট ভাষা বাংলা */
let saved=null;try{saved=localStorage.getItem('raktiva_lang')}catch(e){}
if(!saved){lang='bn'}
/* ডেমো-মোডের নোট বদলে দিন */
const ln=document.querySelector('#loginModal .note');if(ln)ln.textContent='আপনার তথ্য নিরাপদ সার্ভারে সংরক্ষিত থাকে। মোবাইল নম্বরই আপনার Login ID।';
const rn=document.querySelector('#register .note');if(rn)rn.textContent='আপনার NID ও ব্যক্তিগত তথ্য প্রকাশ্যে দেখানো হবে না; শুধু অ্যাডমিন যাচাইয়ের জন্য দেখতে পারবেন।';

let me=null,mine=[],open=[],offs=[],offOpen=null,registering=false,goAfter=false,wantType=null;
const L=(bn,en)=>lang==='en'?en:bn;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>lang==='bn'?String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]):String(n);
const fmt=(v,withYear)=>{const d=new Date(v);if(isNaN(d))return esc(v);const o=withYear?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'};return d.toLocaleString(lang==='bn'?'bn-BD':'en-GB',o)};
const AUTHED=['donor','requests','notifications','profile'];
const stAcc={pending:['যাচাই অপেক্ষমাণ','Verification pending','pending'],approved:['যাচাইকৃত','Verified',''],rejected:['আবেদন বাতিল','Application rejected','pending'],info:['আরও তথ্য প্রয়োজন','More info needed','pending']};
const stReq={pending:['অনুমোদনের অপেক্ষায়','Awaiting approval','gold'],approved:['সক্রিয়','Active','blue'],rejected:['বাতিল','Rejected','gray'],fulfilled:['পূরণ হয়েছে','Fulfilled','green']};
const digits=s=>String(s).replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/\D/g,'');
const normMobile=s=>{let d=digits(s);if(d.length===13&&d.startsWith('88'))d=d.slice(2);return d};
const validMobile=m=>/^01[3-9]\d{8}$/.test(m);
const onErr=e=>{console.error(e);if(e&&e.code==='permission-denied')toast(S.errMsg(e,lang==='en'))};

if(!S.configured())setTimeout(()=>toast(L('Firebase কনফিগ বসানো হয়নি।','Firebase config is missing.')),500);

/* screen guard */
const _show=showScreen;
showScreen=function(id,el){
 if(AUTHED.includes(id)&&!me)id='home';
 if(id==='donor'&&me&&me.type==='requester')id='requests';
 if(id==='requests'&&me&&me.type==='donor')id='donor';
 _show(id,el);
 if(AUTHED.includes(id))renderAll();
};
openLogin=function(){if(me){showScreen(me.type==='donor'?'donor':'requests');return}$('loginModal').classList.add('open')};
const _openReq=openRequest;
openRequest=function(){
 if(!me||me.status!=='approved'){toast(L('আপনার অ্যাকাউন্ট অনুমোদনের পর রক্তের আবেদন করতে পারবেন।','You can request blood once your account is approved.'));return}
 if(me.type!=='requester'){toast(L('রক্তের আবেদন শুধু রক্তগ্রহীতা অ্যাকাউন্ট থেকে করা যায়।','Blood requests can only be made from a requester account.'));return}
 _openReq();
};
toggleLanguage=function(){lang=lang==='en'?'bn':'en';try{localStorage.setItem('raktiva_lang',lang)}catch(e){}applyLang();renderAll()};
window.logout=function(){S.logout('user').catch(()=>{});me=null;showScreen('home');renderAll()};

/* ---------- Firebase সংযোগ ---------- */
function stopAll(){offs.forEach(f=>f());offs=[];if(offOpen){offOpen();offOpen=null}}
S.onAuth('user',user=>{
 stopAll();me=null;mine=[];open=[];
 if(!user){renderAll();return}
 offs.push(S.watchProfile(user.uid,p=>{
  if(!p){
   me=null;
   if(!registering){toast(L('প্রোফাইল পাওয়া যায়নি। আবার আবেদন করুন।','Profile not found. Please apply again.'));S.logout('user').catch(()=>{})}
   renderAll();return;
  }
  /* লগইনের সময় বাছা ধরনের সাথে অ্যাকাউন্টের ধরন না মিললে বের করে দেওয়া হবে */
  if(wantType&&p.type!==wantType){
   wantType=null;goAfter=false;me=null;
   toast(L('Login ID, পাসওয়ার্ড বা অ্যাকাউন্টের ধরন সঠিক নয়।','Incorrect Login ID, password or account type.'));
   S.logout('user').catch(()=>{});
   renderAll();return;
  }
  wantType=null;
  me=p;
  const isDonorOk=me.status==='approved'&&me.type==='donor';
  if(isDonorOk&&!offOpen)offOpen=S.watchOpen(r=>{open=r;renderAll()},onErr);
  if(!isDonorOk&&offOpen){offOpen();offOpen=null;open=[]}
  renderAll();
  if(goAfter){goAfter=false;showScreen(me.type==='donor'?'donor':'requests')}
 },onErr));
 offs.push(S.watchMine(user.uid,r=>{mine=r;renderAll()},onErr));
}).catch(onErr);

/* ---------- rendering ---------- */
function renderAll(){
 $('loginWideBtn').textContent=me?T('আমার প্যানেলে যান'):T('লগইন');
 if(!me){const cur=document.querySelector('.screen.active');if(cur&&AUTHED.includes(cur.id))_show('home');document.getElementById('bottomnav').classList.remove('show');return}
 document.querySelectorAll('.navitem[data-for]').forEach(n=>{n.style.display=n.dataset.for===me.type?'':'none'});
 renderDonor();renderRequests();renderNotifs();renderProfile();
}
function noteHtml(n){return n?`<div class="note"><b>${L('অ্যাডমিনের নোট','Admin note')}:</b> ${esc(n)}</div>`:''}
function renderDonor(){
 if(me.type!=='donor')return;
 $('donorBlood').textContent=me.blood||'♥';
 $('donorName').textContent=me.name;
 $('donorArea').textContent=[me.upazila,me.district].filter(Boolean).join(', ');
 const st=stAcc[me.status]||stAcc.pending,tg=$('donorTag');tg.className='tag'+(st[2]?' '+st[2]:'');tg.textContent=L(st[0],st[1]);
 $('availability').classList.toggle('on',me.available!==false);
 const box=$('donorRequests');
 if(me.status!=='approved'){box.innerHTML=`<div class="card"><p>${L('আপনার অ্যাকাউন্ট অনুমোদিত হলে রক্তের আবেদনগুলো এখানে দেখতে পারবেন।','Blood requests will appear here once your account is approved.')}</p>${noteHtml(me.note)}</div>`;return}
 const list=[...open].sort((a,b)=>(b.blood===me.blood)-(a.blood===me.blood)||b.createdAt-a.createdAt);
 box.innerHTML=list.length?list.map(r=>
  `<div class="card"><div class="request"><div class="blood">${esc(r.blood)}</div><div>${r.blood===me.blood?`<span class="pill green">${L('আপনার গ্রুপ','Your group')}</span>`:''}<span class="pill blue">${L('সক্রিয়','Active')}</span><h3>${esc(r.hospital)}</h3><p>${num(r.bags)} ${L('ব্যাগ','bags')} · ${fmt(r.when)}</p>${r.ownerMobile&&me.available!==false?`<p><a href="tel:${esc(r.ownerMobile)}">📞 ${esc(r.ownerMobile)}</a> · ${esc(r.ownerName||'')}</p>`:''}</div></div></div>`).join('')
 :`<div class="card"><p>${T('এখানে অনুমোদিত ও সক্রিয় রক্তের আবেদনগুলো দেখানো হবে।')}</p></div>`;
}
function renderRequests(){
 const box=$('myRequests');
 if(me.status!=='approved'){box.innerHTML=`<div class="card"><p>${L('আপনার অ্যাকাউন্ট অনুমোদনের পর রক্তের আবেদন করতে পারবেন।','You can request blood once your account is approved.')}</p>${noteHtml(me.note)}</div>`;return}
 const list=[...mine].sort((a,b)=>b.createdAt-a.createdAt);
 box.innerHTML=list.length?list.map(r=>{const s=stReq[r.status]||stReq.pending;
  return `<div class="card"><div class="request"><div class="blood">${esc(r.blood)}</div><div><span class="pill ${s[2]}">${L(s[0],s[1])}</span><h3>${esc(r.hospital)}</h3><p>${num(r.bags)} ${L('ব্যাগ','bags')} · ${fmt(r.when)}</p>${noteHtml(r.note)}</div></div></div>`}).join('')
 :`<div class="card"><p>${L('আপনি এখনো কোনো রক্তের আবেদন করেননি।','You have not made any blood requests yet.')}</p></div>`;
}
function renderNotifs(){
 const acc={pending:L('আপনার অ্যাকাউন্টের আবেদন যাচাই করা হচ্ছে।','Your account application is under review.'),approved:L('আপনার অ্যাকাউন্ট অনুমোদিত হয়েছে।','Your account has been approved.'),rejected:L('আপনার অ্যাকাউন্টের আবেদন বাতিল হয়েছে।','Your account application was rejected.'),info:L('অ্যাডমিন আরও তথ্য চেয়েছেন।','The admin has asked for more information.')};
 const items=[{ts:me.updatedAt||me.createdAt,text:acc[me.status]||acc.pending,note:me.note}];
 mine.forEach(r=>{const s=stReq[r.status]||stReq.pending;items.push({ts:r.updatedAt||r.createdAt,text:L(`আপনার ${r.blood} রক্তের আবেদন (${r.hospital}): ${s[0]}`,`Your ${r.blood} blood request (${r.hospital}): ${s[1]}`),note:r.note})});
 if(me.type==='donor'&&me.status==='approved')open.filter(r=>r.blood===me.blood&&r.ownerId!==me.id).forEach(r=>items.push({ts:r.updatedAt||r.createdAt,text:L(`আপনার গ্রুপের (${r.blood}) রক্তের প্রয়োজন: ${r.hospital}`,`Your blood group (${r.blood}) is needed: ${r.hospital}`)}));
 items.sort((a,b)=>b.ts-a.ts);
 $('notifList').innerHTML=items.map(i=>`<div class="card"><p style="color:var(--ink);font-size:13px;margin:0">${esc(i.text)}</p>${noteHtml(i.note)}<p style="font-size:11px;margin-top:6px">${fmt(i.ts)}</p></div>`).join('');
}
function renderProfile(){
 const st=stAcc[me.status]||stAcc.pending;
 const kv=(l,v)=>v?`<div class="kv"><span>${l}</span><b>${esc(v)}</b></div>`:'';
 $('profileBox').innerHTML=`<div class="card profile"><div class="blood">${esc(me.blood||'♥')}</div><div><h3>${esc(me.name)}</h3><p>${esc(me.mobile)}</p><span class="tag${st[2]?' '+st[2]:''}">${L(st[0],st[1])}</span></div></div>
 <div class="card">${kv(L('অ্যাকাউন্টের ধরন','Account type'),me.type==='donor'?L('রক্তদাতা','Blood donor'):L('রক্তগ্রহীতা','Blood requester'))}${kv(L('জন্মতারিখ','Date of birth'),me.dob?fmt(me.dob,true):'')}${kv(L('পেশা','Profession'),me.profession)}${kv(L('জেলা','District'),me.district)}${kv(L('উপজেলা / থানা','Upazila / Thana'),me.upazila)}${kv(L('ঠিকানা','Address'),me.address)}${kv(L('আবেদনের তারিখ','Applied on'),fmt(me.createdAt,true))}${noteHtml(me.note)}</div>`;
}

/* ---------- registration ---------- */
$('regForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const f=e.target,fd=new FormData(f),type=$('regType').value||'donor',btn=f.querySelector('[type=submit]');
 const mobile=normMobile(fd.get('mobile'));
 if(!validMobile(mobile))return toast(L('সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)।','Enter a valid mobile number (e.g. 01XXXXXXXXX).'));
 const nid=digits(fd.get('nid'));
 if(!/^(\d{10}|\d{13}|\d{17})$/.test(nid))return toast(L('সঠিক NID নম্বর দিন (১০, ১৩ বা ১৭ অঙ্ক)।','Enter a valid NID number (10, 13 or 17 digits).'));
 const age=(Date.now()-new Date(fd.get('dob')))/31557600000;
 if(isNaN(age)||age<18||(type==='donor'&&age>65))return toast(L('রক্তদাতার বয়স ১৮–৬৫ এবং আবেদনকারীর বয়স কমপক্ষে ১৮ হতে হবে।','Donors must be 18–65 and applicants at least 18.'));
 if(String(fd.get('password')).length<6)return toast(L('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।','Password must be at least 6 characters.'));
 if(fd.get('password')!==fd.get('password2'))return toast(L('দুইটি পাসওয়ার্ড মিলছে না।','The two passwords do not match.'));
 btn.disabled=true;registering=true;
 try{
  const front=await S.compressImage(f.elements['nidFront'].files[0]);
  const back=await S.compressImage(f.elements['nidBack'].files[0]);
  const d=type==='donor';
  goAfter=true;
  await S.register({type,name:String(fd.get('name')).trim(),mobile,dob:String(fd.get('dob')),district:String(fd.get('district')).trim(),upazila:String(fd.get('upazila')).trim(),address:String(fd.get('address')).trim(),
   blood:d?fd.get('blood'):'',profession:d?fd.get('profession'):'',reason:d?String(fd.get('reason')||'').trim():''},String(fd.get('password')),{number:nid,front,back});
  f.reset();
  toast(L('আবেদন জমা হয়েছে। অ্যাডমিন অনুমোদনের অপেক্ষায়।','Application submitted. Waiting for admin approval.'));
 }catch(err){goAfter=false;toast(err&&err.code?S.errMsg(err,lang==='en'):L('আবেদন সংরক্ষণ করা যায়নি। ছবি ঠিক আছে কিনা দেখে আবার চেষ্টা করুন।','Could not save the application. Check the photos and try again.'))}
 registering=false;btn.disabled=false;
});

/* ---------- login ---------- */
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const ins=e.target.querySelectorAll('input'),mobile=normMobile(ins[0].value),pw=ins[1].value,btn=e.target.querySelector('button');
 if(!validMobile(mobile))return toast(L('Login ID বা পাসওয়ার্ড সঠিক নয়।','Incorrect Login ID or password.'));
 btn.disabled=true;goAfter=true;
 const type=$('loginType').value;
 wantType=type==='requester'?'requester':'donor';
 /* বাছা ধরনের আইডি আগে চেষ্টা হবে; পুরোনো অ্যাকাউন্টের জন্য অন্যটিও দেখা হবে। লগইনের পর প্রোফাইলের ধরন মিলিয়ে দেখা হয় */
 const ids=type==='requester'?[mobile+'-r',mobile]:[mobile,mobile+'-r'];
 try{
  let ok=false,last=null;
  for(const id of ids){
   try{await S.login('user',id,pw);ok=true;break}
   catch(er){last=er;if(!/invalid-credential|user-not-found|wrong-password/.test(er.code||''))throw er}
  }
  if(!ok)throw last;
  closeLogin();e.target.reset();
 }
 catch(err){goAfter=false;wantType=null;toast(err&&/invalid-credential|user-not-found|wrong-password/.test(err.code||'')?L('Login ID, পাসওয়ার্ড বা অ্যাকাউন্টের ধরন সঠিক নয়।','Incorrect Login ID, password or account type.'):S.errMsg(err,lang==='en'))}
 btn.disabled=false;
});

/* ---------- new blood request ---------- */
$('requestForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!me||me.status!=='approved'){closeRequest();return}
 const v=[...e.target.querySelectorAll('select,input')].map(x=>x.value);
 const bags=parseInt(v[1],10);
 if(!(bags>=1&&bags<=50))return toast(L('ব্যাগের সংখ্যা ১ থেকে ৫০-এর মধ্যে দিন।','Bags must be between 1 and 50.'));
 const btn=e.target.querySelector('button');btn.disabled=true;
 try{
  await S.createRequest({ownerId:me.id,ownerName:me.name,ownerMobile:me.mobile,blood:v[0],bags,hospital:v[2].trim().slice(0,300),when:v[3]});
  e.target.reset();closeRequest();
  toast(L('আবেদন জমা হয়েছে। অ্যাডমিন অনুমোদনের পর ডোনাররা দেখতে পাবেন।','Request submitted. Donors will see it once the admin approves.'));
 }catch(err){toast(err&&err.code?S.errMsg(err,lang==='en'):L('আবেদন সংরক্ষণ করা যায়নি।','Could not save the request.'))}
 btn.disabled=false;
});

/* ---------- availability switch ---------- */
$('availability').addEventListener('click',async()=>{
 if(!me)return;const sw=$('availability'),on=sw.classList.contains('on');
 try{await S.setAvailable(me.id,on)}catch(err){sw.classList.toggle('on',!on);toast(S.errMsg(err,lang==='en'))}
});

/* ---------- ইনস্টল ---------- */
const APK_URL='https://github.com/muminalmujahid1/raktiva-android/releases/latest/download/RAKTIVA.apk';
let dip=null;const ib=$('installBtn');
const ua=navigator.userAgent;
const isAndroid=/Android/i.test(ua);
const isIOS=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
/* অ্যাপের ভেতরে বা ইনস্টল করা অবস্থায় বোতাম লুকানো থাকবে */
if(window.Capacitor||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)ib.hidden=true;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e});
window.addEventListener('appinstalled',()=>{ib.hidden=true;dip=null});
ib.addEventListener('click',async()=>{
 if(isAndroid){ /* Android: সরাসরি APK ডাউনলোড */
  toast(L('ডাউনলোড শুরু হচ্ছে। শেষ হলে ফাইলটি খুলে ইনস্টল করুন।','Download is starting. Open the file when it finishes to install.'));
  window.location.href=APK_URL;return;
 }
 if(dip){dip.prompt();try{await dip.userChoice}catch(_){}dip=null;return} /* কম্পিউটার */
 if(isIOS)return toast(L('Safari-তে Share বোতাম চেপে "Add to Home Screen" বাছুন।','In Safari, tap Share and choose "Add to Home Screen".'));
 toast(L('ব্রাউজারের মেনু থেকে "Install app" বাছুন।','Choose "Install app" from the browser menu.'));
});

/* ---------- অ্যান্ড্রয়েড অ্যাপের ব্যাক বাটন ---------- */
const nativeApp=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
if(nativeApp)nativeApp.addListener('backButton',()=>{
 const popups=document.querySelectorAll('.modalback.open');
 if(popups.length){popups.forEach(m=>m.classList.remove('open'));return}
 const active=document.querySelector('.screen.active'),id=active?active.id:'home';
 if(id==='home'){nativeApp.exitApp();return}
 if((id==='notifications'||id==='profile')&&me){showScreen(me.type==='donor'?'donor':'requests');return}
 showScreen('home');
});

applyLang();renderAll();
})();
