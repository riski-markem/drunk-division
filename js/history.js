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
  const dayDisc={};
  const byMethod={};
  const byAdmin={};
  sales.forEach(s=>{
    const k=tanggalOf(s);
    const net=s.items.reduce((a,i)=>a+i.qty*i.price,0)-s.discount;
    dayDisc[k]=(dayDisc[k]||0)+s.discount;
    const m=s.method||'-';
    byMethod[m]=byMethod[m]||{n:0,total:0};
    byMethod[m].n++;
    byMethod[m].total+=net;
    const a=adminOf(s);
    byAdmin[a]=byAdmin[a]||{n:0,total:0};
    byAdmin[a].n++;
    byAdmin[a].total+=net;
  });
  return {rows,discount,qty,gross,total:gross-discount,from,to,sales:sales.length,cash,cashIn,cashOut,dayDisc,byMethod,byAdmin};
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
        const side=240;
        c.width=side;
        c.height=Math.round(side*img.naturalHeight/img.naturalWidth);
        c.getContext('2d').drawImage(img,0,0,c.width,c.height);
        pdfLogoCache=c.toDataURL('image/png');
      }catch(e){pdfLogoCache=''}
      resolve(pdfLogoCache||null);
    };
    img.onerror=()=>{pdfLogoCache='';resolve(null)};
    img.src='assets/logo.png';
  });
}

function idLong(k,weekday){
  const d=new Date(String(k)+'T00:00:00');
  if(isNaN(d.getTime()))return String(k);
  const o={day:'numeric',month:'long',year:'numeric'};
  if(weekday)o.weekday='long';
  return d.toLocaleDateString('id-ID',o);
}

function pdfSectionTitle(doc,text,y){
  doc.setFont('helvetica','bold');
  doc.setFontSize(10);
  doc.setTextColor(20,20,20);
  doc.text(text,15,y);
}

function pdfHeader(doc,d,logo){
  const W=doc.internal.pageSize.getWidth();
  let x=15;
  if(logo){
    doc.addImage(logo,'PNG',15,12,24,24);
    x=44;
  }
  doc.setTextColor(20,20,20);
  doc.setFont('helvetica','bold');
  doc.setFontSize(17);
  doc.text('DRUNX DIVISION',x,21);
  doc.setFont('helvetica','normal');
  doc.setFontSize(11);
  doc.text('Laporan Penjualan',x,27.5);
  doc.setFontSize(9);
  doc.setTextColor(105,105,100);
  doc.text(idLong(d.from)+' - '+idLong(d.to)+'  |  '+histAdminLabel(),x,33.5);

  const stats=[
    ['Transaksi',formatRibuan(d.sales)],
    ['Item terjual',formatRibuan(d.qty)],
    ['Diskon',d.discount?'Rp '+formatRibuan(d.discount):'-'],
    ['Total penjualan','Rp '+formatRibuan(d.total)]
  ];
  const cw=(W-30)/stats.length;
  doc.setDrawColor(20,20,20);
  doc.setLineWidth(0.5);
  doc.line(15,44,W-15,44);
  stats.forEach((st,i)=>{
    const sx=15+i*cw;
    doc.setFont('helvetica','normal');
    doc.setFontSize(8);
    doc.setTextColor(105,105,100);
    doc.text(st[0],sx,50.5);
    doc.setFont('helvetica','bold');
    doc.setFontSize(i===stats.length-1?13:11);
    doc.setTextColor(20,20,20);
    doc.text(st[1],sx,57.5);
  });
  doc.setLineWidth(0.15);
  doc.setDrawColor(170,170,166);
  doc.line(15,62,W-15,62);
  return 70;
}

function pdfDecorate(doc,d){
  const W=doc.internal.pageSize.getWidth();
  const H=doc.internal.pageSize.getHeight();
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i);
    doc.setFont('helvetica','normal');
    doc.setFontSize(8);
    doc.setTextColor(105,105,100);
    if(i>1){
      doc.text('Drunx Division - Laporan Penjualan',15,11);
      doc.text(idLong(d.from)+' - '+idLong(d.to),W-15,11,{align:'right'});
      doc.setDrawColor(170,170,166);
      doc.setLineWidth(0.15);
      doc.line(15,13,W-15,13);
    }
    doc.text('Drunx Division',15,H-9);
    doc.text(i+' / '+n,W-15,H-9,{align:'right'});
  }
}

function pdfBase(doc){
  return {
    theme:'plain',
    margin:{top:20,bottom:18,left:15,right:15},
    styles:{font:'helvetica',fontSize:8.5,cellPadding:{top:1.9,bottom:1.9,left:2,right:2},textColor:[25,25,25],valign:'middle'},
    headStyles:{fontStyle:'bold',textColor:[20,20,20]},
    footStyles:{fontStyle:'bold',textColor:[20,20,20]},
    didDrawCell:h=>{
      const c=h.cell;
      const x2=c.x+c.width;
      const yb=c.y+c.height;
      if(h.section==='head'){
        doc.setDrawColor(20,20,20);
        doc.setLineWidth(0.35);
        doc.line(c.x,yb,x2,yb);
      }else if(h.section==='foot'){
        if(h.row.index===0){
          doc.setDrawColor(20,20,20);
          doc.setLineWidth(0.5);
          doc.line(c.x,c.y,x2,c.y);
        }
      }else if(!c.raw||!c.raw.styles||!c.raw.styles.noLine){
        doc.setDrawColor(205,205,200);
        doc.setLineWidth(0.1);
        doc.line(c.x,yb,x2,yb);
      }
    }
  };
}

function pdfSalesBody(d){
  const days=[];
  const map={};
  d.rows.slice().reverse().forEach(r=>{
    if(!map[r.tanggal]){map[r.tanggal]={k:r.tanggal,rows:[]};days.push(map[r.tanggal])}
    map[r.tanggal].rows.push(r);
  });
  days.sort((a,b)=>a.k<b.k?-1:a.k>b.k?1:0);
  const body=[];
  days.forEach(day=>{
    body.push([{content:idLong(day.k,true),colSpan:4,styles:{fontStyle:'bold',fillColor:[238,238,235],textColor:[20,20,20]}}]);
    let q=0;
    let g=0;
    day.rows.forEach(r=>{
      q+=r.qty;
      g+=r.total;
      body.push([r.produk,r.admin,{content:formatRibuan(r.qty),styles:{halign:'right'}},{content:formatRibuan(r.total),styles:{halign:'right'}}]);
    });
    const disc=d.dayDisc[day.k]||0;
    if(disc){
      body.push([{content:'Diskon',colSpan:3,styles:{halign:'right',textColor:[105,105,100]}},{content:'-'+formatRibuan(disc),styles:{halign:'right',textColor:[105,105,100]}}]);
    }
    body.push([{content:'Subtotal',colSpan:2,styles:{halign:'right',fontStyle:'bold'}},{content:formatRibuan(q),styles:{halign:'right',fontStyle:'bold'}},{content:formatRibuan(g-disc),styles:{halign:'right',fontStyle:'bold'}}]);
  });
  return body;
}

function pdfRekapRows(map){
  return Object.keys(map).sort().map(k=>[k,{content:formatRibuan(map[k].n),styles:{halign:'right'}},{content:formatRibuan(map[k].total),styles:{halign:'right'}}]);
}

async function exportPDF(){
  if(!requireSuper())return;
  const d=historyData();
  if(!hasHistory(d)){toast('Tidak ada data untuk di-export pada filter ini','err');return}
  if(!window.jspdf||!window.jspdf.jsPDF){toast('Library PDF belum termuat. Periksa koneksi internet.','err');return}
  const doc=new window.jspdf.jsPDF({unit:'mm',format:'a4'});
  if(typeof doc.autoTable!=='function'){toast('Library tabel PDF belum termuat.','err');return}
  const logo=await loadPdfLogo();
  let y=pdfHeader(doc,d,logo);
  const base=pdfBase(doc);
  const rightHead=(h,from)=>{
    if(h.section==='head'&&h.column.index>=from)h.cell.styles.halign='right';
  };
  if(d.rows.length){
    doc.autoTable(Object.assign({},base,{
      startY:y,
      head:[['Produk','Admin','Qty','Total (Rp)']],
      body:pdfSalesBody(d),
      foot:[[{content:'TOTAL PENJUALAN',colSpan:2,styles:{halign:'right'}},{content:formatRibuan(d.qty),styles:{halign:'right'}},{content:formatRibuan(d.total),styles:{halign:'right'}}]],
      showFoot:'lastPage',
      columnStyles:{1:{cellWidth:32},2:{cellWidth:18},3:{cellWidth:40}},
      didParseCell:h=>rightHead(h,2)
    }));
    y=doc.lastAutoTable.finalY+12;
    const admins=Object.keys(d.byAdmin);
    const small=Object.assign({},base,{
      head:[['','Transaksi','Total (Rp)']],
      columnStyles:{1:{cellWidth:26},2:{cellWidth:40}},
      tableWidth:110,
      didParseCell:h=>rightHead(h,1)
    });
    if(y>235){doc.addPage();y=28}
    pdfSectionTitle(doc,'Rekap Metode Bayar',y);
    doc.autoTable(Object.assign({},small,{
      startY:y+3,
      head:[['Metode','Transaksi','Total (Rp)']],
      body:pdfRekapRows(d.byMethod)
    }));
    y=doc.lastAutoTable.finalY+10;
    if(admins.length>1){
      if(y>235){doc.addPage();y=28}
      pdfSectionTitle(doc,'Rekap per Admin',y);
      doc.autoTable(Object.assign({},small,{
        startY:y+3,
        head:[['Admin','Transaksi','Total (Rp)']],
        body:pdfRekapRows(d.byAdmin)
      }));
      y=doc.lastAutoTable.finalY+10;
    }
  }
  if(d.cash.length){
    if(y>225){doc.addPage();y=28}
    pdfSectionTitle(doc,'Kas Manual',y);
    doc.autoTable(Object.assign({},base,{
      startY:y+3,
      head:[['Tanggal','Jenis','Keterangan','Admin','Nominal (Rp)']],
      body:d.cash.map(c=>[idDate(c.tanggal),c.jenis,c.note,c.admin,{content:(c.out?'-':'')+formatRibuan(c.amount),styles:{halign:'right'}}]),
      foot:[
        [{content:'Total Kas Masuk',colSpan:4,styles:{halign:'right'}},{content:formatRibuan(d.cashIn),styles:{halign:'right'}}],
        [{content:'Total Kas Keluar',colSpan:4,styles:{halign:'right'}},{content:(d.cashOut?'-':'')+formatRibuan(d.cashOut),styles:{halign:'right'}}],
        [{content:'Selisih Kas',colSpan:4,styles:{halign:'right'}},{content:formatRibuan(d.cashIn-d.cashOut),styles:{halign:'right'}}]
      ],
      showFoot:'lastPage',
      columnStyles:{0:{cellWidth:24},1:{cellWidth:24},3:{cellWidth:28},4:{cellWidth:36}},
      didParseCell:h=>rightHead(h,4)
    }));
  }
  pdfDecorate(doc,d);
  doc.save(histFileName('pdf'));
  toast('File PDF diunduh');
}
