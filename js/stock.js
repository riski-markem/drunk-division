import { $, closeModal, getNum, openModal, toast } from './shared/ui.js';
import { dataLoaded, prod, searchProducts, store } from './store.js';
import { esc, fmt, formatRibuan, initials, jsonArg, parseAngka, rp, stockOf } from './shared/format.js';
import { LOW_STOCK } from './domain/config.js';
import { requireSuper } from './session.js';
import { fbDeleteProduct, fbSaveProduct } from './firebase/inventory.js';
import { fbErrMsg } from './firebase/client.js';

let formPhoto='';
let formId='';
let savingProduct=false;
const PHOTO_MAX=360;

function renderStock(){
  const list=$('plist');
  if(!dataLoaded()){
    $('stockStats').innerHTML='';
    list.innerHTML='<div class="empty">Memuat data barang...</div>';
    return;
  }
  const all=store.products;
  let pcs = 0, modal = 0, jual = 0;
  for (const product of all) {
    const qty = stockOf(product);
    pcs += qty;
    modal += product.hpp * qty;
    jual += product.price * qty;
  }
  $('stockStats').innerHTML=
    '<div class="stat"><small>Artikel</small><b>'+fmt(all.length)+'</b></div>'+
    '<div class="stat"><small>Total stok</small><b>'+fmt(pcs)+' pcs</b></div>'+
    '<div class="stat"><small>Nilai stok (HPP)</small><b>'+rp(modal)+'</b></div>'+
    '<div class="stat"><small>Potensi laba</small><b>'+rp(jual-modal)+'</b></div>';
  const q=$('sq').value.trim();
  const rows=searchProducts(q);
  if(!rows.length){
    list.innerHTML='<div class="empty">'+(q?'Artikel tidak ditemukan':'Belum ada barang. Tambah barang pertama.')+'</div>';
    return;
  }
  list.innerHTML=rows.map(p=>{
    const pic=p.photo?'<img class="thumb" loading="lazy" decoding="async" alt="" src="'+esc(p.photo)+'">':'<div class="ph">'+esc(initials(p.name))+'</div>';
    const chips=p.stok.length?p.stok.map(r=>
      '<span class="chip'+(r.q===0?' zero':r.q<=LOW_STOCK?' low':'')+'">'+esc(r.s)+': '+fmt(r.q)+'</span>'
    ).join(''):'<span class="tag none">Belum ada size</span>';
    return '<div class="prow">'+pic+'<div><h3>'+esc(p.name)+'</h3><span class="tag">'+esc(p.code)+'</span>'+
      '<div class="chips">'+chips+'</div>'+
      '<div class="muted">HPP '+rp(p.hpp)+' · Jual '+rp(p.price)+' · Untung '+rp(p.price-p.hpp)+'</div>'+
      '<div class="acts"><button class="btn ghost sm" data-click="openProductForm" data-args="['+jsonArg(p.id)+']">Ubah</button>'+
      '<button class="btn danger sm" data-click="deleteProduct" data-args="['+jsonArg(p.id)+']">Hapus</button></div></div></div>';
  }).join('');
}

function sizeRowHtml(s,q,existing){
  if(existing){
    return '<div class="sizerow" data-base="'+q+'" style="display:grid;grid-template-columns:1fr auto 1fr auto;gap:8px;margin-bottom:8px;align-items:center">'+
      '<input class="sz-s" type="text" value="'+esc(s||'')+'" readonly aria-label="Size">'+
      '<button class="btn ghost sm sz-sign" type="button" data-sign="1" data-click="toggleSign" data-element aria-label="Tambah atau kurangi stok">+</button>'+
      '<input class="sz-d" type="text" inputmode="numeric" data-num placeholder="Jumlah" autocomplete="off" data-input="calcSize" data-element aria-label="Jumlah perubahan stok">'+
      '<button class="btn ghost sm" data-click="delSizeRow" data-element aria-label="Hapus size">×</button>'+
      '<div class="muted sz-info" style="grid-column:1/-1">Stok '+formatRibuan(q)+'</div></div>';
  }
  return '<div class="sizerow" style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;margin-bottom:8px">'+
    '<input class="sz-s" type="text" placeholder="Size (S, M, 42)" maxlength="12" value="'+esc(s||'')+'" aria-label="Size">'+
    '<input class="sz-q" type="text" inputmode="numeric" data-num placeholder="Stok" value="'+(q?formatRibuan(q):'')+'" aria-label="Stok">'+
    '<button class="btn ghost sm" data-click="delSizeRow" data-element aria-label="Hapus size">×</button></div>';
}
function addSizeRow(s,q){
  const box=$('sizeRows');
  if(!box)return;
  const holder=document.createElement('div');
  holder.innerHTML=sizeRowHtml(typeof s==='string'?s:'',typeof q==='number'?q:0);
  box.appendChild(holder.firstChild);
}
function rowQty(row){
  if(row.dataset.base===undefined)return parseAngka(row.querySelector('.sz-q').value);
  const base=Number(row.dataset.base)||0;
  const delta=parseAngka(row.querySelector('.sz-d').value);
  const sign=Number(row.querySelector('.sz-sign').dataset.sign)||1;
  return base+sign*delta;
}
function calcSize(el){
  const row=el.closest('.sizerow');
  if(!row)return;
  const info=row.querySelector('.sz-info');
  const base=Number(row.dataset.base)||0;
  const delta=parseAngka(row.querySelector('.sz-d').value);
  const sign=Number(row.querySelector('.sz-sign').dataset.sign)||1;
  const next=base+sign*delta;
  info.style.color=next<0?'var(--red)':'';
  if(!delta){info.textContent='Stok '+formatRibuan(base);return}
  info.textContent=next<0
    ?'Stok '+formatRibuan(base)+' dikurangi '+formatRibuan(delta)+' melebihi stok'
    :'Stok '+formatRibuan(base)+(sign>0?' + ':' − ')+formatRibuan(delta)+' = '+formatRibuan(next);
}
function toggleSign(btn){
  const minus=btn.dataset.sign==='1';
  btn.dataset.sign=minus?'-1':'1';
  btn.textContent=minus?'−':'+';
  calcSize(btn);
}
function delSizeRow(btn){
  const row=btn.closest('.sizerow');
  if(row)row.remove();
}

function photoPreview(){
  const box=$('pfPhoto');
  if(!box)return;
  box.innerHTML=formPhoto?
    '<img class="thumb" alt="" src="'+esc(formPhoto)+'" style="width:120px;height:120px;border-radius:10px">'+
    '<button class="btn ghost sm" data-click="clearPhoto">Hapus foto</button>':
    '<div class="ph" style="width:120px;height:120px;border-radius:10px">FOTO</div>';
}
function readImage(file){
  return new Promise((resolve,reject)=>{
    const url=URL.createObjectURL(file);
    const img=new Image();
    img.onload=()=>{URL.revokeObjectURL(url);resolve(img)};
    img.onerror=()=>{URL.revokeObjectURL(url);reject(new Error('File bukan gambar yang valid'))};
    img.src=url;
  });
}
async function onPhoto(input){
  const file=input.files&&input.files[0];
  if(!file)return;
  try{
    const img=await readImage(file);
    const ratio=Math.min(1,PHOTO_MAX/Math.max(img.naturalWidth,img.naturalHeight));
    const c=document.createElement('canvas');
    c.width=Math.max(1,Math.round(img.naturalWidth*ratio));
    c.height=Math.max(1,Math.round(img.naturalHeight*ratio));
    const ctx=c.getContext('2d');
    ctx.fillStyle='#fff';
    ctx.fillRect(0,0,c.width,c.height);
    ctx.drawImage(img,0,0,c.width,c.height);
    formPhoto=c.toDataURL('image/jpeg',0.75);
    photoPreview();
  }catch(e){
    toast(e.message||'Foto gagal dibaca','err');
  }
  input.value='';
}
function clearPhoto(){
  formPhoto='';
  photoPreview();
}

function calcMargin(){
  const el=$('pfMargin');
  if(!el)return;
  const hpp=getNum('pfHpp');
  const price=getNum('pfPrice');
  const diff=price-hpp;
  const pct=price>0?Math.round(diff/price*100):0;
  el.textContent='Untung per pcs: '+rp(diff)+(price>0?' ('+pct+'%)':'');
  el.style.color=diff<0?'var(--red)':'';
}

function openProductForm(id){
  if(!requireSuper())return;
  const p=id?prod(id):null;
  if(id&&!p){toast('Barang tidak ditemukan','err');return}
  formId=p?p.id:'';
  formPhoto=p?p.photo:'';
  const rows=p&&p.stok.length?p.stok.map(r=>sizeRowHtml(r.s,r.q,true)).join(''):sizeRowHtml('','');
  openModal(
    '<h2>'+(p?'Ubah barang':'Tambah barang')+'</h2>'+
    '<div style="display:flex;flex-direction:column;gap:12px">'+
    '<div id="pfPhoto" style="display:flex;gap:12px;align-items:center"></div>'+
    '<label>Foto<input type="file" accept="image/*" data-change="onPhoto" data-element></label>'+
    '<label>Kode artikel<input id="pfCode" type="text" maxlength="60" autocomplete="off" value="'+esc(p?p.code:'')+'"></label>'+
    '<label>Nama artikel<input id="pfName" type="text" maxlength="160" autocomplete="off" value="'+esc(p?p.name:'')+'"></label>'+
    '<label>HPP<input id="pfHpp" type="text" inputmode="numeric" data-num placeholder="0" value="'+(p?formatRibuan(p.hpp):'')+'" data-input="calcMargin"></label>'+
    '<label>Harga jual<input id="pfPrice" type="text" inputmode="numeric" data-num placeholder="0" value="'+(p?formatRibuan(p.price):'')+'" data-input="calcMargin"></label>'+
    '<div id="pfMargin" class="muted"></div>'+
    '<div><div class="muted" style="margin-bottom:6px">Size dan stok</div><div id="sizeRows">'+rows+'</div>'+
    '<button class="btn ghost sm" data-click="addSizeRow">Tambah size</button></div>'+
    '<div style="display:flex;gap:8px"><button class="btn" id="pfSave" data-click="saveProduct">Simpan</button><button class="btn ghost" data-click="closeModal">Batal</button></div>'+
    '</div>',true);
  photoPreview();
  calcMargin();
}

async function saveProduct(){
  if(!requireSuper()||savingProduct)return;
  const code=$('pfCode').value.trim();
  const name=$('pfName').value.trim();
  const hpp=getNum('pfHpp');
  const price=getNum('pfPrice');
  const stok=Array.from(document.querySelectorAll('#sizeRows .sizerow')).map(r=>({
    s:r.querySelector('.sz-s').value,
    q:rowQty(r)
  })).filter(r=>String(r.s).trim());
  const minus=stok.find(r=>r.q<0);
  if(minus){toast('Pengurangan stok size '+String(minus.s).trim()+' melebihi stok','err');return}
  if(!code||!name){toast('Kode dan nama artikel wajib diisi','err');return}
  if(!price){toast('Harga jual wajib diisi','err');return}
  if(!stok.length){toast('Isi minimal satu size','err');return}
  const dup=store.products.some(p=>p.id!==formId&&p.code.toLowerCase()===code.toLowerCase());
  if(dup){toast('Kode artikel sudah dipakai','err');return}
  savingProduct=true;
  const btn=$('pfSave');
  btn.disabled=true;
  btn.textContent='Menyimpan...';
  try{
    await fbSaveProduct({id:formId,code,name,hpp,price,stok,photo:formPhoto});
    closeModal();
    toast('Barang tersimpan');
  }catch(e){
    toast(fbErrMsg(e),'err');
    btn.disabled=false;
    btn.textContent='Simpan';
  }finally{
    savingProduct=false;
  }
}

function deleteProduct(id){
  if(!requireSuper())return;
  const p=prod(id);
  if(!p)return;
  openModal('<h2>Hapus barang?</h2><p style="margin-bottom:14px">'+esc(p.name)+' ('+esc(p.code)+') akan dihapus dari gudang. Riwayat transaksi tidak terpengaruh.</p>'+
    '<div style="display:flex;gap:8px"><button class="btn danger" data-click="confirmDeleteProduct" data-args="['+jsonArg(id)+']">Hapus</button><button class="btn ghost" data-click="closeModal">Batal</button></div>');
}
async function confirmDeleteProduct(id){
  if(!requireSuper())return;
  try{
    await fbDeleteProduct(id);
    closeModal();
    toast('Barang dihapus');
  }catch(e){
    toast(fbErrMsg(e),'err');
  }
}

export { addSizeRow, calcMargin, calcSize, clearPhoto, confirmDeleteProduct, delSizeRow, deleteProduct, onPhoto, openProductForm, renderStock, saveProduct, toggleSign };
