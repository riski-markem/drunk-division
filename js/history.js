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

let pdfLogoCache=null;
function loadPdfLogo(){
  if(pdfLogoCache!==null)return Promise.resolve(pdfLogoCache||null);
  return new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>{
      try{
        const c=document.createElement('canvas');
        c.width=img.naturalWidth;
        c.height=img.naturalHeight;
        c.getContext('2d').drawImage(img,0,0);
        pdfLogoCache=c.toDataURL('image/png');
      }catch(e){pdfLogoCache=''}
      resolve(pdfLogoCache||null);
    };
    img.onerror=()=>{pdfLogoCache='';resolve(null)};
    img.src='assets/logo.png';
  });
}

function pdfSectionTitle(doc,text,y){
  doc.setFont('helvetica','bold');
  doc.setFontSize(10.5);
  doc.setTextColor(5,5,5);
  doc.text(text,14,y);
  doc.setDrawColor(214,69,53);
  doc.setLineWidth(0.8);
  doc.line(14,y+2,26,y+2);
}

function pdfCover(doc,d,logo){
  const W=doc.internal.pageSize.getWidth();
  doc.setFillColor(5,5,5);
  doc.rect(0,0,W,34,'F');
  doc.setFillColor(214,69,53);
  doc.rect(0,34,W,1.2,'F');
  let x=14;
  if(logo){
    doc.addImage(logo,'PNG',14,7,20,20);
    x=40;
  }
  doc.setTextColor(236,233,226);
  doc.setFont('helvetica','bold');
  doc.setFontSize(20);
  doc.text('DRUNX DIVISION',x,17,{charSpace:0.8});
  doc.setFont('helvetica','normal');
  doc.setFontSize(9.5);
  doc.setTextColor(154,150,140);
  doc.text('Laporan Penjualan per Admin',x,24);
  doc.setFontSize(8.5);
  doc.text('Dicetak',W-14,15,{align:'right'});
  doc.setTextColor(236,233,226);
  doc.setFontSize(9.5);
  doc.text(new Date().toLocaleString('id-ID',{dateStyle:'long',timeStyle:'short'}),W-14,21,{align:'right'});

  doc.setTextColor(5,5,5);
  doc.setFont('helvetica','normal');
  doc.setFontSize(9.5);
  const info=[['Periode',idDate(d.from)+' s/d '+idDate(d.to)],['Admin',histAdminLabel()]];
  info.forEach((r,i)=>{
    doc.setTextColor(110,110,104);
    doc.text(r[0],14,45+i*6);
    doc.setTextColor(5,5,5);
    doc.setFont('helvetica','bold');
    doc.text(': '+r[1],32,45+i*6);
    doc.setFont('helvetica','normal');
  });

  const cards=[];
  if(d.rows.length){
    cards.push(['TOTAL QTY',formatRibuan(d.qty)+' pcs']);
    cards.push(['TOTAL PENJUALAN','Rp '+formatRibuan(d.total)]);
    if(d.discount)cards.push(['TOTAL DISKON','Rp '+formatRibuan(d.discount)]);
  }
  if(d.cash.length)cards.push(['SELISIH KAS','Rp '+formatRibuan(d.cashIn-d.cashOut)]);
  const gap=4;
  const cw=(W-28-gap*(cards.length-1))/Math.max(cards.length,1);
  cards.forEach((c,i)=>{
    const cx=14+i*(cw+gap);
    doc.setFillColor(246,245,242);
    doc.setDrawColor(222,220,214);
    doc.setLineWidth(0.3);
    doc.roundedRect(cx,55,cw,19,2,2,'FD');
    doc.setFillColor(5,5,5);
    doc.rect(cx,57,1.2,15,'F');
    doc.setFont('helvetica','normal');
    doc.setFontSize(7.5);
    doc.setTextColor(110,110,104);
    doc.text(c[0],cx+5,62,{charSpace:0.3});
    doc.setFont('helvetica','bold');
    doc.setFontSize(12.5);
    doc.setTextColor(5,5,5);
    doc.text(c[1],cx+5,70);
  });
  return 84;
}

function pdfDecorate(doc){
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i);
    if(i>1){
      doc.setFillColor(5,5,5);
      doc.rect(0,0,W,12,'F');
      doc.setFillColor(214,69,53);
      doc.rect(0,12,W,0.8,'F');
      doc.setFont('helvetica','bold');
      doc.setFontSize(9.5);
      doc.setTextColor(236,233,226);
      doc.text('DRUNX DIVISION',14,8,{charSpace:0.5});
      doc.setFont('helvetica','normal');
      doc.setFontSize(8.5);
      doc.setTextColor(154,150,140);
      doc.text('Laporan Penjualan per Admin',W-14,8,{align:'right'});
    }
    doc.setDrawColor(214,212,206);
    doc.setLineWidth(0.3);
    doc.line(14,H-14,W-14,H-14);
    doc.setFont('helvetica','normal');
    doc.setFontSize(8);
    doc.setTextColor(120,118,112);
    doc.text('Drunx Division  |  Dokumen dibuat otomatis oleh sistem kasir',14,H-9);
    doc.text('Halaman '+i+' dari '+n,W-14,H-9,{align:'right'});
  }
}

async function exportPDF(){
  if(!requireSuper())return;
  const d=historyData();
  if(!hasHistory(d)){toast('Tidak ada data untuk di-export pada filter ini','err');return}
  if(!window.jspdf||!window.jspdf.jsPDF){toast('Library PDF belum termuat. Periksa koneksi internet.','err');return}
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  if(typeof doc.autoTable!=='function'){toast('Library tabel PDF belum termuat.','err');return}
  const logo=await loadPdfLogo();
  let y=pdfCover(doc,d,logo);
  const base={
    theme:'striped',
    margin:{top:20,bottom:20,left:14,right:14},
    styles:{font:'helvetica',fontSize:9,cellPadding:2.4,textColor:[30,30,30],lineColor:[222,220,214],lineWidth:0.1,valign:'middle'},
    headStyles:{fillColor:[5,5,5],textColor:[236,233,226],fontStyle:'bold',halign:'left'},
    alternateRowStyles:{fillColor:[248,247,244]},
    footStyles:{fillColor:[236,233,226],textColor:[5,5,5],fontStyle:'bold'}
  };
  if(d.rows.length){
    pdfSectionTitle(doc,'RINCIAN PENJUALAN',y);
    const foot=[];
    if(d.discount)foot.push([{content:'Diskon',colSpan:4},{content:'-'+formatRibuan(d.discount),styles:{halign:'right'}}]);
    foot.push([{content:'TOTAL',colSpan:3},{content:formatRibuan(d.qty),styles:{halign:'right'}},{content:formatRibuan(d.total),styles:{halign:'right'}}]);
    doc.autoTable(Object.assign({},base,{
      startY:y+6,
      head:[['Tanggal','Admin','Produk','Qty','Total Nominal']],
      body:d.rows.map(r=>[idDate(r.tanggal),r.admin,r.produk,formatRibuan(r.qty),formatRibuan(r.total)]),
      foot,
      showFoot:'lastPage',
      columnStyles:{0:{cellWidth:24},1:{cellWidth:28},3:{halign:'right',cellWidth:16},4:{halign:'right',cellWidth:34}},
      didParseCell:h=>{
        if(h.section==='head'&&(h.column.index===3||h.column.index===4))h.cell.styles.halign='right';
      }
    }));
    y=doc.lastAutoTable.finalY+12;
  }
  if(d.cash.length){
    if(y>245){doc.addPage();y=26}
    pdfSectionTitle(doc,'KAS MANUAL',y);
    doc.autoTable(Object.assign({},base,{
      startY:y+6,
      head:[['Tanggal','Jenis','Keterangan','Admin','Nominal']],
      body:d.cash.map(c=>[idDate(c.tanggal),c.jenis,c.note,c.admin,(c.out?'-':'')+formatRibuan(c.amount)]),
      foot:[
        [{content:'Total Kas Masuk',colSpan:4},{content:formatRibuan(d.cashIn),styles:{halign:'right'}}],
        [{content:'Total Kas Keluar',colSpan:4},{content:'-'+formatRibuan(d.cashOut),styles:{halign:'right'}}],
        [{content:'Selisih Kas',colSpan:4},{content:formatRibuan(d.cashIn-d.cashOut),styles:{halign:'right'}}]
      ],
      showFoot:'lastPage',
      columnStyles:{0:{cellWidth:24},1:{cellWidth:22},3:{cellWidth:28},4:{halign:'right',cellWidth:34}},
      didParseCell:h=>{
        if(h.section==='head'&&h.column.index===4)h.cell.styles.halign='right';
      }
    }));
  }
  pdfDecorate(doc);
  doc.save(histFileName('pdf'));
  toast('File PDF diunduh');
}
