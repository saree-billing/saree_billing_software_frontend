import { useEffect, useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { Button } from '../../components/ui/Button'
import { Toast } from '../../components/ui/States'
import { mastersApi } from '../../lib/api'
import type { MasterRow } from './master-types'
import { MasterCardHeader } from './MasterPageChrome'

type Catalog = 'brand' | 'purchase-item'
const EMPTY = { name: '', brandId: '', hsn: '', gstRate: '5' }

export function PurchaseCatalogsPage() {
  const [catalog, setCatalog] = useState<Catalog>('purchase-item')
  const [brands, setBrands] = useState<MasterRow[]>([]); const [items, setItems] = useState<MasterRow[]>([])
  const [values, setValues] = useState(EMPTY); const [editing, setEditing] = useState<MasterRow | null>(null)
  const [notice, setNotice] = useState(''); const [error, setError] = useState(''); const [busy, setBusy] = useState(false)
  const rows = catalog === 'brand' ? brands : items
  const brandNames = useMemo(() => new Map(brands.map((brand) => [brand.id, brand.values.name || ''])), [brands])
  const load = async () => { try { const [brandRows, itemRows] = await Promise.all([mastersApi.list('brand'), mastersApi.list('purchase-item')]); setBrands(brandRows); setItems(itemRows) } catch (e) { setError(e instanceof Error ? e.message : 'Unable to load purchase catalogs.') } }
  useEffect(() => { void load() }, [])
  const reset = () => { setValues(EMPTY); setEditing(null) }
  const save = async (event: FormEvent) => { event.preventDefault(); setBusy(true); setError(''); setNotice(''); try { const saved = await mastersApi.save(catalog, editing?.id ?? null, catalog === 'brand' ? { name: values.name.trim() } : { name: values.name.trim(), brandId: values.brandId, hsn: values.hsn.trim(), gstRate: values.gstRate }, []); const next = editing ? rows.map((r) => r.id === saved.id ? saved : r) : [...rows, saved]; if (catalog === 'brand') setBrands(next); else setItems(next); setNotice(editing ? 'Catalog entry updated.' : 'Catalog entry added.'); reset() } catch (e) { setError(e instanceof Error ? e.message : 'Unable to save catalog entry.') } finally { setBusy(false) } }
  const edit = (row: MasterRow) => { setEditing(row); setValues({ name: row.values.name || '', brandId: row.values.brandId || '', hsn: row.values.hsn || '', gstRate: row.values.gstRate || '5' }) }
  const remove = async (row: MasterRow) => { if (!window.confirm(`Delete ${row.values.name || 'this catalog entry'}?`)) return; setBusy(true); try { await mastersApi.remove(catalog, row.id); if (catalog === 'brand') setBrands((current) => current.filter((r) => r.id !== row.id)); else setItems((current) => current.filter((r) => r.id !== row.id)); setNotice('Catalog entry deleted.') } catch (e) { setError(e instanceof Error ? e.message : 'Unable to delete catalog entry.') } finally { setBusy(false) } }
  return <div className="master-page">{notice ? <Toast tone="success" onDismiss={() => setNotice('')}>{notice}</Toast> : null}{error ? <Toast tone="error" onDismiss={() => setError('')}>{error}</Toast> : null}
    <section className="master-grid-section"><MasterCardHeader title="Purchase Brand & Item Catalog" badge={`${rows.length} ${catalog === 'brand' ? 'brands' : 'items'}`} />
      <div className="business-report-filters" style={{ gridTemplateColumns: '1fr' }}><label className="field"><span className="field__label">Catalog</span><select className="input" value={catalog} onChange={(e) => { setCatalog(e.target.value as Catalog); reset() }}><option value="purchase-item">Purchase items</option><option value="brand">Brands</option></select></label></div>
      <form onSubmit={(e) => void save(e)} className="master-form" style={{ padding: '16px 24px' }}><div className="master-form__grid"><label className="master-field"><span className="field__label">{catalog === 'brand' ? 'Brand name' : 'Item name'} *</span><input className="input" required value={values.name} onChange={(e) => setValues((v) => ({ ...v, name: e.target.value }))} /></label>{catalog === 'purchase-item' ? <><label className="master-field"><span className="field__label">Brand</span><select className="input" value={values.brandId} onChange={(e) => setValues((v) => ({ ...v, brandId: e.target.value }))}><option value="">No brand</option>{brands.map((brand) => <option key={brand.id} value={brand.id}>{brand.values.name}</option>)}</select></label><label className="master-field"><span className="field__label">HSN Code *</span><input className="input" required value={values.hsn} onChange={(e) => setValues((v) => ({ ...v, hsn: e.target.value }))} /></label><label className="master-field"><span className="field__label">GST Rate % *</span><input className="input" type="number" min="0" step="0.01" required value={values.gstRate} onChange={(e) => setValues((v) => ({ ...v, gstRate: e.target.value }))} /></label></> : null}</div><div className="master-form__actions"><Button type="submit" loading={busy}>{editing ? 'Update catalog' : 'Add to catalog'}</Button>{editing ? <Button type="button" variant="secondary" onClick={reset}>Cancel edit</Button> : null}</div></form>
      <div className="table-wrap master-table-wrap"><table className="data-table master-table"><thead><tr><th>Name</th>{catalog === 'purchase-item' ? <><th>Brand</th><th>HSN</th><th>GST</th></> : null}<th>Actions</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td>{row.values.name}</td>{catalog === 'purchase-item' ? <><td>{brandNames.get(row.values.brandId || '') || '—'}</td><td>{row.values.hsn}</td><td>{row.values.gstRate}%</td></> : null}<td><button className="master-action master-action--edit" onClick={() => edit(row)}>Edit</button> · <button className="master-action master-action--delete" disabled={busy} onClick={() => void remove(row)}>Delete</button></td></tr>)}</tbody></table></div>
    </section></div>
}
