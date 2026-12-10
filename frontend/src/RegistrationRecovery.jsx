import { useEffect, useState } from 'react'
import { api } from './api'

export default function RegistrationRecovery({ conferenceId, initialEmail = '', initialOpen = false, onRecovered }) {
  const [open, setOpen] = useState(initialOpen)
  const [email, setEmail] = useState(initialEmail)
  const [code, setCode] = useState('')
  const [codeSent, setCodeSent] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  useEffect(() => {
    if (initialOpen) {
      setOpen(true)
      setEmail(initialEmail)
    }
  }, [initialEmail, initialOpen])

  useEffect(() => {
    if (!cooldown) return undefined
    const timer = window.setTimeout(() => setCooldown((remaining) => Math.max(remaining - 1, 0)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  const requestCode = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    setMessage('')
    try {
      const result = await api('/registration/recovery/request', {
        method: 'POST',
        body: JSON.stringify({ email, conferenceId }),
      })
      setCodeSent(true)
      setCooldown(60)
      setMessage(result.message)
    } catch (requestError) {
      setError(requestError.message)
    } finally {
      setLoading(false)
    }
  }

  const verifyCode = async (event) => {
    event.preventDefault()
    setLoading(true)
    setError('')
    try {
      const result = await api('/registration/recovery/verify', {
        method: 'POST',
        body: JSON.stringify({ email, code, conferenceId }),
      })
      onRecovered(result)
    } catch (verificationError) {
      setError(verificationError.message)
    } finally {
      setLoading(false)
    }
  }

  return <section className="registration-recovery">
    {!open
      ? <button className="button button-quiet" type="button" onClick={() => setOpen(true)}>Already started registration? Recover access</button>
      : <>
        <h2>Recover a pending registration</h2>
        <p>We’ll email a one-time code if this address has a pending registration.</p>
        {codeSent
          ? <form onSubmit={verifyCode}>
            <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            <label>Six-digit code<input required inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /></label>
            {error && <p className="message error">{error}</p>}
            <p role="status">{message}</p>
            <button className="button button-primary" type="submit" disabled={loading || code.length !== 6}>{loading ? 'Verifying...' : 'Verify code and continue'}</button>
            <button className="button button-quiet" type="button" disabled={loading || cooldown > 0} onClick={() => { setCodeSent(false); setCode(''); setError('') }}>{cooldown ? `Request another code in ${cooldown}s` : 'Request another code'}</button>
          </form>
          : <form onSubmit={requestCode}>
            <label>Email<input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} /></label>
            {error && <p className="message error">{error}</p>}
            <button className="button button-primary" type="submit" disabled={loading}>{loading ? 'Sending...' : 'Email recovery code'}</button>
          </form>}
      </>}
  </section>
}
