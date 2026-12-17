const firebaseConfig={
  apiKey:'AIzaSyDX7N7zYMveYjq8IXpy7LFoKNpYTrRJ274',
  authDomain:'division-cadb5.firebaseapp.com',
  projectId:'division-cadb5',
  storageBucket:'division-cadb5.firebasestorage.app',
  messagingSenderId:'944034640011',
  appId:'1:944034640011:web:e745defaf9332aeb70e48e'
};

const FB_ADMIN_NAMES=['Super Admin','Admin 1'];
const FB_METHODS=['Cash','Transfer','Laku di Shopee','Laku di TikTok'];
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
  if(!fbInit())throw fbError('belum-dikonfigurasi','Firebase belum dikonfigurasi. Isi firebaseConfig di js/firebase.js.');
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

function fbInt(v){return Math.max(0,Math.round(Number(v)||0))}
function fbP2(n){return String(n).padStart(2,'0')}
function fbDay(ts){
  const d=new Date(ts);
  return d.getFullYear()+'-'+fbP2(d.getMonth()+1)+'-'+fbP2(d.getDate());
}
function fbReceiptNo(ts){
  const d=new Date(ts);
  const rnd=Math.floor(Math.random()*1296).toString(36).toUpperCase().padStart(2,'0');
  return 'DD-'+fbDay(ts).replace(/-/g,'')+'-'+fbP2(d.getHours())+fbP2(d.getMinutes())+fbP2(d.getSeconds())+'-'+rnd;
}
function fbNormStok(list){
  const seen={};
  const out=[];
  (list||[]).forEach(r=>{
    const s=String(r&&r.s!=null?r.s:'').trim().toUpperCase();
    if(!s||seen[s])return;
    seen[s]=1;
    out.push({s,q:fbInt(r.q)});
  });
  return out;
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

async function fbSaveProduct(p){
  fbNeed();
  const code=String(p.code||'').trim();
  const name=String(p.name||'').trim();
  const price=fbInt(p.price);
  const stok=fbNormStok(p.stok);
  const photo=typeof p.photo==='string'?p.photo:'';
  if(!code||!name)throw fbError('data-tidak-valid','Kode dan nama artikel wajib diisi');
  if(!price)throw fbError('data-tidak-valid','Harga jual wajib diisi');
  if(!stok.length)throw fbError('data-tidak-valid','Isi minimal satu size');
  if(photo.length>600000)throw fbError('foto-besar','Foto terlalu besar. Pilih foto yang lebih kecil.');
  const col=fbDb.collection(FB_COL.products);
  const ref=p.id?col.doc(p.id):col.doc();
  const data={code,name,photo,hpp:fbInt(p.hpp),price,stok,updatedAt:Date.now()};
  if(!p.id)data.terjual=0;
  await ref.set(data,{merge:true});
  return Object.assign({id:ref.id},data);
}
async function fbDeleteProduct(id){
  fbNeed();
  await fbDb.collection(FB_COL.products).doc(String(id)).delete();
}

async function fbCheckout(input){
  fbNeed();
  const user=fbAuth.currentUser;
  if(!user)throw fbError('belum-login','Sesi login berakhir. Pilih akun lagi.');
  if(FB_ADMIN_NAMES.indexOf(input.admin)<0)throw fbError('admin-tidak-valid','Akun aktif tidak valid');
  if(FB_METHODS.indexOf(input.method)<0)throw fbError('metode-tidak-valid','Metode bayar tidak valid');
  const lines=(input.items||[]).map(i=>({
    pid:String(i.pid||''),
    size:String(i.size||''),
    qty:fbInt(i.qty),
    price:fbInt(i.price)
  })).filter(l=>l.pid&&l.size&&l.qty>0);
  if(!lines.length)throw fbError('keranjang-kosong','Keranjang kosong');
  const pids=Array.from(new Set(lines.map(l=>l.pid)));
  const refs=pids.map(id=>fbDb.collection(FB_COL.products).doc(id));
  const tref=fbDb.collection(FB_COL.transactions).doc();
  const ts=Date.now();
  const FV=firebase.firestore.FieldValue;
  return fbDb.runTransaction(async tx=>{
    const snaps=await Promise.all(refs.map(r=>tx.get(r)));
    const byId={};
    snaps.forEach((snap,i)=>{
      if(!snap.exists)throw fbError('produk-hilang','Ada produk yang sudah dihapus dari gudang');
      const d=snap.data();
      byId[pids[i]]={ref:refs[i],data:d,stok:(d.stok||[]).map(r=>({s:r.s,q:r.q})),sold:0};
    });
    const items=lines.map(l=>{
      const p=byId[l.pid];
      const row=p.stok.find(r=>r.s===l.size);
      if(!row||row.q<l.qty){
        throw fbError('stok-kurang','Stok '+p.data.name+' ('+l.size+') tidak cukup'+(row?', tersisa '+row.q:''));
      }
      row.q-=l.qty;
      p.sold+=l.qty;
      return {pid:l.pid,code:p.data.code,name:p.data.name,size:l.size,qty:l.qty,price:l.price,hpp:fbInt(p.data.hpp)};
    });
    const subtotal=items.reduce((a,i)=>a+i.qty*i.price,0);
    const discount=Math.min(fbInt(input.discount),subtotal);
    const total=subtotal-discount;
    const paid=fbInt(input.paid);
    if(paid<total)throw fbError('uang-kurang','Uang diterima kurang dari total');
    const data={
      no:fbReceiptNo(ts),
      ts,
      tanggal:fbDay(ts),
      admin:input.admin,
      items,
      subtotal,
      discount,
      total,
      method:input.method,
      paid,
      change:paid-total,
      uid:user.uid
    };
    Object.keys(byId).forEach(id=>{
      const p=byId[id];
      tx.update(p.ref,{stok:p.stok,terjual:FV.increment(p.sold)});
    });
    tx.set(tref,data);
    return Object.assign({id:tref.id},data);
  });
}

async function fbVoidSale(id){
  fbNeed();
  const tref=fbDb.collection(FB_COL.transactions).doc(String(id));
  const FV=firebase.firestore.FieldValue;
  return fbDb.runTransaction(async tx=>{
    const ts=await tx.get(tref);
    if(!ts.exists)throw fbError('tidak-ada','Transaksi tidak ditemukan');
    const sale=ts.data();
    const pids=Array.from(new Set(sale.items.map(i=>i.pid)));
    const refs=pids.map(p=>fbDb.collection(FB_COL.products).doc(p));
    const snaps=await Promise.all(refs.map(r=>tx.get(r)));
    snaps.forEach((snap,i)=>{
      if(!snap.exists)return;
      const stok=(snap.data().stok||[]).map(r=>({s:r.s,q:r.q}));
      let back=0;
      sale.items.filter(it=>it.pid===pids[i]).forEach(it=>{
        const row=stok.find(r=>r.s===it.size);
        if(row)row.q+=it.qty;else stok.push({s:it.size,q:it.qty});
        back+=it.qty;
      });
      tx.update(refs[i],{stok,terjual:FV.increment(-back)});
    });
    tx.delete(tref);
    return sale.no;
  });
}

async function fbAddCash(entry){
  fbNeed();
  const user=fbAuth.currentUser;
  if(!user)throw fbError('belum-login','Sesi login berakhir. Pilih akun lagi.');
  const amount=fbInt(entry.amount);
  const note=String(entry.note||'').trim();
  if(!amount)throw fbError('data-tidak-valid','Isi nominal kas');
  if(!note)throw fbError('data-tidak-valid','Isi keterangan kas');
  const ts=Date.now();
  const data={
    ts,
    tanggal:fbDay(ts),
    type:entry.type==='out'?'out':'in',
    amount,
    note,
    admin:String(entry.admin||''),
    uid:user.uid
  };
  const ref=await fbDb.collection(FB_COL.cash).add(data);
  return Object.assign({id:ref.id},data);
}
async function fbDeleteCash(id){
  fbNeed();
  await fbDb.collection(FB_COL.cash).doc(String(id)).delete();
}