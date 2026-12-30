import { useEffect, useState } from 'react'
import { Button } from '../../components/ui/Button'
import { EmptyState, LoadingState } from '../../components/ui/States'
import { businessRecordsApi, mastersApi, type BusinessCompany, type ThirdPartyLedgerStatement } from '../../lib/api'
import type { MasterRow } from '../masters/master-types'
import { MasterCardHeader } from '../masters/MasterPageChrome'
import './business-modules.css'

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!)
const displayDate = (value: string) => value ? value.split('-').reverse().join('-') : ''
const financialYearRange = () => {
  const now = new Date()
  const startYear = now.getMonth() >= 3 ? now.getFullYear() : now.getFullYear() - 1
  return { from: `${startYear}-04-01`, to: `${startYear + 1}-03-31` }
}

export function ThirdPartyLedgerPage({ company }: { company: BusinessCompany }) {
  const initialRange = financialYearRange()
  const [mode, setMode] = useState<'GST' | 'NON_GST'>('GST')
  const [parties, setParties] = useState<MasterRow[]>([])
  const [partyId, setPartyId] = useState('')
  const [from, setFrom] = useState(initialRange.from)
  const [to, setTo] = useState(initialRange.to)
  const [statement, setStatement] = useState<ThirdPartyLedgerStatement | null>(null)
  const [loadingParties, setLoadingParties] = useState(true)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    setLoadingParties(true)
    mastersApi.list('third-party').then((rows) => { if (active) setParties(rows) })
      .catch((cause: Error) => { if (active) setError(cause.message || 'Unable to load third parties.') })
      .finally(() => { if (active) setLoadingParties(false) })
    return () => { active = false }
  }, [])

  const search = async () => {
    if (!partyId || !from || !to || from > to) {
      setError('Choose a third party and a valid date range.')
      return
    }
    setLoading(true)
    setError('')
    try {
      setStatement(await businessRecordsApi.thirdPartyLedger(company, { partyId, mode, from, to }))
    } catch (cause) {
      setStatement(null)
      setError(cause instanceof Error ? cause.message : 'Unable to load the third-party ledger.')
    } finally {
      setLoading(false)
    }
  }

  const print = () => {
    if (!statement) return
    const body = statement.rows.map((row) => `<tr><td>${escapeHtml(displayDate(row.date))}</td><td>${escapeHtml(row.particulars)}</td><td class="num">${escapeHtml(row.credit)}</td><td class="num">${escapeHtml(row.debit)}</td><td class="num">${escapeHtml(row.closingBalance)}</td></tr>`).join('')
    const page = window.open('', '_blank')
    if (!page) { setError('Allow pop-ups to print the ledger.'); return }
    page.opener = null
    page.document.write(`<!doctype html><html><head><title>Third Party Ledger</title><style>body{font:13px Arial,sans-serif;color:#172033;margin:28px}header{text-align:center;border-bottom:2px solid #1e293b;padding-bottom:14px}h1{font-size:19px;margin:0 0 8px}h2{font-size:17px;margin:20px 0 8px}.meta{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin:14px 0}table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border:1px solid #9aa6b2;padding:8px;text-align:left}th{background:#edf2f7}.num{text-align:right}.total{font-weight:700}</style></head><body><header><h1>${escapeHtml(statement.company.name)}</h1><div>${escapeHtml(statement.company.address)}</div><div>${statement.company.mobile ? `Mobile : ${escapeHtml(statement.company.mobile)}` : ''}</div><h2>Third Party Ledger for ${statement.mode === 'GST' ? 'GST' : 'Non GST'}</h2></header><h2>Debtor Ledger Account</h2><div class="meta"><div><b>Third Party Name:</b> ${escapeHtml(statement.party.name)}</div><div><b>GSTIN:</b> ${escapeHtml(statement.party.gstin || '—')}</div><div><b>Address:</b> ${escapeHtml(statement.party.address || '—')}</div><div><b>Period:</b> From ${escapeHtml(displayDate(statement.from))} To ${escapeHtml(displayDate(statement.to))}</div></div><table><thead><tr><th>Date</th><th>Particulars</th><th class="num">Credit</th><th class="num">Debit</th><th class="num">Closing Balance</th></tr></thead><tbody><tr><td>${escapeHtml(displayDate(statement.from))}</td><td>Opening Balance</td><td class="num">—</td><td class="num">—</td><td class="num">${escapeHtml(statement.openingBalance)}</td></tr>${body}<tr class="total"><td colspan="2">Total</td><td class="num">${escapeHtml(statement.totalCredit)}</td><td class="num">${escapeHtml(statement.totalDebit)}</td><td class="num">${escapeHtml(statement.closingBalance)}</td></tr></tbody></table><script>window.onload=()=>window.print()</script></body></html>`)
    page.document.close()
  }

  return <div className="master-page third-party-ledger-page">
    <section className="master-grid-section">
      <MasterCardHeader title={`Third Party Ledger for ${mode === 'GST' ? 'GST' : 'Non GST'}`} />
      <div className="third-party-ledger-tabs" role="tablist" aria-label="Third-party ledger type">
        <button type="button" role="tab" aria-selected={mode === 'GST'} className={mode === 'GST' ? 'is-active' : ''} onClick={() => { setMode('GST'); setStatement(null) }}>Third Party Ledger for GST</button>
        <button type="button" role="tab" aria-selected={mode === 'NON_GST'} className={mode === 'NON_GST' ? 'is-active' : ''} onClick={() => { setMode('NON_GST'); setStatement(null) }}>Third Party Ledger for Non GST</button>
      </div>
      <div className="business-report-filters third-party-ledger-filters">
        <label className="field"><span className="field__label">Name <span className="field__required">*</span></span><select className="input" value={partyId} onChange={(event) => { setPartyId(event.target.value); setStatement(null) }} disabled={loadingParties}><option value="">{loadingParties ? 'Loading third parties…' : 'Third Party Name'}</option>{parties.map((party) => <option key={party.id} value={party.id}>{party.values.name}</option>)}</select></label>
        <label className="field"><span className="field__label">From <span className="field__required">*</span></span><input className="input" type="date" value={from} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="field"><span className="field__label">To <span className="field__required">*</span></span><input className="input" type="date" value={to} onChange={(event) => setTo(event.target.value)} /></label>
        <div className="third-party-ledger-actions"><Button type="button" loading={loading} disabled={loadingParties || !partyId} onClick={() => void search()}>Search</Button><Button type="button" variant="secondary" disabled={!statement || loading} onClick={print}>Print</Button></div>
      </div>
      {error ? <p className="state state--error" role="alert">{error}</p> : null}
      {loading ? <LoadingState label="Loading third-party ledger…" /> : statement ? <div className="third-party-ledger-statement">
        <header className="third-party-ledger-company"><h2>{statement.company.name}</h2>{statement.company.address ? <p>{statement.company.address}</p> : null}{statement.company.mobile ? <p>Mobile : {statement.company.mobile}</p> : null}</header>
        <h3>Debtor Ledger Account</h3>
        <div className="third-party-ledger-party"><div><b>Debtor Name :</b> {statement.party.name}</div><div><b>GSTIN :</b> {statement.party.gstin || '—'}</div><div className="third-party-ledger-party__address"><b>Address :</b> {statement.party.address || '—'}</div></div>
        <p className="third-party-ledger-period">From {displayDate(statement.from)} To {displayDate(statement.to)}</p>
        <div className="table-wrap master-table-wrap"><table className="data-table master-table third-party-ledger-table"><thead><tr><th>Date</th><th>Particulars</th><th className="data-table__num">Credit</th><th className="data-table__num">Debit</th><th className="data-table__num">Closing Balance</th></tr></thead><tbody><tr className="third-party-ledger-opening"><td>{displayDate(statement.from)}</td><td>Opening Balance</td><td className="data-table__num">—</td><td className="data-table__num">—</td><td className="data-table__num money-amount">{statement.openingBalance}</td></tr>{statement.rows.map((row) => <tr key={row.id}><td>{displayDate(row.date)}</td><td>{row.particulars}</td><td className="data-table__num money-amount">{Number(row.credit) ? row.credit : '—'}</td><td className="data-table__num money-amount">{Number(row.debit) ? row.debit : '—'}</td><td className="data-table__num money-amount">{row.closingBalance}</td></tr>)}</tbody><tfoot><tr><td colSpan={2}>Total</td><td className="data-table__num money-amount">{statement.totalCredit}</td><td className="data-table__num money-amount">{statement.totalDebit}</td><td className="data-table__num money-amount">{statement.closingBalance}</td></tr></tfoot></table></div>
        {!statement.rows.length ? <EmptyState title="No ledger entries in this period" description="The opening balance and closing balance are still shown for the selected dates." /> : null}
      </div> : null}
    </section>
  </div>
}
