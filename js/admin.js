let gateBusy=false;
let authBooted=false;

function setBusy(on){
  gateBusy=on;
  document.querySelectorAll('.gate-btn,#loginBtn').forEach(b=>{b.disabled=on});
}
function setScreen(name){
  document.body.dataset.screen=name;
  $('app').hidden=name!=='app';
}
function resetLogin(){
  $('loginEmail').value='';
  $('loginPass').value='';
  $('loginErr').textContent='';
  $('loginBox').hidden=true;
  $('gateBtns').hidden=false;
}

function showGate(){
  stopSync();
  clearSession();
  closeModal();
  resetCart();
  applyRole();
  resetLogin();
  setBusy(false);
  setScreen('gate');
  window.scrollTo({top:0});
}
function enterApp(){
  closeModal();
  applyRole();
  $('adminBadge').textContent=activeAdmin;
  const sw=$('switchBtn');
  if(sw){
    const label=isSuper()?'Logout':'Ganti Akun';
    sw.title=label;
    sw.setAttribute('aria-label',label);
  }
  setBusy(false);
  setScreen('app');
  startSync();
  const h=location.hash.slice(1);
  showTab(canAccess(h)?h:'kasir');
}

function showLogin(){
  $('gateBtns').hidden=true;
  $('loginBox').hidden=false;
  $('loginErr').textContent='';
  $('loginEmail').focus();
}
function cancelLogin(){
  resetLogin();
}

async function selectAdmin(name){
  if(gateBusy)return;
  if(!Object.prototype.hasOwnProperty.call(ACCOUNTS,name))return;
  if(ACCOUNTS[name]===ROLE_SUPER){showLogin();return}
  setBusy(true);
  try{
    await fbLoginKasir();
    saveSession(name);
    enterApp();
  }catch(e){
    setBusy(false);
    toast(fbErrMsg(e),'err');
  }
}

const LOGIN_DOMAIN='@gmail.com';

async function submitLogin(ev){
  if(ev&&ev.preventDefault)ev.preventDefault();
  if(gateBusy)return false;
  const typed=$('loginEmail').value.trim();
  const email=typed&&typed.indexOf('@')<0?typed.toLowerCase()+LOGIN_DOMAIN:typed;
  const pass=$('loginPass').value;
  const err=$('loginErr');
  err.textContent='';
  if(!email||!pass){
    err.textContent='Isi email dan password';
    return false;
  }
  setBusy(true);
  try{
    await fbLoginSuper(email,pass);
    $('loginPass').value='';
    saveSession('Super Admin');
    enterApp();
  }catch(e){
    $('loginPass').value='';
    setBusy(false);
    err.textContent=fbErrMsg(e);
  }
  return false;
}

function changeAdmin(){
  const title=isSuper()?'Yakin ingin keluar?':'Yakin ingin ganti admin?';
  const yes=isSuper()?'Ya, keluar':'Ya, ganti';
  openModal('<h2>'+title+'</h2><p style="margin-bottom:14px">Anda akan kembali ke layar pemilihan admin. Keranjang yang belum dibayar akan dikosongkan.</p>'+
    '<div style="display:flex;gap:8px"><button class="btn danger" onclick="confirmChangeAdmin()">'+yes+'</button><button class="btn ghost" onclick="closeModal()">Batal</button></div>');
}
async function confirmChangeAdmin(){
  const wasSuper=isSuper();
  closeModal();
  showGate();
  if(wasSuper){
    try{await fbLogout()}catch(e){}
  }
}
function logout(){
  return changeAdmin();
}

async function restoreSession(user){
  if(!activeRole){showGate();return}
  setBusy(true);
  try{
    if(isSuper()){
      if(await fbCheckSuper(user)){enterApp();return}
      showGate();
      if(user&&!user.isAnonymous){try{await fbLogout()}catch(e){}}
      return;
    }
    await fbLoginKasir();
    enterApp();
  }catch(e){
    showGate();
    toast(fbErrMsg(e),'err');
  }
}

function initAuth(){
  loadSession();
  setScreen('gate');
  fbOnAuth((user,err)=>{
    if(err){
      authBooted=true;
      showGate();
      toast(fbErrMsg(err),'err');
      return;
    }
    if(!authBooted){
      authBooted=true;
      restoreSession(user);
      return;
    }
    if(activeRole&&!user&&!gateBusy){
      showGate();
      toast('Sesi berakhir. Pilih akun lagi.','err');
    }
  });
}
