import { histFileName } from './history.js';
import { toast } from '../shared/ui.js';

async function exportExcel(d){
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
  XLSX.writeFile(wb,histFileName('xlsx', d.adminLabel));
  toast('File Excel diunduh');
}

export { exportExcel };
