// Typesetting for the plain-text formulas in labs.mjs. The words and symbols stay the same; only the markup changes.
const escape = text => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Units, which stay upright even when they are a single letter.
const UNITS = /((?:[\d.,⁰¹²³⁴⁵⁶⁷⁸⁹] ?)?(?:m³ kg⁻¹ s⁻²|nm·K|km\/s|m\/s²?)|[\d.,⁰¹²³⁴⁵⁶⁷⁸⁹] ?(?:K|m|km|mm|nm|h|ly|AU|pc)(?![\p{L}\d]))/u;
const START = '\u0001', END = '\u0002', sub = text => START + text + END;
/** HTML for one formula: single-letter quantities in italics; `_name`, ₛ, ₑ and the symbols ★ ☉ ⊕ after a letter as subscripts. */
export function formulaHtml(text) {
  const html = escape(text).split(UNITS).map((part, i) => i % 2 ? part : part
    .replace(/_(peak|min|max|Moon|Sun|Earth|[A-Z])/g, (_, name) => sub(name))
    .replace(/ₛ/g, sub('s')).replace(/ₑ/g, sub('e')).replace(/(?<=\p{L})([★☉⊕])/gu, (_, symbol) => sub(symbol))
    .replace(/(?<!\p{L})Rp(?!\p{L})/gu, `<i>R</i>${sub('p')}`)
    .replace(/(?<!\p{L})m([AB])(?!\p{L})/gu, (_, name) => `<i>m</i>${sub(name)}`)
    .replace(/(?<!\p{L})(GM|mg)(?!\p{L})/gu, '<i>$1</i>')
    .replace(/(?<![\p{L}\u0001<>’′&;]|<\/|Brightness )(\p{L})(?![\p{L}>’′])/gu, '<i>$1</i>')).join('');
  return html.replace(/10\^\((.*)\)$/, '10<span class="visually-hidden">^(</span><sup>$1</sup><span class="visually-hidden">)</span>').replaceAll(START, '<sub>').replaceAll(END, '</sub>');
}
