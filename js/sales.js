import { $, closeModal, openModal, toast } from './shared/ui.js';
import { adminOf, esc, fmt, fmtDay, fmtTime, jsonArg, mkey, rp, tanggalOf } from './shared/format.js';
import { dataLoaded, store } from './store.js';
import { requireSuper } from './session.js';
import { fbVoidSale } from './firebase/transactions.js';
import { fbErrMsg } from './firebase/client.js';

let openDayKey='';
let voiding=false;

function saleHpp(s){return s.items.reduce((a,i)=>a+i.qty*i.hpp,0)}
function saleQty(s){return s.items.reduce((a,i)=>a+i.qty,0)}

function renderSales(){
  const box=$('days');
  const m=$('sm');
  if(!m.value)m.value=mkey(Date.now());
  if(!dataLoaded()){
    $('salesStats').innerHTML='';
    box.innerHTML='<div class="empty">Memuat data penjualan...</div>';
    return;
  }
  const month=m.value;
  const sales=store.sales.filter(s=>tanggalOf(s).slice(0,7)===month);
  const omzet=sales.reduce((a,s)=>a+s.total,0);
  const hpp=sales.reduce((a,s)=>a+saleHpp(s),0);
  const laba=omzet-hpp;
  const pcs=sales.reduce((a,s)=>a+saleQty(s),0);
  $('salesStats').innerHTML=
    '<div class="stat"><small>Omzet</small><b>'+rp(omzet)+'</b></div>'+
    '<div class="stat"><small>HPP</small><b>'+rp(hpp)+'</b></div>'+
    '<div class="stat'+(laba<0?' neg':'')+'"><small>Laba kotor</small><b>'+rp(laba)+'</b></div>'+
    '<div class="stat"><small>Transaksi</small><b>'+fmt(sales.length)+' ('+fmt(pcs)+' pcs)</b></div>';
  if(!sales.length){
    box.innerHTML='<div class="empty">Belum ada penjualan di bulan ini</div>';
    return;
  }
  const groups={};
  sales.forEach(s=>{
    const k=tanggalOf(s);
    (groups[k]=groups[k]||[]).push(s);
  });
  const keys=Object.keys(groups).sort().reverse();
  box.innerHTML=keys.map(k=>{
    const list=groups[k];
    const o=list.reduce((a,s)=>a+s.total,0);
    const l=o-list.reduce((a,s)=>a+saleHpp(s),0);
    const on=k===openDayKey;
    let html='<button class="day'+(on?' on':'')+'" data-click="toggleDay" data-args="['+jsonArg(k)+']">'+
      '<span class="d">'+esc(fmtDay(k))+'</span><span class="o">'+rp(o)+'</span>'+
      '<small>'+list.length+' transaksi</small><small style="text-align:right">Laba '+rp(l)+'</small></button>';
    if(on){
      html+='<div class="trx">'+list.slice().sort((a,b)=>a.ts-b.ts).map(saleHtml).join('')+'</div>';
    }
    return html;
  }).join('');
}

function saleHtml(s){
  const items=s.items.map(i=>
    '<div class="it">'+esc(i.name)+' · '+esc(i.size)+' · '+i.qty+' x '+rp(i.price)+'</div>'
  ).join('');
  const disc=s.discount?'<div class="it">Diskon -'+rp(s.discount)+'</div>':'';
  return '<div class="tr"><div class="h"><span>'+esc(s.no)+' · '+fmtTime(s.ts)+'</span><span>'+rp(s.total)+'</span></div>'+
    '<div class="it">'+esc(adminOf(s))+' · '+esc(s.method)+'</div>'+items+disc+
    '<div style="display:flex;gap:6px;margin-top:8px"><button class="btn ghost sm" data-click="showReceipt" data-args="['+jsonArg(s.id)+']">Struk</button>'+
    '<button class="btn danger sm" data-click="voidSale" data-args="['+jsonArg(s.id)+']">Batalkan</button></div></div>';
}

function toggleDay(k){
  openDayKey=openDayKey===k?'':k;
  renderSales();
}

function voidSale(id){
  if(!requireSuper())return;
  const s=store.sales.find(x=>x.id===id);
  if(!s){toast('Transaksi tidak ditemukan','err');return}
  openModal('<h2>Batalkan transaksi?</h2><p style="margin-bottom:14px">'+esc(s.no)+' senilai '+rp(s.total)+' akan dihapus dan stok barang dikembalikan.</p>'+
    '<div style="display:flex;gap:8px"><button class="btn danger" id="voidBtn" data-click="confirmVoidSale" data-args="['+jsonArg(id)+']">Batalkan transaksi</button><button class="btn ghost" data-click="closeModal">Kembali</button></div>');
}
async function confirmVoidSale(id){
  if(!requireSuper()||voiding)return;
  voiding=true;
  const btn=$('voidBtn');
  if(btn)btn.disabled=true;
  try{
    const no=await fbVoidSale(id);
    closeModal();
    toast('Transaksi '+no+' dibatalkan, stok dikembalikan');
  }catch(e){
    toast(fbErrMsg(e),'err');
    if(btn)btn.disabled=false;
  }finally{
    voiding=false;
  }
}

export { confirmVoidSale, renderSales, toggleDay, voidSale };
