import { FB_COL, fbCurrentUser, fbDb, fbErrMsg, fbNeed } from './firebase/client.js';
import { requireSuper } from './session.js';
import { $, closeModal, openModal, toast } from './shared/ui.js';
import { dkey, fmt } from './shared/format.js';
import { normCash, normProduct, normSale } from './domain/records.js';

const BACKUP_VERSION=1;
const BATCH_LIMIT=400;
const RESET_WORD='HAPUS';
let pendingRestore=null;
let dataBusy=false;

function downloadText(name,text,type){
  const blob=new Blob([text],{type});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download=name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);
}
async function readCollection(name){
  const snap=await fbDb.collection(name).get();
  return snap.docs.map(d=>Object.assign({id:d.id},d.data()));
}
async function commitOps(ops){
  for(let i=0;i<ops.length;i+=BATCH_LIMIT){
    const batch=fbDb.batch();
    ops.slice(i,i+BATCH_LIMIT).forEach(o=>{
      if(o.type==='delete')batch.delete(o.ref);
      else batch.set(o.ref,o.data);
    });
    await batch.commit();
  }
}
function setDataBusy(on){
  dataBusy=on;
  document.querySelectorAll('#modal button').forEach(b=>{b.disabled=on});
}

function openData(){
  if(!requireSuper())return;
  openModal('<h2>Data</h2>'+
    '<p class="muted" style="margin-bottom:12px">Cadangkan, pulihkan, atau kosongkan data toko di Firestore.</p>'+
    '<div class="dataacts">'+
    '<button class="btn" data-click="backupData">Backup data (JSON)</button>'+
    '<button class="btn ghost" data-click="chooseBackup">Restore dari file backup</button>'+
    '<input id="dtFile" type="file" accept="application/json,.json" hidden data-change="restoreData" data-element>'+
    '<button class="btn danger" data-click="resetData">Hapus semua data</button>'+
    '<button class="btn ghost" data-click="closeModal">Tutup</button></div>');
}

async function backupData(){
  if(!requireSuper()||dataBusy)return;
  setDataBusy(true);
  try{
    fbNeed();
    const out={
      app:'drunx-division',
      version:BACKUP_VERSION,
      exportedAt:Date.now(),
      products:await readCollection(FB_COL.products),
      transactions:await readCollection(FB_COL.transactions),
      cash_flows:await readCollection(FB_COL.cash)
    };
    downloadText('drunx-backup-'+dkey(Date.now())+'.json',JSON.stringify(out),'application/json');
    toast('Backup diunduh');
  }catch(e){
    toast(fbErrMsg(e),'err');
  }finally{
    setDataBusy(false);
  }
}

function cleanRestore(raw){
  if(!raw||raw.app!=='drunx-division'||!Array.isArray(raw.products)||!Array.isArray(raw.transactions)||!Array.isArray(raw.cash_flows))return null;
  const user=fbCurrentUser();
  const uidNow=user?user.uid:'';
  const withId=r=>r&&typeof r.id==='string'&&r.id&&r.id.indexOf('/')<0;
  const strip=o=>{const c=Object.assign({},o);delete c.id;return c};
  const products=raw.products.filter(withId).map(r=>{
    const p=normProduct(r);
    return {id:r.id,data:strip(Object.assign(p,{updatedAt:Number(r.updatedAt)||Date.now()}))};
  });
  const transactions=raw.transactions.filter(withId).map(r=>{
    const s=normSale(r);
    return {id:r.id,data:strip(Object.assign(s,{tanggal:s.tanggal||dkey(s.ts),uid:r.uid||uidNow}))};
  });
  const cash=raw.cash_flows.filter(withId).map(r=>{
    const c=normCash(r);
    return {id:r.id,data:strip(Object.assign(c,{tanggal:c.tanggal||dkey(c.ts),uid:r.uid||uidNow}))};
  });
  return {products,transactions,cash};
}

function restoreData(input){
  if(!requireSuper())return;
  const file=input&&input.files&&input.files[0];
  if(!file)return;
  const reader=new FileReader();
  reader.onload=()=>{
    input.value='';
    let parsed=null;
    try{parsed=cleanRestore(JSON.parse(String(reader.result)))}catch(e){}
    if(!parsed){toast('File backup tidak valid','err');return}
    pendingRestore=parsed;
    openModal('<h2>Restore data?</h2>'+
      '<p style="margin-bottom:8px">File berisi '+fmt(parsed.products.length)+' barang, '+fmt(parsed.transactions.length)+' transaksi, dan '+fmt(parsed.cash.length)+' catatan kas.</p>'+
      '<p class="muted" style="margin-bottom:14px">Data digabung dengan data sekarang. Dokumen dengan id yang sama ditimpa. Stok barang kembali ke nilai di file backup.</p>'+
      '<div style="display:flex;gap:8px"><button class="btn" id="rsBtn" data-click="confirmRestore">Restore</button><button class="btn ghost" data-click="closeModal">Batal</button></div>');
  };
  reader.onerror=()=>{input.value='';toast('File gagal dibaca','err')};
  reader.readAsText(file);
}
async function confirmRestore(){
  if(!requireSuper()||dataBusy||!pendingRestore)return;
  setDataBusy(true);
  const btn=$('rsBtn');
  if(btn)btn.textContent='Memulihkan...';
  try{
    fbNeed();
    const d=pendingRestore;
    const ops=[];
    d.products.forEach(r=>ops.push({type:'set',ref:fbDb.collection(FB_COL.products).doc(r.id),data:r.data}));
    d.transactions.forEach(r=>ops.push({type:'set',ref:fbDb.collection(FB_COL.transactions).doc(r.id),data:r.data}));
    d.cash.forEach(r=>ops.push({type:'set',ref:fbDb.collection(FB_COL.cash).doc(r.id),data:r.data}));
    await commitOps(ops);
    pendingRestore=null;
    setDataBusy(false);
    closeModal();
    toast('Restore selesai');
  }catch(e){
    setDataBusy(false);
    if(btn)btn.textContent='Restore';
    toast(fbErrMsg(e),'err');
  }
}

function resetData(){
  if(!requireSuper())return;
  openModal('<h2>Hapus semua data?</h2>'+
    '<p style="margin-bottom:12px">Semua barang, transaksi, dan catatan kas akan dihapus permanen dari semua perangkat. Lakukan backup dulu. Ketik <b>'+RESET_WORD+'</b> untuk melanjutkan.</p>'+
    '<input id="rsWord" type="text" autocomplete="off" autocapitalize="characters" placeholder="'+RESET_WORD+'" style="margin-bottom:12px">'+
    '<div style="display:flex;gap:8px"><button class="btn danger" id="rsAll" data-click="confirmReset">Hapus semua</button><button class="btn ghost" data-click="closeModal">Batal</button></div>');
}
async function confirmReset(){
  if(!requireSuper()||dataBusy)return;
  if($('rsWord').value.trim().toUpperCase()!==RESET_WORD){
    toast('Ketik '+RESET_WORD+' untuk konfirmasi','err');
    return;
  }
  setDataBusy(true);
  const btn=$('rsAll');
  if(btn)btn.textContent='Menghapus...';
  try{
    fbNeed();
    const names=[FB_COL.products,FB_COL.transactions,FB_COL.cash];
    const ops=[];
    for(const n of names){
      const snap=await fbDb.collection(n).get();
      snap.docs.forEach(d=>ops.push({type:'delete',ref:d.ref}));
    }
    await commitOps(ops);
    setDataBusy(false);
    closeModal();
    toast('Semua data dihapus');
  }catch(e){
    setDataBusy(false);
    if(btn)btn.textContent='Hapus semua';
    toast(fbErrMsg(e),'err');
  }
}
function chooseBackup() { $('dtFile').click(); }

export { backupData, chooseBackup, confirmReset, confirmRestore, openData, resetData, restoreData };
