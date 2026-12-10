import { cleanup, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router-dom'
import { api } from './api'
import SocietySite from './SocietySite'

vi.mock('./api', () => ({ api: vi.fn() }))

const societyContent = {
  profile: { name: 'Parivartan Society', shortName: 'Parivartan', contact: {}, socialLinks: {} },
  board: [],
  ocMembers: [],
  history: [],
  activities: [],
  gallery: [],
  initiatives: [],
}

const conference = (id, name, status = 'upcoming', startsAt = '2099-02-01') => ({
  _id: id,
  name,
  slug: id,
  category: 'mun',
  status,
  startsAt,
  endsAt: startsAt,
  href: `/mun/${id}`,
})

describe('society landing page upcoming events', () => {
  let events

  beforeEach(() => {
    events = [
      conference('parivartan-mun', 'Parivartan MUN', 'active'),
      conference('new-mun-1', 'New MUN 1'),
      conference('new-mun-2', 'New MUN 2'),
      conference('new-mun-3', 'New MUN 3'),
      conference('new-mun-4', 'New MUN 4'),
      conference('new-mun-1', 'New MUN 1 duplicate'),
      conference('past-mun', 'Past MUN', 'upcoming', '2000-02-01'),
      conference('draft-mun', 'Draft MUN', 'draft'),
      conference('completed-mun', 'Completed MUN', 'completed'),
      {
        _id: 'society-workshop',
        name: 'Society Workshop',
        category: 'workshop',
        status: 'published',
        startsAt: '2099-03-01',
        endsAt: '2099-03-01',
        href: '/events/society-workshop',
      },
    ]
    api.mockReset()
    api.mockImplementation((path) => Promise.resolve(path === '/society' ? societyContent : path === '/society/events' ? events : []))
  })

  afterEach(() => cleanup())

  it('shows the existing MUN box, all upcoming conferences, and refreshes when the page regains focus', async () => {
    render(<MemoryRouter initialEntries={['/']}><SocietySite /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: 'Parivartan MUN' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'New MUN 4' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Society Workshop' })).toBeTruthy()
    expect(screen.queryByRole('heading', { name: 'Past MUN' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Draft MUN' })).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Completed MUN' })).toBeNull()
    expect(screen.getAllByRole('article').filter((article) => article.classList.contains('society-upcoming-card'))).toHaveLength(6)
    expect(api).toHaveBeenCalledWith('/society/events')

    events = [...events, conference('added-later', 'Added after page opened')]
    window.dispatchEvent(new Event('focus'))
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Added after page opened' })).toBeTruthy())
  })
})
