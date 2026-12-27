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
  return {
    id:d.id,
    no:String(d.no||''),
    ts:Number(d.ts)||0,
    tanggal:d.tanggal||'',
    admin:d.admin||'',
    items:(d.items||[]).map(i=>({
      pid:String(i.pid||''),
      code:String(i.code||''),
      name:String(i.name||''),
      size:String(i.size||''),
      qty:num(i.qty),
      price:num(i.price),
      hpp:num(i.hpp)
    })),
    subtotal:num(d.subtotal),
    discount:num(d.discount),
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
