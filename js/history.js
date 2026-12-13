const HIST_ADMINS=[
  {v:'',t:'Semua Admin'},
  {v:'Super Admin',t:'Super Admin'},
  {v:'Admin 1',t:'Admin 1'},
  {v:NO_ADMIN_LABEL,t:NO_ADMIN_LABEL}
];

function idDate(k){
  const p=String(k).split('-');
  return p.length===3?p[2]+'/'+p[1]+'/'+p[0]:String(k);
}
function histAdminLabel(){
  const v=$('hAdmin').value;
  return v||'Semua Admin';
}
function histSlug(){
  return histAdminLabel().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
}
function histFileName(ext){
  return 'laporan-penjualan-'+dkey(Date.now())+'-'+histSlug()+'.'+ext;
}

function historyData(){
  const from=$('hFrom').value;
  const to=$('hTo').value;
  const admin=$('hAdmin').value;
  const sales=store.sales.filter(s=>{
    const k=tanggalOf(s);
    if(from&&k<from)return false;
    if(to&&k>to)return false;
    if(admin&&adminOf(s)!==admin)return false;
    return true;
  }).sort((a,b)=>b.ts-a.ts);
  const rows=[];
  sales.forEach(s=>{
    s.items.forEach(i=>{
      rows.push({
        tanggal:tanggalOf(s),
        admin:adminOf(s),
        produk:i.name+(i.size?' ('+i.size+')':''),
        qty:i.qty,
        total:i.qty*i.price
      });
    });
  });
  const discount=sales.reduce((a,s)=>a+s.discount,0);
  const qty=rows.reduce((a,r)=>a+r.qty,0);
  const gross=rows.reduce((a,r)=>a+r.total,0);
  const cash=store.cash.filter(c=>{
    const k=c.tanggal||dkey(c.ts);
    if(from&&k<from)return false;
    if(to&&k>to)return false;
    if(admin&&(c.admin||NO_ADMIN_LABEL)!==admin)return false;
    return true;
  }).sort((a,b)=>a.ts-b.ts).map(c=>({
    tanggal:c.tanggal||dkey(c.ts),
    jenis:c.type==='out'?'Kas Keluar':'Kas Masuk',
    note:c.note,
    admin:c.admin||NO_ADMIN_LABEL,
    amount:c.amount,
    out:c.type==='out'
  }));
  const cashIn=cash.filter(c=>!c.out).reduce((a,c)=>a+c.amount,0);
  const cashOut=cash.filter(c=>c.out).reduce((a,c)=>a+c.amount,0);
  return {rows,discount,qty,gross,total:gross-discount,from,to,sales:sales.length,cash,cashIn,cashOut};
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
  $('hMeta').textContent=idDate(d.from)+' s/d '+idDate(d.to)+' · '+histAdminLabel()+' · '+fmt(d.sales)+' transaksi';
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

function exportExcel(){
  if(!requireSuper())return;
  const d=historyData();
  if(!hasHistory(d)){toast('Tidak ada data untuk di-export pada filter ini','err');return}
  if(typeof XLSX==='undefined'){toast('Library Excel belum termuat. Periksa koneksi internet.','err');return}
  const wb=XLSX.utils.book_new();
  if(d.rows.length){
    const aoa=[['Tanggal','Admin','Produk','Qty Terjual','Total Nominal']];
    d.rows.forEach(r=>aoa.push([r.tanggal,r.admin,r.produk,r.qty,r.total]));
    if(d.discount)aoa.push(['','','Diskon','',-d.discount]);
    aoa.push(['','','TOTAL',d.qty,d.total]);
    const ws=XLSX.utils.aoa_to_sheet(aoa);
    for(let r=1;r<aoa.length;r++){
      ['D','E'].forEach(c=>{
        const cell=ws[c+(r+1)];
        if(cell&&typeof cell.v==='number')cell.z='#,##0';
      });
    }
    ws['!cols']=[{wch:12},{wch:16},{wch:34},{wch:12},{wch:16}];
    XLSX.utils.book_append_sheet(wb,ws,'Penjualan');
  }
  if(d.cash.length){
    const ca=[['Tanggal','Jenis','Keterangan','Admin','Nominal']];
    d.cash.forEach(c=>ca.push([c.tanggal,c.jenis,c.note,c.admin,c.out?-c.amount:c.amount]));
    ca.push(['','','Total Kas Masuk','',d.cashIn]);
    ca.push(['','','Total Kas Keluar','',-d.cashOut]);
    ca.push(['','','Selisih Kas','',d.cashIn-d.cashOut]);
    const wk=XLSX.utils.aoa_to_sheet(ca);
    for(let r=1;r<ca.length;r++){
      const cell=wk['E'+(r+1)];
      if(cell&&typeof cell.v==='number')cell.z='#,##0';
    }
    wk['!cols']=[{wch:12},{wch:12},{wch:34},{wch:16},{wch:16}];
    XLSX.utils.book_append_sheet(wb,wk,'Kas');
  }
  XLSX.writeFile(wb,histFileName('xlsx'));
  toast('File Excel diunduh');
}

function exportPDF(){
  if(!requireSuper())return;
  const d=historyData();
  if(!hasHistory(d)){toast('Tidak ada data untuk di-export pada filter ini','err');return}
  if(!window.jspdf||!window.jspdf.jsPDF){toast('Library PDF belum termuat. Periksa koneksi internet.','err');return}
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  if(typeof doc.autoTable!=='function'){toast('Library tabel PDF belum termuat.','err');return}
  doc.setFontSize(16);
  doc.text('Laporan Penjualan per Admin',14,16);
  doc.setFontSize(10);
  doc.text('Periode: '+idDate(d.from)+' s/d '+idDate(d.to),14,23);
  doc.text('Admin: '+histAdminLabel(),14,28);
  let y=33;
  if(d.rows.length){
    const foot=[];
    if(d.discount)foot.push([{content:'Diskon',colSpan:4},'-'+formatRibuan(d.discount)]);
    foot.push([{content:'TOTAL',colSpan:3},formatRibuan(d.qty),formatRibuan(d.total)]);
    doc.autoTable({
      startY:y,
      head:[['Tanggal','Admin','Produk','Qty','Total Nominal']],
      body:d.rows.map(r=>[idDate(r.tanggal),r.admin,r.produk,formatRibuan(r.qty),formatRibuan(r.total)]),
      foot,
      showFoot:'lastPage',
      theme:'grid',
      styles:{fontSize:9,cellPadding:2},
      headStyles:{fillColor:[10,10,10],textColor:255},
      footStyles:{fillColor:[235,235,235],textColor:0,fontStyle:'bold'},
      columnStyles:{3:{halign:'right'},4:{halign:'right'}}
    });
    y=doc.lastAutoTable.finalY+12;
  }
  if(d.cash.length){
    if(y>250){doc.addPage();y=16}
    doc.setFontSize(13);
    doc.text('Kas Manual',14,y);
    doc.autoTable({
      startY:y+4,
      head:[['Tanggal','Jenis','Keterangan','Admin','Nominal']],
      body:d.cash.map(c=>[idDate(c.tanggal),c.jenis,c.note,c.admin,(c.out?'-':'')+formatRibuan(c.amount)]),
      foot:[
        [{content:'Total Kas Masuk',colSpan:4},formatRibuan(d.cashIn)],
        [{content:'Total Kas Keluar',colSpan:4},'-'+formatRibuan(d.cashOut)],
        [{content:'Selisih Kas',colSpan:4},formatRibuan(d.cashIn-d.cashOut)]
      ],
      showFoot:'lastPage',
      theme:'grid',
      styles:{fontSize:9,cellPadding:2},
      headStyles:{fillColor:[10,10,10],textColor:255},
      footStyles:{fillColor:[235,235,235],textColor:0,fontStyle:'bold'},
      columnStyles:{4:{halign:'right'}}
    });
  }
  doc.save(histFileName('pdf'));
  toast('File PDF diunduh');
}