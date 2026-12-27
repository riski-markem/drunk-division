import { formatRibuan, parseAngka } from './format.js';

function $(id){return document.getElementById(id)}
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

document.addEventListener('keydown',e=>{if(e.key==='Escape')closeModal()});

export { $, closeModal, getNum, openModal, setNum, toast };
