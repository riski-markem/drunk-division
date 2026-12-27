import { adminOf, tanggalOf } from '../shared/format.js';

function summarize(transactions, entries, {from='', to='', admin=''} = {}) {
  function matches(record) {
    const day = tanggalOf(record);
    return (!from || day >= from) && (!to || day <= to) && (!admin || adminOf(record) === admin);
  }
  const sales = transactions.filter(matches).sort((a,b) => b.ts-a.ts);
  const rows = [];
  const dayDisc = Object.create(null);
  const byMethod = Object.create(null);
  const byAdmin = Object.create(null);
  let qty = 0, gross = 0, discount = 0;
  function add(group, key, net) {
    const bucket = group[key] ??= {n:0, total:0};
    bucket.n++;
    bucket.total += net;
  }
  for (const sale of sales) {
    const tanggal = tanggalOf(sale);
    const name = adminOf(sale);
    let net = -sale.discount;
    for (const item of sale.items) {
      const total = item.qty * item.price;
      rows.push({tanggal, admin:name, produk:item.name + (item.size ? ' ('+item.size+')' : ''), qty:item.qty, total});
      qty += item.qty;
      gross += total;
      net += total;
    }
    discount += sale.discount;
    dayDisc[tanggal] = (dayDisc[tanggal] || 0) + sale.discount;
    add(byMethod, sale.method || '-', net);
    add(byAdmin, name, net);
  }
  let cashIn = 0, cashOut = 0;
  const cash = entries.filter(matches).sort((a,b) => a.ts-b.ts).map(entry => {
    const out = entry.type === 'out';
    if (out) cashOut += entry.amount;
    else cashIn += entry.amount;
    return {tanggal:tanggalOf(entry), jenis:out ? 'Kas Keluar' : 'Kas Masuk',
      note:entry.note, admin:adminOf(entry), amount:entry.amount, out};
  });
  return {rows, discount, qty, gross, total:gross-discount, from, to, sales:sales.length,
    cash, cashIn, cashOut, dayDisc, byMethod, byAdmin};
}

export { summarize };
