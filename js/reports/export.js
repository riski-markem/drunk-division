import { requireSuper } from '../session.js';
import { toast } from '../shared/ui.js';
import { hasHistory, historyData } from './history.js';

const scripts = new Map();

// Share concurrent requests and allow a retry after a network failure.
function loadScript(src) {
  if (!scripts.has(src)) {
    scripts.set(src, new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = src;
      script.onload = resolve;
      script.onerror = () => {
        scripts.delete(src);
        script.remove();
        reject(new Error('Gagal memuat pustaka ekspor'));
      };
      document.head.append(script);
    }));
  }
  return scripts.get(src);
}

let busy = false;

export async function runExport(format) {
  if (busy || !requireSuper()) return;
  busy = true;
  try {
    const data = historyData();
    if (!hasHistory(data)) {
      toast('Tidak ada data untuk di-export pada filter ini', 'err');
      return;
    }
    if (format === 'pdf') {
      const [pdf] = await Promise.all([
        import('./pdf.js'),
        loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js')
      ]);
      await loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf-autotable/3.8.2/jspdf.plugin.autotable.min.js');
      if (requireSuper()) await pdf.exportPDF(data);
    } else {
      const [excel] = await Promise.all([
        import('./excel.js'),
        loadScript('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js')
      ]);
      if (requireSuper()) await excel.exportExcel(data);
    }
  } catch (error) {
    console.error(error);
    toast('Ekspor gagal. Periksa koneksi dan coba lagi.', 'err');
  } finally {
    busy = false;
  }
}
