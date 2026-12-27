import { useEffect, useMemo, useState } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import './phone-center.css'

type PhoneContact = {
  id: string
  display_name: string
  phone_number: string | null
  email: string | null
  is_favorite: boolean
}

type PhoneClient = { from: (table: string) => any }

const dialPad = [
  { digit: '1', letters: '' }, { digit: '2', letters: 'ABC' }, { digit: '3', letters: 'DEF' },
  { digit: '4', letters: 'GHI' }, { digit: '5', letters: 'JKL' }, { digit: '6', letters: 'MNO' },
  { digit: '7', letters: 'PQRS' }, { digit: '8', letters: 'TUV' }, { digit: '9', letters: 'WXYZ' },
  { digit: '*', letters: '' }, { digit: '0', letters: '+' }, { digit: '#', letters: '' },
]

const toTel = (value: string) => value.replace(/[^\d+*#]/g, '')

export default function PhoneCenter({
  session,
  onOpenContacts,
  onNotify,
}: {
  session: Session | null
  onOpenContacts: () => void
  onNotify: (message: string) => void
}) {
  const [number, setNumber] = useState('')
  const [search, setSearch] = useState('')
  const [contacts, setContacts] = useState<PhoneContact[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const db = supabase as unknown as PhoneClient | null

  useEffect(() => {
    if (!db || !session) {
      setContacts([])
      return
    }
    let cancelled = false
    setLoading(true)
    void db.from('tikora_contacts')
      .select('id, display_name, phone_number, email, is_favorite')
      .eq('owner_id', session.user.id)
      .is('deleted_at', null)
      .not('phone_number', 'is', null)
      .order('is_favorite', { ascending: false })
      .order('display_name', { ascending: true })
      .limit(100)
      .then(({ data, error: loadError }: { data: PhoneContact[] | null; error: { message: string } | null }) => {
        if (cancelled) return
        if (loadError) setError(loadError.message)
        else setContacts(data ?? [])
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => { cancelled = true }
  }, [db, session?.user.id])

  const visibleContacts = useMemo(() => {
    const term = search.trim().toLowerCase()
    return contacts.filter((contact) =>
      !term || contact.display_name.toLowerCase().includes(term) || (contact.phone_number ?? '').includes(term),
    ).slice(0, 30)
  }, [contacts, search])

  const tel = toTel(number)
  const dialable = tel.length > 0 && /\d/.test(tel)

  const addDigit = (digit: string) => setNumber((current) => (current + digit).slice(0, 32))
  const callViaSim = (phone: string, contactName?: string) => {
    const value = toTel(phone)
    if (!value || !/\d/.test(value)) {
      setError('Enter a valid telephone number.')
      return
    }
    if (contactName) onNotify('Opening your device dialer for ' + contactName + '.')
  }

  if (!session) {
    return <section className="panel-card phone-signin"><TikoraIcon3D name="phone" size={36} /><h2>Sign in to TIKORA Phone</h2><p>Sign in to use your saved Tikora Contacts. SIM calls open the phone app on your device.</p></section>
  }

  return (
    <div className="phone-center page-stack">
      <header className="phone-heading">
        <div><span className="eyebrow">TIKORA PHONE</span><h1>Phone</h1><p>Dial a number, open your device phone app or call someone from your saved contacts.</p></div>
        <button type="button" className="button button-outline" onClick={onOpenContacts}><TikoraIcon3D name="profile" size={17} /> Contacts</button>
      </header>

      <div className="phone-center-grid">
        <section className="phone-dialer panel-card">
          <div className="phone-dialer-heading"><div><span className="eyebrow">DEVICE PHONE</span><h2>Dial number</h2></div><span className="phone-route-tag">SIM / Carrier</span></div>
          <label className="phone-number-entry">
            <span className="sr-only">Telephone number</span>
            <input inputMode="tel" autoComplete="tel" value={number} onChange={(event) => setNumber(event.target.value)} placeholder="Enter phone number" />
            {number && <button type="button" aria-label="Delete last digit" onClick={() => setNumber((current) => current.slice(0, -1))}>⌫</button>}
          </label>
          <div className="phone-keypad">
            {dialPad.map((key) => <button type="button" key={key.digit} onClick={() => addDigit(key.digit)}><strong>{key.digit}</strong><small>{key.letters || ' '}</small></button>)}
          </div>
          <div className="phone-dialer-actions">
            <button type="button" className="button button-soft" disabled={!number} onClick={() => setNumber('')}>Clear</button>
            <a className={dialable ? 'button button-primary phone-sim-call' : 'button button-primary phone-sim-call disabled'} href={dialable ? 'tel:' + tel : undefined} aria-disabled={!dialable} onClick={(event) => { if (!dialable) event.preventDefault(); else callViaSim(number) }}>
              <TikoraIcon3D name="phone" size={18} /> Open SIM dialer
            </a>
          </div>
          <p className="phone-dialer-note">TIKORA opens your device's phone app with this number. Review the number and choose SIM 1, SIM 2 or your device default before placing the carrier call. Your carrier may charge airtime or roaming fees.</p>
          {error && <p className="phone-error" role="alert">{error}</p>}
        </section>

        <section className="phone-contacts panel-card">
          <div className="phone-contacts-heading"><div><span className="eyebrow">ADDRESS BOOK</span><h2>Contacts to call</h2></div><button type="button" className="button button-soft" onClick={onOpenContacts}>Manage</button></div>
          <label className="phone-contact-search"><TikoraIcon3D name="search" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search saved contacts" /></label>
          {loading ? <p className="phone-empty">Loading saved contacts…</p> : visibleContacts.length === 0 ? <div className="phone-empty-state"><TikoraIcon3D name="profile" size={32} /><strong>No saved phone contacts</strong><span>Add a contact in Tikora Contacts to see it here.</span><button type="button" className="button button-outline" onClick={onOpenContacts}>Open Contacts</button></div> :
            <div className="phone-contact-list">{visibleContacts.map((contact) => <article key={contact.id} className="phone-contact-row">
              <span className="phone-contact-avatar">{contact.display_name.slice(0, 1).toUpperCase()}</span>
              <div><strong>{contact.display_name}</strong><small>{contact.phone_number}</small></div>
              <a href={'tel:' + toTel(contact.phone_number ?? '')} aria-label={'Open device dialer for ' + contact.display_name} title="Open SIM dialer" onClick={() => callViaSim(contact.phone_number ?? '', contact.display_name)}><TikoraIcon3D name="phone" size={17} /></a>
            </article>)}</div>}
          {error && <p className="phone-error" role="alert">{error}</p>}
        </section>
      </div>

      <section className="phone-route-explainer panel-card">
        <div className="phone-route-card"><span className="phone-route-icon"><TikoraIcon3D name="phone" size={20} /></span><div><strong>SIM / Carrier calls</strong><p>Use your phone plan and your device's SIM manager. SIM selection and carrier charges are confirmed in the system dialer.</p></div></div>
        <div className="phone-route-card"><span className="phone-route-icon"><TikoraIcon3D name="audio" size={20} /></span><div><strong>Tikora Voice & Video</strong><p>App-to-app calls use the internet through TIKORA. This is separate from your mobile carrier's Wi-Fi Calling service.</p></div></div>
        <div className="phone-route-card"><span className="phone-route-icon"><TikoraIcon3D name="settings" size={20} /></span><div><strong>Carrier Wi-Fi Calling</strong><p>Enable or disable this in your Android device and carrier settings. Availability depends on your SIM, carrier and supported device.</p></div></div>
      </section>
    </div>
  )
}
