import { toast } from './shared/ui.js';

import { ROLE_SUPER, ACCOUNTS, TAB_ACCESS } from './domain/config.js';

const SESSION_KEY='activeAdmin';
let activeAdmin='';
let activeRole='';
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
  document.querySelectorAll('#menu .tile').forEach(b=>{b.hidden=!canAccess(b.dataset.tab)});
  document.querySelectorAll('[data-super]').forEach(el=>{el.hidden=!isSuper()});
}

export { activeAdmin, activeRole, applyRole, canAccess, clearSession, isSuper, loadSession, requireSuper, saveSession };
