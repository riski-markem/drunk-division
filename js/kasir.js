let cart=[];
let method='Tunai';
let paying=false;
let currentReceipt='';
const receiptCache={};
const LOW_STOCK=5;

function ja(v){return esc(JSON.stringify(String(v)))}
function initials(name){
  return String(name||'?').trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0)).join('').toUpperCase()||'?';
}
function sizeStock(pid,size){
  const p=prod(pid);
  const r=p&&p.stok.find(x=>x.s===size);
  return r?r.q:0;
}
function totals(){
  const sub=cart.reduce((a,l)=>a+l.qty*l.price,0);
  const raw=getNum('dVal');
  const disc=$('dType').value==='pct'?Math.round(sub*Math.min(raw,100)/100):Math.min(raw,sub);
  return {sub,disc,total:sub-disc};
}

function renderBest(){
  const top=store.products.filter(p=>p.terjual>0).sort((a,b)=>b.terjual-a.terjual).slice(0,6);
  const box=$('bs');
  box.parentElement.hidden=!top.length;
  box.innerHTML=top.map((p,i)=>
    '<button class="bs-item" onclick="addToCart('+ja(p.id)+')"><b>'+(i+1)+'</b><div><span>'+esc(p.name)+'</span><small>'+fmt(p.terjual)+' terjual</small></div></button>'
  ).join('');
}

function lowStockItems(){
  const out=[];
  store.products.forEach(p=>{
    const rows=(p.stok||[]).filter(r=>r.q<=LOW_STOCK);
    if(rows.length)out.push({name:p.name,rows});
  });
  return out.sort((a,b)=>a.name.localeCompare(b.name));
}
function renderLowStock(){
  const box=$('lowStock');
  if(!box)return;
  if(!dataLoaded()){box.hidden=true;return}
  const items=lowStockItems();
  if(!items.length){box.hidden=true;box.innerHTML='';return}
  const old=box.querySelector('details');
  const open=old?old.open:false;
  const count=items.reduce((a,i)=>a+i.rows.length,0);
  const list=items.map(i=>
    '<li><span class="ls-nm">'+esc(i.name)+'</span><span class="ls-sz">'+i.rows.map(r=>esc(r.s)+' '+(r.q>0?fmt(r.q):'habis')).join(' · ')+'</span></li>'
  ).join('');
  box.innerHTML='<details'+(open?' open':'')+'><summary>Stok menipis · '+fmt(count)+' size</summary><ul>'+list+'</ul></details>';
  box.hidden=false;
}

function renderCatalog(){
  renderLowStock();
  const grid=$('grid');
  if(!dataLoaded()){
    grid.innerHTML='<div class="empty" style="grid-column:1/-1">Memuat data barang...</div>';
    return;
  }
  const q=$('q').value.trim().toLowerCase();
  const list=store.products.filter(p=>!q||p.name.toLowerCase().includes(q)||p.code.toLowerCase().includes(q));
  if(!list.length){
    const msg=q?'Barang tidak ditemukan':'Belum ada barang di gudang';
    const act=!q&&isSuper()?'<br><button class="btn" onclick="showTab(\'stock\')">Tambah barang</button>':'';
    grid.innerHTML='<div class="empty" style="grid-column:1/-1">'+msg+act+'</div>';
    return;
  }
  grid.innerHTML=list.map(p=>{
    const st=stockOf(p);
    const pic=p.photo?'<img class="thumb" loading="lazy" decoding="async" alt="" src="'+esc(p.photo)+'">':'<div class="ph">'+esc(initials(p.name))+'</div>';
    const stTxt=st>0?'Stok '+fmt(st):'Stok habis';
    return '<button class="card'+(st?'':' out')+'" onclick="addToCart('+ja(p.id)+')"'+(st?'':' disabled')+'>'+pic+
      '<div class="info"><span class="nm">'+esc(p.name)+'</span><span class="cd">'+esc(p.code)+'</span><span class="pr">'+rp(p.price)+'</span><span class="st'+(st<=LOW_STOCK?' low':'')+'">'+stTxt+'</span></div></button>';
  }).join('');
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
      '<button class="btn ghost" onclick="pickSize('+ja(pid)+','+ja(r.s)+')">'+esc(r.s)+' <small class="muted">('+fmt(r.q)+')</small></button>'
    ).join('')+'</div>'+
    '<div style="margin-top:16px"><button class="btn ghost" onclick="closeModal()">Batal</button></div>');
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
  cart=cart.filter(l=>sizeStock(l.pid,l.size)>0);
  cart.forEach(l=>{l.qty=Math.min(l.qty,sizeStock(l.pid,l.size))});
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
        '<div class="ctl"><div class="step"><button onclick="changeQty('+i+',-1)" aria-label="Kurangi">−</button><span>'+l.qty+'</span><button onclick="changeQty('+i+',1)" aria-label="Tambah">+</button></div>'+
        '<input type="text" inputmode="numeric" data-num value="'+formatRibuan(l.price)+'" oninput="setPrice('+i+',this.value)" aria-label="Harga satuan"></div>'+
        '<button class="rm" onclick="removeLine('+i+')">Hapus</button></div>';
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
  const cash=method==='Tunai';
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
  setMethod('Tunai');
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
  const paid=method==='Tunai'?getNum('pay'):t.total;
  if(t.total<=0){toast('Total belum valid','err');return}
  if(paid<t.total){toast('Uang diterima kurang','err');return}
  paying=true;
  const btn=$('payBtn');
  btn.disabled=true;
  btn.textContent='Memproses...';
  try{
    const res=await fbCheckout({admin:activeAdmin,method,items:cart,discount:t.disc,paid});
    const sale=normSale(res);
    receiptCache[sale.id]=sale;
    resetCart();
    toggleCart(false);
    showReceipt(sale.id);
    toast('Transaksi '+sale.no+' tersimpan');
  }catch(e){
    toast(fbErrMsg(e),'err');
  }finally{
    paying=false;
    btn.textContent='Bayar';
    calcTotals();
  }
}

function receiptHtml(s){
  const d=new Date(s.ts);
  const tgl=p2(d.getDate())+'/'+p2(d.getMonth()+1)+'/'+d.getFullYear()+' '+fmtTime(s.ts);
  const rows=s.items.map(i=>
    '<div>'+esc(i.name)+'</div><div class="rl"><span>'+esc(i.size)+' '+i.qty+' x '+fmt(i.price)+'</span><span>'+fmt(i.qty*i.price)+'</span></div>'
  ).join('');
  const disc=s.discount?'<div class="rl"><span>Diskon</span><span>-'+fmt(s.discount)+'</span></div>':'';
  const pay=s.method==='Tunai'?'<div class="rl"><span>Tunai</span><span>'+fmt(s.paid)+'</span></div><div class="rl"><span>Kembali</span><span>'+fmt(s.change)+'</span></div>':'';
  return '<div class="rc"><div class="c"><b>DRUNX DIVISION</b></div><div class="c">'+esc(s.no)+'</div><div class="c">'+tgl+'</div><div class="c">Kasir: '+esc(adminOf(s))+'</div><hr>'+
    rows+'<hr><div class="rl"><span>Subtotal</span><span>'+fmt(s.subtotal)+'</span></div>'+disc+
    '<div class="rl"><b>TOTAL</b><b>'+fmt(s.total)+'</b></div><div class="rl"><span>Bayar</span><span>'+esc(s.method)+'</span></div>'+pay+
    '<hr><div class="c">Terima kasih</div></div>';
}
function showReceipt(id){
  const s=receiptCache[id]||store.sales.find(x=>x.id===id);
  if(!s){toast('Struk tidak ditemukan','err');return}
  currentReceipt=receiptHtml(s);
  openModal('<h2>Struk</h2>'+currentReceipt+
    '<div style="display:flex;gap:8px;margin-top:14px"><button class="btn" onclick="printReceipt()">Cetak</button><button class="btn ghost" onclick="closeModal()">Tutup</button></div>');
}
function printReceipt(){
  if(!currentReceipt)return;
  $('printArea').innerHTML=currentReceipt;
  window.print();
  $('printArea').innerHTML='';
}
