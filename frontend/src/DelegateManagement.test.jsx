import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { MemberPage, OcApp } from './App'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

it('allows delegate creation, detail viewing, editing, search, and filtering through the shared registry', async () => {
  let delegates = [{
    _id: 'delegate-1',
    delegateId: 'DEL-0001',
    conferenceId: 'conference-1',
    name: 'Asha Rai',
    email: 'asha@example.test',
    phone: '+9779812345678',
    school: 'North School',
    committee: 'UNSC',
    country: 'Nepal',
  }]
  const requests = []
  vi.stubGlobal('fetch', vi.fn(async (url, options = {}) => {
    const path = new URL(url).pathname
    const method = options.method || 'GET'
    requests.push({ url, path, method, options })

    if (method === 'GET') {
      const params = new URL(url).searchParams
      const items = delegates.filter((delegate) => (
        (!params.get('search') || delegate.name.includes(params.get('search')))
        && (!params.get('committee') || delegate.committee === params.get('committee'))
        && (!params.get('country') || delegate.country === params.get('country'))
        && (!params.get('school') || delegate.school === params.get('school'))
      ))
      return { ok: true, json: async () => ({ items, total: items.length, page: 1, limit: 50, pages: 1 }) }
    }

    const body = JSON.parse(options.body)
    if (method === 'POST') {
      const created = { ...body, _id: 'delegate-2', delegateId: 'DEL-0002', conferenceId: 'conference-1' }
      delegates = [created, ...delegates]
      return { ok: true, json: async () => created }
    }
    if (method === 'PUT') {
      delegates = delegates.map((delegate) => delegate.delegateId === path.split('/').pop() ? { ...delegate, ...body } : delegate)
      return { ok: true, json: async () => delegates.find((delegate) => delegate.delegateId === path.split('/').pop()) }
    }
    throw new Error(`Unexpected request: ${method} ${path}`)
  }))

  render(<MemberPage type="delegate" notify={vi.fn()} />)
  expect((await screen.findByText('Asha Rai')).textContent).toContain('Asha Rai')

  fireEvent.click(screen.getByTitle('View details'))
  expect(screen.getAllByText('North School').length).toBeGreaterThan(1)
  expect(screen.getAllByText('Nepal').length).toBeGreaterThan(1)
  fireEvent.click(screen.getByLabelText('Close'))
  await waitFor(() => expect(screen.queryByText('Verified record')).toBeNull())

  fireEvent.click(screen.getByRole('button', { name: 'Add delegate' }))
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Mina Shrestha' } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'mina@example.test' } })
  fireEvent.change(screen.getByRole('textbox', { name: /phone/i }), { target: { value: '9811111111' } })
  fireEvent.change(screen.getByLabelText('School'), { target: { value: 'West School' } })
  fireEvent.change(screen.getByLabelText('Committee'), { target: { value: 'UNGA' } })
  fireEvent.change(screen.getByLabelText('Country'), { target: { value: 'Nepal' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save member' }))
  expect(await screen.findByText('Mina Shrestha')).toBeTruthy()
  expect(requests.some(({ method }) => method === 'POST')).toBe(true)

  const createdRow = screen.getByText('Mina Shrestha').closest('tr')
  fireEvent.click(createdRow.querySelector('[title="Edit"]'))
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Mina K. Shrestha' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save member' }))
  expect(await screen.findByText('Mina K. Shrestha')).toBeTruthy()
  expect(requests.some(({ method }) => method === 'PUT')).toBe(true)

  fireEvent.change(screen.getByPlaceholderText('Search by name, school or ID'), { target: { value: 'Asha' } })
  await waitFor(() => expect(requests.some(({ method, options }) => method === 'GET' && options.signal)).toBe(true))
  expect(await screen.findByText('Asha Rai')).toBeTruthy()
  fireEvent.change(screen.getByPlaceholderText('All committees'), { target: { value: 'UNSC' } })
  await waitFor(() => expect(requests.some(({ method, url }) => method === 'GET' && url.includes('committee=UNSC'))).toBe(true))
})

it('shows the delegate section only when the authenticated OC position has permission', async () => {
  vi.stubGlobal('fetch', vi.fn(async (url) => {
    const path = new URL(url).pathname
    const body = path.endsWith('/reports/members') || path.endsWith('/reports/orientation')
      ? []
      : { items: [], total: 0, page: 1, limit: 50, pages: 0 }
    return { ok: true, json: async () => body }
  }))

  const { rerender } = render(<OcApp user={{ role: 'OC', canManageDelegates: false }} onLogout={vi.fn()} />)
  expect(screen.queryByRole('button', { name: 'Delegate management' })).toBeNull()

  rerender(<OcApp user={{ role: 'OC', canManageDelegates: true }} onLogout={vi.fn()} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Delegate management' }))
  expect(await screen.findByRole('heading', { name: 'Delegates' })).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Add delegate' })).toBeTruthy()
})
