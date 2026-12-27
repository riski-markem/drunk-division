const NO_ADMIN_LABEL='Tidak tercatat';
const MAX_DIGITS=15;

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function num(v){return Math.max(0,Math.round(Number(v)||0))}
function fmt(n){return Number(n||0).toLocaleString('id-ID')}
function rp(n){return n<0?'-Rp '+fmt(-n):'Rp '+fmt(n)}
function p2(n){return String(n).padStart(2,'0')}
function dkey(ts){const d=new Date(ts);return d.getFullYear()+'-'+p2(d.getMonth()+1)+'-'+p2(d.getDate())}
function mkey(ts){return dkey(ts).slice(0,7)}
function fmtDay(k){return new Date(k+'T00:00:00').toLocaleDateString('id-ID',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}
function fmtTime(ts){const d=new Date(ts);return p2(d.getHours())+'.'+p2(d.getMinutes())}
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
function initials(name){
  return String(name||'?').trim().split(/\s+/).slice(0,2).map(w=>w.charAt(0)).join('').toUpperCase()||'?';
}

function jsonArg(value) { return esc(JSON.stringify(String(value))); }

export { NO_ADMIN_LABEL, adminOf, dkey, esc, fmt, fmtDay, fmtTime, formatRibuan, initials, jsonArg, mkey, num, p2, parseAngka, rp, stockOf, tanggalOf };
