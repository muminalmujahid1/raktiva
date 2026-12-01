/* RAKTIVA data layer — Firebase Authentication + Cloud Firestore (Single Account, No Admin)
   ডেটা-মডেল:
     users/{uid}     ব্যবহারকারীর প্রোফাইল ও রক্তদানের যোগ্যতার তথ্য
     requests/{id}   রক্ত নেওয়ার ও রক্ত দেওয়ার সব পোস্ট (postType: 'need' | 'give')
   লগইন আইডি = মোবাইল নম্বর; Firebase Auth-এ "<মোবাইল>@raktiva.local" ইমেইল হিসেবে থাকে। */
(function () {
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const MAIL = '@raktiva.local';
  const cfgOk = () => {
    const c = window.RAKTIVA_FIREBASE;
    return !!(c && c.apiKey && c.projectId && !/PASTE/i.test(c.apiKey + c.projectId));
  };
  const boots = {};
  function boot(name) {
    if (!boots[name]) {
      boots[name] = (async () => {
        if (!cfgOk()) { const e = new Error('Firebase config missing'); e.code = 'raktiva/no-config'; throw e; }
        const [A, Au, F] = await Promise.all([
          import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js')
        ]);
        const app = A.initializeApp(window.RAKTIVA_FIREBASE, name);
        return { auth: Au.getAuth(app), db: F.getFirestore(app), Au, F };
      })().catch(e => { delete boots[name]; throw e; });
    }
    return boots[name];
  }
  const docs = s => s.docs.map(d => ({ id: d.id, ...d.data() }));
  const mailOf = id => (String(id).indexOf('@') > -1 ? String(id).trim() : String(id).trim() + MAIL);

  function watch(name, build, cb, err) {
    let off = null, dead = false;
    boot(name).then(({ db, F }) => {
      if (dead) return;
      off = F.onSnapshot(build(db, F),
        s => cb(s.docs ? docs(s) : (s.exists() ? { id: s.id, ...s.data() } : null)),
        e => { console.error(e); if (err) err(e); });
    }).catch(e => { if (err) err(e); });
    return () => { dead = true; if (off) off(); };
  }

  const ERR = {
    'auth/email-already-in-use': ['এই মোবাইল নম্বর দিয়ে আগেই অ্যাকাউন্ট খোলা হয়েছে। লগইন করুন।', 'An account already exists with this mobile number. Please log in.'],
    'auth/invalid-credential': ['মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।', 'Incorrect mobile number or password.'],
    'auth/user-not-found': ['মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।', 'Incorrect mobile number or password.'],
    'auth/wrong-password': ['মোবাইল নম্বর বা পাসওয়ার্ড সঠিক নয়।', 'Incorrect mobile number or password.'],
    'auth/invalid-email': ['মোবাইল নম্বর সঠিক নয়।', 'Invalid mobile number.'],
    'auth/too-many-requests': ['অনেকবার চেষ্টা করা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।', 'Too many attempts. Please try again later.'],
    'auth/network-request-failed': ['ইন্টারনেট সংযোগ পাওয়া যাচ্ছে না।', 'No internet connection.'],
    'auth/weak-password': ['পাসওয়ার্ড দুর্বল; কমপক্ষে ৬ অক্ষর দিন।', 'Password is too weak (min 6 characters).'],
    'auth/operation-not-allowed': ['Firebase Console-এ Email/Password লগইন চালু করা হয়নি।', 'Email/Password sign-in is not enabled in Firebase.'],
    'auth/unauthorized-domain': ['এই ডোমেইন Firebase-এর Authorized domains-এ যোগ করা হয়নি।', 'This domain is not in Firebase Authorized domains.'],
    'permission-denied': ['অনুমতি নেই (Firestore Rules দেখুন)।', 'Permission denied (check Firestore rules).'],
    'unavailable': ['সার্ভারে সংযোগ করা যাচ্ছে না।', 'Server unavailable.'],
    'raktiva/no-config': ['Firebase কনফিগ বসানো হয়নি।', 'Firebase config is missing.']
  };

  window.RStore = {
    configured: cfgOk,
    errMsg(e, en) {
      const m = ERR[(e && e.code) || ''] || ['কিছু একটা সমস্যা হয়েছে। আবার চেষ্টা করুন।', 'Something went wrong. Please try again.'];
      return en ? m[1] : m[0];
    },

    async onAuth(name, cb) { const { auth, Au } = await boot(name); return Au.onAuthStateChanged(auth, cb); },
    async login(name, id, pw) { const { auth, Au } = await boot(name); return (await Au.signInWithEmailAndPassword(auth, mailOf(id), pw)).user; },
    async logout(name) { const { auth, Au } = await boot(name); await Au.signOut(auth); },

    /* সরাসরি একক অ্যাকাউন্ট খোলা */
    async register(p, pw) {
      const { auth, db, Au, F } = await boot('user');
      const cred = await Au.createUserWithEmailAndPassword(auth, p.mobile + MAIL, pw);
      const uid = cred.user.uid;
      try {
        const now = Date.now(), prof = {};
        Object.keys(p).forEach(k => { if (p[k] !== '' && p[k] != null) prof[k] = p[k]; });
        await F.setDoc(F.doc(db, 'users', uid), Object.assign(prof, {
          willingToDonate: false,
          everDonated: '',
          donateCount: 0,
          lastDonateDate: '',
          createdAt: now,
          updatedAt: now
        }));
      } catch (e) { try { await cred.user.delete(); } catch (_) {} throw e; }
      return uid;
    },

    watchProfile: (uid, cb, err) => watch('user', (db, F) => F.doc(db, 'users', uid), cb, err),
    watchDonors: (cb, err) => watch('user', (db, F) => F.query(F.collection(db, 'users'), F.where('willingToDonate', '==', true)), cb, err),
    watchPosts: (cb, err) => watch('user', (db, F) => F.collection(db, 'requests'), cb, err),

    async updateWilling(uid, patch) {
      const { db, F } = await boot('user');
      await F.updateDoc(F.doc(db, 'users', uid), Object.assign({}, patch, { updatedAt: Date.now() }));
    },

    async createPost(post) {
      const { db, F } = await boot('user');
      await F.addDoc(F.collection(db, 'requests'), Object.assign({}, post, {
        status: 'approved',
        createdAt: Date.now()
      }));
    },

    async deletePost(id) {
      const { db, F } = await boot('user');
      await F.deleteDoc(F.doc(db, 'requests', id));
    }
  };
})();
