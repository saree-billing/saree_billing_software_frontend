import { useEffect, useState } from 'react'

const COMMON_COUNTRY_CODES = [
  ['India', '+91'], ['United States / Canada', '+1'], ['United Kingdom', '+44'], ['United Arab Emirates', '+971'], ['Saudi Arabia', '+966'], ['Qatar', '+974'], ['Kuwait', '+965'], ['Oman', '+968'], ['Bahrain', '+973'], ['Singapore', '+65'], ['Malaysia', '+60'], ['Australia', '+61'], ['New Zealand', '+64'], ['Germany', '+49'], ['France', '+33'], ['Italy', '+39'], ['Spain', '+34'], ['Netherlands', '+31'], ['Switzerland', '+41'], ['Sweden', '+46'], ['Norway', '+47'], ['Denmark', '+45'], ['Ireland', '+353'], ['South Africa', '+27'], ['Kenya', '+254'], ['Nigeria', '+234'], ['Nepal', '+977'], ['Bangladesh', '+880'], ['Sri Lanka', '+94'], ['Pakistan', '+92'], ['China', '+86'], ['Japan', '+81'], ['South Korea', '+82'], ['Thailand', '+66'], ['Indonesia', '+62'], ['Philippines', '+63'], ['Vietnam', '+84'], ['Brazil', '+55'], ['Mexico', '+52'],
] as const

function initialMobile(value: string) {
  if (!value.startsWith('+')) return { code: '+91', number: value.replace(/\D/g, '') }
  const digits = value.slice(1).replace(/\D/g, '')
  const known = COMMON_COUNTRY_CODES.map(([, code]) => code.slice(1)).sort((a, b) => b.length - a.length).find((code) => digits.startsWith(code))
  const code = known ?? digits.slice(0, Math.min(3, digits.length))
  return { code: `+${code || '91'}`, number: digits.slice(code.length) }
}

export function CountryMobileInput({ id, value, error, disabled, onChange }: { id: string; value: string; error?: string; disabled?: boolean; onChange: (value: string) => void }) {
  const initial = initialMobile(value); const [countryCode, setCountryCode] = useState(initial.code); const [number, setNumber] = useState(initial.number)
  useEffect(() => { if (!value) setNumber('') }, [value])
  const emit = (code: string, mobile: string) => onChange(mobile ? `${code}${mobile}` : '')
  const changeCode = (raw: string) => { const code = `+${raw.replace(/\D/g, '').slice(0, 3)}`; setCountryCode(code); emit(code, number) }
  const changeNumber = (raw: string) => { const digits = raw.replace(/\D/g, ''); const limit = countryCode === '+91' ? 10 : Math.max(1, 15 - countryCode.replace(/\D/g, '').length); const mobile = digits.slice(0, limit); setNumber(mobile); emit(countryCode, mobile) }
  return <div className="country-mobile-input"><input className="input country-mobile-input__code" aria-label="Country calling code" list={`${id}-countries`} value={countryCode} disabled={disabled} inputMode="numeric" onChange={(e) => changeCode(e.target.value)} /><datalist id={`${id}-countries`}>{COMMON_COUNTRY_CODES.map(([country, code]) => <option key={code} value={code}>{country} ({code})</option>)}</datalist><input id={id} className={`input${error ? ' input--invalid' : ''}`} type="tel" inputMode="numeric" value={number} placeholder={countryCode === '+91' ? '10-digit mobile number' : 'Mobile number'} autoComplete="tel" disabled={disabled} aria-invalid={error ? true : undefined} onChange={(e) => changeNumber(e.target.value)} /></div>
}
