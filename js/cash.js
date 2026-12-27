import { dataLoaded, store } from './store.js';
import { NO_ADMIN_LABEL, dkey, esc, fmtTime, jsonArg, mkey, p2, rp, tanggalOf } from './shared/format.js';
import { $, closeModal, getNum, openModal, toast } from './shared/ui.js';
import { FB_METHODS, fbErrMsg } from './firebase/client.js';
import { activeAdmin, requireSuper } from './session.js';
import { fbAddCash, fbDeleteCash } from './firebase/inventory.js';

let savingCash=false;

function cashEntries(){
  const manual=store.cash.map(c=>({
    id:c.id,
    ts:c.ts,
    tanggal:c.tanggal||dkey(c.ts),
    type:c.type,
    amount:c.amount,
    note:c.note,
    admin:c.admin||NO_ADMIN_LABEL,
    auto:false
  }));
  return manual.sort((a,b)=>b.ts-a.ts);
}

function renderCash(){
  const cm=$('cm');
  if(!cm.value)cm.value=mkey(Date.now());
  if(!dataLoaded()){
    $('saldo').innerHTML='';
    $('cashStats').innerHTML='';
    $('cashSales').innerHTML='';
    $('ledger').innerHTML='<div class="empty">Memuat data kas...</div>';
    return;
  }
  const all=cashEntries();
  const saldo=all.reduce((a,e)=>a+(e.type==='in'?e.amount:-e.amount),0);
  const box=$('saldo');
  box.className='saldo'+(saldo<0?' neg':'');
  box.innerHTML='<small>Saldo kas operasional</small><b>'+rp(saldo)+'</b>';
  const month=cm.value;
  const rows=all.filter(e=>e.tanggal.slice(0,7)===month);
  const masuk=rows.filter(e=>e.type==='in').reduce((a,e)=>a+e.amount,0);
  const keluar=rows.filter(e=>e.type==='out').reduce((a,e)=>a+e.amount,0);
  $('cashStats').innerHTML=
    '<div class="stat"><small>Kas masuk</small><b>'+rp(masuk)+'</b></div>'+
    '<div class="stat"><small>Kas keluar</small><b>'+rp(keluar)+'</b></div>'+
    '<div class="stat'+(masuk-keluar<0?' neg':'')+'"><small>Selisih bulan ini</small><b>'+rp(masuk-keluar)+'</b></div>';
  const monthSales=store.sales.filter(s=>tanggalOf(s).slice(0,7)===month);
  const totalSales=monthSales.reduce((a,s)=>a+s.total,0);
  const methods=FB_METHODS.slice();
  monthSales.forEach(s=>{if(!methods.includes(s.method))methods.push(s.method)});
  $('cashSales').innerHTML=
    '<div class="stat"><small>Total penjualan</small><b>'+rp(totalSales)+'</b></div>'+
    methods.map(m=>'<div class="stat"><small>'+esc(m)+'</small><b>'+rp(monthSales.filter(s=>s.method===m).reduce((a,s)=>a+s.total,0))+'</b></div>').join('')+
    '<div class="stat'+(totalSales-keluar<0?' neg':'')+'"><small>Penjualan dikurangi kas keluar</small><b>'+rp(totalSales-keluar)+'</b></div>';
  if(!rows.length){
    $('ledger').innerHTML='<div class="empty">Belum ada catatan kas di bulan ini</div>';
    return;
  }
  $('ledger').innerHTML=rows.map(e=>{
    const d=new Date(e.ts);
    const when=p2(d.getDate())+'/'+p2(d.getMonth()+1)+' '+fmtTime(e.ts);
    const act=e.auto?'<span class="tag none">Otomatis</span>':'<button class="btn danger sm" data-click="deleteCash" data-args="['+jsonArg(e.id)+']">Hapus</button>';
    return '<div class="led"><span>'+esc(e.note)+'</span><span class="a'+(e.type==='out'?' out':'')+'">'+(e.type==='out'?'-':'+')+rp(e.amount)+'</span>'+
      '<small>'+when+' · '+esc(e.admin)+'</small><span style="text-align:right">'+act+'</span></div>';
  }).join('');
}

async function addCash(){
  if(!requireSuper()||savingCash)return;
  const type=$('cType').value==='out'?'out':'in';
  const amount=getNum('cAmt');
  const note=$('cNote').value.trim();
  if(!amount){toast('Isi nominal kas','err');return}
  if(!note){toast('Isi keterangan kas','err');return}
  savingCash=true;
  try{
    await fbAddCash({type,amount,note,admin:activeAdmin});
    $('cAmt').value='';
    $('cNote').value='';
    toast(type==='out'?'Kas keluar tercatat':'Kas masuk tercatat');
  }catch(e){
    toast(fbErrMsg(e),'err');
  }finally{
    savingCash=false;
  }
}

function deleteCash(id){
  if(!requireSuper())return;
  const c=store.cash.find(x=>x.id===id);
  if(!c)return;
  openModal('<h2>Hapus catatan kas?</h2><p style="margin-bottom:14px">'+esc(c.note)+' senilai '+rp(c.amount)+' akan dihapus dan saldo dihitung ulang.</p>'+
    '<div style="display:flex;gap:8px"><button class="btn danger" data-click="confirmDeleteCash" data-args="['+jsonArg(id)+']">Hapus</button><button class="btn ghost" data-click="closeModal">Batal</button></div>');
}
async function confirmDeleteCash(id){
  if(!requireSuper())return;
  try{
    await fbDeleteCash(id);
    closeModal();
    toast('Catatan kas dihapus');
  }catch(e){
    toast(fbErrMsg(e),'err');
  }
}

export { addCash, confirmDeleteCash, deleteCash, renderCash };
