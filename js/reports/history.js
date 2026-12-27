import { ACCOUNTS } from '../domain/config.js';
import { isSuper } from '../session.js';
import { NO_ADMIN_LABEL, dkey, esc, fmt, mkey, rp } from '../shared/format.js';
import { $ } from '../shared/ui.js';
import { summarize } from './summary.js';
import { dataLoaded, store } from '../store.js';

const HIST_ADMINS=[
  {v:'',t:'Semua Admin'},
  ...Object.keys(ACCOUNTS).map(v => ({v, t:v})),
  {v:NO_ADMIN_LABEL,t:NO_ADMIN_LABEL}
];

function idDate(k){
  const p=String(k).split('-');
  return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(k);
}
function histFileName(ext, label){
  const slug = label.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  return 'laporan-penjualan-'+dkey(Date.now())+'-'+slug+'.'+ext;
}

function historyData(){
  const from=$('hFrom').value;
  const to=$('hTo').value;
  const admin=$('hAdmin').value;
  const report = summarize(store.sales, store.cash, {from, to, admin});
  report.adminLabel = admin || 'Semua Admin';
  return report;
}

function hasHistory(d){
  return d.rows.length>0||d.cash.length>0;
}

function renderHistory(){
  if(!isSuper())return;
  const sel=$('hAdmin');
  if(!sel.options.length){
    sel.innerHTML=HIST_ADMINS.map(a=>'<option value="'+esc(a.v)+'">'+esc(a.t)+'</option>').join('');
  }
  if(!$('hFrom').value)$('hFrom').value=mkey(Date.now())+'-01';
  if(!$('hTo').value)$('hTo').value=dkey(Date.now());
  const box=$('hTable');
  if(!dataLoaded()){
    $('hMeta').textContent='';
    box.innerHTML='<div class="empty">Memuat data penjualan...</div>';
    return;
  }
  const d=historyData();
  $('hMeta').textContent=idDate(d.from)+' s/d '+idDate(d.to)+' · '+d.adminLabel+' · '+fmt(d.sales)+' transaksi';
  if(!hasHistory(d)){
    box.innerHTML='<div class="empty">Tidak ada penjualan atau kas pada filter ini</div>';
    return;
  }
  let html='';
  if(d.rows.length){
    const body=d.rows.map(r=>
      '<tr><td>'+esc(idDate(r.tanggal))+'</td><td>'+esc(r.admin)+'</td><td>'+esc(r.produk)+'</td><td class="n">'+fmt(r.qty)+'</td><td class="n">'+rp(r.total)+'</td></tr>'
    ).join('');
    const disc=d.discount?'<tr><td colspan="4">Diskon</td><td class="n">-'+rp(d.discount)+'</td></tr>':'';
    html+='<div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Admin</th><th>Produk</th><th class="n">Qty</th><th class="n">Total Nominal</th></tr></thead>'+
      '<tbody>'+body+'</tbody><tfoot>'+disc+'<tr><td colspan="3">TOTAL</td><td class="n">'+fmt(d.qty)+'</td><td class="n">'+rp(d.total)+'</td></tr></tfoot></table></div>';
  }
  if(d.cash.length){
    const cb=d.cash.map(c=>
      '<tr><td>'+esc(idDate(c.tanggal))+'</td><td>'+esc(c.jenis)+'</td><td>'+esc(c.note)+'</td><td>'+esc(c.admin)+'</td><td class="n">'+(c.out?'-':'')+rp(c.amount)+'</td></tr>'
    ).join('');
    html+='<h3 style="margin:18px 0 8px">Kas Manual</h3><div class="tbl-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Keterangan</th><th>Admin</th><th class="n">Nominal</th></tr></thead>'+
      '<tbody>'+cb+'</tbody><tfoot><tr><td colspan="4">Total Kas Masuk</td><td class="n">'+rp(d.cashIn)+'</td></tr>'+
      '<tr><td colspan="4">Total Kas Keluar</td><td class="n">-'+rp(d.cashOut)+'</td></tr>'+
      '<tr><td colspan="4">Selisih Kas</td><td class="n">'+rp(d.cashIn-d.cashOut)+'</td></tr></tfoot></table></div>';
  }
  box.innerHTML=html;
}

export { hasHistory, histFileName, historyData, idDate, renderHistory };
