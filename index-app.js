/* ===== RAKTIVA app logic (Single Account, Direct Activation, No Admin) ===== */
(function(){
const S=window.RStore;
const DAY_MS=86400000;
const ELIGIBILITY_DAYS=90; // ৩ মাস = ৯০ দিন

let saved=null;try{saved=localStorage.getItem('raktiva_lang')}catch(e){}
if(!saved){lang='bn'}

let me=null,allPosts=[],allDonors=[],offs=[],registering=false,goAfter=false,feedTab='all';
window.raktivaLoggedIn=false;
function saveSession(p){
 try{
  localStorage.setItem('raktiva_logged_in','1');
  if(p)localStorage.setItem('raktiva_cached_me',JSON.stringify(p));
 }catch(e){}
}
function clearSession(){
 try{
  localStorage.removeItem('raktiva_logged_in');
  localStorage.removeItem('raktiva_cached_me');
 }catch(e){}
}
try{
 if(localStorage.getItem('raktiva_logged_in')==='1'){
  window.raktivaLoggedIn=true;
  const raw=localStorage.getItem('raktiva_cached_me');
  if(raw)me=JSON.parse(raw);
 }
}catch(e){}

const L=(bn,en)=>lang==='en'?en:bn;
const $=id=>document.getElementById(id);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>lang==='bn'?String(n).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]):String(n);
const fmt=(v,withYear)=>{
 if(!v)return '';
 const d=new Date(v);if(isNaN(d))return esc(v);
 const o=withYear?{day:'numeric',month:'long',year:'numeric'}:{day:'numeric',month:'long',hour:'numeric',minute:'2-digit'};
 return d.toLocaleString(lang==='bn'?'bn-BD':'en-GB',o);
};
const AUTHED=['feed','search','notifications','profile'];
const digits=s=>String(s).replace(/[০-৯]/g,c=>'০১২৩৪৫৬৭৮৯'.indexOf(c)).replace(/\D/g,'');
const normMobile=s=>{let d=digits(s);if(d.length===13&&d.startsWith('88'))d=d.slice(2);return d};
const validMobile=m=>/^01[3-9]\d{8}$/.test(m);
const onErr=e=>{console.error(e);if(e&&e.code==='permission-denied')toast(S.errMsg(e,lang==='en'))};

if(!S.configured())setTimeout(()=>toast(L('Firebase কনফিগ বসানো হয়নি।','Firebase config is missing.')),500);

/* ---------- ৩ মাসের যোগ্যতা যাচাই হেল্পার ---------- */
function checkEligibility(user){
 if(!user)return {eligible:false,nextDate:null,daysLeft:0};
 if(user.everDonated==='no')return {eligible:true,nextDate:null,daysLeft:0};
 if(user.everDonated==='yes'&&user.lastDonateDate){
  const last=new Date(user.lastDonateDate+'T00:00:00');
  if(!isNaN(last)){
   const nextMs=last.getTime()+ELIGIBILITY_DAYS*DAY_MS;
   const now=Date.now();
   if(now>=nextMs)return {eligible:true,nextDate:new Date(nextMs),daysLeft:0};
   const daysLeft=Math.ceil((nextMs-now)/DAY_MS);
   return {eligible:false,nextDate:new Date(nextMs),daysLeft};
  }
 }
 return {eligible:false,nextDate:null,daysLeft:0,incomplete:true};
}

function canPostGiveBlood(){
 if(!me)return false;
 const el=checkEligibility(me);
 return me.willingToDonate===true && !!el.eligible;
}

function syncGivePostButton(){
 const btn=$('givePostBtn');
 if(!btn)return;
 const allowed=canPostGiveBlood();
 btn.disabled=!allowed;
 btn.classList.toggle('locked',!allowed);
 btn.setAttribute('aria-disabled',String(!allowed));
 btn.title=allowed
  ? L('রক্ত দেওয়ার পোস্ট করুন','Post to donate blood')
  : L('রক্ত দেওয়ার পোস্ট করতে আগে "আমি রক্ত দিতে আগ্রহী" টিকমার্ক সম্পন্ন করুন','Complete the "I am willing to donate blood" checklist first to post');
}

/* ---------- Screen & Modal Controls ---------- */
const _show=showScreen;
showScreen=function(id,el){
 if(AUTHED.includes(id)&&!me)id='home';
 _show(id,el);
 if(AUTHED.includes(id))renderAll();
};
openLogin=function(){
 if(me){showScreen('feed');return}
 $('loginModal').classList.add('open');
};
window.openPostModal=function(kind){
 if(!me){toast(L('পোস্ট করতে আগে লগইন করুন।','Please log in first to post.'));return}
 const targetKind=kind||'need';
 if(targetKind==='give'&&!canPostGiveBlood()){
  toast(L('রক্ত দেওয়ার পোস্ট করতে আগে "আমি রক্ত দিতে আগ্রহী" টিকমার্ক দিয়ে যোগ্যতা যাচাই সম্পন্ন করুন।','Complete the "I am willing to donate blood" eligibility check first to post.'));
  return;
 }
 switchPostForm(targetKind);
 if(me.blood&&$('givePostBlood'))$('givePostBlood').value=me.blood;
 if((me.upazila||me.district)&&$('givePostArea'))$('givePostArea').value=[me.upazila,me.district].filter(Boolean).join(', ');
 $('postModal').classList.add('open');
};
window.switchPostForm=function(kind){
 const isNeed=kind!=='give';
 if(!isNeed&&!canPostGiveBlood()){
  toast(L('আপনি এখনো রক্ত দেওয়ার পোস্ট করার জন্য যোগ্য নন।','You are not eligible to create a blood donation post yet.'));
  return;
 }
 $('tabNeedBtn').classList.toggle('active',isNeed);
 $('tabGiveBtn').classList.toggle('active',!isNeed);
 $('needBloodForm').style.display=isNeed?'block':'none';
 $('giveBloodForm').style.display=isNeed?'none':'block';
 $('postModalTitle').textContent=isNeed?L('রক্ত নেওয়ার আবেদন / পোস্ট','Request Blood Post'):L('রক্ত দেওয়ার পোস্ট','Donate Blood Post');
};
window.setFeedTab=function(tab,btn){
 feedTab=tab;
 document.querySelectorAll('[data-feedtab]').forEach(b=>b.classList.toggle('active',b===btn));
 renderPosts();
};
toggleLanguage=function(){lang=lang==='en'?'bn':'en';try{localStorage.setItem('raktiva_lang',lang)}catch(e){}applyLang();renderAll()};
window.logout=function(){clearSession();S.logout('user').catch(()=>{});me=null;window.raktivaLoggedIn=false;showScreen('home');renderAll()};

/* ---------- Firebase সংযোগ ---------- */
function stopAll(){offs.forEach(f=>f());offs=[]}
S.onAuth('user',user=>{
 stopAll();
 if(!user){
  clearSession();
  me=null;allPosts=[];allDonors=[];window.raktivaLoggedIn=false;
  renderAll();return;
 }
 window.raktivaLoggedIn=true;
 offs.push(S.watchProfile(user.uid,p=>{
  if(!p){
   clearSession();
   me=null;window.raktivaLoggedIn=false;
   if(!registering){toast(L('প্রোফাইল পাওয়া যায়নি। নতুন অ্যাকাউন্ট খুলুন।','Profile not found. Please register.'));S.logout('user').catch(()=>{})}
   renderAll();return;
  }
  me=p;
  saveSession(p);
  renderAll();
  const cur=document.querySelector('.screen.active');
  if(goAfter||!cur||cur.id==='home'||cur.id==='register'){goAfter=false;showScreen('feed')}
 },onErr));
 offs.push(S.watchPosts(list=>{allPosts=list;renderPosts();renderNotifs()},onErr));
 offs.push(S.watchDonors(list=>{allDonors=list;renderDonors()},onErr));
}).catch(onErr);

/* ---------- Rendering ---------- */
function renderAll(){
 $('loginWideBtn').textContent=me?T('আমার প্যানেলে যান'):T('লগইন');
 if(!me){
  syncGivePostButton();
  const cur=document.querySelector('.screen.active');
  if(cur&&AUTHED.includes(cur.id))_show('home');
  document.getElementById('bottomnav').classList.remove('show');
  return;
 }
 renderHeaderAndWilling();
 renderPosts();
 renderDonors();
 renderNotifs();
 renderProfile();
}

function renderHeaderAndWilling(){
 $('meBlood').textContent=me.blood||'♥';
 $('meName').textContent=me.name;
 $('meArea').textContent=[me.upazila,me.district].filter(Boolean).join(', ');

 const el=checkEligibility(me);
 const isWilling=me.willingToDonate===true;
 const badge=$('meDonorBadge');
 const chk=$('willingCheck');
 const statusBox=$('eligibilityStatus');

 if(isWilling&&el.eligible){
  badge.className='tag';
  badge.textContent=L('সক্রিয় ও যোগ্য রক্তদাতা','Active & Eligible Donor');
  chk.checked=true;
  chk.disabled=false;
  statusBox.innerHTML=`<div class="note ok">${L('আপনি এখন যোগ্য রক্তদাতা হিসেবে তালিকায় আছেন।','You are listed as an eligible blood donor.')}${me.everDonated==='yes'?` (${L('মোট রক্তদান','Total donations')}: ${num(me.donateCount||1)} ${L('বার','times')})`:''}</div>`;
 }else if(!el.eligible&&el.nextDate){
  badge.className='tag pending';
  badge.textContent=L('৩ মাস পূর্ণ হয়নি','3-month wait active');
  chk.checked=false;
  chk.disabled=true;
  statusBox.innerHTML=`<div class="note warn">${L(`শেষ রক্তদানের পর ৩ মাস পূর্ণ হয়নি। আপনি আগামী <b>${fmt(el.nextDate,true)}</b> তারিখ থেকে আবার রক্ত দিতে পারবেন (আর ${num(el.daysLeft)} দিন বাকি)।`,`3 months have not passed since your last donation. You will be eligible again from <b>${fmt(el.nextDate,true)}</b> (${num(el.daysLeft)} days left).`)}</div>`;
 }else{
  badge.className='tag gray';
  badge.textContent=L('দাতা হিসেবে নিষ্ক্রিয়','Not listed as donor');
  chk.checked=false;
  chk.disabled=false;
  statusBox.innerHTML='';
 }
 syncGivePostButton();
}

function renderPosts(){
 if(!me)return;
 let list=[...allPosts].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0));
 if(feedTab==='need')list=list.filter(p=>(p.postType||'need')==='need');
 else if(feedTab==='give')list=list.filter(p=>p.postType==='give');
 else if(feedTab==='mine')list=list.filter(p=>p.ownerId===me.id);

 const box=$('postsList');
 if(!list.length){
  box.innerHTML=`<div class="card"><p>${L('এই বিভাগে এখনো কোনো পোস্ট নেই।','No posts found in this tab yet.')}</p></div>`;
  return;
 }
 box.innerHTML=list.map(p=>{
  const isGive=p.postType==='give';
  const myGroup=p.blood===me.blood;
  const isMine=p.ownerId===me.id;
  return `<div class="card">
   <div class="request ${isGive?'offer-post':''}">
    <div class="blood">${esc(p.blood)}</div>
    <div style="flex:1;min-width:0">
     <span class="pill ${isGive?'green':''}">${isGive?L('রক্ত দিতে চান','Wants to Donate'):L('রক্ত প্রয়োজন','Need Blood')}</span>
     ${myGroup?`<span class="pill blue">${L('আপনার গ্রুপ','Your Group')}</span>`:''}
     ${!isGive&&p.bags?`<span class="pill gold">${num(p.bags)} ${L('ব্যাগ','Bags')}</span>`:''}
     <h3>${esc(p.hospital)}</h3>
     ${!isGive&&p.patientFor?`<p><b>${L('কার জন্য','Patient')}:</b> ${esc(p.patientFor)}</p>`:''}
     ${p.reason?`<p><b>${isGive?L('তথ্য','Details'):L('কেন লাগবে','Reason')}:</b> ${esc(p.reason)}</p>`:''}
     <p><b>${isGive?L('সম্ভাব্য সময়','Available time'):L('যে সময়ের মধ্যে লাগবে','Needed by')}:</b> ${fmt(p.when)}</p>
     <p style="font-size:11.5px;color:var(--muted)">${L('পোস্ট করেছেন','Posted by')}: ${esc(p.ownerName||'')} · ${fmt(p.createdAt)}</p>
     <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap">
      ${p.ownerMobile?`<a class="callbtn" href="tel:${esc(p.ownerMobile)}">📞 ${esc(p.ownerMobile)}</a>`:''}
      ${isMine?`<button type="button" class="btn btn-outline btn-sm" style="margin-top:8px" onclick="deleteMyPost('${esc(p.id)}')">${L('পোস্ট মুছুন','Delete')}</button>`:''}
     </div>
    </div>
   </div>
  </div>`;
 }).join('');
}

window.renderDonors=function(){
 if(!me)return;
 const bg=$('searchBlood').value;
 const dist=$('searchDistrict').value.trim().toLowerCase();

 const eligibleList=allDonors.filter(d=>{
  if(d.willingToDonate!==true)return false;
  if(!checkEligibility(d).eligible)return false;
  if(bg&&d.blood!==bg)return false;
  if(dist&&!String(d.district||'').toLowerCase().includes(dist)&&!String(d.upazila||'').toLowerCase().includes(dist))return false;
  return true;
 });

 const box=$('donorsList');
 if(!eligibleList.length){
  box.innerHTML=`<div class="card"><p>${L('এই ফিল্টারে কোনো যোগ্য রক্তদাতা পাওয়া যায়নি।','No eligible donors found for this filter.')}</p></div>`;
  return;
 }
 box.innerHTML=eligibleList.map(d=>{
  const countTxt=d.everDonated==='yes'?L(`আগে ${num(d.donateCount||1)} বার রক্ত দিয়েছেন`,`Donated ${num(d.donateCount||1)} time(s) before`):L('নতুন আগ্রহী দাতা','First-time willing donor');
  return `<div class="card">
   <div class="request offer-post">
    <div class="blood">${esc(d.blood||'♥')}</div>
    <div style="flex:1;min-width:0">
     <span class="pill green">${L('রক্তদানে প্রস্তুত','Ready to Donate')}</span>
     <span class="pill blue">${esc(d.district||'')}</span>
     <h3>${esc(d.name)}</h3>
     <p>${esc([d.upazila,d.district].filter(Boolean).join(', '))}</p>
     <p style="font-size:11.5px">${countTxt}</p>
     ${d.mobile?`<a class="callbtn" href="tel:${esc(d.mobile)}">📞 ${esc(d.mobile)}</a>`:''}
    </div>
   </div>
  </div>`;
 }).join('');
};

function renderNotifs(){
 if(!me)return;
 const el=checkEligibility(me);
 const items=[];
 if(me.willingToDonate===true&&el.eligible){
  allPosts
   .filter(p=>(p.postType||'need')==='need'&&p.blood===me.blood&&p.ownerId!==me.id)
   .forEach(p=>{
    items.push({
     ts:p.createdAt||0,
     text:L(`জরুরি! আপনার গ্রুপের (${p.blood}) রক্ত প্রয়োজন: ${p.hospital} (${num(p.bags||1)} ব্যাগ)`,
            `Urgent! Your blood group (${p.blood}) is needed at ${p.hospital} (${num(p.bags||1)} bag(s))`),
     sub:p.patientFor?`${L('কার জন্য','For')}: ${p.patientFor}`:''
    });
   });
 }
 if(!el.eligible&&el.nextDate){
  items.push({
   ts:Date.now(),
   text:L(`শেষ রক্তদানের পর ৩ মাস পূর্ণ হতে আর ${num(el.daysLeft)} দিন বাকি। আগামী ${fmt(el.nextDate,true)} তারিখ থেকে আপনি আবার যোগ্য দাতা হবেন।`,
          `${num(el.daysLeft)} days left to complete 3 months since your last donation. You will be eligible again from ${fmt(el.nextDate,true)}.`)
  });
 }
 items.sort((a,b)=>b.ts-a.ts);
 const box=$('notifList');
 box.innerHTML=items.length?items.map(i=>`<div class="card"><p style="color:var(--ink);font-size:13px;margin:0">${esc(i.text)}</p>${i.sub?`<p style="font-size:12px;margin:4px 0 0">${esc(i.sub)}</p>`:''}<p style="font-size:11px;margin-top:6px">${fmt(i.ts)}</p></div>`).join('')
 :`<div class="card"><p>${L('কোনো নতুন নোটিফিকেশন নেই। রক্ত দিতে আগ্রহী টিকমার্ক চালু থাকলে আপনার গ্রুপের রক্তের পোস্ট এলে এখানে নোটিফিকেশন পাবেন।','No new notifications. When you are an active eligible donor, matching blood requests will appear here.')}</p></div>`;
}

function renderProfile(){
 if(!me)return;
 const el=checkEligibility(me);
 const kv=(l,v)=>v?`<div class="kv"><span>${l}</span><b>${esc(v)}</b></div>`:'';
 let donorSummary=L('নিষ্ক্রিয়','Inactive');
 if(me.willingToDonate&&el.eligible)donorSummary=L('সক্রিয় ও যোগ্য','Active & Eligible');
 else if(!el.eligible&&el.nextDate)donorSummary=L(`অপেক্ষমাণ (${fmt(el.nextDate,true)} থেকে যোগ্য)`,`Waiting (Eligible from ${fmt(el.nextDate,true)})`);

 $('profileBox').innerHTML=`
 <div class="card profile"><div class="blood">${esc(me.blood||'♥')}</div><div><h3>${esc(me.name)}</h3><p>${esc(me.mobile)}</p><span class="tag ${me.willingToDonate&&el.eligible?'':'gray'}">${donorSummary}</span></div></div>
 <div class="card">
  ${kv(L('রক্তের গ্রুপ','Blood group'),me.blood)}
  ${kv(L('জন্মতারিখ','Date of birth'),me.dob?fmt(me.dob,true):'')}
  ${kv(L('পেশা','Profession'),me.profession)}
  ${kv(L('জেলা','District'),me.district)}
  ${kv(L('উপজেলা / থানা','Upazila / Thana'),me.upazila)}
  ${kv(L('ঠিকানা','Address'),me.address)}
  ${me.everDonated==='yes'?kv(L('মোট রক্তদান','Total donations'),num(me.donateCount||1)+L(' বার',' times')):''}
  ${me.everDonated==='yes'&&me.lastDonateDate?kv(L('শেষ রক্তদানের তারিখ','Last donation date'),fmt(me.lastDonateDate,true)):''}
  ${kv(L('অ্যাকাউন্ট খোলার তারিখ','Joined on'),fmt(me.createdAt,true))}
 </div>`;
}

/* ---------- "আমি রক্ত দিতে আগ্রহী" টিকমার্ক ও ৩ প্রশ্ন ---------- */
$('willingCheck').addEventListener('change',async e=>{
 if(!me)return;
 const checked=e.target.checked;
 const qBox=$('donorQuestions');
 if(checked){
  const el=checkEligibility(me);
  if(!el.eligible&&el.nextDate){
   e.target.checked=false;
   toast(L(`৩ মাস পূর্ণ না হওয়ায় এখন টিক দেওয়া যাবে না। আগামী ${fmt(el.nextDate,true)} থেকে দিতে পারবেন।`,`Cannot enable yet; 3 months not completed. Eligible from ${fmt(el.nextDate,true)}.`));
   return;
  }
  // প্রশ্ন ফর্ম খুলবে
  $('qEverDonated').value=me.everDonated||'';
  $('qDonateCount').value=me.donateCount||'';
  $('qLastDate').value=me.lastDonateDate||'';
  toggleDonateFields();
  qBox.classList.add('open');
 }else{
  qBox.classList.remove('open');
  try{
   await S.updateWilling(me.id,{willingToDonate:false});
   toast(L('রক্তদানের আগ্রহ বন্ধ করা হয়েছে।','Donor availability turned off.'));
  }catch(err){e.target.checked=true;toast(S.errMsg(err,lang==='en'))}
 }
});

function toggleDonateFields(){
 const isYes=$('qEverDonated').value==='yes';
 $('qCountWrap').style.display=isYes?'flex':'none';
 $('qDateWrap').style.display=isYes?'flex':'none';
 $('qDonateCount').required=isYes;
 $('qLastDate').required=isYes;
}
$('qEverDonated').addEventListener('change',toggleDonateFields);
$('cancelDonorQ').addEventListener('click',()=>{
 $('donorQuestions').classList.remove('open');
 if(!me.willingToDonate)$('willingCheck').checked=false;
});

$('donorQForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!me)return;
 const ever=$('qEverDonated').value;
 if(!ever)return;
 const btn=e.target.querySelector('[type=submit]');
 let patch={everDonated:ever,willingToDonate:true};

 if(ever==='yes'){
  const cnt=parseInt($('qDonateCount').value,10);
  const dt=$('qLastDate').value;
  if(!(cnt>=1&&cnt<=200))return toast(L('সঠিক রক্তদানের সংখ্যা দিন।','Enter a valid donation count.'));
  if(!dt)return toast(L('শেষ রক্তদানের তারিখ দিন।','Enter your last donation date.'));
  const last=new Date(dt+'T00:00:00');
  if(isNaN(last)||last.getTime()>Date.now())return toast(L('ভবিষ্যতের তারিখ দেওয়া যাবে না।','Future date is not allowed.'));

  patch.donateCount=cnt;
  patch.lastDonateDate=dt;

  const nextMs=last.getTime()+ELIGIBILITY_DAYS*DAY_MS;
  if(Date.now()<nextMs){
   patch.willingToDonate=false;
   btn.disabled=true;
   try{
    await S.updateWilling(me.id,patch);
    $('donorQuestions').classList.remove('open');
    $('willingCheck').checked=false;
    toast(L(`শেষ রক্তদানের পর ৩ মাস পূর্ণ হয়নি। আগামী ${fmt(new Date(nextMs),true)} তারিখ থেকে টিক দিতে পারবেন।`,`3 months have not passed since your last donation. You can enable from ${fmt(new Date(nextMs),true)}.`));
   }catch(err){toast(S.errMsg(err,lang==='en'))}
   btn.disabled=false;
   return;
  }
 }else{
  patch.donateCount=0;
  patch.lastDonateDate='';
 }

 btn.disabled=true;
 try{
  await S.updateWilling(me.id,patch);
  $('donorQuestions').classList.remove('open');
  toast(L('আপনি এখন যোগ্য রক্তদাতা হিসেবে যুক্ত হয়েছেন!','You are now listed as an eligible blood donor!'));
 }catch(err){toast(S.errMsg(err,lang==='en'))}
 btn.disabled=false;
});

/* ---------- Registration (Single Account) ---------- */
$('regForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const f=e.target,fd=new FormData(f),btn=f.querySelector('[type=submit]');
 const mobile=normMobile(fd.get('mobile'));
 if(!validMobile(mobile))return toast(L('সঠিক মোবাইল নম্বর দিন (যেমন 01XXXXXXXXX)।','Enter a valid mobile number (e.g. 01XXXXXXXXX).'));
 const age=(Date.now()-new Date(fd.get('dob')))/31557600000;
 if(isNaN(age)||age<18||age>65)return toast(L('বয়স ১৮ থেকে ৬৫ বছরের মধ্যে হতে হবে।','Age must be between 18 and 65 years.'));
 if(!fd.get('blood'))return toast(L('রক্তের গ্রুপ নির্বাচন করুন।','Please select your blood group.'));
 if(String(fd.get('password')).length<6)return toast(L('পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।','Password must be at least 6 characters.'));
 if(fd.get('password')!==fd.get('password2'))return toast(L('দুইটি পাসওয়ার্ড মিলছে না।','The two passwords do not match.'));

 btn.disabled=true;registering=true;
 try{
  goAfter=true;
  await S.register({
   name:String(fd.get('name')).trim(),
   mobile,
   dob:String(fd.get('dob')),
   blood:String(fd.get('blood')),
   profession:String(fd.get('profession')||''),
   district:String(fd.get('district')).trim(),
   upazila:String(fd.get('upazila')).trim(),
   address:String(fd.get('address')).trim()
  },String(fd.get('password')));
  f.reset();
  toast(L('অ্যাকাউন্ট সফলভাবে খোলা হয়েছে!','Account created successfully!'));
 }catch(err){
  goAfter=false;
  toast(err&&err.code?S.errMsg(err,lang==='en'):L('অ্যাকাউন্ট খোলা যায়নি। আবার চেষ্টা করুন।','Could not create account. Please try again.'));
 }
 registering=false;btn.disabled=false;
});

/* ---------- Login (Single Account) ---------- */
$('loginForm').addEventListener('submit',async e=>{
 e.preventDefault();
 const ins=e.target.querySelectorAll('input'),mobile=normMobile(ins[0].value),pw=ins[1].value,btn=e.target.querySelector('button');
 if(!validMobile(mobile))return toast(L('সঠিক মোবাইল নম্বর দিন।','Enter a valid mobile number.'));
 btn.disabled=true;goAfter=true;
 try{
  await S.login('user',mobile,pw);
  closeLogin();e.target.reset();
 }catch(err){
  goAfter=false;
  toast(err&&/invalid-credential|user-not-found|wrong-password/.test(err.code||'')?L('মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।','Incorrect mobile number or password.'):S.errMsg(err,lang==='en'));
 }
 btn.disabled=false;
});

/* ---------- Create Post: Need Blood ---------- */
$('needBloodForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!me)return;
 const fd=new FormData(e.target),btn=e.target.querySelector('button');
 const bags=parseInt(fd.get('bags'),10);
 if(!(bags>=1&&bags<=50))return toast(L('ব্যাগের সংখ্যা ১ থেকে ৫০-এর মধ্যে দিন।','Bags must be between 1 and 50.'));
 btn.disabled=true;
 try{
  await S.createPost({
   postType:'need',
   ownerId:me.id,
   ownerName:me.name,
   ownerMobile:me.mobile,
   blood:String(fd.get('blood')),
   bags,
   patientFor:String(fd.get('patientFor')).trim().slice(0,150),
   reason:String(fd.get('reason')).trim().slice(0,300),
   hospital:String(fd.get('hospital')).trim().slice(0,300),
   when:String(fd.get('when'))
  });
  e.target.reset();closePostModal();
  toast(L('রক্ত নেওয়ার পোস্ট প্রকাশিত হয়েছে।','Blood request post published.'));
 }catch(err){toast(err&&err.code?S.errMsg(err,lang==='en'):L('পোস্ট সংরক্ষণ করা যায়নি।','Could not save post.'))}
 btn.disabled=false;
});

/* ---------- Create Post: Give Blood ---------- */
$('giveBloodForm').addEventListener('submit',async e=>{
 e.preventDefault();
 if(!me||!canPostGiveBlood()){
  return toast(L('যোগ্যতা যাচাই ছাড়া রক্ত দেওয়ার পোস্ট করা যাবে না।','Blood donation post requires eligible donor status.'));
 }
 const fd=new FormData(e.target),btn=e.target.querySelector('button');
 btn.disabled=true;
 try{
  await S.createPost({
   postType:'give',
   ownerId:me.id,
   ownerName:me.name,
   ownerMobile:me.mobile,
   blood:String(fd.get('blood')),
   hospital:String(fd.get('hospital')).trim().slice(0,250),
   when:String(fd.get('when')),
   reason:String(fd.get('reason')||'').trim().slice(0,300)
  });
  e.target.reset();closePostModal();
  toast(L('রক্ত দেওয়ার পোস্ট প্রকাশিত হয়েছে।','Donor availability post published.'));
 }catch(err){toast(err&&err.code?S.errMsg(err,lang==='en'):L('পোস্ট সংরক্ষণ করা যায়নি।','Could not save post.'))}
 btn.disabled=false;
});

window.deleteMyPost=async function(id){
 if(!me)return;
 try{
  await S.deletePost(id);
  toast(L('পোস্ট মুছে ফেলা হয়েছে।','Post deleted.'));
 }catch(err){toast(S.errMsg(err,lang==='en'))}
};

/* ---------- অ্যাপ শেয়ার ---------- */
const LIVE_APP_URL='https://muminalmujahid1.github.io/raktiva/';
const SHARE_URL=window.Capacitor?LIVE_APP_URL:(window.location.origin+window.location.pathname.replace(/[^/]*$/,''));
window.shareRaktivaApp=async function(){
 const shareData={
  title:'RAKTIVA',
  text:L(
   'RAKTIVA — রক্ত দিন, জীবন বাঁচান। সহজে রক্তদাতা খুঁজুন এবং রক্তের পোস্ট করুন।',
   'RAKTIVA — Donate blood, save lives. Find donors and post blood requests easily.'
  ),
  url:SHARE_URL
 };

 if(navigator.share){
  try{
   await navigator.share(shareData);
   return;
  }catch(err){
   if(err&&err.name==='AbortError')return;
  }
 }

 try{
  await navigator.clipboard.writeText(`${shareData.text} ${shareData.url}`);
  toast(L('অ্যাপের লিংক কপি হয়েছে! এখন যেকোনো সোশ্যাল মিডিয়ায় পেস্ট করুন।','App link copied! Paste it on any social media.'));
 }catch(_){
  toast(L('লিংক কপি করা যায়নি, ব্রাউজার থেকে লিংক কপি করুন।','Could not copy link automatically.'));
 }
};

/* ---------- ইনস্টল ---------- */
const APK_URL='https://github.com/muminalmujahid1/raktiva-android/releases/latest/download/RAKTIVA.apk';
let dip=null;const ib=$('installBtn');
const ua=navigator.userAgent;
const isAndroid=/Android/i.test(ua);
const isIOS=/iPhone|iPad|iPod/i.test(ua)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
if(window.Capacitor||window.matchMedia('(display-mode: standalone)').matches||navigator.standalone)ib.hidden=true;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();dip=e});
window.addEventListener('appinstalled',()=>{ib.hidden=true;dip=null});
ib.addEventListener('click',async()=>{
 if(isAndroid){
  toast(L('ডাউনলোড শুরু হচ্ছে। শেষ হলে ফাইলটি খুলে ইনস্টল করুন।','Download is starting. Open the file when it finishes to install.'));
  window.location.href=APK_URL;return;
 }
 if(dip){dip.prompt();try{await dip.userChoice}catch(_){}dip=null;return}
 if(isIOS)return toast(L('Safari-তে Share বোতাম চেপে "Add to Home Screen" বাছুন।','In Safari, tap Share and choose "Add to Home Screen".'));
 toast(L('ব্রাউজারের মেনু থেকে "Install app" বাছুন।','Choose "Install app" from the browser menu.'));
});

/* ---------- অ্যান্ড্রয়েড অ্যাপের ব্যাক বাটন ---------- */
const nativeApp=window.Capacitor&&window.Capacitor.Plugins&&window.Capacitor.Plugins.App;
if(nativeApp)nativeApp.addListener('backButton',()=>{
 const popups=document.querySelectorAll('.modalback.open');
 if(popups.length){popups.forEach(m=>m.classList.remove('open'));return}
 const active=document.querySelector('.screen.active'),id=active?active.id:'home';
 if(id==='home'||id==='feed'){nativeApp.exitApp();return}
 if(me){showScreen('feed');return}
 showScreen('home');
});

applyLang();if(me){showScreen('feed')}else{renderAll()}
})();
