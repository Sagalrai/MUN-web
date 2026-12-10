import { useCallback, useEffect, useState } from 'react'
import { Pencil, Plus, Save, Trash2, X } from 'lucide-react'
import { api } from './api'
import { compressPhoto } from './image'

const resourceTabs = [
  ['board', 'Board Members'],
  ['oc', 'Organizing Committee'],
  ['history', 'History'],
  ['activities', 'Activities'],
  ['gallery', 'Gallery'],
  ['initiatives', 'Featured initiatives'],
  ['events', 'Events'],
]

const resourceFields = {
  board: [
    ['name', 'Full name', 'text', true], ['position', 'Official designation / post', 'text', true],
    ['phone', 'Phone number', 'tel', true],
    ['department', 'Department / organization', 'text'],
    ['responsibility', 'Responsibilities', 'textarea'], ['published', 'Published', 'checkbox'],
  ],
  oc: [
    ['name', 'Full name', 'text', true], ['designation', 'Official designation / post', 'text', true],
    ['phone', 'Phone number', 'tel', true], ['department', 'Department / organization', 'text'],
    ['published', 'Published', 'checkbox'],
  ],
  history: [
    ['title', 'Milestone title', 'text', true], ['date', 'Date', 'date'],
    ['description', 'Description', 'textarea', true], ['order', 'Display order', 'number'],
    ['published', 'Published', 'checkbox'],
  ],
  activities: [
    ['title', 'Activity title', 'text', true], ['slug', 'Page slug', 'text'],
    ['category', 'Category', 'text'], ['excerpt', 'Short summary', 'textarea'],
    ['description', 'Description / article text', 'textarea'], ['date', 'Date', 'date'],
    ['order', 'Display order', 'number'], ['status', 'Publication status', 'select', true, ['draft', 'published']],
  ],
  gallery: [
    ['caption', 'Caption', 'text'], ['category', 'Category', 'text'], ['eventName', 'Event name', 'text'],
    ['date', 'Date', 'date'], ['order', 'Display order', 'number'], ['published', 'Published', 'checkbox'],
  ],
  events: [
    ['name', 'Event name', 'text', true], ['slug', 'Page slug', 'text', true],
    ['category', 'Category', 'select', true, ['workshop', 'debate', 'youth-summit', 'leadership-program', 'other']],
    ['edition', 'Edition', 'text'], ['year', 'Year', 'number'], ['description', 'Description / introduction', 'textarea'],
    ['highlightsText', 'Highlights (one per line)', 'textarea'], ['activities', 'Activities and schedule', 'textarea'],
    ['startsAt', 'Starts at', 'datetime-local'], ['endsAt', 'Ends at', 'datetime-local'],
    ['registrationOpensAt', 'Registration opens', 'datetime-local'], ['registrationClosesAt', 'Registration closes', 'datetime-local'],
    ['venue', 'Venue', 'text'], ['location', 'Location', 'text'],
    ['registrationType', 'Registration type', 'select', true, ['paid', 'free_entry', 'free_registration']],
    ['registrationAvailability', 'Registration availability', 'select', true, ['open', 'closed', 'not_required']],
    ['registrationFee', 'Registration fee (NPR)', 'number'], ['paymentInstructions', 'Payment instructions and methods', 'textarea'],
    ['registrationUrl', 'Registration URL or path', 'url'], ['contactEmail', 'Contact email', 'email'],
    ['contactPhone', 'Contact phone', 'text'], ['order', 'Display order', 'number'],
    ['featured', 'Feature on event listing', 'checkbox'], ['status', 'Publication status', 'select', true, ['draft', 'published', 'completed', 'cancelled']],
  ],
  initiatives: [
    ['eyebrow', 'Banner label', 'text'], ['title', 'Initiative title', 'text', true],
    ['description', 'Banner description', 'textarea'], ['targetType', 'Destination type', 'select', true, ['conference', 'event', 'url']],
    ['targetSlug', 'Conference or event slug', 'text'], ['targetUrl', 'Destination URL', 'url'],
    ['order', 'Display order', 'number'], ['published', 'Visible on home page', 'checkbox'],
  ],
}

const profileDefaults = {
  name: 'Parivartan Society',
  shortName: 'Parivartan',
  tagline: '',
  introduction: '',
  mission: '',
  vision: '',
  objectives: '',
  values: '',
  logo: '',
  heroImage: '',
  homePhoto1: '',
  homePhoto2: '',
  homePhoto3: '',
  contactEmail: '',
  contactPhone: '',
  contactAddress: '',
  contactWebsite: '',
  instagram: '',
  facebook: '',
  linkedin: '',
  youtube: '',
}

function toInputDate(value, dateTime = false) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString()
  return local.slice(0, dateTime ? 16 : 10)
}

function profileToForm(profile = {}) {
  const source = profile || {}
  return {
    ...profileDefaults,
    ...source,
    objectives: (source.objectives || []).join('\n'),
    values: (source.values || []).join('\n'),
    contactEmail: source.contact?.email || '',
    contactPhone: source.contact?.phone || '',
    contactAddress: source.contact?.address || '',
    contactWebsite: source.contact?.website || '',
    instagram: source.socialLinks?.instagram || '',
    facebook: source.socialLinks?.facebook || '',
    linkedin: source.socialLinks?.linkedin || '',
    youtube: source.socialLinks?.youtube || '',
  }
}

function recordToForm(resource, record = {}) {
  record ||= {}
  const form = {}
  for (const [field, , type, , choices] of resourceFields[resource]) {
    form[field] = record[field] ?? (
      type === 'checkbox' ? (field === 'published' && ['board', 'oc'].includes(resource))
        : type === 'select' ? (resource === 'events' && field === 'status' ? 'draft' : choices[0])
          : type === 'number' ? 0
            : ''
    )
    if (type === 'date' || type === 'datetime-local') form[field] = toInputDate(record[field], type === 'datetime-local')
    if (type === 'checkbox') form[field] = Boolean(record[field])
  }
  if (resource === 'events') {
    form.contactEmail = record.contact?.email || ''
    form.contactPhone = record.contact?.phone || ''
    form.highlightsText = (record.highlights || []).join('\n')
  }
  if (['board', 'oc'].includes(resource)) {
    form.photo = record.photo || ''
    form.photoPublicId = record.photoPublicId || ''
  }
  if (['board', 'oc'].includes(resource)) form.department = record.department || ''
  return form
}

function profilePayload(form) {
  return {
    name: form.name,
    shortName: form.shortName,
    tagline: form.tagline,
    introduction: form.introduction,
    mission: form.mission,
    vision: form.vision,
    objectives: form.objectives.split('\n').map((item) => item.trim()).filter(Boolean),
    values: form.values.split('\n').map((item) => item.trim()).filter(Boolean),
    logo: form.logo,
    logoPublicId: form.logoPublicId || '',
    heroImage: form.heroImage,
    heroImagePublicId: form.heroImagePublicId || '',
    homePhoto1: form.homePhoto1,
    homePhoto1PublicId: form.homePhoto1PublicId || '',
    homePhoto2: form.homePhoto2,
    homePhoto2PublicId: form.homePhoto2PublicId || '',
    homePhoto3: form.homePhoto3,
    homePhoto3PublicId: form.homePhoto3PublicId || '',
    contact: { email: form.contactEmail, phone: form.contactPhone, address: form.contactAddress, website: form.contactWebsite },
    socialLinks: { instagram: form.instagram, facebook: form.facebook, linkedin: form.linkedin, youtube: form.youtube },
  }
}

function recordPayload(resource, form) {
  const result = { ...form }
  delete result._id
  delete result.__v
  delete result.createdAt
  delete result.updatedAt
  if (resource === 'events') {
    result.contact = { email: form.contactEmail || '', phone: form.contactPhone || '' }
    delete result.contactEmail
    delete result.contactPhone
    for (const field of ['startsAt', 'endsAt', 'registrationOpensAt', 'registrationClosesAt']) {
      result[field] = form[field] || null
    }
    if (form.year) result.year = Number(form.year)
    if (form.registrationFee !== '' && form.registrationFee !== undefined) result.registrationFee = Number(form.registrationFee)
    result.highlights = (form.highlightsText || '').split('\n').map((line) => line.trim()).filter(Boolean)
    delete result.highlightsText
    if (form.registrationType !== 'paid') {
      result.registrationFee = 0
      result.paymentInstructions = ''
    }
    result.order = Number(form.order || 0)
  }
  if (resource === 'history' || resource === 'activities' || resource === 'gallery') result.date = form.date || null
  if (resource === 'history' || resource === 'activities' || resource === 'gallery' || resource === 'initiatives') {
    result.order = Number(form.order || 0)
  }
  if (resource === 'activities' && !form.slug) {
    result.slug = form.title.toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
  }
  return result
}

function EditorField({ label, type, required, choices, value, onChange }) {
  if (type === 'checkbox') return <label className="check-row"><input type="checkbox" checked={Boolean(value)} onChange={(event) => onChange(event.target.checked)} />{label}</label>
  if (type === 'textarea') return <label>{label}<textarea required={required} value={value || ''} rows={4} onChange={(event) => onChange(event.target.value)} /></label>
  if (type === 'select') return <label>{label}<select required={required} value={value || ''} onChange={(event) => onChange(event.target.value)}><option value="">Choose one</option>{choices.map((choice) => <option value={choice} key={choice}>{({ paid: 'Paid registration', free_entry: 'Free entry (no registration)', free_registration: 'Registration required · no payment', open: 'Open', closed: 'Closed', not_required: 'Not required' })[choice] || choice.replaceAll('-', ' ')}</option>)}</select></label>
  return <label>{label}<input required={required} type={type} value={value ?? ''} onChange={(event) => onChange(event.target.value)} /></label>
}

function AssetPicker({ label, current, onChange, onRemove, multiple = false, hint }) {
  const [selected, setSelected] = useState(null)
  const [preview, setPreview] = useState('')
  useEffect(() => {
    return () => { if (preview) URL.revokeObjectURL(preview) }
  }, [preview])
  return <div className="society-asset-picker"><label>{label}{(preview || current) && !multiple && <img className="society-admin-preview" src={preview || current} alt="Selected image preview" />}<input type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} onChange={(event) => { const files = [...event.target.files]; const file = multiple ? files : files[0] || null; setSelected(multiple ? null : file); setPreview(file && !multiple ? URL.createObjectURL(file) : ''); onChange(file); event.target.value = '' }} /><small>{hint || 'Choose a JPG, PNG or WebP image under 8 MB.'}</small>{selected && <small className="society-upload-selected">Selected: {selected.name}</small>}</label>{current && onRemove && <button className="button button-quiet society-remove-image" type="button" onClick={() => { setSelected(null); setPreview(''); onRemove() }}>Remove photo</button>}</div>
}

function SocietyManagementPage({ notify }) {
  const [content, setContent] = useState(null)
  const [conferences, setConferences] = useState([])
  const [tab, setTab] = useState('profile')
  const [record, setRecord] = useState(null)
  const [form, setForm] = useState(profileDefaults)
  const [asset, setAsset] = useState(null)
  const [galleryAssets, setGalleryAssets] = useState([])
  const [removedGallery, setRemovedGallery] = useState([])
  const [galleryCaptions, setGalleryCaptions] = useState({})
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const editorOpen = tab !== 'profile'
    && (record !== null || Object.keys(form).length > 0)

  const load = useCallback(async (initializeProfile = false) => {
    try {
      const next = await api('/society/admin')
      setContent(next)
      if (initializeProfile) setForm(profileToForm(next.profile))
      setError('')
    } catch (loadError) {
      setError(loadError.message)
    }
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(() => { load(true) }, 0)
    return () => window.clearTimeout(timer)
  }, [load])
  useEffect(() => {
    if (tab !== 'initiatives') return
    api('/conferences').then(setConferences).catch((loadError) => setError(loadError.message))
  }, [tab])
  useEffect(() => {
    if (!editorOpen) return undefined
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') {
        setRecord(null)
        setForm({})
        setAsset(null)
        setGalleryAssets([])
        setRemovedGallery([])
        setGalleryCaptions({})
      }
    }
    window.addEventListener('keydown', closeOnEscape)
    return () => window.removeEventListener('keydown', closeOnEscape)
  }, [editorOpen])

  const changeTab = (next) => {
    setTab(next)
    setRecord(null)
    setAsset(null)
    setGalleryAssets([])
    setRemovedGallery([])
    setGalleryCaptions({})
    setForm(next === 'profile' ? profileToForm(content?.profile) : {})
    setError('')
  }

  const edit = (item) => {
    setRecord(item)
    setForm(tab === 'profile' ? profileToForm(item) : recordToForm(tab, item))
    setAsset(null)
    setGalleryAssets([])
    setRemovedGallery([])
    setGalleryCaptions({})
    setError('')
  }

  const uploadOne = async (file, folder, preserveOriginal = false) => {
    const uploadFile = preserveOriginal ? file : await compressPhoto(file)
    const body = new FormData()
    body.append('image', uploadFile)
    body.append('folder', folder)
    return api('/society/admin/assets', { method: 'POST', body })
  }

  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    try {
      let payload
      if (tab === 'profile') {
        const next = { ...form }
        if (asset?.logo) {
          const image = await uploadOne(asset.logo, 'society', true)
          next.logo = image.url
          next.logoPublicId = image.publicId
        }
        if (asset?.heroImage) {
          const image = await uploadOne(asset.heroImage, 'society')
          next.heroImage = image.url
          next.heroImagePublicId = image.publicId
        }
        for (const key of ['homePhoto1', 'homePhoto2', 'homePhoto3']) {
          if (asset?.[key]) {
            const image = await uploadOne(asset[key], 'society')
            next[key] = image.url
            next[`${key}PublicId`] = image.publicId
          }
        }
        payload = profilePayload(next)
        const saved = await api('/society/admin/profile', { method: 'PUT', body: JSON.stringify(payload) })
        setContent((current) => ({ ...current, profile: saved }))
      } else {
        if (['board', 'oc'].includes(tab) && !asset && !form.photo) {
          throw new Error('Choose a profile photo before saving this member')
        }
        payload = recordPayload(tab, form)
        if (tab === 'events') payload.gallery = (record?.gallery || []).filter((image) => !removedGallery.includes(image._id)).map((image) => ({ ...image, caption: galleryCaptions[image._id] ?? image.caption }))
        if (asset) {
          const folder = ['board', 'history', 'oc'].includes(tab) ? tab : tab === 'initiatives' ? 'initiatives' : tab === 'gallery' ? 'gallery' : tab === 'events' ? 'events' : 'activities'
          const image = await uploadOne(asset, folder)
          if (['board', 'history', 'oc'].includes(tab)) {
            payload.photo = image.url
            payload.photoPublicId = image.publicId
          } else if (tab === 'gallery') {
            payload.image = image.url
            payload.imagePublicId = image.publicId
          } else if (tab === 'initiatives') {
            payload.image = image.url
            payload.imagePublicId = image.publicId
          } else {
            payload.coverImage = image.url
            payload.coverImagePublicId = image.publicId
          }
        }
        if (tab === 'events' && galleryAssets.length) {
          const uploaded = await Promise.all(galleryAssets.map((file) => uploadOne(file, 'events')))
          payload.gallery = [...(payload.gallery || []), ...uploaded.map((image) => ({ url: image.url, publicId: image.publicId, caption: '' }))]
        }
        if (tab === 'gallery' && galleryAssets.length) {
          const uploaded = await Promise.all(galleryAssets.map((file) => uploadOne(file, 'gallery')))
          const collection = (content?.gallery || []).concat(uploaded.map((image) => ({
            image: image.url,
            imagePublicId: image.publicId,
            caption: '',
            category: form.category || '',
            eventName: form.eventName || '',
            date: form.date || null,
            order: Number(form.order || 0),
            published: Boolean(form.published),
          })))
          await Promise.all(collection.slice(-uploaded.length).map((item) => api('/society/admin/gallery', { method: 'POST', body: JSON.stringify(item) })))
          setGalleryAssets([])
          setRecord(null)
          setForm({})
          notify('Gallery images uploaded')
          await load()
          return
        }
        const path = `/society/admin/${tab}${record ? `/${record._id}` : ''}`
        const saved = await api(path, { method: record ? 'PUT' : 'POST', body: JSON.stringify(payload) })
        notify(record ? 'Content updated' : 'Content added')
        setRecord(null)
        setForm({})
        setAsset(null)
        setGalleryAssets([])
        setRemovedGallery([])
        setGalleryCaptions({})
        await load()
        return saved
      }
      notify('Society information saved')
      setRecord(null)
      setAsset(null)
      await load()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item) => {
    if (!window.confirm(`Remove "${item.name || item.title || item.caption || 'this item'}"?`)) return
    try {
      await api(`/society/admin/${tab}/${item._id}`, { method: 'DELETE' })
      notify('Content removed')
      await load()
    } catch (deleteError) {
      setError(deleteError.message)
    }
  }

  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const removeProfilePhoto = (key) => {
    update(key, '')
    update(`${key}PublicId`, '')
    setAsset((current) => { const next = { ...current }; delete next[key]; return next })
  }
  const recordList = tab === 'profile' ? [] : tab === 'oc' ? content?.ocMembers || [] : content?.[tab] || []
  const imageField = ['board', 'history', 'oc'].includes(tab) ? 'photo' : tab === 'gallery' ? 'image' : tab === 'initiatives' ? 'image' : 'coverImage'
  const addLabel = tab === 'board' ? 'Add Board Member' : tab === 'oc' ? 'Add OC Member' : 'Add item'
  const editorTitle = tab === 'board' ? 'Board Member' : tab === 'oc' ? 'OC Member' : 'item'

  return <div className="page-content society-admin-page">
    <div className="section-heading"><div><p className="eyebrow">Organization content</p><h1>Society management</h1><p className="heading-description">Manage what visitors see across Parivartan Society pages.</p></div></div>
    <div className="society-admin-tabs">{[['profile', 'Society information'], ...resourceTabs].map(([key, label]) => <button className={tab === key ? 'active' : ''} key={key} onClick={() => changeTab(key)}>{label}</button>)}</div>
    {error && !editorOpen && <p className="message error" role="alert">{error}</p>}
    {tab !== 'profile' && <section className="surface society-admin-list">
      <div className="surface-heading"><div><p className="eyebrow">Published and draft content</p><h2>{resourceTabs.find(([key]) => key === tab)?.[1]}</h2></div><button className="button button-primary" onClick={() => edit(null)}><Plus size={15} />{addLabel}</button></div>
      {recordList.length ? recordList.map((item) => <article className="society-admin-row" key={item._id}>
        <div>{item[imageField] && <img src={item[imageField]} alt="" />}<span className="society-admin-member-meta"><strong>{item.name || item.title || item.caption || item.image || 'Untitled item'}</strong><small>{item.position || item.designation || item.category || item.status || (item.published ? 'Published' : 'Hidden')}{item.department ? ` · ${item.department}` : ''}{item.phone ? ` · ${item.phone}` : ''}</small></span></div>
        <span className="society-admin-actions"><button className="row-action" title="Edit" onClick={() => edit(item)}><Pencil size={15} /></button><button className="row-action danger" title="Delete" onClick={() => remove(item)}><Trash2 size={15} /></button></span>
      </article>) : <p className="society-empty">No content has been added here yet.</p>}
    </section>}

    {(tab === 'profile' || editorOpen || (tab !== 'profile' && record === null && Object.keys(form).length > 0)) && <div className={editorOpen ? 'society-member-modal-backdrop' : ''} onMouseDown={(event) => {
      if (editorOpen && event.target === event.currentTarget) {
        setRecord(null)
        setForm({})
        setAsset(null)
        setGalleryAssets([])
      }
    }}>
      <section className={`surface society-editor${editorOpen ? ' society-member-modal' : ''}`} role={editorOpen ? 'dialog' : undefined} aria-modal={editorOpen ? 'true' : undefined} aria-labelledby={editorOpen ? 'society-member-form-title' : undefined}>
      <div className="surface-heading"><div><p className="eyebrow">{tab === 'profile' ? 'Organization profile' : record ? 'Edit content' : 'New content'}</p><h2 id={editorOpen ? 'society-member-form-title' : undefined}>{tab === 'profile' ? 'Society information' : editorOpen ? `${record ? 'Edit' : 'Add'} ${editorTitle}` : record ? 'Edit item' : 'Add item'}</h2></div>{tab !== 'profile' && <button className="icon-button" onClick={() => { setRecord(null); setForm({}); setAsset(null); setGalleryAssets([]) }} aria-label="Close editor"><X size={17} /></button>}</div>
      {error && editorOpen && <p className="message error society-member-modal-error" role="alert">{error}</p>}
      {tab === 'profile' ? <form className="report-form" onSubmit={save}>
        {[
          ['name', 'Organization name', 'text'], ['shortName', 'Short name', 'text'], ['tagline', 'Tagline', 'text'],
          ['introduction', 'Introduction', 'textarea'], ['mission', 'Mission', 'textarea'], ['vision', 'Vision', 'textarea'],
          ['objectives', 'Objectives (one per line)', 'textarea'], ['values', 'Values (one per line)', 'textarea'],
          ['contactEmail', 'Contact email', 'email'], ['contactPhone', 'Contact phone', 'text'],
          ['contactAddress', 'Address', 'text'], ['contactWebsite', 'Website', 'url'],
          ['instagram', 'Instagram URL', 'url'], ['facebook', 'Facebook URL', 'url'],
          ['linkedin', 'LinkedIn URL', 'url'], ['youtube', 'YouTube URL', 'url'],
        ].map(([key, label, type]) => <EditorField key={key} field={key} label={label} type={type} value={form[key]} onChange={(value) => update(key, value)} />)}
        <AssetPicker label="Organization logo" current={form.logo} onChange={(file) => setAsset((current) => ({ ...current, logo: file }))} onRemove={() => removeProfilePhoto('logo')} />
        <AssetPicker label="Homepage hero image" current={form.heroImage} onChange={(file) => setAsset((current) => ({ ...current, heroImage: file }))} onRemove={() => removeProfilePhoto('heroImage')} />
        <AssetPicker label="Homepage photo 1 (main image)" current={form.homePhoto1} onChange={(file) => setAsset((current) => ({ ...current, homePhoto1: file }))} onRemove={() => removeProfilePhoto('homePhoto1')} />
        <AssetPicker label="Homepage photo 2 (events card)" current={form.homePhoto2} onChange={(file) => setAsset((current) => ({ ...current, homePhoto2: file }))} onRemove={() => removeProfilePhoto('homePhoto2')} />
        <AssetPicker label="Homepage photo 3 (projects card)" current={form.homePhoto3} onChange={(file) => setAsset((current) => ({ ...current, homePhoto3: file }))} onRemove={() => removeProfilePhoto('homePhoto3')} />
        <button className="button button-primary full-field" type="submit" disabled={saving}><Save size={15} />{saving ? 'Saving...' : 'Save society information'}</button>
      </form> : <form className="report-form" onSubmit={save}>
        {['board', 'oc'].includes(tab) && <AssetPicker key={tab} label="Profile photo" hint="Required for member profiles. Preview appears before saving." current={form.photo} onChange={(file) => setAsset(file)} />}
        {resourceFields[tab]
          .filter(([field]) => tab !== 'initiatives' || (form.targetType === 'url' ? field !== 'targetSlug' : field !== 'targetUrl'))
          .filter(([field]) => tab !== 'events' || form.registrationType === 'paid' || !['registrationFee', 'paymentInstructions'].includes(field))
          .filter(([field]) => tab !== 'events' || form.registrationType !== 'free_entry' || !['registrationOpensAt', 'registrationClosesAt', 'registrationUrl'].includes(field))
          .filter(([field]) => tab !== 'events' || form.registrationType === 'paid' || field !== 'registrationUrl')
          .map(([field, label, type, required, choices]) => {
          if (tab === 'initiatives' && field === 'targetSlug') {
            const options = form.targetType === 'conference'
              ? conferences.map((item) => [item.slug, `${item.name} · ${item.year}`])
              : (content?.events || []).filter((item) => item.status === 'published').map((item) => [item.slug, item.name])
            return <label key={field}>Destination item<select required value={form.targetSlug || ''} onChange={(event) => update(field, event.target.value)}><option value="">Choose destination</option>{options.map(([value, name]) => <option value={value} key={value}>{name}</option>)}</select></label>
          }
          const fieldChoices = tab === 'events' && field === 'registrationAvailability' && form.registrationType === 'free_entry' ? ['not_required'] : choices
          return <EditorField key={field} field={field} label={label} type={type} required={required || (tab === 'events' && field === 'registrationFee' && form.registrationType === 'paid')} choices={fieldChoices} value={form[field]} onChange={(value) => {
            update(field, value)
            if (tab === 'events' && field === 'registrationType') {
              if (value === 'free_entry') update('registrationAvailability', 'not_required')
              if (value === 'free_registration' && form.registrationAvailability === 'not_required') update('registrationAvailability', 'open')
              if (value === 'paid' && form.registrationAvailability === 'not_required') update('registrationAvailability', 'open')
            }
            if (tab === 'events' && field === 'registrationAvailability' && value === 'not_required') update('registrationType', 'free_entry')
          }} />
        })}
        {!['board', 'oc'].includes(tab) && <AssetPicker label={tab === 'history' ? 'Photograph' : tab === 'gallery' ? 'Gallery image' : tab === 'initiatives' ? 'Initiative image' : 'Cover image'} current={form[imageField]} multiple={tab === 'gallery'} onChange={(file) => tab === 'gallery' && Array.isArray(file) ? setGalleryAssets(file) : setAsset(file)} />}
        {tab === 'events' && <>
          {record?.gallery?.filter((image) => !removedGallery.includes(image._id)).length > 0 && <div className="society-event-gallery-editor"><strong>Event gallery photos</strong><div>{record.gallery.filter((image) => !removedGallery.includes(image._id)).map((image, index) => <figure key={image._id || image.url}><img src={image.url} alt={image.caption || `Event photo ${index + 1}`} /><label>Caption<input value={galleryCaptions[image._id] ?? image.caption ?? ''} onChange={(event) => setGalleryCaptions((current) => ({ ...current, [image._id]: event.target.value }))} /></label><button type="button" onClick={() => setRemovedGallery((current) => [...current, image._id])} aria-label={`Remove photo ${index + 1}`}><Trash2 size={14} />Remove</button></figure>)}</div></div>}
          <AssetPicker label="Add gallery photos" hint="Upload 2–3 or more JPG, PNG or WebP photos. Existing photos stay until you remove them." multiple onChange={setGalleryAssets} />
        </>}
        <button className="button button-primary full-field" type="submit" disabled={saving}><Save size={15} />{saving ? 'Saving...' : record ? 'Save changes' : ['board', 'oc'].includes(tab) ? `Add ${editorTitle}` : 'Add content'}</button>
      </form>}
      </section>
    </div>}
  </div>
}

export default SocietyManagementPage
