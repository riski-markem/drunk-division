const SESSION_KEY='activeAdmin';
const NO_ADMIN_LABEL='Tidak tercatat';
const ROLE_SUPER='super_admin';
const ROLE_KASIR='kasir';
const TABS=['kasir','stock','sales','cash'];
const ACCOUNTS={'Super Admin':ROLE_SUPER,'Admin 1':ROLE_KASIR};
const TAB_ACCESS={
  kasir:[ROLE_SUPER,ROLE_KASIR],
  stock:[ROLE_SUPER],
  sales:[ROLE_SUPER],
  cash:[ROLE_SUPER]
};
const MAX_DIGITS=15;

let store={products:[],sales:[],cash:[]};
let tab='kasir';
let activeAdmin='';
let activeRole='';
let unsubs=[];
let dataReady={products:false,sales:false,cash:false};
let renderQueued=false;
let renderHeld=false;
let lastSyncErr=0;

function $(id){return document.getElementById(id)}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function num(v){return Math.max(0,Math.round(Number(v)||0))}
function fmt(n){return Number(n||0).toLocaleString('id-ID')}
function rp(n){return n<0?'-Rp '+fmt(-n):'Rp '+fmt(n)}
function uid(){return Date.now().toString(36)+Math.random().toString(36).slice(2,7)}
function p2(n){return String(n).padStart(2,'0')}
function dkey(ts){const d=new Date(ts);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function mkey(ts){return dkey(ts).slice(0,7)}
function fmtDay(k){return new Date(k+'T00:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
function fmtTime(ts){const d=new Date(ts);return p2(d.getHours())+'.'+p2(d.getMinutes())}
function prod(id){return store.products.find(p=>p.id===id)}
function stockOf(p){return (p.stok||[]).reduce((a,s)=>a+s.q,0)}
function adminOf(s){return s&&s.admin?s.admin:NO_ADMIN_LABEL}
function tanggalOf(s){return s&&s.tanggal?s.tanggal:dkey(s.ts)}

function formatRibuan(nilai){
  const raw=typeof nilai==='number'?String(Math.max(0,Math.round(nilai))):String(nilai==null?'':nilai);
  const digits=raw.replace(/\D/g,'').slice(0,MAX_DIGITS).replace(/^0+(?=\d)/,'');
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g,'.');
}
function parseAngka(teks){
  const digits=String(teks==null?'':teks).replace(/\D/g,'').slice(0,MAX_DIGITS);
  return digits?Number(digits):0;
}
function maskInput(el){
  const old=el.value;
  const next=formatRibuan(old);
  if(next===old)return;
  const pos=el.selectionStart==null?old.length:el.selectionStart;
  const before=old.slice(0,pos).replace(/\D/g,'').length;
  el.value=next;
  let seen=0;
  let i=0;
  while(i<next.length&&seen<before){
    if(next.charCodeAt(i)>=48&&next.charCodeAt(i)<=57)seen++;
    i++;
  }
  try{el.setSelectionRange(i,i)}catch(e){}
}
function setNum(el,v){
  if(typeof el==='string')el=$(el);
  if(el)el.value=v?formatRibuan(v):'';
}
function getNum(el){
  if(typeof el==='string')el=$(el);
  return el?parseAngka(el.value):0;
}
document.addEventListener('input',e=>{
  const el=e.target;
  if(el&&el.matches&&el.matches('input[data-num]'))maskInput(el);
},true);

function normProduct(d){
  return {
    id:d.id,
    code:String(d.code||''),
    name:String(d.name||''),
    photo:typeof d.photo==='string'?d.photo:'',
    hpp:num(d.hpp),
    price:num(d.price),
    terjual:num(d.terjual),
    stok:Array.isArray(d.stok)?d.stok.map(r=>({s:String(r.s),q:num(r.q)})):[]
  };
}
function normSale(d){
  return {
    id:d.id,
    no:String(d.no||''),
    ts:Number(d.ts)||0,
    tanggal:d.tanggal||'',
    admin:d.admin||'',
    items:(d.items||[]).map(i=>({
      pid:String(i.pid||''),
      code:String(i.code||''),
      name:String(i.name||''),
      size:String(i.size||''),
      qty:num(i.qty),
      price:num(i.price),
      hpp:num(i.hpp)
    })),
    subtotal:num(d.subtotal),
    discount:num(d.discount),
    total:num(d.total),
    method:d.method||'',
    paid:num(d.paid),
    change:num(d.change)
  };
}
function normCash(d){
  return {
    id:d.id,
    ts:Number(d.ts)||0,
    tanggal:d.tanggal||'',
    type:d.type==='out'?'out':'in',
    amount:num(d.amount),
    note:String(d.note||''),
    admin:d.admin||''
  };
}

function typingNow(){
  const a=document.activeElement;
  return !!a&&/^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)&&!!a.closest('#app');
}
function queueRender(){
  if(renderQueued)return;
  renderQueued=true;
  requestAnimationFrame(()=>{
    renderQueued=false;
    if(typingNow()){renderHeld=true;return}
    renderHeld=false;
    renderAll();
  });
}
document.addEventListener('focusout',()=>{
  if(!renderHeld)return;
  setTimeout(()=>{if(renderHeld&&!typingNow())queueRender()},0);
});

function onSyncError(e){
  const now=Date.now();
  if(now-lastSyncErr<5000)return;
  lastSyncErr=now;
  toast(fbErrMsg(e),'err');
}
function dataLoaded(){
  return dataReady.products&&(!isSuper()||(dataReady.sales&&dataReady.cash));
}
function startSync(){
  stopSync();
  unsubs.push(fbListenProducts(rows=>{
    store.products=rows.map(normProduct).sort((a,b)=>a.name.localeCompare(b.name,'id'));
    dataReady.products=true;
    queueRender();
  },onSyncError));
  if(!isSuper())return;
  unsubs.push(fbListenTransactions(rows=>{
    store.sales=rows.map(normSale).sort((a,b)=>b.ts-a.ts);
    dataReady.sales=true;
    queueRender();
  },onSyncError));
  unsubs.push(fbListenCash(rows=>{
    store.cash=rows.map(normCash).sort((a,b)=>b.ts-a.ts);
    dataReady.cash=true;
    queueRender();
  },onSyncError));
}
function stopSync(){
  unsubs.forEach(f=>{try{f()}catch(e){}});
  unsubs=[];
  store={products:[],sales:[],cash:[]};
  dataReady={products:false,sales:false,cash:false};
}

function loadSession(){
  try{
    const r=JSON.parse(localStorage.getItem(SESSION_KEY));
    if(r&&Object.prototype.hasOwnProperty.call(ACCOUNTS,r.name)){
      activeAdmin=r.name;
      activeRole=ACCOUNTS[r.name];
      return true;
    }
  }catch(e){}
  activeAdmin='';
  activeRole='';
  return false;
}
function saveSession(name){
  if(!Object.prototype.hasOwnProperty.call(ACCOUNTS,name))return false;
  activeAdmin=name;
  activeRole=ACCOUNTS[name];
  try{localStorage.setItem(SESSION_KEY,JSON.stringify({name:activeAdmin,role:activeRole}))}catch(e){}
  return true;
}
function clearSession(){
  activeAdmin='';
  activeRole='';
  try{localStorage.removeItem(SESSION_KEY)}catch(e){}
}

function isSuper(){return activeRole===ROLE_SUPER}
function canAccess(t){return !!activeRole&&Array.isArray(TAB_ACCESS[t])&&TAB_ACCESS[t].indexOf(activeRole)>=0}
function requireSuper(){
  if(isSuper())return true;
  toast('Aksi ini hanya untuk Super Admin','err');
  return false;
}
function applyRole(){
  document.body.dataset.role=activeRole;
  let visible=0;
  document.querySelectorAll('#nav button').forEach(b=>{
    const ok=canAccess(b.dataset.tab);
    b.hidden=!ok;
    if(ok)visible++;
  });
  $('nav').hidden=visible<2;
  document.querySelectorAll('[data-super]').forEach(el=>{el.hidden=!isSuper()});
}

function toast(msg,type){
  const t=document.createElement('div');
  t.className='toast'+(type==='err'?' err':'');
  t.textContent=msg;
  $('toasts').appendChild(t);
  setTimeout(()=>t.remove(),2600);
}
function openModal(html,wide){
  $('modal').innerHTML='<div class="sheet'+(wide?' wide':'')+'">'+html+'</div>';
  $('modal').classList.add('show');
}
function closeModal(){
  $('modal').classList.remove('show');
  $('modal').innerHTML='';
}

function syncHash(t){
  if(location.hash.slice(1)===t)return;
  try{history.replaceState(null,'','#'+t)}catch(e){location.hash=t}
}
function showTab(t){
  if(!activeRole)return;
  if(TABS.indexOf(t)<0||!canAccess(t))t='kasir';
  tab=t;
  document.body.dataset.tab=t;
  TABS.forEach(n=>{$('tab-'+n).hidden=n!==t});
  document.querySelectorAll('#nav button').forEach(b=>b.classList.toggle('on',b.dataset.tab===t));
  if(t!=='kasir')toggleCart(false);
  syncHash(t);
  renderAll();
  window.scrollTo({top:0});
}
function renderAll(){
  if(!canAccess(tab))return;
  if(tab==='kasir'){renderBest();renderCatalog();renderCart()}
  if(tab==='stock')renderStock();
  if(tab==='sales')renderSales();
  if(tab==='cash'){renderCash();renderHistory()}
}

window.addEventListener('hashchange',()=>{
  const t=location.hash.slice(1);
  if(activeRole&&TABS.indexOf(t)>=0&&t!==tab)showTab(t);
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});