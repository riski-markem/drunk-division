import { dataLoaded, searchProducts, store } from '../store.js';
import { $ } from '../shared/ui.js';
import { esc, fmt, initials, jsonArg, rp, stockOf } from '../shared/format.js';
import { isSuper } from '../session.js';

import { LOW_STOCK } from '../domain/config.js';

function renderBest(){
  const top=store.products.filter(p=>p.terjual>0).sort((a,b)=>b.terjual-a.terjual).slice(0,5);
  const box=$('bs');
  box.parentElement.hidden=!top.length;
  box.innerHTML=top.map((p,i)=>{
    const pic=p.photo?'<img class="bs-pic" loading="lazy" decoding="async" alt="" src="'+esc(p.photo)+'">':'<i class="bs-pic">'+esc(initials(p.name))+'</i>';
    return     '<button class="bs-item" data-click="sellBest" data-args="['+jsonArg(p.id)+']"><b>'+(i+1)+'</b>'+pic+'<div><span>'+esc(p.name)+'</span><small>'+fmt(p.terjual)+' terjual</small></div></button>';
  }).join('');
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
  box.innerHTML='<details'+(open?' open':'')+'><summary>Stok menipis · '+fmt(count)+' size</summary><ul>'+list+'</ul><button class="btn ghost sm ls-more" type="button" data-click="showTab" data-args="[&quot;stock&quot;]">Kelola stok</button></details>';
  box.hidden=false;
}

function renderCatalog(){
  const grid=$('grid');
  if(!dataLoaded()){
    grid.innerHTML='<div class="empty" style="grid-column:1/-1">Memuat data barang...</div>';
    return;
  }
  const q=$('q').value.trim();
  const list=searchProducts(q);
  if(!list.length){
    const msg=q?'Barang tidak ditemukan':'Belum ada barang di gudang';
    const act=!q&&isSuper()?'<br><button class="btn" data-click="showTab" data-args="[&quot;stock&quot;]">Tambah barang</button>':'';
    grid.innerHTML='<div class="empty" style="grid-column:1/-1">'+msg+act+'</div>';
    return;
  }
  grid.innerHTML=list.map(p=>{
    const st=stockOf(p);
    const pic=p.photo?'<img class="thumb" loading="lazy" decoding="async" alt="" src="'+esc(p.photo)+'">':'<div class="ph">'+esc(initials(p.name))+'</div>';
    const stTxt=st>0?'Stok '+fmt(st):'Stok habis';
    return '<button class="card'+(st?'':' out')+'" data-click="addToCart" data-args="['+jsonArg(p.id)+']"'+(st?'':' disabled')+'>'+pic+
      '<div class="info"><span class="nm">'+esc(p.name)+'</span><span class="cd">'+esc(p.code)+'</span><span class="pr">'+rp(p.price)+'</span><span class="st'+(st<=LOW_STOCK?' low':'')+'">'+stTxt+'</span></div></button>';
  }).join('');
}

export { renderBest, renderCatalog, renderLowStock };
