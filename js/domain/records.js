import { num } from '../shared/format.js';

function normProduct(d){
  return {
    id:d.id,
    code:String(d.code||''),
    name:String(d.name||''),
    photo:typeof d.photo==='string'?d.photo:'',
    hpp:num(d.hpp),
    price:num(d.price),
    terjual:num(d.terjual),
    stok:Array.isArray(d.stok)?d.stok.map(r=>({s:String(r.s),q:num(r.q)})):[]
  };
}
function normSale(d){
  let cut=0;
  const items=(d.items||[]).map(i=>{
    const qty=num(i.qty);
    const sold=num(i.price);
    const price=Math.max(sold,num(i.normal));
    cut+=(price-sold)*qty;
    return {
      pid:String(i.pid||''),
      code:String(i.code||''),
      name:String(i.name||''),
      size:String(i.size||''),
      qty,
      price,
      hpp:num(i.hpp)
    };
  });
  return {
    id:d.id,
    no:String(d.no||''),
    ts:Number(d.ts)||0,
    tanggal:d.tanggal||'',
    admin:d.admin||'',
    items,
    subtotal:num(d.subtotal)+cut,
    discount:num(d.discount)+cut,
    total:num(d.total),
    method:d.method||'',
    paid:num(d.paid),
    change:num(d.change)
  };
}
function normCash(d){
  return {
    id:d.id,
    ts:Number(d.ts)||0,
    tanggal:d.tanggal||'',
    type:d.type==='out'?'out':'in',
    amount:num(d.amount),
    note:String(d.note||''),
    admin:d.admin||''
  };
}

export { normCash, normProduct, normSale };
