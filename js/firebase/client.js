const firebaseConfig={
  apiKey:'AIzaSyDX7N7zYMveYjq8IXpy7LFoKNpYTrRJ274',
  authDomain:'division-cadb5.firebaseapp.com',
  projectId:'division-cadb5',
  storageBucket:'division-cadb5.firebasestorage.app',
  messagingSenderId:'944034640011',
  appId:'1:944034640011:web:e745defaf9332aeb70e48e'
};


const FB_METHODS=['Cash','Transfer','Shopee','TikTok'];
const FB_COL={products:'products',transactions:'transactions',cash:'cash_flows',admins:'admins'};

let fbAuth=null;
let fbDb=null;

function fbError(code,message){
  const e=new Error(message);
  e.code=code;
  return e;
}
function fbConfigured(){
  return !!(firebaseConfig.apiKey&&firebaseConfig.projectId&&firebaseConfig.appId);
}
function fbInit(){
  if(fbDb)return true;
  if(typeof firebase==='undefined'||!fbConfigured())return false;
  if(!firebase.apps.length)firebase.initializeApp(firebaseConfig);
  fbAuth=firebase.auth();
  fbDb=firebase.firestore();
  try{fbDb.enablePersistence({synchronizeTabs:true}).catch(()=>{})}catch(e){}
  return true;
}
function fbNeed(){
  if(!fbInit())throw fbError('belum-dikonfigurasi','Firebase belum dikonfigurasi. Isi firebaseConfig di js/firebase/client.js.');
}
function fbErrMsg(e){
  const c=e&&e.code?String(e.code):'';
  const map={
    'auth/invalid-email':'Format email tidak valid',
    'auth/user-not-found':'Email atau password salah',
    'auth/wrong-password':'Email atau password salah',
    'auth/invalid-credential':'Email atau password salah',
    'auth/too-many-requests':'Terlalu banyak percobaan. Coba lagi beberapa menit lagi.',
    'auth/network-request-failed':'Koneksi internet bermasalah',
    'auth/operation-not-allowed':'Metode login ini belum diaktifkan di Firebase',
    'permission-denied':'Akses ditolak oleh aturan keamanan',
    'unavailable':'Koneksi ke server terputus. Coba lagi.',
    'failed-precondition':'Koneksi ke server terputus. Coba lagi.',
    'deadline-exceeded':'Server terlalu lama merespons. Coba lagi.'
  };
  if(map[c])return map[c];
  return e&&e.message?e.message:'Terjadi kesalahan. Coba lagi.';
}

function fbCurrentUser(){
  return fbAuth?fbAuth.currentUser:null;
}
function fbOnAuth(cb){
  try{fbNeed()}catch(e){cb(null,e);return function(){}}
  return fbAuth.onAuthStateChanged(u=>cb(u,null));
}
async function fbCheckSuper(user){
  if(!user||user.isAnonymous)return false;
  try{
    const s=await fbDb.collection(FB_COL.admins).doc(user.uid).get();
    return s.exists;
  }catch(e){
    return false;
  }
}
async function fbLoginSuper(email,password){
  fbNeed();
  const cred=await fbAuth.signInWithEmailAndPassword(String(email||'').trim(),String(password||''));
  const ok=await fbCheckSuper(cred.user);
  if(!ok){
    await fbAuth.signOut();
    throw fbError('bukan-super-admin','Akun ini tidak terdaftar sebagai Super Admin');
  }
  return cred.user;
}
async function fbLoginKasir(){
  fbNeed();
  const u=fbAuth.currentUser;
  if(u&&u.isAnonymous)return u;
  if(u)await fbAuth.signOut();
  const cred=await fbAuth.signInAnonymously();
  return cred.user;
}
async function fbLogout(){
  if(fbAuth)await fbAuth.signOut();
}

function fbListen(col,cb,onError){
  try{fbNeed()}catch(e){if(onError)onError(e);return function(){}}
  return fbDb.collection(col).onSnapshot(
    snap=>cb(snap.docs.map(d=>Object.assign({id:d.id},d.data()))),
    err=>{if(onError)onError(err)}
  );
}
function fbListenProducts(cb,onError){return fbListen(FB_COL.products,cb,onError)}
function fbListenTransactions(cb,onError){return fbListen(FB_COL.transactions,cb,onError)}
function fbListenCash(cb,onError){return fbListen(FB_COL.cash,cb,onError)}

export { FB_COL, FB_METHODS, fbAuth, fbCheckSuper, fbCurrentUser, fbDb, fbErrMsg, fbError, fbListenCash, fbListenProducts, fbListenTransactions, fbLoginKasir, fbLoginSuper, fbLogout, fbNeed, fbOnAuth };
