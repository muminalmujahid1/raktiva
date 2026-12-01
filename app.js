function showPage(id){document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));document.getElementById(id).classList.add('active');window.scrollTo(0,0)}
let accountType='donor';
function openRegistration(type){accountType=type;document.getElementById('regTitle').textContent=type==='donor'?'রক্ত দিন — Donor Account':'রক্ত নিন — Blood Request Account';document.getElementById('donorFields').style.display=type==='donor'?'grid':'none';document.querySelector('[name="blood"]').required=type==='donor';showPage('register')}
function toggleProfession(){const v=document.getElementById('profession').value;document.getElementById('professionDetail').firstChild.textContent=({Student:'শ্রেণি / প্রতিষ্ঠানের নাম', 'Job Holder':'চাকরির বিবরণ',Business:'ব্যবসার বিবরণ',Other:'পেশার বিবরণ'})[v]+' '}
function submitRegistration(e){e.preventDefault();alert('ডেমো: আবেদন জমা দেওয়ার স্ক্রিন দেখানো হচ্ছে। কোনো তথ্য সার্ভারে পাঠানো হয়নি।');showPage('submitted')}
function demoLogin(e){e.preventDefault();showPage('dashboard')}
if('serviceWorker' in navigator){window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}))}
