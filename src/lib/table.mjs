// Lines up the decimal points in a table column. Everything after the whole number (decimals, then a unit such as ×)
// goes in a box as wide as the longest one in the column. Returns HTML for each cell.
export function alignDecimals(column) {
  const cells = column.map(value => String(value).match(/^(.*?)(\.\d+)?([^\d.]*)$/).slice(1).map(part => part || ''));
  const digits = Math.max(...cells.map(([, decimals]) => decimals.length - 1)), unit = Math.max(...cells.map(([, , after]) => after ? { '%': 1.7 }[after] || 1.1 : 0));
  if (digits < 1) return cells.map(parts => parts.join(''));
  const width = (digits + .5 + unit).toFixed(1);
  return cells.map(([whole, decimals, after]) => `${whole}<span class="dec" style="width:${width}ch">${decimals}${after}</span>`);
}
