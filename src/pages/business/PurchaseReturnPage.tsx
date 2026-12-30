import { useState } from 'react'
import { Search, Undo2 } from 'lucide-react'
import { Button } from '../../components/ui/Button'
import { ConfirmDialog } from '../../components/ui/ConfirmDialog'
import { EmptyState, Toast } from '../../components/ui/States'
import { businessRecordsApi, type BusinessCompany, type BusinessRecord } from '../../lib/api'
import { formatCurrency } from '../../lib/format'
import { MasterCardHeader } from '../masters/MasterPageChrome'
import './business-modules.css'

const companyName = (company: BusinessCompany) => company === 'sp-arul-baalaji-silks' ? 'S P Arul Baalaji Silks' : 'Sri Laxmi Traders'
type PurchaseLine = { item?: string; siCode?: string; qty?: string; price?: string; gstRate?: string; netTotal?: string }
const purchaseLines = (raw: string | undefined): PurchaseLine[] => { try { const parsed = JSON.parse(raw || '[]'); return Array.isArray(parsed) ? parsed : [] } catch { return [] } }
const returnedIndexes = (raw: string | undefined): number[] => { try { const parsed = JSON.parse(raw || '[]'); return Array.isArray(parsed) ? parsed.filter(Number.isInteger) : [] } catch { return [] } }

export function PurchaseReturnPage({ company, kind }: { company: BusinessCompany; kind: 'raw-material-purchase-return' | 'third-party-purchase-return' }) {
  const raw = kind === 'raw-material-purchase-return'; const title = raw ? 'Raw Material Purchase Return' : 'Third-Party Purchase Return'; const [invoiceNo, setInvoiceNo] = useState(''); const [rows, setRows] = useState<BusinessRecord[] | null>(null); const [selected, setSelected] = useState<string[]>([]); const [selectedLines, setSelectedLines] = useState<number[]>([]); const [reason, setReason] = useState(''); const [loading, setLoading] = useState(false); const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null); const [confirm, setConfirm] = useState<'save' | 'clear' | null>(null)
  const clearAll = () => { setInvoiceNo(''); setRows(null); setSelected([]); setSelectedLines([]); setReason(''); setNotice(null) }
  const requestClear = () => { if (loading) return; if (invoiceNo.trim() || rows !== null || selected.length || selectedLines.length || reason.trim()) setConfirm('clear'); else clearAll() }
  const check = async () => { if (!invoiceNo.trim()) { setNotice({ tone: 'error', text: 'Enter the original Invoice Number.' }); return }; setLoading(true); setNotice(null); try { const found = await businessRecordsApi.lookupPurchaseReturn(company, kind, invoiceNo.trim()); setRows(found); setSelected(found.map((row) => row.id)); const source = found[0]; const returnedSet = new Set(returnedIndexes(source?.values.returnedLineIndexes)); setSelectedLines(source ? purchaseLines(source.values.lines).map((_, index) => index).filter((index) => !returnedSet.has(index)) : []) } catch (e) { setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'Unable to find the purchase invoice.' }) } finally { setLoading(false) } }
  const selectionCount = raw ? selected.length : selectedLines.length
  const requestSave = () => { if (!selectionCount) { setNotice({ tone: 'error', text: 'Select at least one item to return.' }); return }; setConfirm('save') }
  const save = async () => { if (!selectionCount) { setNotice({ tone: 'error', text: 'Select at least one item to return.' }); return }; setLoading(true); try { if (raw) { const returned = await businessRecordsApi.returnPurchases(company, kind, selected, reason); setNotice({ tone: 'success', text: `${returned.length} item${returned.length === 1 ? '' : 's'} returned.` }) } else { const source = rows?.[0]; if (!source) throw new Error('Purchase record is no longer available.'); await businessRecordsApi.returnThirdPartyPurchaseLines(company, source.id, selectedLines, reason); setNotice({ tone: 'success', text: `${selectedLines.length} purchase item line${selectedLines.length === 1 ? '' : 's'} returned.` }) }; setRows(null); setSelected([]); setSelectedLines([]); setInvoiceNo(''); setReason('') } catch (e) { setNotice({ tone: 'error', text: e instanceof Error ? e.message : 'Unable to save the return.' }) } finally { setLoading(false) } }
  return <div className="master-page records-page return-page">
    {notice ? <Toast tone={notice.tone} onDismiss={() => setNotice(null)}>{notice.text}</Toast> : null}
    <section className="master-grid-section purchase-return-card">
      <MasterCardHeader title={title} badge={companyName(company)}>
        <Button type="button" variant="secondary" onClick={requestClear}>Clear</Button>
      </MasterCardHeader>
      <div className="return-card return-bill-card">
        <div className="return-search"><label className="field"><span className="field__label">Invoice No <span className="field__required">*</span></span><input className="input" value={invoiceNo} placeholder="Enter original invoice number" onChange={(e) => setInvoiceNo(e.target.value)} /></label><Button type="button" loading={loading} onClick={() => void check()}><Search size={16} /> Check</Button></div>
        {rows?.length === 0 ? <EmptyState title="No active purchase found" description="Check the original Invoice Number." /> : rows?.length ? <>
          <label className="field"><span className="field__label">Return reason</span><input className="input" value={reason} onChange={(e) => setReason(e.target.value)} /></label>
          <div className="return-table-wrap"><table className="return-table"><thead><tr><th>Return</th><th>Item</th><th>SI Code</th><th>Qty</th><th>Rate</th><th>GST</th><th>Total</th></tr></thead><tbody>{rows.flatMap((row) => { const v = row.values; if (!raw) { const already = new Set(returnedIndexes(v.returnedLineIndexes)); return purchaseLines(v.lines).map((line, index) => <tr key={`${row.id}-${index}`}><td><input type="checkbox" disabled={already.has(index)} checked={selectedLines.includes(index)} onChange={() => setSelectedLines((current) => current.includes(index) ? current.filter((value) => value !== index) : [...current, index])} /></td><td>{line.item || '—'}{already.has(index) ? ' (returned)' : ''}</td><td>{line.siCode || '—'}</td><td>{line.qty || '—'}</td><td className="money-amount">{formatCurrency(line.price || '0')}</td><td>{line.gstRate || '0'}%</td><td className="money-amount">{formatCurrency(line.netTotal || '0')}</td></tr>) }; const amount = Number(v.rate || v.price || 0) * Number(v.qty || 0); return [<tr key={row.id}><td><input type="checkbox" checked={selected.includes(row.id)} onChange={() => setSelected((current) => current.includes(row.id) ? current.filter((id) => id !== row.id) : [...current, row.id])} /></td><td>{v.materialName || v.itemName || '—'}</td><td>—</td><td>{v.qty || '—'}</td><td className="money-amount">{formatCurrency(v.rate || v.price || '0')}</td><td>{v.taxPercent || '0'}%</td><td className="money-amount">{formatCurrency(String(amount))}</td></tr>] })}</tbody></table></div>
          <div className="return-actions"><Button type="button" loading={loading} onClick={requestSave}><Undo2 size={16} /> Save return</Button></div>
        </> : null}
      </div>
    </section>
    {confirm ? <ConfirmDialog title={confirm === 'save' ? 'Save purchase return?' : 'Clear purchase return?'} tone={confirm === 'save' ? 'primary' : 'danger'} confirmLabel={confirm === 'save' ? 'Save return' : 'Clear return'} description={confirm === 'save' ? <div className="stack"><p>Return <strong>{selectionCount}</strong> item{selectionCount === 1 ? '' : 's'} from invoice <strong>{invoiceNo.trim()}</strong>?</p><p>The return will be saved against the original purchase invoice and cannot be edited afterward.</p></div> : <p>The invoice search, selected items and return reason will be cleared.</p>} onClose={() => { if (!loading) setConfirm(null) }} onConfirm={() => { const action = confirm; setConfirm(null); if (action === 'save') void save(); else clearAll() }} /> : null}
  </div>
}
