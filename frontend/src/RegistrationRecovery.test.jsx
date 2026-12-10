import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import RegistrationRecovery from './RegistrationRecovery'

const response = (body, status = 200) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body,
})

describe('registration recovery flow', () => {
  const fetchMock = vi.fn()

  beforeEach(() => {
    localStorage.clear()
    fetchMock.mockReset()
    globalThis.fetch = fetchMock
  })

  afterEach(() => cleanup())

  it('requests a code, verifies it, and returns the registration access token', async () => {
    const onRecovered = vi.fn()
    fetchMock
      .mockResolvedValueOnce(response({ message: 'If a pending registration matches, a recovery code has been emailed.' }, 202))
      .mockResolvedValueOnce(response({ registration: { _id: 'registration-1' }, accessToken: 'recovered-token' }))

    render(<RegistrationRecovery conferenceId="conference-1" initialEmail="prefill@example.com" onRecovered={onRecovered} />)
    fireEvent.click(screen.getByRole('button', { name: /already started registration/i }))
    expect(screen.getByLabelText('Email').value).toBe('prefill@example.com')
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'delegate@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Email recovery code' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:5000/api/registration/recovery/request')
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({
      email: 'delegate@example.com',
      conferenceId: 'conference-1',
    })
    expect((await screen.findByRole('status')).textContent).toContain('If a pending registration matches')

    fireEvent.change(screen.getByLabelText('Six-digit code'), { target: { value: '12a3456' } })
    expect(screen.getByLabelText('Six-digit code').value).toBe('123456')
    fireEvent.click(screen.getByRole('button', { name: 'Verify code and continue' }))

    await waitFor(() => expect(onRecovered).toHaveBeenCalledWith({
      registration: { _id: 'registration-1' },
      accessToken: 'recovered-token',
    }))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls[1][0]).toBe('http://localhost:5000/api/registration/recovery/verify')
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({
      email: 'delegate@example.com',
      code: '123456',
      conferenceId: 'conference-1',
    })
  })

  it('shows invalid-code errors and does not continue', async () => {
    const onRecovered = vi.fn()
    fetchMock
      .mockResolvedValueOnce(response({ message: 'Recovery code sent' }, 202))
      .mockResolvedValueOnce(response({ message: 'The recovery code is invalid or expired' }, 400))

    render(<RegistrationRecovery conferenceId="conference-1" onRecovered={onRecovered} />)
    fireEvent.click(screen.getByRole('button', { name: /already started registration/i }))
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'delegate@example.com' } })
    fireEvent.click(screen.getByRole('button', { name: 'Email recovery code' }))
    await screen.findByRole('status')
    fireEvent.change(screen.getByLabelText('Six-digit code'), { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: 'Verify code and continue' }))

    expect(await screen.findByText('The recovery code is invalid or expired')).toBeTruthy()
    expect(onRecovered).not.toHaveBeenCalled()
  })
})
