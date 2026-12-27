function calculateTotals(lines, type, raw) {
  const sub = lines.reduce((sum, line) => sum + line.qty * line.price, 0);
  const disc = type === 'pct'
    ? Math.round(sub * Math.min(raw, 100) / 100)
    : Math.min(raw, sub);
  return {sub, disc, total: sub - disc};
}

export { calculateTotals };
