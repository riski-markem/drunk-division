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
  doc.setFontSize(10);
  doc.setTextColor(20,20,20);
  doc.text(text,15,y);
}

function pdfLetterhead(doc,d,logo){
  const W=doc.internal.pageSize.getWidth();
  let x=15;
  if(logo){
    doc.addImage(logo,'PNG',15,11,17,17);
    x=36;
  }
  doc.setTextColor(20,20,20);
  doc.setFont('helvetica','bold');
  doc.setFontSize(15);
  doc.text('DRUNX DIVISION',x,18.5);
  doc.setFont('helvetica','normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100,100,96);
  doc.text('Kasir, Stok Gudang dan Keuangan Kas',x,24);
  doc.setTextColor(20,20,20);
  doc.setFont('helvetica','bold');
  doc.setFontSize(13);
  doc.text('LAPORAN PENJUALAN',W-15,18.5,{align:'right'});
  doc.setFont('helvetica','normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100,100,96);
  doc.text('Rekap transaksi per admin',W-15,24,{align:'right'});
  doc.setDrawColor(20,20,20);
  doc.setLineWidth(0.7);
  doc.line(15,32,W-15,32);
  doc.setLineWidth(0.2);
  doc.line(15,33.4,W-15,33.4);

  const printed=new Date().toLocaleString('id-ID',{dateStyle:'long',timeStyle:'short'});
  const meta=[
    ['Periode',idDate(d.from)+' s/d '+idDate(d.to)],
    ['Admin',histAdminLabel()],
    ['Dicetak pada',printed],
    ['Dicetak oleh',typeof activeAdmin==='string'&&activeAdmin?activeAdmin:'-']
  ];
  doc.setFontSize(9);
  meta.forEach((r,i)=>{
    const my=41+i*5.2;
    doc.setFont('helvetica','normal');
    doc.setTextColor(100,100,96);
    doc.text(r[0],15,my);
    doc.setTextColor(20,20,20);
    doc.text(':',42,my);
    doc.text(r[1],45,my);
  });
  return 66;
}

function pdfDecorate(doc){
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i);
    if(i>1){
      doc.setFont('helvetica','bold');
      doc.setFontSize(8.5);
      doc.setTextColor(20,20,20);
      doc.text('DRUNX DIVISION',15,11);
      doc.setFont('helvetica','normal');
      doc.setTextColor(100,100,96);
      doc.text('Laporan Penjualan',W-15,11,{align:'right'});
      doc.setDrawColor(20,20,20);
      doc.setLineWidth(0.4);
      doc.line(15,13.5,W-15,13.5);
    }
    doc.setDrawColor(150,150,146);
    doc.setLineWidth(0.2);
    doc.line(15,H-14,W-15,H-14);
    doc.setFont('helvetica','normal');
    doc.setFontSize(8);
    doc.setTextColor(100,100,96);
    doc.text('Drunx Division - Laporan Penjualan',15,H-9);
    doc.text('Halaman '+i+' dari '+n,W-15,H-9,{align:'right'});
  }
}

function pdfSignature(doc,y){
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  if(y>H-70){doc.addPage();y=28}
  const boxW=58;
  const xs=[15,W-15-boxW];
  const titles=['Dibuat oleh,','Mengetahui,'];
  const names=[typeof activeAdmin==='string'&&activeAdmin?activeAdmin:'',''];
  doc.setFont('helvetica','normal');
  doc.setFontSize(9);
  doc.setTextColor(20,20,20);
  xs.forEach((x,i)=>{
    doc.text(titles[i],x+boxW/2,y,{align:'center'});
    doc.setDrawColor(20,20,20);
    doc.setLineWidth(0.25);
    doc.line(x,y+24,x+boxW,y+24);
    if(names[i])doc.text(names[i],x+boxW/2,y+29,{align:'center'});
  });
}

async function exportPDF(){
  if(!requireSuper())return;
  const d=historyData();
  if(!hasHistory(d)){toast('Tidak ada data untuk di-export pada filter ini','err');return}
  if(!window.jspdf||!window.jspdf.jsPDF){toast('Library PDF belum termuat. Periksa koneksi internet.','err');return}
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  if(typeof doc.autoTable!=='function'){toast('Library tabel PDF belum termuat.','err');return}
  const logo=await loadPdfLogo();
  let y=pdfLetterhead(doc,d,logo);
  const base={
    theme:'plain',
    margin:{top:20,bottom:20,left:15,right:15},
    styles:{font:'helvetica',fontSize:8.5,cellPadding:{top:2.2,bottom:2.2,left:2,right:2},textColor:[25,25,25],valign:'middle',overflow:'linebreak'},
    headStyles:{fillColor:[236,236,234],textColor:[20,20,20],fontStyle:'bold'},
    footStyles:{fontStyle:'bold',textColor:[20,20,20]},
    didDrawCell:h=>{
      const c=h.cell;
      const x2=c.x+c.width;
      const yb=c.y+c.height;
      doc.setDrawColor(20,20,20);
      if(h.section==='head'){
        doc.setLineWidth(0.4);
        doc.line(c.x,c.y,x2,c.y);
        doc.line(c.x,yb,x2,yb);
      }else if(h.section==='foot'){
        doc.setLineWidth(0.4);
        if(h.row.index===0)doc.line(c.x,c.y,x2,c.y);
      }else{
        doc.setLineWidth(0.12);
        doc.setDrawColor(190,190,186);
        doc.line(c.x,yb,x2,yb);
      }
    }
  };
  let lastY=y;
  if(d.rows.length){
    pdfSectionTitle(doc,'A. Rincian Penjualan',y);
    const foot=[];
    if(d.discount)foot.push([{content:'Diskon',colSpan:5,styles:{halign:'right'}},{content:'-'+formatRibuan(d.discount),styles:{halign:'right'}}]);
    foot.push([{content:'TOTAL',colSpan:4,styles:{halign:'right'}},{content:formatRibuan(d.qty),styles:{halign:'right'}},{content:formatRibuan(d.total),styles:{halign:'right'}}]);
    doc.autoTable(Object.assign({},base,{
      startY:y+3,
      head:[['No','Tanggal','Admin','Produk','Qty','Total (Rp)']],
      body:d.rows.map((r,i)=>[String(i+1),idDate(r.tanggal),r.admin,r.produk,formatRibuan(r.qty),formatRibuan(r.total)]),
      foot,
      showFoot:'lastPage',
      columnStyles:{0:{cellWidth:10,halign:'center'},1:{cellWidth:24},2:{cellWidth:26},4:{halign:'right',cellWidth:14},5:{halign:'right',cellWidth:32}},
      didParseCell:h=>{
        if(h.section==='head'){
          if(h.column.index===0)h.cell.styles.halign='center';
          if(h.column.index>=4)h.cell.styles.halign='right';
        }
      }
    }));
    lastY=doc.lastAutoTable.finalY;
    y=lastY+12;
  }
  if(d.cash.length){
    if(y>235){doc.addPage();y=28}
    pdfSectionTitle(doc,(d.rows.length?'B':'A')+'. Kas Manual',y);
    doc.autoTable(Object.assign({},base,{
      startY:y+3,
      head:[['No','Tanggal','Jenis','Keterangan','Admin','Nominal (Rp)']],
      body:d.cash.map((c,i)=>[String(i+1),idDate(c.tanggal),c.jenis,c.note,c.admin,(c.out?'-':'')+formatRibuan(c.amount)]),
      foot:[
        [{content:'Total Kas Masuk',colSpan:5,styles:{halign:'right'}},{content:formatRibuan(d.cashIn),styles:{halign:'right'}}],
        [{content:'Total Kas Keluar',colSpan:5,styles:{halign:'right'}},{content:(d.cashOut?'-':'')+formatRibuan(d.cashOut),styles:{halign:'right'}}],
        [{content:'Selisih Kas',colSpan:5,styles:{halign:'right'}},{content:formatRibuan(d.cashIn-d.cashOut),styles:{halign:'right'}}]
      ],
      showFoot:'lastPage',
      columnStyles:{0:{cellWidth:10,halign:'center'},1:{cellWidth:24},2:{cellWidth:22},4:{cellWidth:26},5:{halign:'right',cellWidth:32}},
      didParseCell:h=>{
        if(h.section==='head'){
          if(h.column.index===0)h.cell.styles.halign='center';
          if(h.column.index===5)h.cell.styles.halign='right';
        }
      }
    }));
    lastY=doc.lastAutoTable.finalY;
  }
  pdfSignature(doc,lastY+16);
  pdfDecorate(doc);
  doc.save(histFileName('pdf'));
  toast('File PDF diunduh');
}
