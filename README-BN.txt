RAKTIVA Web App — Sample Prototype

এটি একটি প্রাথমিক ডিজাইন/ফ্রন্টএন্ড নমুনা। GitHub Pages-এ প্রকাশ করে স্ক্রিন ও নেভিগেশন দেখা যাবে।

ফাইলগুলো:
- index.html: হোমপেজ, Donor/Blood Request registration, login ও demo dashboard
- admin.html: নমুনা Admin Panel
- style.css: ডিজাইন ও মোবাইল responsive layout
- app.js: পেজ বদলানো ও demo interaction
- manifest.json: PWA install metadata
- sw.js: basic offline cache
- assets/icon.svg: নমুনা অ্যাপ আইকন

চালানোর নিয়ম:
1. ZIP extract করুন।
2. সব ফাইল ও assets ফোল্ডার GitHub repository-র root-এ রাখুন।
3. GitHub repository Settings > Pages থেকে branch (সাধারণত main) এবং /(root) নির্বাচন করে Save করুন।
4. প্রকাশিত Pages URL খুলে নমুনাটি দেখুন।

সতর্কতা:
- এটি production-ready নয়।
- Login, account approval, database, donor matching, real notifications এবং secure NID upload এখনো কাজ করে না।
- কোনো বাস্তব NID/ব্যক্তিগত তথ্য এই ডেমোতে দেবেন না।
- বাস্তব ব্যবহারের আগে নিরাপদ backend, database, private storage, admin authentication, access control এবং privacy/retention policy লাগবে।
- এই নমুনা থেকে Android APK তৈরি করা হয়নি; এটি শুধু Web App/PWA prototype।
