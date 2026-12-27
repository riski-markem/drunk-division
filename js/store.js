import { toast } from './shared/ui.js';
import { fbErrMsg, fbListenCash, fbListenProducts, fbListenTransactions } from './firebase/client.js';
import { isSuper } from './session.js';
import { normCash, normProduct, normSale } from './domain/records.js';

let store={products:[],sales:[],cash:[]};
let unsubs=[];
let dataReady={products:false,sales:false,cash:false};
let renderQueued=false;
let renderHeld=false;
let lastSyncErr=0;


let productsById = new Map();
let refresh;
function prod(id) { return productsById.get(id); }

function searchProducts(query) {
  const q = query.trim().toLowerCase();
  return q ? store.products.filter(p => p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q)) : store.products;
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
    refresh?.();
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
function startSync(onChange){
  stopSync();
  refresh = onChange;
  unsubs.push(fbListenProducts(rows=>{
    store.products=rows.map(normProduct).sort((a,b)=>a.name.localeCompare(b.name,'id'));
    productsById = new Map(store.products.map(p => [p.id, p]));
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
  refresh = null;
  productsById.clear();
  store={products:[],sales:[],cash:[]};
  dataReady={products:false,sales:false,cash:false};
}

export { dataLoaded, prod, searchProducts, startSync, stopSync, store };
