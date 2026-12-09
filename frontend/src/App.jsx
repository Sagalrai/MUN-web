import { AnimatePresence, motion } from 'framer-motion'
import QRCode from 'qrcode'
import { Archive, ArrowUpRight, BarChart3, BookOpen, CalendarDays, Check, ChevronRight, CircleUserRound, ClipboardCheck, ClipboardList, Download, Eye, FileUp, Image, LayoutDashboard, LogOut, Menu, Pencil, Plus, Search, Trash2, Users, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { BrowserRouter, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import './App.css'

const configuredApiUrl = String(import.meta.env.VITE_API_URL || '').trim().replace(/\/+$/, '')
const configuredPublicUrl = String(import.meta.env.VITE_PUBLIC_URL || '').trim().replace(/\/+$/, '')
const getApiBaseUrl = () => {
  if (configuredApiUrl) return configuredApiUrl
  if (typeof window !== 'undefined') {
    const host = window.location.hostname
    if (host === 'localhost' || host === '127.0.0.1') return 'http://localhost:5000/api'
    return `${window.location.origin}/api`
  }
  return 'http://localhost:5000/api'
}
const getPublicAppUrl = () => {
  if (configuredPublicUrl) return configuredPublicUrl
  if (typeof window !== 'undefined') return window.location.origin
  return 'http://localhost:5173'
}
const API_URL = getApiBaseUrl()
const PUBLIC_APP_URL = getPublicAppUrl()
const ROLES = ['President', 'Vice President', 'Treasurer', 'Chapter Head', 'Chief of Staff', 'Secretary General', 'Director General', 'Marketing & PRO', 'Design & IT', 'Finance', 'Logistics', 'Delegate Affairs', 'Hospitality', 'Crisis' ]
const delegateFields = [['name', 'Full name'], ['email', 'Email'], ['phone', 'Phone'], ['school', 'School'], ['committee', 'Committee'], ['country', 'Country']]
const volunteerFields = [['name', 'Full name'], ['email', 'Email'], ['phone', 'Phone'], ['school', 'School'], ['role', 'Role'], ['photo', 'Photo'], ['password', 'OC login password']]
const blankForm = (type) => Object.fromEntries((type === 'delegate' ? delegateFields : volunteerFields).map(([key]) => [key, '']))

async function api(path, options = {}) {
  const isRegistrationRequest = /^\/registration(\/|$)/.test(path)
    || /^\/payment\/(initiate|verify|upload-proof|status)(\/|$)/.test(path)
  const token = isRegistrationRequest
    ? (localStorage.getItem('qrmun_registration_token') || '')
    : (localStorage.getItem('qrmun_token') || '')
  const headers = {
    ...(options.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
    ...(localStorage.getItem('qrmun_conference_id') ? { 'x-conference-id': localStorage.getItem('qrmun_conference_id') } : {}),
    ...(options.headers || {}),
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const requestPath = `/${String(path).replace(/^\/+/, '')}`
  const response = await fetch(`${API_URL}${requestPath}`, { ...options, headers })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) throw new Error(data.message || 'Something went wrong')
  return data
}

function usePublicConference(conferenceId = '') {
  const [conference, setConference] = useState(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    api(conferenceId ? `/conferences/public/${conferenceId}` : '/conferences/active')
      .then((result) => { if (active) setConference(result) })
      .catch((loadError) => { if (active) setError(loadError.message) })
    return () => { active = false }
  }, [conferenceId])
  return { conference, error }
}
function Crest({ logo }) { return <img className="crest" src={logo || '/mun-logo.png'} alt="Conference logo" /> }
function acceptsRegistration(conference) {
  if (!conference || !['upcoming', 'active'].includes(conference.status) || !conference.registrationOpen) return false
  const deadline = conference.registrationDeadline?.slice(0, 10)
  return !deadline || new Date().toISOString().slice(0, 10) <= deadline
}
function Signature() { return <span className="signature-mark" aria-label="Made by Sagal">Sagal</span> }
function Button({ children, quiet = false, ...props }) { return <button className={`button ${quiet ? 'button-quiet' : 'button-primary'}`} {...props}>{children}</button> }
function PageFrame({ children }) { const path = typeof window === 'undefined' ? '' : window.location.pathname; const viewClass = path.includes('purchase') ? 'purchase-view' : path.includes('orientation') ? 'orientation-view' : ''; return <motion.div className={`page-content ${viewClass}`} initial={{ opacity: 0, y: 18, scale: .985 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: 'spring', stiffness: 105, damping: 18, mass: .7 }} layout>{children}</motion.div> }
function ErrorMessage({ message }) { return message ? <p className="message error">{message}</p> : null }
function Loading() { return <div className="loading-state"><span />Loading registry...</div> }
function PhoneField({ value, onChange }) {
  const digits = String(value || '').replace(/^\+977/, '').replace(/\D/g, '').slice(0, 10)
  return <div className="phone-input"><span>+977</span><input required inputMode="numeric" pattern="[0-9]{10}" minLength={10} maxLength={10} value={digits} onChange={(event) => onChange(`+977${event.target.value.replace(/\D/g, '').slice(0, 10)}`)} placeholder="98XXXXXXXX" /></div>
}
function MemberPhoto({ row, large = false }) { const className = large ? 'person-photo detail-photo' : 'person-photo'; return row.photo ? <img className={className} src={row.photo} alt={`${row.name} profile`} /> : <span className={`${large ? 'detail-photo' : 'person-avatar'} person-placeholder`}>{row.name.split(' ').map((p) => p[0]).join('')}</span> }
function compressPhoto(file) { return new Promise((resolve, reject) => { const image = new window.Image(); const source = URL.createObjectURL(file); image.onload = () => { const scale = Math.min(1, 800 / Math.max(image.naturalWidth, image.naturalHeight)); const canvas = document.createElement('canvas'); canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale)); const context = canvas.getContext('2d'); if (!context) { URL.revokeObjectURL(source); reject(new Error('Unable to process that image.')); return } context.drawImage(image, 0, 0, canvas.width, canvas.height); URL.revokeObjectURL(source); canvas.toBlob((blob) => blob ? resolve(new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' })) : reject(new Error('Unable to process that image.')), 'image/jpeg', .82) }; image.onerror = () => { URL.revokeObjectURL(source); reject(new Error('Unable to read that image.')) }; image.src = source }) }

function Sidebar({ open, onClose, onLogout }) {
  const navItems = [{ label: 'Dashboard', to: '/', icon: LayoutDashboard }, { label: 'Conferences', to: '/conferences', icon: CalendarDays }, { label: 'Payment review', to: '/payment-review', icon: Check }, { label: 'Delegates', to: '/delegates', icon: Users }, { label: 'OC', to: '/volunteers', icon: ClipboardList }, { label: 'Orientation', to: '/orientation-reports', icon: ClipboardCheck }, { label: 'Purchases', to: '/purchase-reports', icon: ReceiptIcon }, { label: 'OC Dashboard', to: '/oc-workspace', icon: CalendarDays }, { label: 'Import data', to: '/import', icon: FileUp }]
  return <><button className={`mobile-scrim ${open ? 'show' : ''}`} aria-label="Close menu" onClick={onClose} /><aside className={`sidebar ${open ? 'sidebar-open' : ''}`}><div className="sidebar-brand"><Crest /><div><strong>QRMUN</strong><small>Conference workspace</small></div><button className="mobile-close" onClick={onClose} aria-label="Close menu"><X size={18} /></button></div><p className="nav-label">Workspace</p><nav className="main-nav">{navItems.map(({ label, to, icon: Icon }) => <NavLink end={to === '/'} key={to} to={to} onClick={onClose} className={({ isActive }) => isActive ? 'nav-item active' : 'nav-item'}><Icon size={17} strokeWidth={1.7} /><span>{label}</span></NavLink>)}</nav><div className="sidebar-bottom"><button className="nav-item" onClick={onLogout}><LogOut size={17} strokeWidth={1.7} /><span>Log out</span></button><div className="user-chip"><span className="avatar">AD</span><span><strong>Admin account</strong><small>Operations</small></span></div></div></aside></>
}
function ReceiptIcon(props) { return <Image {...props} /> }

function ConferenceSwitcher() {
  const [conferences, setConferences] = useState([])
  const [selectedId, setSelectedId] = useState(localStorage.getItem('qrmun_conference_id') || '')
  const [error, setError] = useState('')
  useEffect(() => {
    Promise.all([api('/conferences'), api('/conferences/active')]).then(([items, active]) => {
      setConferences(items)
      const current = localStorage.getItem('qrmun_conference_id') || active._id
      localStorage.setItem('qrmun_conference_id', current)
      setSelectedId(current)
    }).catch((loadError) => setError(loadError.message))
  }, [])
  const switchConference = (event) => {
    localStorage.setItem('qrmun_conference_id', event.target.value)
    window.location.reload()
  }
  return <label className="conference-switcher"><span className="sr-only">Selected conference</span><select aria-label="Selected conference" value={selectedId} onChange={switchConference}><option value="" disabled>Choose conference</option>{conferences.map((item) => <option key={item._id} value={item._id}>{item.shortName} {item.year} · Ed. {item.edition}</option>)}</select>{error && <span className="message error">{error}</span>}</label>
}

function Header({ onMenu }) { const location = useLocation(); const title = location.pathname === '/' ? 'Dashboard' : location.pathname.includes('conferences') ? 'Conference management' : location.pathname.includes('payment-review') ? 'Payment review' : location.pathname.includes('volunteers') ? 'OC' : location.pathname.includes('orientation') ? 'Orientation' : location.pathname.includes('purchase') ? 'Purchases' : location.pathname.includes('oc-workspace') ? 'OC Dashboard' : location.pathname.includes('import') ? 'Import data' : 'Delegates'; return <header className="content-header"><button className="menu-trigger" onClick={onMenu} aria-label="Open menu"><Menu size={21} /></button><div className="breadcrumbs"><span>Conference operations</span><ChevronRight size={14} /><strong>{title}</strong></div><div className="header-actions"><ConferenceSwitcher /><span className="status-online">● Database live</span><div className="header-profile"><span className="avatar">AD</span><span>Admin</span></div></div></header> }
function SectionHeading({ eyebrow, title, description, action }) { return <div className="section-heading"><div><p className="eyebrow">{eyebrow}</p><h1>{title}</h1>{description && <p className="heading-description">{description}</p>}</div>{action}</div> }
function EmptyState({ text }) { return <div className="empty-state"><Users size={25} /><p>{text}</p></div> }

function Dashboard() {
  const [stats, setStats] = useState(null); const [error, setError] = useState('')
  useEffect(() => { api('/dashboard/stats').then(setStats).catch((e) => setError(e.message)) }, [])
  return <PageFrame><SectionHeading eyebrow="Conference operations" title="Good morning." description="Here is the pulse of your conference." /><ErrorMessage message={error} />{!stats && !error ? <Loading /> : <><div className="stat-grid"><Stat label="Total delegates" value={stats?.totalDelegates ?? '—'} note="Registered participants" icon={Users} accent /><Stat label="OC & volunteers" value={stats?.totalVolunteers ?? '—'} note="Conference team" icon={CircleUserRound} /><Stat label="Schools" value={stats?.schools ?? '—'} note="Represented institutions" icon={BookOpen} /><Stat label="Committees" value={stats?.committees ?? '—'} note="Active rooms" icon={BarChart3} /><Stat label="Confirmed" value={stats?.confirmedRegistrations ?? '—'} note="Verified registrations" icon={Check} /><Stat label="Pending" value={stats?.pendingRegistrations ?? '—'} note="Awaiting completion" icon={CalendarDays} /><Stat label="Verified payments" value={stats?.verifiedPayments ?? '—'} note="Successful payments" icon={Check} /><Stat label="Pending payments" value={stats?.pendingPayments ?? '—'} note="Awaiting review" icon={ClipboardCheck} /></div><div className="dashboard-grid"><section className="surface activity-surface"><SurfaceHeading eyebrow="Latest activity" title="Recent registrations" /><div className="activity-list">{stats?.activity?.length ? stats.activity.map((item) => <div className="activity-item" key={`${item.type}-${item.id}`}><span className="activity-mark">{item.type === 'delegate' ? 'D' : 'V'}</span><div><strong>{item.label}</strong><small>{item.id} · {new Date(item.createdAt).toLocaleDateString()}</small></div></div>) : <EmptyState text="No registration data yet." />}</div></section></div></>}</PageFrame>
}
function PaymentReviewPage() {
  const [payments, setPayments] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState('');
  const [proofPreview, setProofPreview] = useState('');

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setPayments(await api('/payment/admin/submissions'));
    } catch (loadError) {
      setError(loadError.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(loadPayments, 0);
    return () => window.clearTimeout(timer);
  }, [loadPayments]);

  const review = async (payment, action) => {
    const registration = payment.registrationId;
    setSavingId(payment._id);
    setError('');
    try {
      await api(`/payment/${action}/${registration._id}`, { method: 'PATCH' });
      setPayments((current) => current.filter((item) => item._id !== payment._id));
    } catch (reviewError) {
      setError(reviewError.message);
    } finally {
      setSavingId('');
    }
  };

  const openProof = async (registration) => {
    setError('');
    if (registration.paymentProof) {
      setProofPreview(registration.paymentProof);
      return;
    }
    try {
      const response = await fetch(`${API_URL}/payment/admin/proof/${registration._id}`, {
        headers: {
          Authorization: `Bearer ${localStorage.getItem('qrmun_token') || ''}`,
          ...(localStorage.getItem('qrmun_conference_id') ? { 'x-conference-id': localStorage.getItem('qrmun_conference_id') } : {}),
        },
      });
      if (!response.ok) {
        const result = await response.json().catch(() => ({}));
        throw new Error(result.message || 'Unable to load payment proof');
      }
      setProofPreview(URL.createObjectURL(await response.blob()));
    } catch (proofError) {
      setError(proofError.message);
    }
  };

  const closeProof = () => {
    if (proofPreview.startsWith('blob:')) URL.revokeObjectURL(proofPreview);
    setProofPreview('');
  };

  return <PageFrame>
    <SectionHeading eyebrow="Admin only" title="Payment review" description="Review submitted eSewa references and payment proof. Contact delegates by phone or email if needed." action={<Button quiet onClick={loadPayments}>Refresh</Button>} />
    <ErrorMessage message={error} />
    {loading ? <Loading /> : payments.length === 0 ? <EmptyState text="No payment proofs are waiting for review." /> : <div className="payment-review-list">
      {payments.map((payment) => {
        const registration = payment.registrationId;
        return <section className="surface payment-review-card" key={payment._id}>
          <div className="payment-review-heading"><div><p className="eyebrow">Awaiting verification</p><h2>{registration.name}</h2></div><span className="status-pill status-pending">Pending</span></div>
          <div className="payment-review-details">
            <p><strong>School</strong>{registration.school}</p>
            <p><strong>Email</strong><a href={`mailto:${registration.email}`}>{registration.email}</a></p>
            <p><strong>Phone</strong><a href={`tel:${registration.phone}`}>{registration.phone}</a></p>
            <p><strong>Age / Grade</strong>{registration.age} / {registration.grade}</p>
            <p><strong>Transaction reference</strong>{payment.transactionId}</p>
            <p><strong>Amount</strong>Rs. {Number(payment.amount).toLocaleString()}</p>
            <p><strong>Submitted</strong>{new Date(payment.createdAt).toLocaleString()}</p>
          </div>
          <Button quiet type="button" onClick={() => openProof(registration)}>View payment proof</Button>
          <div className="modal-actions">
            <Button quiet type="button" disabled={savingId === payment._id} onClick={() => review(payment, 'reject')}>Reject proof</Button>
            <Button type="button" disabled={savingId === payment._id} onClick={() => review(payment, 'confirm')}>{savingId === payment._id ? 'Saving...' : 'Verify payment'}</Button>
          </div>
        </section>;
      })}
    </div>}
    {proofPreview && <Modal onClose={closeProof}><img className="receipt-preview" src={proofPreview} alt="Delegate payment proof" /></Modal>}
  </PageFrame>;
}
function Stat({ label, value, note, icon: Icon, accent }) { return <div className={`stat-card ${accent ? 'accent' : ''}`}><div className="stat-top"><span>{label}</span><Icon size={18} /></div><strong>{value}</strong><small>{note}</small></div> }
function SurfaceHeading({ eyebrow, title }) { return <div className="surface-heading"><div><p className="eyebrow">{eyebrow}</p><h2>{title}</h2></div></div> }

function MemberPage({ type, notify }) {
  const isDelegate = type === 'delegate'; const endpoint = isDelegate ? '/delegates' : '/volunteers'; const [rows, setRows] = useState([]); const [loading, setLoading] = useState(true); const [error, setError] = useState(''); const [query, setQuery] = useState({ search: '', committee: '', country: '', school: '', role: '' }); const [modal, setModal] = useState(null); const [detail, setDetail] = useState(null); const [qr, setQr] = useState(null)
  const load = useCallback((signal) => {
    setLoading(true);
    setError('');
    const params = new URLSearchParams(Object.entries(query).filter(([, value]) => value));
    api(`${endpoint}?${params}`, { signal }).then(setRows).catch((e) => { if (e.name !== 'AbortError') setError(e.message) }).finally(() => { if (!signal?.aborted) setLoading(false) });
  }, [endpoint, query]);
  useEffect(() => { const controller = new AbortController(); const timer = window.setTimeout(() => load(controller.signal), 0); return () => { window.clearTimeout(timer); controller.abort() } }, [load])
  const remove = async (row) => { if (!window.confirm(`Delete ${row.name}? This cannot be undone.`)) return; try { await api(`${endpoint}/${isDelegate ? row.delegateId : row.volunteerId}`, { method: 'DELETE' }); notify('Record deleted'); load() } catch (e) { setError(e.message) } }
  const save = async (form) => { try { const path = modal.record ? `${endpoint}/${isDelegate ? modal.record.delegateId : modal.record.volunteerId}` : endpoint; const body = form.photo instanceof File ? new FormData() : JSON.stringify(form); if (body instanceof FormData) { Object.entries(form).forEach(([key, value]) => { if (value !== '') body.append(key, value) }) } await api(path, { method: modal.record ? 'PUT' : 'POST', body }); setModal(null); notify(modal.record ? 'Record updated' : 'Record added'); load() } catch (e) { setError(e.message) } }
  const options = isDelegate ? [['committee', 'All committees'], ['country', 'All countries'], ['school', 'All schools']] : [['role', 'All roles']]
    return <PageFrame><SectionHeading eyebrow={isDelegate ? 'Participant registry' : 'Conference team'} title={isDelegate ? 'Delegates' : 'OC'} description={isDelegate ? 'Every voice in the room, accounted for.' : 'The people making the room come alive.'} action={<Button onClick={() => setModal({ type, record: null })}><Plus size={17} />Add {isDelegate ? 'delegate' : 'member'}</Button>} /><ErrorMessage message={error} /><div className="table-toolbar"><div className="table-search"><Search size={17} /><input value={query.search} onChange={(e) => setQuery({ ...query, search: e.target.value })} placeholder="Search by name, school or ID" /></div>{options.map(([key, label]) => <select key={key} value={query[key]} onChange={(e) => setQuery({ ...query, [key]: e.target.value })}><option value="">{label}</option>{(key === 'role' ? ROLES : [...new Set(rows.map((row) => row[key]))]).map((value) => <option key={value} value={value}>{value}</option>)}</select>)}</div><section className="table-surface"><div className="table-meta"><span>Showing <strong>{rows.length}</strong> records</span><span className="table-note">Live database</span></div>{loading ? <Loading /> : rows.length === 0 ? <EmptyState text={Object.values(query).some(Boolean) ? `No ${isDelegate ? 'delegates' : 'OC members'} found for your search.` : isDelegate ? 'No delegates registered yet.' : 'No OC members added yet.'} /> : <div className="table-wrap"><table><thead><tr><th>{isDelegate ? 'Delegate' : 'Member'}</th>{isDelegate ? <><th>Country</th><th>Committee</th><th>School</th></> : <><th>Roles</th><th>School</th></>}<th /><th /></tr></thead><tbody>{rows.map((row) => <tr key={row._id}><td><div className="person-cell"><MemberPhoto row={row} /><div><strong>{row.name}</strong><small>{row.delegateId || row.volunteerId}</small></div></div></td>{isDelegate ? <><td>{row.country}</td><td><span className="committee-tag">{row.committee}</span></td><td>{row.school}</td></> : <><td><span className="committee-tag">{row.role}</span></td><td>{row.school}</td></>}<td /> <td><div className="row-actions"><button className="row-action" title="View details" onClick={() => setDetail(row)}><ArrowUpRight size={16} /></button><button className="row-action" title="Edit" onClick={() => setModal({ type, record: row })}><Pencil size={15} /></button>{isDelegate && <button className="row-action" title="View QR" onClick={() => setQr(row)}><span className="qr-mini">QR</span></button>}<button className="row-action danger" title="Delete" onClick={() => remove(row)}><Trash2 size={15} /></button></div></td></tr>)}</tbody></table></div>}</section>{modal && <MemberModal type={type} record={modal.record} onClose={() => setModal(null)} onSave={save} />}{detail && <DetailModal record={detail} type={type} onClose={() => setDetail(null)} onQr={() => setQr(detail)} />}{qr && <QrModal record={qr} onClose={() => setQr(null)} />}</PageFrame>
}
function MemberModal({ type, record, onClose, onSave }) { const isDelegate = type === 'delegate'; const fields = isDelegate ? delegateFields : volunteerFields; const [form, setForm] = useState(record ? Object.fromEntries(fields.map(([key]) => [key, key === 'password' ? '' : record[key] || ''])) : blankForm(type)); const [error, setError] = useState(''); const submit = (e) => { e.preventDefault(); if (Object.entries(form).some(([key, value]) => key !== 'photo' && key !== 'password' && !value.trim())) return setError('Please complete every field.'); if (!/^\+977\d{10}$/.test(form.phone)) return setError('Phone number must contain exactly 10 digits after +977.'); onSave(Object.fromEntries(Object.entries(form).filter(([, value]) => value !== ''))) }; const update = (key, value) => setForm({ ...form, [key]: value }); const updatePhoto = async (file) => { if (!file) return; try { update('photo', await compressPhoto(file)); setError('') } catch (photoError) { setError(photoError.message) } }; return <Modal onClose={onClose}><p className="eyebrow">Registry record</p><h2>{record ? 'Edit' : 'Add'} {isDelegate ? 'delegate' : 'OC'}</h2><form onSubmit={submit} className="member-form">{fields.map(([key, label]) => <label key={key}>{label}{key === 'photo' ? <input type="file" accept="image/*" onChange={async (e) => { await updatePhoto(e.target.files[0]); e.target.value = '' }} /> : key === 'phone' ? <PhoneField value={form[key]} onChange={(value) => update(key, value)} /> : !isDelegate && key === 'role' ? <select required value={form[key]} onChange={(e) => update(key, e.target.value)}><option value="">Choose role</option>{ROLES.map((value) => <option key={value}>{value}</option>)}</select> : <input required={key !== 'password'} value={form[key]} onChange={(e) => update(key, e.target.value)} type={key === 'email' ? 'email' : key === 'password' ? 'password' : 'text'} />}</label>)}<ErrorMessage message={error} /><div className="modal-actions"><Button quiet type="button" onClick={onClose}>Cancel</Button><Button type="submit">Save member</Button></div></form></Modal> }
function Modal({ children, onClose, className = '' }) { return <AnimatePresence><motion.div className="modal-backdrop" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: .22 }} onClick={onClose}><motion.div className={`modal ${className}`} initial={{ opacity: 0, y: 30, scale: .94 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: .98 }} transition={{ type: 'spring', stiffness: 250, damping: 22 }} onClick={(e) => e.stopPropagation()}><div className="modal-head"><div>{children}</div><button className="icon-button" onClick={onClose} aria-label="Close"><X size={18} /></button></div></motion.div></motion.div></AnimatePresence> }
function DetailModal({ record, type, onClose, onQr }) { const isDelegate = type === 'delegate'; return <Modal onClose={onClose}><MemberPhoto row={record} large /><p className="eyebrow">Verified record</p><h2>{record.name}</h2><p className="detail-id">{record.delegateId || record.volunteerId}</p><div className="detail-grid">{Object.entries(record).filter(([key]) => ['name', 'photo', '_id', '__v', 'createdAt', 'updatedAt'].indexOf(key) === -1).map(([key, value]) => <div key={key}><small>{key}</small><strong>{value}</strong></div>)}</div>{isDelegate && <Button onClick={onQr}>View QR</Button>}</Modal> }
function QrModal({ record, onClose }) { const [src, setSrc] = useState(''); const delegateId = String(record.delegateId || '').trim(); const url = `${PUBLIC_APP_URL}/delegate/${encodeURIComponent(record.conferenceId)}/${encodeURIComponent(delegateId)}`; useEffect(() => { QRCode.toDataURL(url, { margin: 2, width: 280, color: { dark: '#25231f', light: '#fbfaf6' } }).then(setSrc) }, [url]); return <Modal onClose={onClose}><p className="eyebrow">Delegate verification</p><h2>{record.name}</h2><p className="detail-id">Scan to verify · {delegateId}</p>{src && <img className="qr-image" src={src} alt={`QR code for ${record.name}`} />}<a className="button button-primary qr-download" href={src} download={`${delegateId}.png`}><Download size={16} />Download QR</a></Modal> }

function ImportPage({ notify }) { const [type, setType] = useState('delegates'); const [file, setFile] = useState(null); const [preview, setPreview] = useState(null); const [error, setError] = useState(''); const [loading, setLoading] = useState(false); const previewFile = async () => { if (!file) return; setLoading(true); try { const form = new FormData(); form.append('type', type); form.append('file', file); setPreview(await api('/import/preview', { method: 'POST', body: form })) } catch (e) { setError(e.message) } finally { setLoading(false) } }; const confirm = async () => { setLoading(true); try { await api('/import/confirm', { method: 'POST', body: JSON.stringify({ type, rows: preview.rows.filter((row) => row.valid).map((row) => row.data) }) }); notify('Import completed'); setPreview(null); setFile(null) } catch (e) { setError(e.message) } finally { setLoading(false) } }; return <PageFrame><SectionHeading eyebrow="Data operations" title="Import data" description="Bring your registry in carefully, with a preview before anything is saved." /><ErrorMessage message={error} /><section className="surface import-surface"><div className="import-controls"><label>Record type<select value={type} onChange={(e) => { setType(e.target.value); setPreview(null) }}><option value="delegates">Delegates</option><option value="volunteers">OC / Volunteers</option></select></label><label className="file-input">CSV file<input type="file" accept=".csv,text/csv" onChange={(e) => setFile(e.target.files[0])} /></label><Button onClick={previewFile} disabled={!file || loading}>{loading ? 'Checking...' : 'Preview file'}</Button></div><p className="import-help">Required columns: {type === 'delegates' ? 'name, email, phone, school, committee, country' : 'name, email, phone, school, department, position'}</p>{preview && <div className="preview"><div className="table-meta"><span><strong>{preview.valid}</strong> valid · <strong>{preview.invalid}</strong> invalid</span><span>{preview.total} rows found</span></div><div className="preview-rows">{preview.rows.map((row) => <div className={row.valid ? 'preview-row' : 'preview-row invalid'} key={row.row}><span>Row {row.row}</span><span>{row.data.name || 'Unnamed record'}</span><span>{row.valid ? 'Ready' : row.errors.join(', ')}</span></div>)}</div>{preview.valid > 0 && <Button onClick={confirm} disabled={loading}>Confirm import of {preview.valid} rows</Button>}</div>}</section></PageFrame> }

function RegistrationPage() {
  const { conference, error: conferenceError } = usePublicConference()
  const [form, setForm] = useState({ name: '', email: '', phone: '', school: '', age: '', grade: '' });
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const submit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (!/^\+977\d{10}$/.test(form.phone)) throw new Error('Enter a valid 10-digit Nepal phone number');
      if (!Number.isInteger(Number(form.age)) || Number(form.age) < 8 || Number(form.age) > 100) throw new Error('Enter a valid age');
      if (!acceptsRegistration(conference)) throw new Error('Registration is closed for this conference');
      const result = await api('/registration', { method: 'POST', body: JSON.stringify({ ...form, age: Number(form.age), conferenceId: conference._id }) });
      localStorage.setItem('qrmun_registration_token', result.accessToken);
      navigate(`/payment/${result.registration._id}`);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  if (!conference && !conferenceError) return <Loading />
  return <main className="login-page"><div className="login-card"><div className="login-brand"><Crest logo={conference?.logo} /><strong>{conference?.name || 'Conference registration'}</strong></div><p className="eyebrow">Registration</p><h1>{acceptsRegistration(conference) ? 'Join the conference.' : 'Registration is closed.'}</h1>{acceptsRegistration(conference) ? <><p>{conference.description}</p><p><strong>Fee:</strong> Rs. {Number(conference.registrationFee).toLocaleString()}{conference.registrationDeadline && <> · <strong>Deadline:</strong> {new Date(conference.registrationDeadline).toLocaleDateString()}</>}</p><form onSubmit={submit}><label>Full Name<input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} type="text" /></label><label>Email<input required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} type="email" /></label><label>Phone<PhoneField value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} /></label><label>School<input required value={form.school} onChange={(e) => setForm({ ...form, school: e.target.value })} type="text" /></label><div className="form-row"><label>Age<input required value={form.age} onChange={(e) => setForm({ ...form, age: e.target.value })} type="number" /></label><label>Grade<input required value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })} type="text" /></label></div><ErrorMessage message={error || conferenceError} /><Button type="submit" disabled={loading}>{loading ? 'Registering...' : 'Continue to Payment'}</Button></form></> : <><p>{conferenceError || 'Please contact the conference team for information about the next registration period.'}</p><a className="button button-quiet" href="/">Back to conference</a></>}</div><Signature /></main> }

function PaymentPage() {
  const id = window.location.pathname.split('/').filter(Boolean).at(-1);
  const [registration, setRegistration] = useState(null);
  const [proof, setProof] = useState(null);
  const [transactionId, setTransactionId] = useState('');
  const [error, setError] = useState('');
  const { conference } = usePublicConference(registration?.conferenceId || '');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    api(`/registration/${id}`).then(setRegistration).catch((e) => setError(e.message));
  }, [id]);

  const handlePayment = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      if (!transactionId.trim()) throw new Error('Enter the transaction reference shown on your payment receipt.');
      if (!proof) throw new Error('Please upload a screenshot or photo of your payment proof.');
      if (proof.size > 5 * 1024 * 1024) throw new Error('Payment proof must be smaller than 5 MB.');
      const body = new FormData();
      body.append('registrationId', id);
      body.append('transactionId', transactionId.trim());
      body.append('proof', proof);
      await api('/payment/upload-proof', { method: 'POST', body });
      navigate(`/payment-success?registrationId=${encodeURIComponent(id)}`);
    } catch (paymentError) {
      setError(paymentError.message);
    } finally {
      setLoading(false);
    }
  };

  if (!registration && !error) return <Loading />;
  if (!registration) return <main className="login-page"><div className="login-card"><p className="eyebrow">Registration</p><h1>We could not load your registration.</h1><ErrorMessage message={error} /><a className="button button-primary" href="/register">Return to registration</a></div><Signature /></main>;

  return <main className="login-page"><div className="login-card payment-receipt">
    <div className="login-brand"><Crest logo={conference?.logo} /><strong>{conference?.name || 'Conference'}</strong></div>
    <p className="eyebrow">Registration payment</p>
    <h1>Pay by eSewa QR</h1>
    <p>Scan the QR code with eSewa, complete the payment, then send us your transaction reference and proof.</p>
    <div className="payment-amount">Amount Due: <strong>Rs. {Number(registration.registrationFee ?? conference?.registrationFee ?? 0).toLocaleString()}</strong></div>
    <div className="payment-qr"><img src={conference?.paymentQrImage || '/esewa-payment-qr.png'} alt="Conference payment QR code" /></div>
    <div className="registration-summary">
      <h2>Your registration details</h2>
      <p><strong>Name:</strong> {registration.name}</p>
      <p><strong>School:</strong> {registration.school}</p>
      <p><strong>Email:</strong> {registration.email}</p>
      <p><strong>Phone:</strong> {registration.phone}</p>
      <p><strong>Age / Grade:</strong> {registration.age} / {registration.grade}</p>
    </div>
    <form onSubmit={handlePayment} className="payment-form">
      <label>eSewa transaction reference<input required maxLength={100} value={transactionId} onChange={(event) => setTransactionId(event.target.value)} placeholder="Enter the transaction code from eSewa" /></label>
      <label>Payment proof screenshot<input required type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" onChange={(event) => setProof(event.target.files?.[0] || null)} /></label>
      <small>JPG, PNG, WebP, or HEIC image up to 5 MB.</small>
      <ErrorMessage message={error} />
      <Button type="submit" disabled={loading}>{loading ? 'Submitting...' : 'Submit payment proof'}</Button>
    </form>
  </div><Signature /></main>
}

function PaymentSuccess() {
  const params = new URLSearchParams(window.location.search);
  const registrationId = params.get('registrationId');
  const transactionUuid = params.get('transactionUuid');
  const [status, setStatus] = useState('loading');
  const [delegateId, setDelegateId] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const load = async () => {
      try {
        if (transactionUuid) {
          await api('/payment/verify', { method: 'POST', body: JSON.stringify({ registrationId, transactionUuid }) });
        }
        const result = await api(`/payment/status/${encodeURIComponent(registrationId)}`);
        setStatus(result.status);
        setDelegateId(result.delegateId);
      } catch (loadError) {
        setError(loadError.message);
        setStatus('error');
      }
    };
    if (registrationId) load();
  }, [registrationId, transactionUuid]);

  if (!registrationId) return <main className="login-page"><div className="login-card"><p className="eyebrow">Confirmation</p><h1>Invalid payment link</h1><p>The payment reference is missing.</p></div><Signature /></main>;

  return <main className="login-page"><div className="login-card"><div className="login-brand"><Crest /><strong>QRMUN</strong></div><p className="eyebrow">Confirmation</p>{status === 'loading' ? <><h1>Checking payment...</h1><Loading /></> : <><h1>{status === 'verified' ? 'Payment Successful!' : status === 'paid' ? 'Payment Submitted' : status === 'pending' ? 'Payment Pending' : status === 'rejected' ? 'Payment Rejected' : status === 'failed' ? 'Payment Failed' : 'Unable to Confirm'}</h1>{error ? <ErrorMessage message={error} /> : <p>{status === 'verified' ? 'Welcome to the conference. Your registration is now official.' : status === 'paid' ? 'Thanks for submitting your payment proof 😊 Our team will verify it and contact you by phone or email.' : status === 'pending' ? 'Please wait while we confirm this transaction.' : status === 'rejected' ? 'The submitted proof was rejected. Contact the conference team.' : 'Payment could not be verified. Contact the conference team.'}</p>}{delegateId && <div className="delegate-id-box">Delegate ID: <strong>{delegateId}</strong></div>}</>}<Button onClick={() => window.location.href = '/'}>Back to Home</Button></div><Signature /></main>
}

const pastConferencePhotos = [
  { src: '/past-conferences/past-mun-speech.png', alt: 'Two students speaking at the MUN podium' },
  { src: '/past-conferences/past-mun-audience.png', alt: 'Students attending a Model United Nations session' },
  { src: '/past-conferences/past-mun-debate.png', alt: 'Delegates researching and debating in committee' },
]

function PublicLanding() {
  const { conference, error } = usePublicConference()
  if (!conference && !error) return <Loading />
  if (!conference) return <main className="public-site"><section className="public-section"><p className="public-eyebrow">Conference unavailable</p><h1>Conference information is not available.</h1><p>{error}</p></section></main>
  const registrationIsOpen = acceptsRegistration(conference)
  const dateText = conference.startDate
    ? `${new Date(conference.startDate).toLocaleDateString()}${conference.endDate ? ` – ${new Date(conference.endDate).toLocaleDateString()}` : ''}`
    : 'Dates to be announced'
  const theme = {
    '--conference-primary': conference.theme?.primary || '#25231f',
    '--conference-accent': conference.theme?.accent || '#aa533e',
    '--conference-background': conference.theme?.background || '#f7f4ed',
    '--conference-text': conference.theme?.text || '#282521',
  }
  const pastPhotos = pastConferencePhotos

  return <main className="public-site" style={theme}>
    <header className="public-nav">
      <a className="public-brand" href="/" aria-label={`${conference.name} home`}><Crest logo={conference.logo} />{conference.name}</a>
      <nav aria-label="Main navigation">
        <a href="#committees">Committees</a><a href="#history">MUN history</a><a href="#past">Past conferences</a><a href="#details">Details</a>
      </nav>
      <a className="public-login" href="/login">Team login</a>
    </header>
    <section className="public-hero" style={conference.coverImage ? { backgroundImage: `linear-gradient(rgba(238,232,222,.9), rgba(238,232,222,.9)), url("${conference.coverImage}")`, backgroundSize: 'cover', backgroundPosition: 'center' } : undefined}>
      <div className="hero-copy">
        <p className="public-eyebrow">Student conference · {conference.year}</p>
        <h1>{conference.name}</h1>
        <p className="hero-tagline">{conference.tagline || conference.description}</p>
        <div className="hero-details"><span><strong>Date</strong>{dateText}</span><span><strong>Venue</strong>{conference.venue || 'To be announced'}</span></div>
        <div className="hero-actions">
          {registrationIsOpen ? <a className="button button-primary" href="/register">Register as a delegate</a> : <span className="registration-closed">Registration is currently closed</span>}
          <a className="hero-text-link" href="#committees">See the committees</a>
        </div>
      </div>
      <div className="hero-note">
        <span>{conference.shortName} / {conference.year} · Edition {conference.edition}</span>
        <p>{conference.description || 'Represent a country. Make your case. Work toward a resolution.'}</p>
        <a href="#about">What happens at MUN? <ArrowUpRight size={15} /></a>
      </div>
    </section>
    <section className="public-section split-section" id="about"><div><p className="public-eyebrow">The format</p><h2>So, what do you do at MUN?</h2><p>You take on the role of a country’s delegate. In committee, you discuss an issue, respond to other countries, and try to agree on a resolution.</p><p>No experience? That’s okay. Start by reading your committee’s topic and preparing your country’s position.</p></div></section>
    <section className="public-section history-section" id="history"><p className="public-eyebrow">A little background</p><h2>How MUN began</h2><p className="history-copy">In the 1920s, students held simulations of the League of Nations. After the United Nations was founded in 1945, students began modelling the UN instead. Those student debates grew into the Model United Nations conferences held around the world today.</p></section>
    <section className="public-section committee-section" id="committees"><div className="section-intro"><div><p className="public-eyebrow">The rooms</p><h2>Choose your committee.</h2></div><p>Each committee has a different role in the conference.</p></div><div className="committee-grid">{conference.committees.map((committee) => <article className="committee-card" key={committee.name}><h3>{committee.name}</h3><p>{committee.description}</p></article>)}</div></section>
    {conference.announcements?.length > 0 && <section className="public-section"><p className="public-eyebrow">Updates</p><h2>Announcements</h2>{conference.announcements.map((announcement) => <article className="activity-item" key={announcement._id || announcement.title}><strong>{announcement.title}</strong><p>{announcement.body}</p></article>)}</section>}
    <section className="public-section past-section" id="past"><p className="public-eyebrow">From previous conferences</p><h2>Past MUN moments</h2><p className="past-intro">A few snapshots from earlier conferences.</p><div className="past-gallery">{pastPhotos.map((photo) => <PastPhoto key={photo.src} photo={photo} />)}</div></section>
    <section className="public-section timeline-section" id="details"><p className="public-eyebrow">Before you sign up</p><h2>Conference details</h2><dl className="conference-facts">
      <div><dt>Who can join</dt><dd>{conference.eligibility || 'See registration guidance'}</dd></div><div><dt>Delegate fee</dt><dd>Rs. {Number(conference.registrationFee).toLocaleString()}</dd></div>
      <div><dt>Registration deadline</dt><dd>{conference.registrationDeadline ? new Date(conference.registrationDeadline).toLocaleDateString() : 'To be announced'}</dd></div><div><dt>Dates</dt><dd>{dateText}</dd></div>
    </dl>
    {(conference.contact?.email || conference.contact?.phone || conference.contact?.website) && <p>Contact: {conference.contact.email && <a href={`mailto:${conference.contact.email}`}>{conference.contact.email}</a>}{conference.contact.phone && <> · <a href={`tel:${conference.contact.phone}`}>{conference.contact.phone}</a></>}{conference.contact.website && <> · <a href={conference.contact.website} target="_blank" rel="noreferrer">Website</a></>}</p>}
    {['instagram', 'facebook', 'linkedin', 'website'].filter((key) => conference.socialLinks?.[key]).map((key) => <a key={key} href={conference.socialLinks[key]} target="_blank" rel="noreferrer">{key[0].toUpperCase() + key.slice(1)} </a>)}
    {registrationIsOpen && <a className="button button-primary details-register" href="/register">Register as a delegate</a>}
    </section>
  </main>
}

function PastPhoto({ photo }) {
  const isTemporaryAddress = photo.src.startsWith('blob:')
  const [unavailable, setUnavailable] = useState(isTemporaryAddress)
  return <figure className="past-photo">
    {unavailable
      ? <div className="past-photo-slot"><Image size={25} strokeWidth={1.5} /><span>{isTemporaryAddress ? 'Instagram link only works in its original session' : 'Image could not be loaded'}</span></div>
      : <img className="past-photo-image" src={photo.src} alt={photo.alt} loading="lazy" onError={() => setUnavailable(true)} />}
    <figcaption>Past MUN</figcaption>
  </figure>
}

function Login({ onLogin }) {
  const [kind, setKind] = useState('admin')
  const [conferences, setConferences] = useState([])
  const [conferenceId, setConferenceId] = useState(localStorage.getItem('qrmun_conference_id') || '')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    if (kind !== 'oc') return
    api('/conferences/available').then((items) => {
      setConferences(items)
      if (!items.some((item) => item._id === conferenceId)) setConferenceId(items[0]?._id || '')
    }).catch((loadError) => setError(loadError.message))
  }, [kind, conferenceId])
  const submit = async (event) => {
    event.preventDefault()
    try {
      const result = await api(kind === 'admin' ? '/auth/login' : '/auth/oc-login', { method: 'POST', body: JSON.stringify({ email, password, ...(kind === 'oc' ? { conferenceId } : {}) }) })
      localStorage.setItem('qrmun_token', result.token)
      if (result.user?.conferenceId) localStorage.setItem('qrmun_conference_id', result.user.conferenceId)
      onLogin(result.admin || result.user)
    } catch (loginError) { setError(loginError.message) }
  }
  return <main className="login-page"><div className="login-card"><div className="login-brand"><Crest /><strong>QRMUN</strong></div><p className="eyebrow">{kind === 'admin' ? 'Administration' : 'OC workspace'}</p><h1>Welcome back.</h1><p>Sign in to your conference workspace.</p><div className="login-switch"><button className={kind === 'admin' ? 'active' : ''} onClick={() => setKind('admin')} type="button">Admin</button><button className={kind === 'oc' ? 'active' : ''} onClick={() => setKind('oc')} type="button">OC</button></div><form onSubmit={submit}><label>Email<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></label>{kind === 'oc' && <label>Conference edition<select required value={conferenceId} onChange={(event) => setConferenceId(event.target.value)}><option value="" disabled>Select a conference</option>{conferences.map((item) => <option key={item._id} value={item._id}>{item.name} · Edition {item.edition} ({item.status})</option>)}</select></label>}<label>Password<input type="password" value={password} onChange={(event) => setPassword(event.target.value)} required /><small>OC access is set by an administrator.</small></label><ErrorMessage message={error} /><Button type="submit" disabled={kind === 'oc' && !conferenceId}>Sign in</Button></form></div><Signature /></main>
}

function PublicVerification() { const parts = window.location.pathname.split('/').filter(Boolean); const delegateId = parts.at(-1); const conferenceId = parts.length > 2 ? parts.at(-2) : ''; const [delegate, setDelegate] = useState(null); const [error, setError] = useState(''); useEffect(() => { const path = conferenceId ? `/public/conference/${conferenceId}/delegate/${encodeURIComponent(delegateId)}` : `/public/delegate/${encodeURIComponent(delegateId)}`; api(path).then(setDelegate).catch((e) => setError(e.message)) }, [conferenceId, delegateId]); const isBackendIssue = error && /failed to fetch|network|load|fetch/i.test(error); return <main className="verification-page">{delegate ? <motion.section className="verification-card" initial={{ opacity: 0, scale: .96 }} animate={{ opacity: 1, scale: 1 }}><div className="verified-badge">✓</div><p className="verified-label">Verified delegate</p><h1>✓ VERIFIED</h1><div className="verification-rule" /><h2>{delegate.name}</h2><p className="verification-id">{delegate.delegateId}</p><div className="verification-details"><div><small>School</small><strong>{delegate.school}</strong></div><div><small>Country</small><strong>{delegate.country}</strong></div><div><small>Committee</small><strong>{delegate.committee}</strong></div></div><p className="verification-footer">{delegate.conferenceName} · Official delegate registry</p></motion.section> : error ? <section className="verification-card not-found"><Crest /><p className="verified-label">Public registry</p><h1>{isBackendIssue ? 'Verification service unavailable.' : 'Delegate not found.'}</h1><p>{isBackendIssue ? 'The QR check could not reach the backend. Please confirm the application is running and the API URL is configured correctly.' : <>We could not verify <strong>{delegateId}</strong>. Please check the QR code or delegate ID and try again.</>}</p></section> : <Loading />}<Signature /></main> }

const emptyConferenceForm = {
  name: '', shortName: '', slug: '', year: new Date().getFullYear(), edition: 1, tagline: '', description: '',
  venue: '', registrationFee: 0, registrationDeadline: '', startDate: '', endDate: '', eligibility: '',
  registrationOpen: false, committees: '', announcements: '', contactEmail: '', contactPhone: '', contactWebsite: '',
  instagram: '', facebook: '', linkedin: '', website: '',
  themePrimary: '#25231f', themeAccent: '#b28a52', themeBackground: '#fbfaf6', themeText: '#25231f',
}
const conferenceFormFromRecord = (record) => ({
  ...emptyConferenceForm,
  ...record,
  startDate: record.startDate ? String(record.startDate).slice(0, 10) : '',
  endDate: record.endDate ? String(record.endDate).slice(0, 10) : '',
  registrationDeadline: record.registrationDeadline ? String(record.registrationDeadline).slice(0, 10) : '',
  committees: (record.committees || []).map((item) => `${item.name} | ${item.description || ''}`).join('\n'),
  announcements: (record.announcements || []).map((item) => `${item.title} | ${item.body}`).join('\n'),
  contactEmail: record.contact?.email || '',
  contactPhone: record.contact?.phone || '',
  contactWebsite: record.contact?.website || '',
  instagram: record.socialLinks?.instagram || '',
  facebook: record.socialLinks?.facebook || '',
  linkedin: record.socialLinks?.linkedin || '',
  website: record.socialLinks?.website || '',
  themePrimary: record.theme?.primary || '#25231f',
  themeAccent: record.theme?.accent || '#b28a52',
  themeBackground: record.theme?.background || '#fbfaf6',
  themeText: record.theme?.text || '#25231f',
})

function ConferenceManagementPage({ notify }) {
  const [conferences, setConferences] = useState([])
  const [record, setRecord] = useState(null)
  const [form, setForm] = useState(emptyConferenceForm)
  const [logo, setLogo] = useState(null)
  const [coverImage, setCoverImage] = useState(null)
  const [paymentQrImage, setPaymentQrImage] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [editorOpen, setEditorOpen] = useState(false)
  const [historyStats, setHistoryStats] = useState(null)
  const load = useCallback(async () => {
    try { setConferences(await api('/conferences')) } catch (loadError) { setError(loadError.message) }
  }, [])
  useEffect(() => {
    const timer = window.setTimeout(load, 0)
    return () => window.clearTimeout(timer)
  }, [load])

  const edit = (conference) => {
    setRecord(conference)
    setForm(conference ? conferenceFormFromRecord(conference) : emptyConferenceForm)
    setLogo(null)
    setCoverImage(null)
    setPaymentQrImage(null)
    setError('')
    setEditorOpen(true)
  }
  const save = async (event) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    const slug = form.slug || `${form.shortName}-${form.year}`.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
    const payload = {
      name: form.name, shortName: form.shortName, slug, year: Number(form.year), edition: Number(form.edition),
      tagline: form.tagline, description: form.description, venue: form.venue,
      registrationFee: Number(form.registrationFee), eligibility: form.eligibility,
      registrationOpen: form.registrationOpen,
      registrationDeadline: form.registrationDeadline || null, startDate: form.startDate || null, endDate: form.endDate || null,
      committees: form.committees.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const [name, ...description] = line.split('|')
        return { name: name.trim(), description: description.join('|').trim() }
      }),
      announcements: form.announcements.split('\n').map((line) => line.trim()).filter(Boolean).map((line) => {
        const [title, ...body] = line.split('|')
        return { title: title.trim(), body: body.join('|').trim(), published: true }
      }),
      contact: { email: form.contactEmail, phone: form.contactPhone, website: form.contactWebsite },
      socialLinks: { instagram: form.instagram, facebook: form.facebook, linkedin: form.linkedin, website: form.website },
      theme: { primary: form.themePrimary, accent: form.themeAccent, background: form.themeBackground, text: form.themeText },
      ...(record && form.status !== record.status && ['draft', 'upcoming', 'completed'].includes(form.status) ? { status: form.status } : {}),
      ...(record ? {} : { status: 'draft' }),
    }
    try {
      const saved = await api(record ? `/conferences/${record._id}` : '/conferences', {
        method: record ? 'PUT' : 'POST',
        body: JSON.stringify(payload),
      })
      if (logo || coverImage || paymentQrImage) {
        const assets = new FormData()
        if (logo) assets.append('logo', logo)
        if (coverImage) assets.append('coverImage', coverImage)
        if (paymentQrImage) assets.append('paymentQrImage', paymentQrImage)
        await api(`/conferences/${saved._id}/assets`, { method: 'POST', body: assets })
      }
      notify(record ? 'Conference updated' : 'Conference created')
      setEditorOpen(false)
      setRecord(null)
      await load()
    } catch (saveError) {
      setError(saveError.message)
    } finally {
      setSaving(false)
    }
  }
  const action = async (conference, name) => {
    if (name === 'archive' && !window.confirm(`Archive ${conference.name}? Its records will remain available.`)) return
    try {
      await api(`/conferences/${conference._id}/${name}`, { method: 'POST' })
      notify(name === 'activate' ? 'Public conference switched' : 'Conference archived')
      await load()
    } catch (actionError) { setError(actionError.message) }
  }
  const viewStats = async (conference) => {
    try { setHistoryStats({ conference, data: await api(`/conferences/${conference._id}/statistics`) }) }
    catch (statsError) { setError(statsError.message) }
  }
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }))

  return <PageFrame>
    <SectionHeading eyebrow="Platform settings" title="Conferences" description="Create and configure editions without changing application code." action={<Button onClick={() => edit(null)}><Plus size={16} />New conference</Button>} />
    <ErrorMessage message={error} />
    <div className="dashboard-grid">
      {conferences.map((conference) => <section className="surface" key={conference._id}>
        <div className="daily-card-head"><div><p className="eyebrow">{conference.status} · {conference.shortName} {conference.year}</p><h2>{conference.name}</h2></div><span className="status-pill">{conference.status}</span></div>
        <p>{conference.venue || 'Venue not set'} · Edition {conference.edition}</p>
        <div className="daily-summary">
          <div><small>Delegates</small><strong>{conference.statistics?.delegates ?? 0}</strong></div>
          <div><small>Registrations</small><strong>{conference.statistics?.registrations ?? 0}</strong></div>
          <div><small>Verified payments</small><strong>{conference.statistics?.verifiedPayments ?? 0}</strong></div>
        </div>
        <div className="modal-actions">
          <Button quiet onClick={() => edit(conference)}><Pencil size={15} />Edit</Button>
          <Button quiet onClick={() => viewStats(conference)}>History statistics</Button>
          {conference.status !== 'active' && conference.status !== 'archived' && <Button quiet onClick={() => action(conference, 'activate')}>Make public</Button>}
          {conference.status !== 'archived' && <Button quiet onClick={() => action(conference, 'archive')}><Archive size={15} />Archive</Button>}
        </div>
      </section>)}
      {!conferences.length && <section className="surface"><p>No conferences configured.</p></section>}
    </div>
    {historyStats && <section className="surface conference-history">
      <div className="daily-card-head"><div><p className="eyebrow">Historical report · {historyStats.conference.year}</p><h2>{historyStats.conference.name}</h2></div><Button quiet onClick={() => setHistoryStats(null)}>Close</Button></div>
      <div className="daily-summary">
        <div><small>Total delegates</small><strong>{historyStats.data.totalDelegates}</strong></div>
        <div><small>Confirmed</small><strong>{historyStats.data.confirmedRegistrations}</strong></div>
        <div><small>Pending</small><strong>{historyStats.data.pendingRegistrations}</strong></div>
        <div><small>Verified payments</small><strong>{historyStats.data.verifiedPayments}</strong></div>
        <div><small>Pending payments</small><strong>{historyStats.data.pendingPayments}</strong></div>
      </div>
      <h3>Committee registrations</h3>
      {(historyStats.data.committeeCounts || []).map((item) => <p key={item._id}>{item._id}: {item.count}</p>)}
      <h3>OC team · {historyStats.data.ocs?.length || 0}</h3>
      {(historyStats.data.ocs || []).map((item) => <p key={item._id}>{item.name} · {item.role}</p>)}
      <h3>Volunteers · {historyStats.data.volunteers?.length || 0}</h3>
      {(historyStats.data.volunteers || []).map((item) => <p key={item._id}>{item.name} · {item.role}</p>)}
      <h3>Expenses · {historyStats.data.expenses?.length || 0}</h3>
      {(historyStats.data.expenses || []).map((item) => <p key={item._id}>{item.item}: Rs. {Number(item.totalCost).toLocaleString()}</p>)}
      <h3>Orientation reports · {historyStats.data.orientationReports?.length || 0}</h3>
      {(historyStats.data.orientationReports || []).map((item) => <p key={item._id}>{item.event} · {item.reviewStatus}</p>)}
    </section>}
    {editorOpen && <Modal className="conference-editor-modal" onClose={() => setEditorOpen(false)}>
      <p className="eyebrow">Conference configuration</p><h2>{record ? 'Edit conference' : 'Create conference'}</h2>
      <form className="member-form" onSubmit={save}>
        <label>Conference name<input required value={form.name} onChange={(event) => update('name', event.target.value)} /></label>
        <label>Short name<input required value={form.shortName} onChange={(event) => update('shortName', event.target.value)} /></label>
        <label>Year<input required type="number" min="1900" value={form.year} onChange={(event) => update('year', event.target.value)} /></label>
        <label>Edition number<input required type="number" min="1" value={form.edition} onChange={(event) => update('edition', event.target.value)} /></label>
        <label>Tagline<input value={form.tagline} onChange={(event) => update('tagline', event.target.value)} /></label>
        <label>Venue<input value={form.venue} onChange={(event) => update('venue', event.target.value)} /></label>
        <label>Start date<input type="date" value={form.startDate} onChange={(event) => update('startDate', event.target.value)} /></label>
        <label>End date<input type="date" value={form.endDate} onChange={(event) => update('endDate', event.target.value)} /></label>
        <label>Registration deadline<input type="date" value={form.registrationDeadline} onChange={(event) => update('registrationDeadline', event.target.value)} /></label>
        <label>Registration fee<input required type="number" min="0" value={form.registrationFee} onChange={(event) => update('registrationFee', event.target.value)} /></label>
        <label>Eligibility<input value={form.eligibility} onChange={(event) => update('eligibility', event.target.value)} /></label>
        <label>Contact email<input type="email" value={form.contactEmail} onChange={(event) => update('contactEmail', event.target.value)} /></label>
        <label>Contact phone<input value={form.contactPhone} onChange={(event) => update('contactPhone', event.target.value)} /></label>
        <label>Contact website<input type="url" value={form.contactWebsite} onChange={(event) => update('contactWebsite', event.target.value)} /></label>
        <label>Instagram URL<input type="url" value={form.instagram} onChange={(event) => update('instagram', event.target.value)} /></label>
        <label>Facebook URL<input type="url" value={form.facebook} onChange={(event) => update('facebook', event.target.value)} /></label>
        <label>LinkedIn URL<input type="url" value={form.linkedin} onChange={(event) => update('linkedin', event.target.value)} /></label>
        <label>Social website<input type="url" value={form.website} onChange={(event) => update('website', event.target.value)} /></label>
        <label>Conference status<select value={form.status || 'upcoming'} onChange={(event) => update('status', event.target.value)}><option value="draft">Draft</option><option value="upcoming">Upcoming</option><option value="active" disabled>Active (use Make public)</option><option value="completed">Completed</option><option value="archived" disabled>Archived</option></select></label>
        <label>Primary color<input type="color" value={form.themePrimary} onChange={(event) => update('themePrimary', event.target.value)} /></label>
        <label>Accent color<input type="color" value={form.themeAccent} onChange={(event) => update('themeAccent', event.target.value)} /></label>
        <label>Background color<input type="color" value={form.themeBackground} onChange={(event) => update('themeBackground', event.target.value)} /></label>
        <label>Text color<input type="color" value={form.themeText} onChange={(event) => update('themeText', event.target.value)} /></label>
        <label className="full-field">Description<textarea value={form.description} onChange={(event) => update('description', event.target.value)} /></label>
        <label className="full-field">Committees (one per line: name | description)<textarea value={form.committees} onChange={(event) => update('committees', event.target.value)} /></label>
        <label className="full-field">Announcements (one per line: title | message)<textarea value={form.announcements} onChange={(event) => update('announcements', event.target.value)} /></label>
        <label>Conference logo<input type="file" accept="image/*" onChange={(event) => setLogo(event.target.files?.[0] || null)} /></label>
        <label>Cover image<input type="file" accept="image/*" onChange={(event) => setCoverImage(event.target.files?.[0] || null)} /></label>
        <label>Manual payment QR<input type="file" accept="image/*" onChange={(event) => setPaymentQrImage(event.target.files?.[0] || null)} /></label>
        <label className="check-row"><input type="checkbox" checked={Boolean(form.registrationOpen)} onChange={(event) => update('registrationOpen', event.target.checked)} />Open registration</label>
        <ErrorMessage message={error} />
        <div className="modal-actions"><Button quiet type="button" onClick={() => setEditorOpen(false)}>Cancel</Button><Button type="submit" disabled={saving}>{saving ? 'Saving...' : 'Save conference'}</Button></div>
      </form>
    </Modal>}
  </PageFrame>
}

function AdminApp({ onLogout }) { const [menuOpen, setMenuOpen] = useState(false); const [toast, setToast] = useState(''); const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 3000) }; return <div className="app-layout"><Sidebar open={menuOpen} onClose={() => setMenuOpen(false)} onLogout={onLogout} /><main className="main-area"><Header onMenu={() => setMenuOpen(true)} /><Routes><Route path="/" element={<Dashboard />} /><Route path="/conferences" element={<ConferenceManagementPage notify={notify} />} /><Route path="/payment-review" element={<PaymentReviewPage />} /><Route path="/delegates" element={<MemberPage type="delegate" notify={notify} />} /><Route path="/volunteers" element={<MemberPage type="volunteer" notify={notify} />} /><Route path="/orientation-reports" element={<DailyReports />} /><Route path="/purchase-reports" element={<DailyReports />} /><Route path="/oc-workspace" element={<OcWorkspace user={{ role: 'Admin' }} notify={notify} />} /><Route path="/import" element={<ImportPage notify={notify} />} /><Route path="*" element={<Dashboard />} /></Routes></main><Signature />{toast && <motion.div className="toast" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>{toast}</motion.div>}</div> }
function OcApp({ user, onLogout }) { const [toast, setToast] = useState(''); const notify = (message) => { setToast(message); window.setTimeout(() => setToast(''), 3000) }; return <div className="app-layout"><main className="main-area"><header className="content-header"><div className="breadcrumbs"><strong>QRMUN · OC Workspace</strong></div><button className="button button-quiet" onClick={onLogout}><LogOut size={16} />Log out</button></header><OcWorkspace user={user} notify={notify} /></main>{toast && <motion.div className="toast" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }}>{toast}</motion.div>}</div> }

function App() {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const location = useLocation();

  useEffect(() => {
    if (location.pathname === '/' && !localStorage.getItem('qrmun_token')) {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (location.pathname.startsWith('/delegate/')) {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (location.pathname === '/login') {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (location.pathname === '/register') {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (location.pathname.startsWith('/payment/')) {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (location.pathname === '/payment-success') {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (location.pathname === '/payment-failed') {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    if (!localStorage.getItem('qrmun_token')) {
      setTimeout(() => setChecking(false), 0);
      return;
    }
    api('/auth/me').then(setAdmin).catch(() => localStorage.removeItem('qrmun_token')).finally(() => setTimeout(() => setChecking(false), 0))
  }, [location.pathname]);

  if (location.pathname.startsWith('/delegate/')) return <PublicVerification />;
  if (location.pathname === '/register') return <RegistrationPage />;
  if (location.pathname === '/' && !admin) return <PublicLanding />;
  if (location.pathname === '/login' && !admin) return <Login onLogin={setAdmin} />;
  if (location.pathname.startsWith('/payment/')) return <PaymentPage />;
  if (location.pathname === '/payment-success' || location.pathname === '/payment-failed') return <PaymentSuccess />;
  if (checking) return <Loading />;
  if (!admin) return <Login onLogin={setAdmin} />;
  return admin.role === 'OC' ? <OcApp user={admin} onLogout={() => { localStorage.removeItem('qrmun_token'); setAdmin(null) }} /> : <AdminApp onLogout={() => { localStorage.removeItem('qrmun_token'); setAdmin(null) }} />
}

function StatusPill({ status }) { return <span className={`status-pill ${status === 'Approved' || status === 'Finalized' ? 'status-active' : 'status-pending'}`}>{status}</span> }
function OrientationComposer({ user, notify }) {
  const [members, setMembers] = useState([]); const [selected, setSelected] = useState([]); const [form, setForm] = useState({ event: 'Orientation', orientationDate: '' }); const [reports, setReports] = useState([]); const [error, setError] = useState('');
  const load = () => { Promise.all([api('/reports/members'), api('/reports/orientation')]).then(([available, ownReports]) => { setMembers(available); setReports(ownReports) }).catch((e) => setError(e.message)) };
  useEffect(load, []); const toggle = (id) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  const submit = async (event) => { event.preventDefault(); setError(''); try { await api('/reports/orientation', { method: 'POST', body: JSON.stringify({ ...form, expectedMemberIds: selected, submittedBy: user.role === 'OC' ? undefined : user.id }) }); setSelected([]); notify('Expected attendance submitted'); load() } catch (e) { setError(e.message) } };
  const current = reports[0];
  return <PageFrame><SectionHeading eyebrow="Orientation" title="Orientation" /><ErrorMessage message={error} />{current && <section className="surface report-status"><SurfaceHeading eyebrow="Latest" title={current.event} /><p><StatusPill status={current.reviewStatus} /> {current.reviewStatus === 'Pending Review' ? 'Pending' : current.reviewStatus === 'Approved' ? 'Approved · Attendance Pending' : current.reviewStatus === 'Finalized' ? 'Final Attendance Submitted' : current.reviewStatus}</p><div className="selected-members">{current.expectedMembers.map((member) => <span key={member._id}>{member.name} ✓</span>)}</div>{current.reviewStatus === 'Approved' && <AttendanceForm report={current} notify={notify} onDone={load} />}</section>}<section className="surface"><SurfaceHeading eyebrow="Expected" title="Expected" /><form onSubmit={submit} className="report-form"><label>Event<input required value={form.event} onChange={(e) => setForm({ ...form, event: e.target.value })} /></label><label>Date<input required type="date" value={form.orientationDate} onChange={(e) => setForm({ ...form, orientationDate: e.target.value })} /></label><div className="member-picker">{members.map((member) => <label key={member._id} className="check-row"><input type="checkbox" checked={selected.includes(member._id)} onChange={() => toggle(member._id)} /><span>{member.name}<small>{member.volunteerId} · {member.role}</small></span></label>)}</div><Button type="submit" disabled={!selected.length}><Check size={16} />Submit</Button></form></section><section className="surface"><SurfaceHeading eyebrow="History" title="Previous" />{reports.length ? reports.map((report) => <div className="activity-item" key={report._id}><div><strong>{report.event}</strong><small>{new Date(report.createdAt).toLocaleString()} · {report.expectedMembers.length} expected</small></div><StatusPill status={report.reviewStatus} /></div>) : <p className="heading-description">None yet.</p>}</section></PageFrame>
}
function AttendanceForm({ report, notify, onDone }) { const [values, setValues] = useState(Object.fromEntries(report.expectedMembers.map((member) => [member._id, 'Present']))); const [error, setError] = useState(''); const submit = async (event) => { event.preventDefault(); try { await api(`/reports/orientation/${report._id}/finalize`, { method: 'POST', body: JSON.stringify({ attendance: Object.entries(values).map(([member, status]) => ({ member, status })) }) }); notify('Attendance submitted'); onDone() } catch (e) { setError(e.message) } }; return <form onSubmit={submit} className="attendance-form"><h3>Final Attendance</h3>{report.expectedMembers.map((member) => <label key={member._id}>{member.name}<select value={values[member._id]} onChange={(e) => setValues({ ...values, [member._id]: e.target.value })}><option>Present</option><option>Absent</option></select></label>)}<ErrorMessage message={error} /><Button type="submit">Submit</Button></form> }
function DailyReports() { const [days, setDays] = useState([]); const [date, setDate] = useState(''); const [selected, setSelected] = useState(null); const [preview, setPreview] = useState(null); const [error, setError] = useState(''); useEffect(() => { api(`/reports/days${date ? `?date=${date}` : ''}`).then(setDays).catch((e) => setError(e.message)) }, [date]); const openReceipt = async (expense) => { try { const response = await fetch(`${API_URL}/reports/expenses/${expense._id}/receipt`, { headers: { Authorization: `Bearer ${localStorage.getItem('qrmun_token')}`, ...(localStorage.getItem('qrmun_conference_id') ? { 'x-conference-id': localStorage.getItem('qrmun_conference_id') } : {}) } }); if (!response.ok) throw new Error('Unable to open receipt'); setPreview(URL.createObjectURL(await response.blob())) } catch (e) { setError(e.message) } }; const formatDate = (value) => new Date(`${value}T00:00:00`).toLocaleDateString(undefined, { month: 'long', day: 'numeric', year: 'numeric' }); return <PageFrame><SectionHeading eyebrow="Reports" title="Daily Reports" /><ErrorMessage message={error} /><div className="daily-filter"><label>Date<input type="date" value={date} onChange={(e) => { setDate(e.target.value); setSelected(null) }} /></label>{date && <Button quiet onClick={() => setDate('')}>All dates</Button>}</div><div className="daily-list">{days.length ? days.map((day) => <section className="surface daily-card" key={day.date}><div className="daily-card-head"><div><p className="eyebrow">{formatDate(day.date)}</p><h2>{day.summary.expected ? 'Attendance' : 'Activity'}</h2></div><Button quiet onClick={() => setSelected(selected?.date === day.date ? null : day)}>{selected?.date === day.date ? 'Close' : 'View day'}</Button></div><div className="daily-summary"><div><small>Expected</small><strong>{day.summary.expected}</strong></div><div><small>Present</small><strong>{day.summary.present}</strong></div><div><small>Absent</small><strong>{day.summary.absent}</strong></div><div><small>Purchases</small><strong>Rs. {day.summary.purchaseTotal.toLocaleString()}</strong><span>{day.summary.purchaseCount} items</span></div><div><small>Submissions</small><strong>{day.summary.submissionCount}</strong></div></div>{selected?.date === day.date && <div className="daily-detail"><h3>Orientation</h3>{day.orientationReports.length ? day.orientationReports.map((report) => <div className="daily-entry" key={report._id}><div><strong>{report.event}</strong><small>{report.submittedBy?.name} · {new Date(report.createdAt).toLocaleString()}</small></div><StatusPill status={report.reviewStatus} /><div className="expected-members"><small>Expected: {report.expectedMembers?.length || 0}</small>{report.expectedMembers?.length ? <ul>{report.expectedMembers.map((member, index) => <li key={member?._id || index}>{member?.name || 'Member unavailable'}</li>)}</ul> : <span>No expected attendees</span>}{report.actualAttendance?.length > 0 && <small>Final: {report.actualAttendance.filter((entry) => entry.status === 'Present').length} present · {report.actualAttendance.filter((entry) => entry.status === 'Absent').length} absent</small>}</div></div>) : <p className="heading-description">No attendance.</p>}<h3>Purchases</h3>{day.expenses.length ? day.expenses.map((expense) => <div className="daily-entry" key={expense._id}><div><strong>{expense.item} · Rs. {Number(expense.totalCost).toLocaleString()}</strong><small>{expense.submittedBy?.name} · {new Date(expense.createdAt).toLocaleString()}</small></div><button className="row-action" title="View receipt" onClick={() => openReceipt(expense)}><Eye size={16} /></button></div>) : <p className="heading-description">No purchases.</p>}</div>}</section>) : <div className="empty-state">No reports for this date.</div>}</div>{preview && <Modal onClose={() => { URL.revokeObjectURL(preview); setPreview(null) }}><img className="receipt-preview" src={preview} alt="Receipt" /></Modal>}</PageFrame> }
function ExpensesComposer({ notify }) { const [form, setForm] = useState({ item: '', quantity: 1, totalCost: '', purchaseDate: '', purpose: '' }); const [receipt, setReceipt] = useState(null); const [error, setError] = useState(''); const submit = async (event) => { event.preventDefault(); const body = new FormData(); Object.entries(form).forEach(([key, value]) => body.append(key, value)); body.append('receipt', receipt); try { await api('/reports/expenses', { method: 'POST', body }); notify('Purchase submitted'); setForm({ item: '', quantity: 1, totalCost: '', purchaseDate: '', purpose: '' }); setReceipt(null) } catch (e) { setError(e.message) } }; return <section className="surface"><SurfaceHeading eyebrow="Purchases / Expenses" title="New purchase" /><form onSubmit={submit} className="report-form"><label>Item / purchase name<input required value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} /></label><label>Quantity<input required min="1" type="number" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} /></label><label>Total cost<input required min="0" type="number" value={form.totalCost} onChange={(e) => setForm({ ...form, totalCost: e.target.value })} /></label><label>Date<input required type="date" value={form.purchaseDate} onChange={(e) => setForm({ ...form, purchaseDate: e.target.value })} /></label><label className="full-field">Purpose / description<textarea required value={form.purpose} onChange={(e) => setForm({ ...form, purpose: e.target.value })} /></label><label className="full-field">Receipt image<input required type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setReceipt(e.target.files[0])} /></label><ErrorMessage message={error} /><Button type="submit">Submit purchase</Button></form></section> }
function OcWorkspace({ user, notify }) { return <PageFrame><OrientationComposer user={user} notify={notify} /><ExpensesComposer notify={notify} /></PageFrame> }

export default function RootApp() { return <BrowserRouter><App /></BrowserRouter> }
