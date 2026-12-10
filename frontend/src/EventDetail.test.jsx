import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { api } from './api'
import SocietySite from './SocietySite'

vi.mock('./api', () => ({ api: vi.fn() }))

const society = { profile: { name: 'Parivartan Society', contact: {}, socialLinks: {} } }

function renderEvent(overrides = {}) {
  const event = {
    name: 'Community Leadership Forum',
    category: 'leadership-program',
    description: 'A thoughtful day for emerging leaders.\nMeet local organizers and explore practical ways to lead.',
    startsAt: '2027-06-14T08:00:00.000Z',
    endsAt: '2027-06-14T12:30:00.000Z',
    venue: 'Civic Hall',
    location: 'Kathmandu',
    status: 'published',
    registrationType: 'free_entry',
    registrationAvailability: 'not_required',
    gallery: [
      { url: '/photo-one.jpg', caption: 'Opening session' },
      { url: '/photo-two.jpg', caption: 'Group discussion' },
      { url: '/photo-three.jpg', caption: 'Closing session' },
    ],
    ...overrides,
  }
  api.mockImplementation((path) => Promise.resolve(path === '/society' ? society : event))
  render(<MemoryRouter initialEntries={['/events/community-leadership-forum']}><SocietySite /></MemoryRouter>)
}

describe('public event detail page', () => {
  afterEach(() => {
    cleanup()
    api.mockReset()
  })

  it('uses the event content in the two-column detail layout and keeps its gallery', async () => {
    renderEvent()

    expect(await screen.findByRole('heading', { name: 'Community Leadership Forum', level: 1 })).toBeTruthy()
    expect(screen.getByText('A thoughtful day for emerging leaders.')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'About the event' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Event highlights' })).toBeNull()
    expect(screen.getByRole('heading', { name: 'Event gallery' })).toBeTruthy()
    expect(screen.getAllByRole('img')).toHaveLength(3)
    expect(screen.getAllByText('FREE ENTRY')).toHaveLength(2)
    expect(screen.queryByRole('link', { name: /register now/i })).toBeNull()
    expect(document.querySelector('.event-detail-layout').children).toHaveLength(2)
  })

  it('shows a paid fee and registration link only when paid registration is open', async () => {
    renderEvent({
      registrationType: 'paid',
      registrationAvailability: 'open',
      registrationFee: 750,
      registrationUrl: 'https://example.test/register',
    })

    expect(await screen.findByText('NPR 750')).toBeTruthy()
    expect(screen.getByRole('link', { name: /register now/i }).getAttribute('href')).toBe('https://example.test/register')
  })

  it('offers the free registration form when registration is enabled', async () => {
    renderEvent({
      registrationType: 'free_registration',
      registrationAvailability: 'open',
    })

    fireEvent.click(await screen.findByRole('button', { name: /register now/i }))
    expect(screen.getByLabelText('Full name')).toBeTruthy()
    expect(screen.getByLabelText('Email')).toBeTruthy()
  })

  it('shows closed status and suppresses registration for a closed paid event', async () => {
    renderEvent({
      registrationType: 'paid',
      registrationAvailability: 'closed',
      registrationFee: 750,
      registrationUrl: 'https://example.test/register',
    })

    expect(await screen.findByText('REGISTRATION CLOSED')).toBeTruthy()
    expect(screen.getByText('NPR 750')).toBeTruthy()
    expect(screen.queryByRole('link', { name: /register now/i })).toBeNull()
  })
})
