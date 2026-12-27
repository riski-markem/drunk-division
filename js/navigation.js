import { TABS } from './domain/config.js';
import { activeRole, canAccess } from './session.js';
import { $ } from './shared/ui.js';
import { addToCart, renderCart, renderCartBadge, toggleCart } from './pos/cart.js';
import { renderBest, renderCatalog, renderLowStock } from './pos/catalog.js';
import { renderStock } from './stock.js';
import { renderSales } from './sales.js';
import { renderCash } from './cash.js';
import { renderHistory } from './reports/history.js';

let tab='kasir';
function syncHash(t){
  const current=location.hash.slice(1);
  if(current===t)return;
  const url='#'+t;
  try{
    if(t==='home'&&history.state&&history.state.fromHome)history.back();
    else if(current==='home')history.pushState({fromHome:true},'',url);
    else history.replaceState(history.state,'',url);
  }catch(e){location.hash=t}
}
function showTab(t){
  if(!activeRole)return;
  if(TABS.indexOf(t)<0||!canAccess(t))t=canAccess('home')?'home':'kasir';
  tab=t;
  document.body.dataset.tab=t;
  TABS.forEach(n=>{$('tab-'+n).hidden=n!==t});
  $('sessionBar').hidden=t==='home'||!canAccess('home');
  if(t!=='kasir')toggleCart(false);
  syncHash(t);
  renderAll();
  window.scrollTo({top:0});
}
function renderAll(){
  if(!canAccess(tab))return;
  if(tab==='home'){renderLowStock();renderBest();renderCartBadge()}
  if(tab==='kasir'){renderCatalog();renderCart()}
  if(tab==='stock')renderStock();
  if(tab==='sales')renderSales();
  if(tab==='cash'){renderCash();renderHistory()}
}

window.addEventListener('hashchange',()=>{
  const t=location.hash.slice(1);
  if(activeRole&&TABS.indexOf(t)>=0&&t!==tab)showTab(t);
});
function sellBest(pid){
  showTab('kasir');
  addToCart(pid);
}

export { renderAll, sellBest, showTab };
