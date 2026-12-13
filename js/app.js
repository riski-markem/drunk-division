function bootApp(){
  setMethod('Tunai');
  renderCart();
  initAuth();
}

window.addEventListener('offline',()=>toast('Koneksi terputus. Transaksi butuh internet.','err'));
window.addEventListener('online',()=>toast('Koneksi kembali tersambung'));

let deferredInstall=null;

function isStandalone(){
  return window.matchMedia('(display-mode: standalone)').matches||window.navigator.standalone===true;
}
function isIos(){
  return /iphone|ipad|ipod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
}
function setInstallVisible(on){
  document.querySelectorAll('.install-btn').forEach(b=>{b.hidden=!on});
}
function initInstall(){
  if(isStandalone())return;
  window.addEventListener('beforeinstallprompt',e=>{
    e.preventDefault();
    deferredInstall=e;
    setInstallVisible(true);
  });
  window.addEventListener('appinstalled',()=>{
    deferredInstall=null;
    setInstallVisible(false);
    toast('Aplikasi berhasil dipasang');
  });
  if(isIos())setInstallVisible(true);
}
async function installApp(){
  if(deferredInstall){
    const ev=deferredInstall;
    deferredInstall=null;
    setInstallVisible(false);
    try{
      ev.prompt();
      await ev.userChoice;
    }catch(e){}
    return;
  }
  if(isIos()){
    openModal('<h2>Pasang di iPhone / iPad</h2>'+
      '<p class="muted" style="margin-bottom:12px">Buka halaman ini di Safari, ketuk tombol Bagikan, lalu pilih <b>Tambah ke Layar Utama</b>.</p>'+
      '<div class="dataacts"><button class="btn" onclick="closeModal()">Mengerti</button></div>');
    return;
  }
  toast('Pemasangan belum tersedia di browser ini','err');
}

function registerWorker(){
  if(!('serviceWorker' in navigator))return;
  if(location.protocol!=='https:'&&location.hostname!=='localhost'&&location.hostname!=='127.0.0.1')return;
  window.addEventListener('load',()=>{
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  });
}

registerWorker();
initInstall();

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bootApp);
else bootApp();