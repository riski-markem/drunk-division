import { dkey, num, p2 } from '../shared/format.js';
import { FB_COL, FB_METHODS, fbAuth, fbDb, fbError, fbNeed } from './client.js';
import { ACCOUNTS } from '../domain/config.js';
import { calculateTotals } from '../domain/pricing.js';

function fbReceiptNo(ts){
  const d=new Date(ts);
  const rnd=Math.floor(Math.random()*1296).toString(36).toUpperCase().padStart(2,'0');
  return 'DD-'+dkey(ts).replace(/-/g,'')+'-'+p2(d.getHours())+p2(d.getMinutes())+p2(d.getSeconds())+'-'+rnd;
}
async function fbCheckout(input){
  fbNeed();
  const user=fbAuth.currentUser;
  if(!user)throw fbError('belum-login','Sesi login berakhir. Pilih akun lagi.');
  if(!Object.hasOwn(ACCOUNTS, input.admin))throw fbError('admin-tidak-valid','Akun aktif tidak valid');
  if(FB_METHODS.indexOf(input.method)<0)throw fbError('metode-tidak-valid','Metode bayar tidak valid');
  const lines=(input.items||[]).map(i=>({
    pid:String(i.pid||''),
    size:String(i.size||''),
    qty:num(i.qty),
    price:num(i.price)
  })).filter(l=>l.pid&&l.size&&l.qty>0);
  if(!lines.length)throw fbError('keranjang-kosong','Keranjang kosong');
  const pids=Array.from(new Set(lines.map(l=>l.pid)));
  const refs=pids.map(id=>fbDb.collection(FB_COL.products).doc(id));
  const tref=fbDb.collection(FB_COL.transactions).doc();
  const ts=Date.now();
  const FV=firebase.firestore.FieldValue;
  return fbDb.runTransaction(async tx=>{
    const snaps=await Promise.all(refs.map(r=>tx.get(r)));
    const byId=Object.create(null);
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
      return {pid:l.pid,code:p.data.code,name:p.data.name,size:l.size,qty:l.qty,price:l.price,normal:num(p.data.price),hpp:num(p.data.hpp)};
    });
    const {sub: subtotal, disc: discount, total} = calculateTotals(items, 'nom', num(input.discount));
    const paid=num(input.paid);
    if(paid<total)throw fbError('uang-kurang','Uang diterima kurang dari total');
    const data={
      no:fbReceiptNo(ts),
      ts,
      tanggal:dkey(ts),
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

export { fbCheckout, fbVoidSale };
