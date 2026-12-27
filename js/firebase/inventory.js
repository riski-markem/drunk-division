import { dkey, num } from '../shared/format.js';
import { FB_COL, fbAuth, fbDb, fbError, fbNeed } from './client.js';

function fbNormStok(list){
  const seen={};
  const out=[];
  (list||[]).forEach(r=>{
    const s=String(r&&r.s!=null?r.s:'').trim().toUpperCase();
    if(!s||seen[s])return;
    seen[s]=1;
    out.push({s,q:num(r.q)});
  });
  return out;
}

async function fbSaveProduct(p){
  fbNeed();
  const code=String(p.code||'').trim();
  const name=String(p.name||'').trim();
  const price=num(p.price);
  const stok=fbNormStok(p.stok);
  const photo=typeof p.photo==='string'?p.photo:'';
  if(!code||!name)throw fbError('data-tidak-valid','Kode dan nama artikel wajib diisi');
  if(!price)throw fbError('data-tidak-valid','Harga jual wajib diisi');
  if(!stok.length)throw fbError('data-tidak-valid','Isi minimal satu size');
  if(photo.length>600000)throw fbError('foto-besar','Foto terlalu besar. Pilih foto yang lebih kecil.');
  const col=fbDb.collection(FB_COL.products);
  const ref=p.id?col.doc(p.id):col.doc();
  const data={code,name,photo,hpp:num(p.hpp),price,stok,updatedAt:Date.now()};
  if(!p.id)data.terjual=0;
  await ref.set(data,{merge:true});
  return Object.assign({id:ref.id},data);
}
async function fbDeleteProduct(id){
  fbNeed();
  await fbDb.collection(FB_COL.products).doc(String(id)).delete();
}

async function fbAddCash(entry){
  fbNeed();
  const user=fbAuth.currentUser;
  if(!user)throw fbError('belum-login','Sesi login berakhir. Pilih akun lagi.');
  const amount=num(entry.amount);
  const note=String(entry.note||'').trim();
  if(!amount)throw fbError('data-tidak-valid','Isi nominal kas');
  if(!note)throw fbError('data-tidak-valid','Isi keterangan kas');
  const ts=Date.now();
  const data={
    ts,
    tanggal:dkey(ts),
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

export { fbAddCash, fbDeleteCash, fbDeleteProduct, fbSaveProduct };
