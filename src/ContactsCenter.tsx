import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Session } from '@supabase/supabase-js'
import { supabase } from './lib/supabase'
import { TikoraIcon3D } from './TikoraIcon3D'
import './contacts-center.css'

type Visibility = 'private' | 'friends' | 'followers' | 'selected' | 'public'
type ContactsTab = 'all' | 'favorites' | 'groups' | 'trash'
type ContactRecord = {
  id: string
  owner_id: string
  display_name: string
  avatar_url: string | null
  phone_number: string | null
  email: string | null
  additional_phones: Array<{ label: string; value: string }>
  additional_emails: Array<{ label: string; value: string }>
  company: string | null
  job_title: string | null
  addresses: Array<{ label: string; value: string }>
  important_dates: Array<{ label: string; value: string }>
  relationship: string | null
  notes: string
  website: string | null
  preferred_sim: 'default' | 'sim1' | 'sim2'
  field_visibility: Record<string, Visibility>
  is_favorite: boolean
  source: string
  deleted_at: string | null
  created_at: string
  updated_at: string
}
type ContactGroup = {
  id: string
  owner_id: string
  name: string
  color: string
}
type ContactForm = {
  display_name: string
  phone_number: string
  email: string
  additional_phones_text: string
  additional_emails_text: string
  company: string
  job_title: string
  address: string
  birthday: string
  relationship: string
  notes: string
  website: string
  preferred_sim: 'default' | 'sim1' | 'sim2'
  field_visibility: Record<string, Visibility>
  group_ids: string[]
}
type ContactGroupMember = { contact_id: string; group_id: string }
type ContactsClient = { from: (table: string) => any }

const privateVisibility: Record<string, Visibility> = {
  display_name: 'private',
  phone_number: 'private',
  email: 'private',
  company: 'private',
  job_title: 'private',
  addresses: 'private',
  important_dates: 'private',
  relationship: 'private',
  notes: 'private',
  website: 'private',
}
const emptyForm = (): ContactForm => ({
  display_name: '',
  phone_number: '',
  email: '',
  additional_phones_text: '',
  additional_emails_text: '',
  company: '',
  job_title: '',
  address: '',
  birthday: '',
  relationship: '',
  notes: '',
  website: '',
  preferred_sim: 'default',
  field_visibility: { ...privateVisibility },
  group_ids: [],
})
const normalizePhone = (value: string) => value.replace(/\D/g, '')
const normalizeEmail = (value: string) => value.trim().toLowerCase()
const parseLabelledValues = (text: string, fallback: string) => text
  .split(/[,;\n]/)
  .map((value) => value.trim())
  .filter(Boolean)
  .map((value, index) => ({ label: index === 0 ? fallback : 'Other', value }))

function parseCsvLine(line: string): string[] {
  const values: string[] = []
  let value = ''
  let quoted = false
  for (let index = 0; index < line.length; index += 1) {
    const character = line[index]
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        value += '"'
        index += 1
      } else quoted = !quoted
    } else if (character === ',' && !quoted) {
      values.push(value.trim())
      value = ''
    } else value += character
  }
  values.push(value.trim())
  return values
}

export default function ContactsCenter({
  session,
  onNotify,
}: {
  session: Session | null
  onNotify: (message: string) => void
}) {
  const [contacts, setContacts] = useState<ContactRecord[]>([])
  const [groups, setGroups] = useState<ContactGroup[]>([])
  const [groupMembers, setGroupMembers] = useState<ContactGroupMember[]>([])
  const [tab, setTab] = useState<ContactsTab>('all')
  const [search, setSearch] = useState('')
  const [selectedGroup, setSelectedGroup] = useState('')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingContactId, setEditingContactId] = useState<string | null>(null)
  const [form, setForm] = useState<ContactForm>(emptyForm)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [groupName, setGroupName] = useState('')
  const [groupManagerOpen, setGroupManagerOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [importMessage, setImportMessage] = useState('')
  const db = supabase as unknown as ContactsClient | null

  const refresh = useCallback(async () => {
    if (!db || !session) {
      setContacts([])
      setGroups([])
      setGroupMembers([])
      return
    }
    setLoading(true)
    setError('')
    const ownerId = session.user.id
    try {
      const [contactResult, groupResult, memberResult] = await Promise.all([
        db.from('tikora_contacts').select('*').eq('owner_id', ownerId).order('display_name', { ascending: true }),
        db.from('tikora_contact_groups').select('id, owner_id, name, color').eq('owner_id', ownerId).order('name', { ascending: true }),
        db.from('tikora_contact_group_members').select('contact_id, group_id').eq('owner_id', ownerId),
      ])
      if (contactResult.error) throw contactResult.error
      if (groupResult.error) throw groupResult.error
      if (memberResult.error) throw memberResult.error
      setContacts((contactResult.data ?? []) as ContactRecord[])
      setGroups((groupResult.data ?? []) as ContactGroup[])
      setGroupMembers((memberResult.data ?? []) as ContactGroupMember[])
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Contacts could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [db, session])

  useEffect(() => { void refresh() }, [refresh])

  const visibleContacts = useMemo(() => {
    const term = search.trim().toLowerCase()
    return contacts.filter((contact) => {
      if (tab === 'trash' ? !contact.deleted_at : Boolean(contact.deleted_at)) return false
      if (tab === 'favorites' && !contact.is_favorite) return false
      if (tab === 'groups' && selectedGroup && !groupMembers.some((member) => member.contact_id === contact.id && member.group_id === selectedGroup)) return false
      if (!term) return true
      return [
        contact.display_name,
        contact.phone_number ?? '',
        contact.email ?? '',
        contact.company ?? '',
        contact.job_title ?? '',
        contact.relationship ?? '',
      ].some((value) => value.toLowerCase().includes(term))
    })
  }, [contacts, groupMembers, search, selectedGroup, tab])

  const openNewContact = () => {
    setEditingContactId(null)
    setForm(emptyForm())
    setError('')
    setEditorOpen(true)
  }

  const openEditContact = (contact: ContactRecord) => {
    setEditingContactId(contact.id)
    setForm({
      display_name: contact.display_name,
      phone_number: contact.phone_number ?? '',
      email: contact.email ?? '',
      additional_phones_text: (contact.additional_phones ?? []).map((item) => item.value).join(', '),
      additional_emails_text: (contact.additional_emails ?? []).map((item) => item.value).join(', '),
      company: contact.company ?? '',
      job_title: contact.job_title ?? '',
      address: (contact.addresses ?? []).map((item) => item.value).join(', '),
      birthday: contact.important_dates?.find((item) => item.label.toLowerCase() === 'birthday')?.value ?? '',
      relationship: contact.relationship ?? '',
      notes: contact.notes ?? '',
      website: contact.website ?? '',
      preferred_sim: contact.preferred_sim ?? 'default',
      field_visibility: { ...privateVisibility, ...(contact.field_visibility ?? {}) },
      group_ids: groupMembers.filter((member) => member.contact_id === contact.id).map((member) => member.group_id),
    })
    setError('')
    setEditorOpen(true)
  }

  const checkDuplicate = (phone: string, email: string, ignoreId: string | null) => {
    const normalizedPhone = normalizePhone(phone)
    const normalizedEmail = normalizeEmail(email)
    return contacts.find((contact) => {
      if (contact.id === ignoreId || contact.deleted_at) return false
      return Boolean(
        (normalizedPhone && contact.phone_number && normalizePhone(contact.phone_number) === normalizedPhone) ||
        (normalizedEmail && contact.email && normalizeEmail(contact.email) === normalizedEmail)
      )
    })
  }

  const saveContact = async (event: FormEvent) => {
    event.preventDefault()
    if (!db || !session || busy) return
    if (!form.display_name.trim()) {
      setError('Enter a contact name.')
      return
    }
    const duplicate = checkDuplicate(form.phone_number, form.email, editingContactId)
    if (duplicate) {
      setError('A contact with this phone number or email already exists: ' + duplicate.display_name + '. Review that contact instead of creating a duplicate.')
      return
    }
    setBusy(true)
    setError('')
    const ownerId = session.user.id
    const payload = {
      owner_id: ownerId,
      display_name: form.display_name.trim(),
      phone_number: form.phone_number.trim() || null,
      email: form.email.trim() || null,
      additional_phones: parseLabelledValues(form.additional_phones_text, 'Other'),
      additional_emails: parseLabelledValues(form.additional_emails_text, 'Other'),
      company: form.company.trim() || null,
      job_title: form.job_title.trim() || null,
      addresses: form.address.trim() ? [{ label: 'Address', value: form.address.trim() }] : [],
      important_dates: form.birthday.trim() ? [{ label: 'Birthday', value: form.birthday.trim() }] : [],
      relationship: form.relationship.trim() || null,
      notes: form.notes.trim(),
      website: form.website.trim() || null,
      preferred_sim: form.preferred_sim,
      field_visibility: form.field_visibility,
      source: 'manual',
      updated_at: new Date().toISOString(),
    }
    try {
      let contactId = editingContactId
      if (editingContactId) {
        const { error: saveError } = await db.from('tikora_contacts').update(payload).eq('owner_id', ownerId).eq('id', editingContactId)
        if (saveError) throw saveError
      } else {
        const { data, error: saveError } = await db.from('tikora_contacts').insert(payload).select('id').single()
        if (saveError) throw saveError
        contactId = data.id as string
      }
      if (!contactId) throw new Error('Tikora did not return the saved contact.')
      const { error: removeGroupsError } = await db.from('tikora_contact_group_members').delete().eq('owner_id', ownerId).eq('contact_id', contactId)
      if (removeGroupsError) throw removeGroupsError
      if (form.group_ids.length) {
        const { error: addGroupsError } = await db.from('tikora_contact_group_members').insert(
          form.group_ids.map((groupId) => ({ owner_id: ownerId, group_id: groupId, contact_id: contactId })),
        )
        if (addGroupsError) throw addGroupsError
      }
      setEditorOpen(false)
      setForm(emptyForm())
      await refresh()
      onNotify(editingContactId ? 'Contact updated.' : 'Contact saved to Tikora Contacts.')
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Contact could not be saved.'
      setError(message.toLowerCase().includes('unique') ? 'This phone number or email is already saved in your contacts.' : message)
    } finally {
      setBusy(false)
    }
  }

  const createGroup = async (event: FormEvent) => {
    event.preventDefault()
    if (!db || !session || !groupName.trim() || busy) return
    setBusy(true)
    setError('')
    try {
      const { error: createError } = await db.from('tikora_contact_groups').insert({
        owner_id: session.user.id,
        name: groupName.trim(),
      })
      if (createError) throw createError
      setGroupName('')
      await refresh()
      onNotify('Contact group created.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Contact group could not be created.')
    } finally {
      setBusy(false)
    }
  }

  const updateContact = async (contactId: string, changes: Record<string, unknown>, successMessage: string) => {
    if (!db || !session || busy) return
    setBusy(true)
    setError('')
    try {
      const { error: updateError } = await db.from('tikora_contacts').update({
        ...changes,
        updated_at: new Date().toISOString(),
      }).eq('owner_id', session.user.id).eq('id', contactId)
      if (updateError) throw updateError
      await refresh()
      onNotify(successMessage)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Contact could not be updated.')
    } finally {
      setBusy(false)
    }
  }

  const moveToTrash = async (contact: ContactRecord) => {
    await updateContact(contact.id, { deleted_at: new Date().toISOString() }, 'Contact moved to Trash.')
  }

  const restoreContact = async (contact: ContactRecord) => {
    await updateContact(contact.id, { deleted_at: null }, 'Contact restored.')
  }

  const permanentlyDelete = async (contact: ContactRecord) => {
    if (!db || !session || busy) return
    if (!window.confirm('Permanently delete ' + contact.display_name + '? This cannot be undone.')) return
    setBusy(true)
    try {
      const { error: deleteError } = await db.from('tikora_contacts').delete().eq('owner_id', session.user.id).eq('id', contact.id)
      if (deleteError) throw deleteError
      await refresh()
      onNotify('Contact permanently deleted.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Contact could not be permanently deleted.')
    } finally {
      setBusy(false)
    }
  }

  const toggleFavorite = async (contact: ContactRecord) => {
    await updateContact(contact.id, { is_favorite: !contact.is_favorite }, contact.is_favorite ? 'Removed from favorites.' : 'Added to favorites.')
  }

  const importCsv = async (file?: File) => {
    if (!file || !db || !session || busy) return
    setBusy(true)
    setImportMessage('')
    setError('')
    try {
      const text = await file.text()
      const lines = text.split(/\r?\n/).filter((line) => line.trim())
      if (lines.length < 2) throw new Error('The CSV file needs a header row and at least one contact.')
      const headers = parseCsvLine(lines[0]).map((header) => header.trim().toLowerCase())
      const index = (name: string) => headers.indexOf(name)
      const nameIndex = index('name') >= 0 ? index('name') : index('display_name')
      if (nameIndex < 0) throw new Error('CSV needs a Name or display_name column.')
      let imported = 0
      let skipped = 0
      for (const line of lines.slice(1)) {
        const values = parseCsvLine(line)
        const name = values[nameIndex]?.trim()
        if (!name) { skipped += 1; continue }
        const phone = values[index('phone')] ?? values[index('phone_number')] ?? ''
        const email = values[index('email')] ?? ''
        const duplicate = checkDuplicate(phone, email, null)
        if (duplicate) { skipped += 1; continue }
        const payload = {
          owner_id: session.user.id,
          display_name: name,
          phone_number: phone.trim() || null,
          email: email.trim() || null,
          company: values[index('company')]?.trim() || null,
          job_title: values[index('job_title')]?.trim() || null,
          source: 'csv',
        }
        const { error: insertError } = await db.from('tikora_contacts').insert(payload)
        if (insertError) {
          if (insertError.code === '23505') { skipped += 1; continue }
          throw insertError
        }
        imported += 1
      }
      await refresh()
      setImportMessage(imported + ' contacts imported. ' + skipped + ' duplicates or incomplete rows skipped.')
      onNotify(imported + ' contacts imported from CSV.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'CSV import failed.')
    } finally {
      setBusy(false)
    }
  }

  const visibilityOptions: Array<{ value: Visibility; label: string }> = [
    { value: 'private', label: 'Private' },
    { value: 'friends', label: 'Friends' },
    { value: 'followers', label: 'Followers' },
    { value: 'selected', label: 'Selected people' },
    { value: 'public', label: 'Public' },
  ]

  if (!session) {
    return <section className="panel-card contacts-signin"><TikoraIcon3D name="profile" size={36} /><h2>Sign in to use Tikora Contacts</h2><p>Your contacts are private to your Tikora account.</p></section>
  }

  return (
    <div className="contacts-center page-stack">
      <div className="contacts-heading">
        <div>
          <span className="eyebrow">TIKORA PHONE · ADDRESS BOOK</span>
          <h1>Contacts</h1>
          <p>Save people, organize groups and control which contact details can be shared.</p>
        </div>
        <button type="button" className="button button-primary" onClick={openNewContact}><TikoraIcon3D name="create" size={17} /> Add contact</button>
      </div>

      <section className="contacts-toolbar panel-card">
        <label className="contacts-search">
          <TikoraIcon3D name="search" size={18} />
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search name, number, email or work…" aria-label="Search contacts" />
          {search && <button type="button" onClick={() => setSearch('')} aria-label="Clear search">×</button>}
        </label>
        <button type="button" className="button button-soft" onClick={() => setGroupManagerOpen((value) => !value)} aria-expanded={groupManagerOpen}><TikoraIcon3D name="friends" size={17} /> Groups</button>
        <button type="button" className="button button-soft" onClick={() => setMoreOpen((value) => !value)} aria-expanded={moreOpen}><TikoraIcon3D name="settings" size={17} /> Settings</button>
        <label className="contacts-import button button-outline">
          <TikoraIcon3D name="share" size={17} /> Import CSV
          <input type="file" accept=".csv,text/csv" disabled={busy} onChange={(event) => { void importCsv(event.target.files?.[0]); event.currentTarget.value = '' }} />
        </label>
      </section>

      <section className="contacts-tabs" aria-label="Contact views">
        {([
          ['all', 'All contacts', contacts.filter((contact) => !contact.deleted_at).length],
          ['favorites', 'Favorites', contacts.filter((contact) => !contact.deleted_at && contact.is_favorite).length],
          ['groups', 'Groups', groups.length],
          ['trash', 'Trash', contacts.filter((contact) => Boolean(contact.deleted_at)).length],
        ] as Array<[ContactsTab, string, number]>).map(([id, label, count]) => (
          <button type="button" key={id} className={tab === id ? 'active' : ''} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}<span>{count}</span></button>
        ))}
      </section>

      {tab === 'groups' && groups.length > 0 && <section className="contacts-group-filter panel-card">
        <label htmlFor="tikora-contact-group-filter">Choose a group</label>
        <select id="tikora-contact-group-filter" value={selectedGroup} onChange={(event) => setSelectedGroup(event.target.value)}>
          <option value="">All contacts in groups</option>
          {groups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
        </select>
      </section>}

      {moreOpen && <section className="panel-card contacts-settings">
        <div><span className="eyebrow">CONTACTS SETTINGS</span><h2>Privacy and address book management</h2><p>Contact records are visible only to the signed-in owner. Sharing preferences are saved per field; this address book does not publish contact details to other Tikora accounts.</p></div>
        <div className="contacts-settings-grid">
          <article><strong>Default visibility</strong><span>Private for every new field</span></article>
          <article><strong>Duplicate protection</strong><span>Phone numbers and email addresses are normalized before saving, with database uniqueness as a second check.</span></article>
          <article><strong>Device import</strong><span>CSV import is available now. Direct phone contact sync will request permission and require your explicit selection in a later native integration.</span></article>
          <article><strong>Trash</strong><span>Deleted contacts stay recoverable in Trash until you permanently delete them.</span></article>
        </div>
      </section>}

      {groupManagerOpen && <section className="panel-card contacts-group-manager">
        <div><span className="eyebrow">ORGANIZE</span><h2>Contact groups</h2><p>Create groups such as Family, Friends, Work or Favorites.</p></div>
        <form onSubmit={createGroup}>
          <input value={groupName} onChange={(event) => setGroupName(event.target.value)} placeholder="New group name" maxLength={80} />
          <button type="submit" className="button button-primary" disabled={!groupName.trim() || busy}>Create group</button>
        </form>
        <div className="contacts-group-chips">{groups.map((group) => <span key={group.id}>{group.name}</span>)}</div>
      </section>}

      {importMessage && <div className="contacts-success" role="status">{importMessage}</div>}
      {error && <div className="contacts-error" role="alert">{error}</div>}

      <section className="contacts-list panel-card" aria-live="polite">
        {loading ? <p className="contacts-empty">Loading your contacts…</p> : visibleContacts.length === 0 ? (
          <div className="contacts-empty-state"><TikoraIcon3D name="profile" size={40} /><h2>{tab === 'trash' ? 'Trash is empty' : 'No contacts found'}</h2><p>{tab === 'trash' ? 'Contacts you move to Trash will appear here.' : 'Add a contact or import a CSV address book to get started.'}</p>{tab !== 'trash' && <button type="button" className="button button-primary" onClick={openNewContact}>Add your first contact</button>}</div>
        ) : visibleContacts.map((contact) => (
          <article className="contacts-row" key={contact.id}>
            <div className="contacts-avatar">{contact.avatar_url ? <img src={contact.avatar_url} alt="" /> : contact.display_name.slice(0, 1).toUpperCase()}</div>
            <div className="contacts-main"><strong>{contact.display_name}</strong><span>{[contact.company, contact.job_title].filter(Boolean).join(' · ') || contact.relationship || 'Tikora contact'}</span><small>{[contact.phone_number, contact.email].filter(Boolean).join(' · ') || 'No phone number or email added'}</small>
              <div className="contacts-row-groups">{groupMembers.filter((member) => member.contact_id === contact.id).map((member) => groups.find((group) => group.id === member.group_id)?.name).filter(Boolean).map((name) => <span key={name}>{name}</span>)}</div>
            </div>
            <div className="contacts-row-actions">
              {tab !== 'trash' ? <>
                <button type="button" aria-label={contact.is_favorite ? 'Remove from favorites' : 'Add to favorites'} title={contact.is_favorite ? 'Remove favorite' : 'Add favorite'} onClick={() => void toggleFavorite(contact)}>{contact.is_favorite ? '★' : '☆'}</button>
                <button type="button" aria-label={'Edit ' + contact.display_name} onClick={() => openEditContact(contact)}><TikoraIcon3D name="studio" size={17} /></button>
                <button type="button" aria-label={'Move ' + contact.display_name + ' to trash'} title="Move to Trash" onClick={() => void moveToTrash(contact)}><span aria-hidden="true">♲</span></button>
              </> : <>
                <button type="button" onClick={() => void restoreContact(contact)}><TikoraIcon3D name="check" size={17} /> Restore</button>
                <button type="button" onClick={() => void permanentlyDelete(contact)}><span aria-hidden="true">×</span> Delete</button>
              </>}
            </div>
          </article>
        ))}
      </section>

      {editorOpen && <div className="contacts-editor-backdrop" role="presentation">
        <section className="contacts-editor" role="dialog" aria-modal="true" aria-labelledby="contacts-editor-title">
          <header><div><span className="eyebrow">TIKORA CONTACTS</span><h2 id="contacts-editor-title">{editingContactId ? 'Edit contact' : 'Add contact'}</h2><p>Contact details are saved privately to your Tikora account.</p></div><button type="button" aria-label="Close contact editor" onClick={() => setEditorOpen(false)}>×</button></header>
          <form onSubmit={saveContact}>
            <div className="contacts-form-grid">
              <label className="contacts-field wide">Name<input required maxLength={160} autoFocus value={form.display_name} onChange={(event) => setForm((current) => ({ ...current, display_name: event.target.value }))} placeholder="Full name" /></label>
              <label className="contacts-field">Phone<input inputMode="tel" value={form.phone_number} onChange={(event) => setForm((current) => ({ ...current, phone_number: event.target.value }))} placeholder="+1 876…" /></label>
              <label className="contacts-field">Email<input type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} placeholder="name@example.com" /></label>
              <label className="contacts-field">Additional phone numbers<textarea rows={2} value={form.additional_phones_text} onChange={(event) => setForm((current) => ({ ...current, additional_phones_text: event.target.value }))} placeholder="Separate numbers with commas" /></label>
              <label className="contacts-field">Additional email addresses<textarea rows={2} value={form.additional_emails_text} onChange={(event) => setForm((current) => ({ ...current, additional_emails_text: event.target.value }))} placeholder="Separate emails with commas" /></label>
              <label className="contacts-field">Company<input value={form.company} onChange={(event) => setForm((current) => ({ ...current, company: event.target.value }))} /></label>
              <label className="contacts-field">Work information<input value={form.job_title} onChange={(event) => setForm((current) => ({ ...current, job_title: event.target.value }))} placeholder="Job title or role" /></label>
              <label className="contacts-field wide">Address<input value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: event.target.value }))} /></label>
              <label className="contacts-field">Birthday / important date<input type="date" value={form.birthday} onChange={(event) => setForm((current) => ({ ...current, birthday: event.target.value }))} /></label>
              <label className="contacts-field">Relationship<input value={form.relationship} onChange={(event) => setForm((current) => ({ ...current, relationship: event.target.value }))} placeholder="Family, friend, colleague…" /></label>
              <label className="contacts-field">Website<input type="url" value={form.website} onChange={(event) => setForm((current) => ({ ...current, website: event.target.value }))} placeholder="https://" /></label>
              <label className="contacts-field">Preferred SIM<select value={form.preferred_sim} onChange={(event) => setForm((current) => ({ ...current, preferred_sim: event.target.value as ContactForm['preferred_sim'] }))}><option value="default">Default SIM</option><option value="sim1">SIM 1</option><option value="sim2">SIM 2</option></select><small>Saved as a contact preference. Carrier calling hand-off is a later native integration.</small></label>
              <label className="contacts-field wide">Notes<textarea rows={3} value={form.notes} onChange={(event) => setForm((current) => ({ ...current, notes: event.target.value }))} placeholder="Private notes about this contact" /></label>
            </div>
            <section className="contacts-visibility">
              <div><strong>Contact detail visibility</strong><p>These are saved as sharing preferences. Your address book itself stays private to your account.</p></div>
              {([
                ['phone_number','Phone number'],['email','Email'],['addresses','Address'],['important_dates','Important dates'],['notes','Notes'],['website','Website'],
              ] as Array<[string,string]>).map(([field,label]) => <label key={field}>{label}<select value={form.field_visibility[field] ?? 'private'} onChange={(event) => setForm((current) => ({ ...current, field_visibility: { ...current.field_visibility, [field]: event.target.value as Visibility } }))}>{visibilityOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}</select></label>)}
            </section>
            {groups.length > 0 && <fieldset className="contacts-group-select"><legend>Groups</legend>{groups.map((group) => <label key={group.id}><input type="checkbox" checked={form.group_ids.includes(group.id)} onChange={(event) => setForm((current) => ({ ...current, group_ids: event.target.checked ? [...current.group_ids, group.id] : current.group_ids.filter((id) => id !== group.id) }))} />{group.name}</label>)}</fieldset>}
            {error && <div className="contacts-error" role="alert">{error}</div>}
            <footer><button type="button" className="button button-soft" disabled={busy} onClick={() => setEditorOpen(false)}>Cancel</button><button type="submit" className="button button-primary" disabled={busy}>{busy ? 'Saving…' : editingContactId ? 'Save changes' : 'Save contact'}</button></footer>
          </form>
        </section>
      </div>}
    </div>
  )
}
