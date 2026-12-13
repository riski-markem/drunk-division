function bootApp(){
  setMethod('Tunai');
  renderCart();
  initAuth();
}

window.addEventListener('offline',()=>toast('Koneksi terputus. Transaksi butuh internet.','err'));
window.addEventListener('online',()=>toast('Koneksi kembali tersambung'));

if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',bootApp);
else bootApp();