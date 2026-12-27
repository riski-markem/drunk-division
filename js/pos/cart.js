import { dataLoaded, prod } from '../store.js';
import { calculateTotals } from '../domain/pricing.js';
import { $, closeModal, getNum, openModal, setNum, toast } from '../shared/ui.js';
import { esc, fmt, formatRibuan, jsonArg, num, parseAngka, rp } from '../shared/format.js';
import { activeAdmin } from '../session.js';
import { fbCheckout } from '../firebase/transactions.js';
import { normSale } from '../domain/records.js';
import { displayReceipt } from './receipt.js';
import { fbErrMsg } from '../firebase/client.js';

let cart=[];
let method='Cash';
let paying=false;
function sizeStock(pid,size){
  const p=prod(pid);
  const r=p&&p.stok.find(x=>x.s===size);
  return r?r.q:0;
}
function totals(){
  return calculateTotals(cart, $('dType').value, getNum('dVal'));
}

function renderCartBadge(){
  const count=cart.reduce((sum,line)=>sum+line.qty,0);
  const badge=$('cartBadge');
  badge.textContent=fmt(count);
  badge.hidden=!count;
}
function addLine(pid,size){
  const p=prod(pid);
  if(!p)return;
  const avail=sizeStock(pid,size);
  const row=cart.find(l=>l.pid===pid&&l.size===size);
  if(row){
    if(row.qty>=avail){toast('Stok '+p.name+' ('+size+') tersisa '+avail,'err');return}
    row.qty++;
  }else{
    if(avail<1){toast('Stok habis','err');return}
    cart.push({pid,size,qty:1,price:p.price});
  }
  renderCart();
}
function addToCart(pid){
  const p=prod(pid);
  if(!p)return;
  const avail=p.stok.filter(r=>r.q>0);
  if(!avail.length){toast('Stok habis','err');return}
  if(avail.length===1){addLine(pid,avail[0].s);return}
  openModal('<h2>Pilih size</h2><p class="muted" style="margin-bottom:12px">'+esc(p.name)+'</p>'+
    '<div class="chips" style="gap:8px">'+avail.map(r=>
      '<button class="btn ghost" data-click="pickSize" data-args="['+jsonArg(pid)+','+jsonArg(r.s)+']">'+esc(r.s)+' <small class="muted">('+fmt(r.q)+')</small></button>'
    ).join('')+'</div>'+
    '<div style="margin-top:16px"><button class="btn ghost" data-click="closeModal">Batal</button></div>');
}
function pickSize(pid,size){
  closeModal();
  addLine(pid,size);
}
function changeQty(i,d){
  const l=cart[i];
  if(!l)return;
  const next=l.qty+d;
  if(next<1){removeLine(i);return}
  const avail=sizeStock(l.pid,l.size);
  if(next>avail){toast('Stok tersisa '+avail,'err');return}
  l.qty=next;
  renderCart();
}
function setPrice(i,value){
  const l=cart[i];
  if(!l)return;
  l.price=parseAngka(value);
  const t=$('lt'+i);
  if(t)t.textContent=rp(l.qty*l.price);
  calcTotals();
}
function removeLine(i){
  cart.splice(i,1);
  renderCart();
}

function syncCartToStock(){
  if(!dataLoaded())return;
  cart = cart.filter(line => {
    const available = sizeStock(line.pid, line.size);
    line.qty = Math.min(line.qty, available);
    return available > 0;
  });
}
function renderCart(){
  syncCartToStock();
  const box=$('lines');
  if(!cart.length){
    box.innerHTML='<div class="empty">Keranjang kosong</div>';
  }else{
    box.innerHTML=cart.map((l,i)=>{
      const p=prod(l.pid);
      return '<div class="line"><div class="t">'+esc(p?p.name:'-')+' <small>'+esc(p?p.code:'')+' · '+esc(l.size)+'</small></div>'+
        '<div class="tot" id="lt'+i+'">'+rp(l.qty*l.price)+'</div>'+
        '<div class="ctl"><div class="step"><button data-click="changeQty" data-args="['+i+',-1]" aria-label="Kurangi">−</button><span>'+l.qty+'</span><button data-click="changeQty" data-args="['+i+',1]" aria-label="Tambah">+</button></div>'+
        '<input type="text" inputmode="numeric" data-num value="'+formatRibuan(l.price)+'" data-input="setPrice" data-value data-args="['+i+']" aria-label="Harga satuan"></div>'+
        '<button class="rm" data-click="removeLine" data-args="['+i+']">Hapus</button></div>';
    }).join('');
  }
  calcTotals();
}

function calcTotals(){
  const t=totals();
  const n=cart.reduce((a,l)=>a+l.qty,0);
  $('sSub').textContent=rp(t.sub);
  $('sDisc').textContent=rp(t.disc);
  $('sTotal').textContent=rp(t.total);
  const badge=$('fabN');
  if(badge.textContent!==String(n)){
    badge.textContent=n;
    badge.classList.remove('pop');
    void badge.offsetWidth;
    badge.classList.add('pop');
  }
  $('fabT').textContent=rp(t.total);
  const bar=$('fab');
  bar.classList.toggle('show',n>0);
  bar.setAttribute('aria-label','Lihat keranjang, '+n+' item, total '+rp(t.total));
  const cash=method==='Cash';
  $('payBox').hidden=!cash;
  const paid=cash?getNum('pay'):t.total;
  const change=paid-t.total;
  const ce=$('sChange');
  ce.textContent=rp(Math.max(change,0));
  ce.classList.toggle('bad',cash&&paid<t.total);
  $('payBtn').disabled=paying||!cart.length||t.total<=0||paid<t.total;
}
function setMethod(m){
  method=m;
  document.querySelectorAll('#methods button').forEach(b=>b.classList.toggle('on',b.dataset.m===m));
  calcTotals();
}
function setPay(v){
  setNum('pay',v==='exact'?totals().total:num(v));
  calcTotals();
}
function toggleCart(open){
  $('cart').classList.toggle('open',!!open);
  $('scrim').classList.toggle('show',!!open);
}
function resetCart(){
  cart=[];
  $('dVal').value='';
  $('dType').value='nom';
  $('pay').value='';
  setMethod('Cash');
  renderCart();
}
function clearCart(){
  if(!cart.length)return;
  resetCart();
}

async function checkout(){
  if(paying||!cart.length)return;
  if(!activeAdmin){toast('Pilih akun dulu','err');return}
  const t=totals();
  const paid=method==='Cash'?getNum('pay'):t.total;
  if(t.total<=0){toast('Total belum valid','err');return}
  if(paid<t.total){toast('Uang diterima kurang','err');return}
  paying=true;
  const btn=$('payBtn');
  btn.disabled=true;
  btn.textContent='Memproses...';
  try{
    const res=await fbCheckout({admin:activeAdmin,method,items:cart,discount:t.disc,paid});
    const sale=normSale(res);
    resetCart();
    toggleCart(false);
    displayReceipt(sale);
    toast('Transaksi '+sale.no+' tersimpan');
  }catch(e){
    toast(fbErrMsg(e),'err');
  }finally{
    paying=false;
    btn.textContent='Bayar';
    calcTotals();
  }
}

export { addToCart, calcTotals, changeQty, checkout, clearCart, pickSize, removeLine, renderCart, renderCartBadge, resetCart, setMethod, setPay, setPrice, toggleCart };
