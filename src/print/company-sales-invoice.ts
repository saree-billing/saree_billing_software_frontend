import invoiceLogo from '../assets/sp-arulbaalaji-invoice-logo.jpeg'
import { formatAddressLines } from '../lib/address'
import type { BusinessCompany, BusinessRecord } from '../lib/api'

const HSN = '50072010'
const esc = (value: string | undefined) => (value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char] ?? char))
const money = (value: number) => value.toFixed(2)
const amount = (value: string | undefined) => Number(value ?? 0) || 0
const wordsUnderThousand = (value: number): string => { const ones = ['', 'ONE', 'TWO', 'THREE', 'FOUR', 'FIVE', 'SIX', 'SEVEN', 'EIGHT', 'NINE']; const teens = ['TEN', 'ELEVEN', 'TWELVE', 'THIRTEEN', 'FOURTEEN', 'FIFTEEN', 'SIXTEEN', 'SEVENTEEN', 'EIGHTEEN', 'NINETEEN']; const tens = ['', '', 'TWENTY', 'THIRTY', 'FORTY', 'FIFTY', 'SIXTY', 'SEVENTY', 'EIGHTY', 'NINETY']; if (!value) return ''; if (value < 10) return ones[value]; if (value < 20) return teens[value - 10]; if (value < 100) return `${tens[Math.floor(value / 10)]}${value % 10 ? ` ${ones[value % 10]}` : ''}`; return `${ones[Math.floor(value / 100)]} HUNDRED${value % 100 ? ` ${wordsUnderThousand(value % 100)}` : ''}` }
const amountInWords = (amountValue: number) => { let value = Math.round(amountValue); if (!value) return 'ZERO RUPEES ONLY'; const parts: string[] = []; for (const [size, name] of [[10000000, 'CRORE'], [100000, 'LAKH'], [1000, 'THOUSAND']] as const) { const part = Math.floor(value / size); value %= size; if (part) parts.push(`${wordsUnderThousand(part)} ${name}`) } if (value) parts.push(wordsUnderThousand(value)); return `${parts.join(' ')} RUPEES ONLY` }

export interface CompanySalesInvoice { invoiceNo: string; date: string; customerName: string; customer?: Record<string, string>; profile?: Record<string, string>; lines: BusinessRecord[] }
type Row = { codes: string[]; qty: number; price: number; base: number; hsn: string }

const paginateScript = `<script>
(function () {
  var root = document.getElementById('invoice-root');
  var measure = document.getElementById('invoice-measure');
  if (!root || !measure) return;
  var header = measure.querySelector('.head');
  var info = measure.querySelector('.info');
  var infoLeft = measure.querySelector('.info-left');
  if (infoLeft && infoLeft.scrollHeight > infoLeft.clientHeight + 1) {
    infoLeft.classList.add('is-dense');
    if (infoLeft.scrollHeight > infoLeft.clientHeight + 1) {
      infoLeft.style.fontSize = '9.6px';
      infoLeft.style.lineHeight = '3.15mm';
    }
  }
  var itemsHead = measure.querySelector('.items-head');
  var itemsBody = measure.querySelector('.items-body');
  var itemsGap = measure.querySelector('.items-gap');
  var itemsTotal = measure.querySelector('.items-total');
  var footer = measure.querySelector('.bottom');
  var rowNodes = Array.prototype.slice.call(itemsBody.querySelectorAll('.item-row'));
  var rowHeights = rowNodes.map(function (row) { return row.getBoundingClientRect().height; });
  var bodyHeight = itemsBody.getBoundingClientRect().height;
  var capacity = Math.max(30, bodyHeight - 1);
  var pages = [];
  var rowIndex = 0;
  while (rowIndex < rowNodes.length) {
    var nodes = [];
    var used = 0;
    while (rowIndex < rowNodes.length) {
      var rowHeight = rowHeights[rowIndex];
      if (nodes.length && used + rowHeight > capacity) break;
      nodes.push(rowNodes[rowIndex]);
      used += rowHeight;
      rowIndex += 1;
      if (used >= capacity) break;
    }
    pages.push(nodes);
  }
  if (!pages.length) pages.push([]);
  var totalPages = pages.length;
  pages.forEach(function (nodes, index) {
    var section = document.createElement('section');
    section.className = 'page';
    section.appendChild(header.cloneNode(true));
    section.appendChild(info.cloneNode(true));
    var items = document.createElement('div');
    items.className = 'items';
    items.appendChild(itemsHead.cloneNode(true));
    var body = document.createElement('div');
    body.className = 'items-body';
    nodes.forEach(function (row) { body.appendChild(row.cloneNode(true)); });
    body.appendChild(itemsGap.cloneNode(true));
    items.appendChild(body);
    var totalRow = itemsTotal.cloneNode(true);
    if (index < totalPages - 1) {
      totalRow.querySelector('.total-label').textContent = 'Continued...';
      totalRow.querySelector('.total-qty').textContent = '';
      totalRow.querySelector('.total-amount').textContent = '';
    }
    items.appendChild(totalRow);
    section.appendChild(items);
    if (index === totalPages - 1) section.appendChild(footer.cloneNode(true));
    if (totalPages > 1 && index < totalPages - 1) {
      var sheetCount = document.createElement('div');
      sheetCount.className = 'sheet-count';
      sheetCount.textContent = 'Page ' + (index + 1) + ' of ' + totalPages;
      section.appendChild(sheetCount);
    }
    root.appendChild(section);
  });
  measure.parentNode.removeChild(measure);
})();
</script>`

export function companySalesInvoiceHtml(company: BusinessCompany, invoice: CompanySalesInvoice, print = false, includeToolbar = true) {
  void print
  const defaults = company === 'sp-arul-baalaji-silks' ? { businessName: 'S P ARULBAALAJI SILK', address: 'NO 6, SAMY STREET, KOSAPPALAYAM, ARNI TALUK, THIRUVANNAMALAI DT-632301.', mobile: '9843754404', officePhone: '0417335817', gstin: '33AHYPA6467C1Z9', bankName: 'CUB', accountName: 'S P ARULBAALAJI SILK', accountNumber: '512120020109881', ifscCode: 'CIUB0000252', signatoryText: 'Authorised Signatory' } : { businessName: 'SRI LAXMI TRADERS', address: '', mobile: '', officePhone: '', gstin: '', bankName: '', accountName: 'SRI LAXMI TRADERS', accountNumber: '', ifscCode: '', signatoryText: 'Authorised Signatory' }
  const seller = { ...defaults, ...invoice.profile }
  const customer = invoice.customer ?? {}
  const groups = [...invoice.lines.reduce((map, record) => { const v = record.values; const key = `${v.price}-${v.discountPercent}-${v.hsnCode ?? HSN}`; const row = map.get(key) ?? { codes: [], qty: 0, price: amount(v.price), base: 0, hsn: v.hsnCode || HSN }; row.codes.push(v.sareeCode || '-'); row.qty += amount(v.qty); row.base += amount(v.price) * amount(v.qty) * (1 - amount(v.discountPercent) / 100); map.set(key, row); return map }, new Map<string, Row>()).values()]
  const base = groups.reduce((sum, row) => sum + row.base, 0)
  const grossTotal = invoice.lines.reduce((sum, record) => sum + amount(record.values.price) * amount(record.values.qty), 0)
  const discountTotal = grossTotal - base
  const discountPercent = grossTotal ? (discountTotal / grossTotal) * 100 : 0
  const discountLabel = `${Number(discountPercent.toFixed(2))} %`
  const totalQty = groups.reduce((sum, row) => sum + row.qty, 0)
  const cgst = invoice.lines.reduce((sum, row) => sum + amount(row.values.cgstAmount), 0)
  const sgst = invoice.lines.reduce((sum, row) => sum + amount(row.values.sgstAmount), 0)
  const igst = invoice.lines.reduce((sum, row) => sum + amount(row.values.igstAmount), 0)
  const legacyTax = invoice.lines.some((row) => row.values.cgstAmount !== undefined || row.values.sgstAmount !== undefined || row.values.igstAmount !== undefined) ? 0 : base * amount(invoice.lines[0]?.values.taxPercent) / 100
  const finalCgst = cgst || (legacyTax ? legacyTax / 2 : 0)
  const finalSgst = sgst || (legacyTax ? legacyTax / 2 : 0)
  const total = base + finalCgst + finalSgst + igst
  const date = invoice.date.split('-').reverse().join('-')
  const sellerAddress = formatAddressLines(seller.address).map((line) => `<div>${esc(line)}</div>`).join('')
  const customerAddressLines = formatAddressLines(customer.address || customer.shippingAddress || '')
  const customerAddress = customerAddressLines.map((line) => `<div>${esc(line)}</div>`).join('')
  const denseInfo = customerAddressLines.length + 4 > 5 ? ' is-dense' : ''
  const header = `<div class="head"><img src="${invoiceLogo}" alt="" /><div class="head-main"><div class="om">ௐ</div><h1>${esc(seller.businessName)}</h1><div class="addr">${sellerAddress}</div></div><div class="tax">TAX INVOICE</div><div class="contact"><div>Mobile : ${esc(seller.mobile)}</div><div>Office Ph : ${esc(seller.officePhone)}</div></div><div class="gstin">GSTIN : ${esc(seller.gstin)}</div></div>`
  const info = `<div class="info"><div class="info-left${denseInfo}"><div>Receiver Name and Address:</div><div>${esc(invoice.customerName)}</div>${customerAddress}<div class="info-mobile">Mobile : ${esc(customer.mobile)}</div><div>GST No : ${esc(customer.gstin)} &nbsp;&nbsp;&nbsp;State Code : ${esc(customer.stateCode)}</div></div><div class="info-right"><div class="info-row"><span>INVOICE NO</span><span>:</span><span>${esc(invoice.invoiceNo)}</span></div><div class="info-row"><span>INVOICE DATE</span><span>:</span><span>${esc(date)}</span></div><div class="info-row"><span>INVOICE TYPE</span><span>:</span><span>Credit</span></div></div></div>`
  const itemsHead = `<div class="sno">S.No</div><div class="desc">Description Of Saree Number's</div><div class="hsn">HSN Code</div><div class="qty">QTY</div><div class="rate">Rate Per</div><div class="amount">Amount</div>`
  const rows = groups.map((row, index) => `<div class="item-row"><div class="sno">${index + 1}</div><div class="desc">${esc(row.codes.join(','))}</div><div class="hsn">${esc(row.hsn)}</div><div class="qty">${row.qty}</div><div class="rate">${money(row.price)}</div><div class="amount">${money(row.base)}</div></div>`).join('')
  const itemsGap = `<div class="items-gap"><span></span><span></span><span></span><span></span><span></span><span></span></div>`
  const itemsTotal = `<div class="total-label">Total</div><div class="total-hsn"></div><div class="total-qty">${totalQty}</div><div class="total-rate"></div><div class="total-amount">${money(base)}</div>`
  const bankRows = [['BANK DETAILS', seller.bankName], ['A/C NAME', seller.accountName], ['A/C NO', seller.accountNumber], ['IFSC Code', seller.ifscCode]].map(([label, value]) => `<div class="bank-row"><span>${esc(label)}</span><span>:</span><span>${esc(value)}</span></div>`).join('')
  const totalRows = [
    [`Total Amount :`, money(grossTotal)],
    [`Total Discount : ${discountLabel}`, money(discountTotal)],
    ['Total Amount Before Tax:', money(base)],
    ['Add: CGST : 2.5 %', money(finalCgst)],
    ['Add: SGST : 2.5 %', money(finalSgst)],
    ['Add: IGST : 5 %', money(igst)],
    ['Total Amount After Tax:', money(total)],
  ].map(([label, value]) => `<div class="total-line"><span>${esc(label)}</span><span>${esc(value)}</span></div>`).join('')
  const footer = `<div class="bottom"><div class="bottom-left"><div class="bank">${bankRows}</div><div class="words">Amount In Words : ${esc(amountInWords(total))}</div><div class="signatures-left">Receiver Signature</div></div><div class="bottom-right"><div class="totals">${totalRows}</div><div class="signatures-right"><div>For ${esc(seller.businessName)}</div><div class="signatory">${esc(seller.signatoryText)}</div></div></div></div>`
  const style = `@page{size:A4;margin:0}:root{--g:#006a4e;--ink:#202529;--line:2px solid #006a4e;--item-cols:6.45% 46.1% 13.7% 6.65% 12.7% 14.4%}*{box-sizing:border-box}html,body{margin:0;padding:0}body{font:700 11px Arial,sans-serif;color:var(--ink);background:#dbe5e4;padding:16px}.toolbar{text-align:right;margin-bottom:8px}.toolbar button{padding:7px 14px;background:#075;color:#fff;border:0}.page{position:relative;width:210mm;height:297mm;margin:0 auto 16px;padding:7.6mm 17.7mm 0;background:#fff;box-shadow:0 4px 18px rgba(18,40,36,.22);page-break-after:always;overflow:hidden}.page:last-child{margin-bottom:0;page-break-after:auto}.head{position:relative;height:42.3mm;border-bottom:var(--line)}.head img{position:absolute;left:1.7mm;top:-0.6mm;width:28.3mm;height:34.2mm;object-fit:contain}.head-main{position:absolute;left:17mm;right:31.7mm;top:0;text-align:center}.om{margin-top:1.3mm;font:400 9px 'Nirmala UI','Latha',Arial,sans-serif;line-height:1;color:#111}.head-main h1{margin:3.2mm 0 0;font:700 27.4px Georgia,'Times New Roman',serif;line-height:1;color:var(--g);letter-spacing:0;white-space:nowrap}.head-main .addr{margin:3.1mm 0 0;font:700 11.5px Arial,sans-serif;line-height:5.1mm;color:#202529}.tax{position:absolute;right:2.7mm;top:0.2mm;font:700 11.6px Arial,sans-serif;color:var(--g)}.contact{position:absolute;right:2.7mm;top:7.6mm;text-align:right;font:700 12px Arial,sans-serif;line-height:5.4mm}.gstin{position:absolute;left:0;top:35.5mm;font:700 11.5px Arial,sans-serif;line-height:1.2}.info{display:grid;grid-template-columns:52.56% 47.44%;height:26.4mm;border-bottom:var(--line)}.info-left{padding:0.3mm 1.5mm 0 1mm;font:700 11.5px Arial,sans-serif;line-height:4.45mm;overflow:hidden}.info-mobile{margin-top:2.7mm}.info-left.is-dense{font-size:10.8px;line-height:3.55mm}.info-left.is-dense .info-mobile{margin-top:1.1mm}.info-right{border-left:var(--line);padding:0.8mm 1mm 0 1.75mm;overflow:hidden}.info-row{display:grid;grid-template-columns:37.8mm 1.75mm 1fr;font:700 11.5px Arial,sans-serif;line-height:7.2mm;white-space:nowrap}.items{display:flex;flex-direction:column;height:118mm}.items-head{display:grid;grid-template-columns:var(--item-cols);height:6.5mm;border-bottom:var(--line);align-items:center;flex:none;text-align:center;font:700 12px Arial,sans-serif}.items-head>div,.item-row>div,.items-gap>span,.items-total>div{border-right:var(--line)}.items-head>div:last-child,.item-row>div:last-child,.items-gap>span:last-child,.items-total>div:last-child{border-right:0}.items-head>div{height:100%;display:flex;align-items:center;justify-content:center;padding:0 0.7mm;white-space:nowrap;overflow:hidden}.items-head .sno{justify-content:flex-start;padding-left:0.5mm}.items-head .desc{justify-content:flex-start;padding-left:1mm}.items-head .rate,.items-head .amount{justify-content:flex-end}.items-body{flex:1;min-height:0;display:flex;flex-direction:column;overflow:hidden}.item-row{display:grid;grid-template-columns:var(--item-cols);flex:0 0 auto;align-items:start;font:700 13px Arial,sans-serif;line-height:1.25}.item-row>div{padding:0.95mm 0.75mm;min-width:0;overflow-wrap:break-word}.item-row .sno{text-align:left;padding-left:1mm}.item-row .hsn,.item-row .qty{text-align:center}.item-row .desc{text-align:left;padding-left:1mm;overflow-wrap:anywhere}.item-row .rate,.item-row .amount{text-align:right;padding-right:0.8mm;white-space:nowrap}.items-gap{flex:1 1 auto;min-height:0;display:grid;grid-template-columns:var(--item-cols)}.items-gap>span{display:block}.items-total{display:grid;grid-template-columns:52.55% 13.7% 6.65% 12.7% 14.4%;height:7mm;border-top:var(--line);border-bottom:var(--line);align-items:center;flex:none;text-align:center;font:700 13px Arial,sans-serif}.items-total>div{padding:0 0.8mm;white-space:nowrap}.items-total .total-label{text-align:right;padding-right:1.3mm}.items-total .total-amount{text-align:right}.bottom{position:relative;display:grid;grid-template-columns:52.56% 47.44%;height:65.8mm;border-bottom:var(--line)}.bottom-left{display:flex;flex-direction:column;min-width:0}.bank{height:28.5mm;border-bottom:var(--line);padding:0.3mm 1.5mm 0 1mm;font:700 11.5px Arial,sans-serif;line-height:4.4mm;overflow:hidden}.bank-row{display:grid;grid-template-columns:31.4mm 1.4mm 1fr;white-space:nowrap}.words{height:14.1mm;border-bottom:var(--line);padding:0.4mm 2.3mm 0;text-align:center;font:700 10px Arial,sans-serif;line-height:3.6mm;overflow:hidden}.signatures-left{flex:1;padding:0.6mm 0 0 1mm;font:700 11.5px Arial,sans-serif;line-height:1.3}.bottom-right{border-left:var(--line);display:flex;flex-direction:column;min-width:0}.totals{height:42.75mm;border-bottom:var(--line);padding:0.2mm 1.2mm 0 0;display:flex;flex-direction:column;overflow:hidden}.total-line{display:grid;grid-template-columns:1fr 30.4mm;font:700 12px Arial,sans-serif;line-height:5.8mm;text-align:right;white-space:nowrap}.signatures-right{flex:1;display:flex;flex-direction:column;padding:2.1mm 0.9mm 1.75mm 0;text-align:right;font:700 11.5px Arial,sans-serif;line-height:1.3}.signatory{margin-top:auto}.sheet-count{position:absolute;right:17.7mm;bottom:6mm;font:700 9px Arial,sans-serif;color:#555}.invoice-measure{position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none}.invoice-measure .items-body{overflow:visible}@media print{html,body{padding:0;background:#fff}.toolbar{display:none}.page{margin:0;box-shadow:none}}`
  return `<!doctype html><html><head><title>Invoice ${esc(invoice.invoiceNo)}</title><style>${style}</style></head><body>${includeToolbar ? `<div class="toolbar"><button onclick="print()">Print</button></div>` : ''}<div id="invoice-root"></div><div id="invoice-measure" class="page invoice-measure" aria-hidden="true">${header}${info}<div class="items"><div class="items-head">${itemsHead}</div><div class="items-body">${rows}${itemsGap}</div><div class="items-total">${itemsTotal}</div></div>${footer}</div>${paginateScript}</body></html>`
}
export function openCompanySalesInvoice(company: BusinessCompany, invoice: CompanySalesInvoice, print = false, targetWindow?: Window | null) { const win = targetWindow ?? window.open('', '_blank'); if (!win) return; win.document.open(); win.document.write(companySalesInvoiceHtml(company, invoice, print)); win.document.close() }
