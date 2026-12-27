import { adminOf, esc, fmt, fmtTime, p2 } from '../shared/format.js';
import { store } from '../store.js';
import { $, openModal, toast } from '../shared/ui.js';

let currentReceipt='';
function receiptHtml(s){
  const d=new Date(s.ts);
  const tgl=p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()+' '+fmtTime(s.ts);
  const rows=s.items.map(i=>
    '<div>'+esc(i.name)+'</div><div class="rl"><span>'+esc(i.size)+' '+i.qty+' x '+fmt(i.price)+'</span><span>'+fmt(i.qty*i.price)+'</span></div>'
  ).join('');
  const disc=s.discount?'<div class="rl"><span>Diskon</span><span>-'+fmt(s.discount)+'</span></div>':'';
  const pay=s.method==='Cash'?'<div class="rl"><span>Cash</span><span>'+fmt(s.paid)+'</span></div><div class="rl"><span>Kembali</span><span>'+fmt(s.change)+'</span></div>':'';
  return '<div class="rc"><div class="c"><b>DRUNX DIVISION</b></div><div class="c">'+esc(s.no)+'</div><div class="c">'+tgl+'</div><div class="c">Kasir: '+esc(adminOf(s))+'</div><hr>'+
    rows+'<hr><div class="rl"><span>Subtotal</span><span>'+fmt(s.subtotal)+'</span></div>'+disc+
    '<div class="rl"><b>TOTAL</b><b>'+fmt(s.total)+'</b></div><div class="rl"><span>Bayar</span><span>'+esc(s.method)+'</span></div>'+pay+
    '<hr><div class="c">Terima kasih</div></div>';
}
function showReceipt(id){
  displayReceipt(store.sales.find(x=>x.id===id));
}
function displayReceipt(s){
  if(!s){toast('Struk tidak ditemukan','err');return}
  currentReceipt=receiptHtml(s);
  openModal('<h2>Struk</h2>'+currentReceipt+
    '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn" data-click="printReceipt">Cetak</button><button class="btn ghost" data-click="closeModal">Tutup</button></div>');
}
function printReceipt(){
  if(!currentReceipt)return;
  $('printArea').innerHTML=currentReceipt;
  window.print();
  $('printArea').innerHTML='';
}

export { displayReceipt, printReceipt, showReceipt };
