import invoiceLogo from '../assets/sp-arulbaalaji-invoice-logo.jpeg'
import { formatAddressLines } from '../lib/address'
import type { BusinessCompany, BusinessRecord } from '../lib/api'

const HSN = '50072010'
const esc = (value: string | undefined) => (value ?? '').replace(/[&<>'"]/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[char] ?? char))
const addressHtml = (value: string | undefined) => formatAddressLines(value).map(esc).join('<br/>')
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
  var table = measure.querySelector('table');
  var thead = table.querySelector('thead');
  var tbody = table.querySelector('tbody');
  var footer = measure.querySelector('.bottom');
  var countProbe = measure.querySelector('.page-count');
  var rowNodes = Array.prototype.slice.call(tbody.rows);
  var rowHeights = rowNodes.map(function (row) { return row.getBoundingClientRect().height; });
  var headerHeight = header.getBoundingClientRect().height;
  var infoHeight = info.getBoundingClientRect().height;
  var tableHeadHeight = thead.getBoundingClientRect().height;
  var footerHeight = footer.getBoundingClientRect().height;
  var countHeight = countProbe.getBoundingClientRect().height;
  var mmProbe = document.createElement('div');
  mmProbe.style.cssText = 'position:absolute;visibility:hidden;width:1px;height:281mm;';
  document.body.appendChild(mmProbe);
  var availableHeight = mmProbe.getBoundingClientRect().height;
  mmProbe.parentNode.removeChild(mmProbe);
  var usableHeight = availableHeight - 18;
  var baseHeight = headerHeight + infoHeight + tableHeadHeight;
  var normalCapacity = Math.max(60, usableHeight - baseHeight - countHeight);
  var lastCapacity = Math.max(60, usableHeight - baseHeight - footerHeight);
  var totalRowsHeight = rowHeights.reduce(function (sum, height) { return sum + height; }, 0);
  var pageTotal = 1;
  var maxPages = Math.max(1, rowNodes.length);
  while (totalRowsHeight > lastCapacity + (pageTotal - 1) * normalCapacity && pageTotal < maxPages) pageTotal += 1;
  var pages = [];
  var rowIndex = 0;
  for (var pageIndex = 0; pageIndex < pageTotal; pageIndex += 1) {
    var capacity = pageIndex === pageTotal - 1 ? lastCapacity : normalCapacity;
    var nodes = [];
    var used = 0;
    var reserve = pageTotal - pageIndex - 1;
    while (rowIndex < rowNodes.length) {
      var rowHeight = rowHeights[rowIndex];
      if (nodes.length && used + rowHeight > capacity) break;
      if (nodes.length && rowNodes.length - rowIndex <= reserve) break;
      nodes.push(rowNodes[rowIndex]);
      used += rowHeight;
      rowIndex += 1;
    }
    pages.push(nodes);
  }
  while (rowIndex < rowNodes.length) {
    pages[pages.length - 1].push(rowNodes[rowIndex]);
    rowIndex += 1;
  }
  for (var pageCursor = pages.length - 1; pageCursor > 0; pageCursor -= 1) {
    if (!pages[pageCursor].length && pages[pageCursor - 1].length > 1) {
      pages[pageCursor].push(pages[pageCursor - 1].pop());
    }
  }
  var totalPages = pages.length;
  pages.forEach(function (nodes, index) {
    var section = document.createElement('section');
    section.className = 'page';
    section.appendChild(header.cloneNode(true));
    section.appendChild(info.cloneNode(true));
    var pageTable = document.createElement('table');
    pageTable.appendChild(thead.cloneNode(true));
    var pageBody = document.createElement('tbody');
    nodes.forEach(function (row) { pageBody.appendChild(row.cloneNode(true)); });
    pageTable.appendChild(pageBody);
    section.appendChild(pageTable);
    if (index === totalPages - 1) {
      section.appendChild(footer.cloneNode(true));
    } else {
      var pageCount = document.createElement('div');
      pageCount.className = 'page-count';
      pageCount.textContent = 'Page ' + (index + 1) + ' of ' + totalPages;
      section.appendChild(pageCount);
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
  const cgst = invoice.lines.reduce((sum, row) => sum + amount(row.values.cgstAmount), 0)
  const sgst = invoice.lines.reduce((sum, row) => sum + amount(row.values.sgstAmount), 0)
  const igst = invoice.lines.reduce((sum, row) => sum + amount(row.values.igstAmount), 0)
  const legacyTax = invoice.lines.some((row) => row.values.cgstAmount !== undefined || row.values.sgstAmount !== undefined || row.values.igstAmount !== undefined) ? 0 : base * amount(invoice.lines[0]?.values.taxPercent) / 100
  const finalCgst = cgst || (legacyTax ? legacyTax / 2 : 0)
  const finalSgst = sgst || (legacyTax ? legacyTax / 2 : 0)
  const total = base + finalCgst + finalSgst + igst
  const date = invoice.date.split('-').reverse().join('-')
  const header = `<div class="head"><img src="${invoiceLogo}" /><div class="seller"><h1>${esc(seller.businessName)}</h1><p>${addressHtml(seller.address)}</p><p>Mobile: ${esc(seller.mobile)}${seller.officePhone ? ` &nbsp; Office: ${esc(seller.officePhone)}` : ''}</p><p><b>GSTIN: ${esc(seller.gstin)}</b></p></div><div class="tax">TAX INVOICE</div></div>`
  const info = `<div class="info"><div><b>Receiver Name and Address:</b><br/>${esc(invoice.customerName)}<br/>${addressHtml(customer.address || customer.shippingAddress || '')}<br/>Mobile: ${esc(customer.mobile)}<br/>GST No: ${esc(customer.gstin)} &nbsp; State Code: ${esc(customer.stateCode)}</div><div><b>INVOICE NO :</b> ${esc(invoice.invoiceNo)}<br/><b>INVOICE DATE :</b> ${esc(date)}<br/><b>INVOICE TYPE :</b> Credit</div></div>`
  const tableHead = `<tr><th>S.No</th><th>Description Of Saree Number's</th><th>HSN Code</th><th>QTY</th><th>Rate</th><th>Amount</th></tr>`
  const rows = groups.map((row, index) => `<tr><td>${index + 1}</td><td>${esc(row.codes.join(', '))}</td><td>${esc(row.hsn)}</td><td>${row.qty}</td><td>${money(row.price)}</td><td>${money(row.base)}</td></tr>`).join('')
  const footer = `<div class="bottom"><div><b>BANK DETAILS : ${esc(seller.bankName)}</b><br/>A/C NAME : ${esc(seller.accountName)}<br/>A/C NO : ${esc(seller.accountNumber)}<br/>IFSC Code : ${esc(seller.ifscCode)}<p>Amount in Words : ${amountInWords(total)}</p></div><div class="totals">Total Amount : ${money(base)}<br/>Add: CGST : 2.5 % <b>${money(finalCgst)}</b><br/>Add: SGST : 2.5 % <b>${money(finalSgst)}</b><br/>Add: IGST : 5 % <b>${money(igst)}</b><hr/>Total Amount After Tax: <b>${money(total)}</b><p>Receiver Signature &nbsp;&nbsp;&nbsp; For ${esc(seller.businessName)}<br/><br/>${esc(seller.signatoryText)}</p></div></div>`
  const style = `@page{size:A4;margin:8mm}*{box-sizing:border-box}body{font:11px Arial;color:#111;margin:0;background:#dbe5e4;padding:16px}.toolbar{text-align:right;margin-bottom:8px}.toolbar button{padding:7px 14px;background:#075;color:white;border:0}.page{width:210mm;max-width:100%;min-height:297mm;margin:0 auto 16px;padding:8mm;background:#fff;box-shadow:0 4px 18px rgba(18,40,36,.22);page-break-after:always}.page:last-child{margin-bottom:0;page-break-after:auto}.head{display:grid;grid-template-columns:30mm 1fr 35mm;border-bottom:1px solid #075}.head img{width:28mm;height:28mm;object-fit:contain}.seller{text-align:center}.seller h1{color:#075;margin:2mm 0;font:700 22px Georgia}.seller p{margin:1mm}.tax{text-align:right;color:#075;font-weight:800;padding-top:3mm}.info{display:grid;grid-template-columns:1.2fr .8fr;border-bottom:1px solid #075;line-height:1.45}.info>div{padding:2mm}.info>div+div{border-left:1px solid #075}table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #075;padding:1.6mm 1mm;vertical-align:top}th{text-align:center}tr{page-break-inside:avoid}th:nth-child(1){width:10mm}th:nth-child(3){width:24mm}th:nth-child(4){width:12mm}th:nth-child(5),th:nth-child(6){width:27mm}td:nth-child(1),td:nth-child(3),td:nth-child(4){text-align:center}td:nth-child(5),td:nth-child(6){text-align:right}.bottom{display:grid;grid-template-columns:1.15fr .85fr;border:1px solid #075;border-top:0;line-height:1.6}.bottom>div{padding:3mm}.totals{border-left:1px solid #075;text-align:right}.totals p{text-align:center;margin-top:7mm}hr{border:0;border-top:1px solid #075}.page-count{text-align:right;font-size:10px;line-height:1.4;padding:1.5mm 0 0;color:#111}.invoice-measure{position:absolute;left:-10000px;top:0;visibility:hidden;pointer-events:none;min-height:0!important;max-width:none!important;width:210mm!important;margin:0!important;box-shadow:none!important}@media screen and (max-width:600px){body{padding:8px}.page{padding:10px;min-height:0}}@media print{html,body{padding:0;background:#fff}.toolbar{display:none}.page{width:auto;max-width:none;min-height:281mm;margin:0;padding:0;background:transparent;box-shadow:none}}`
  return `<!doctype html><html><head><title>Invoice ${esc(invoice.invoiceNo)}</title><style>${style}</style></head><body>${includeToolbar ? `<div class="toolbar"><button onclick="print()">Print</button></div>` : ''}<div id="invoice-root"></div><div id="invoice-measure" class="page invoice-measure" aria-hidden="true">${header}${info}<table><thead>${tableHead}</thead><tbody>${rows}</tbody></table><div class="page-count">Page 1 of 1</div>${footer}</div>${paginateScript}</body></html>`
}
export function openCompanySalesInvoice(company: BusinessCompany, invoice: CompanySalesInvoice, print = false, targetWindow?: Window | null) { const win = targetWindow ?? window.open('', '_blank'); if (!win) return; win.document.open(); win.document.write(companySalesInvoiceHtml(company, invoice, print)); win.document.close() }
