import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'

const { apiMock, compressPhotoMock } = vi.hoisted(() => ({
  apiMock: vi.fn(),
  compressPhotoMock: vi.fn(async (file) => file),
}))

vi.mock('./api', () => ({ api: apiMock }))
vi.mock('./image', () => ({ compressPhoto: compressPhotoMock }))

import SocietyManagementPage from './SocietyManagementPage'

afterEach(() => {
  cleanup()
  apiMock.mockReset()
  compressPhotoMock.mockClear()
  vi.restoreAllMocks()
})

it('loads, edits, adds, and reloads OC members using the admin API response shape', async () => {
  let members = [{
    _id: 'oc-1',
    name: 'Existing OC Member',
    designation: 'Logistics Lead',
    phone: '+977 9800000000',
    department: 'Operations',
    photo: 'https://images.example/existing.jpg',
    photoPublicId: 'existing-photo',
    published: true,
    socialLinks: { linkedin: '', facebook: '', instagram: '' },
  }]

  apiMock.mockImplementation(async (path, options = {}) => {
    if (path === '/society/admin') return { profile: null, board: [], ocMembers: [...members] }
    if (path === '/society/admin/assets') return { url: 'https://images.example/new.jpg', publicId: 'new-photo' }
    if (path === '/society/admin/oc' && options.method === 'POST') {
      const created = { ...JSON.parse(options.body), _id: 'oc-2' }
      members = [...members, created]
      return created
    }
    if (path === '/society/admin/oc/oc-1' && options.method === 'PUT') {
      members = members.map((member) => member._id === 'oc-1' ? { ...member, ...JSON.parse(options.body) } : member)
      return members[0]
    }
    throw new Error(`Unexpected request: ${path} ${options.method || 'GET'}`)
  })

  render(<SocietyManagementPage notify={vi.fn()} />)
  await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/society/admin'))
  fireEvent.click(screen.getByRole('button', { name: 'Organizing Committee' }))

  expect(await screen.findByText('Existing OC Member')).toBeTruthy()
  fireEvent.click(screen.getByTitle('Edit'))
  expect(screen.getByLabelText('Full name').value).toBe('Existing OC Member')
  expect(screen.getByLabelText('Official designation / post').value).toBe('Logistics Lead')
  expect(screen.getByLabelText('Phone number').value).toBe('+977 9800000000')
  expect(screen.getByLabelText('Department / organization').value).toBe('Operations')

  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Updated OC Member' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save changes' }))
  expect(await screen.findByText('Updated OC Member')).toBeTruthy()
  await waitFor(() => expect(apiMock).toHaveBeenCalledWith('/society/admin'))

  fireEvent.click(screen.getByRole('button', { name: 'Add OC Member' }))
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'New OC Member' } })
  fireEvent.change(screen.getByLabelText('Official designation / post'), { target: { value: 'Coordinator' } })
  fireEvent.change(screen.getByLabelText('Phone number'), { target: { value: '+977 9811111111' } })
  fireEvent.change(screen.getByLabelText('Department / organization'), { target: { value: 'Events' } })
  const photoInput = screen.getByLabelText(/Profile photo/)
  fireEvent.change(photoInput, { target: { files: [new File(['image'], 'oc.jpg', { type: 'image/jpeg' })] } })
  fireEvent.click(screen.getAllByRole('button', { name: 'Add OC Member' }).at(-1))

  expect(await screen.findByText('New OC Member')).toBeTruthy()
  expect(apiMock).toHaveBeenCalledWith('/society/admin/oc', expect.objectContaining({ method: 'POST' }))
  expect(apiMock).toHaveBeenCalledWith('/society/admin')
  expect(screen.getByText('Updated OC Member')).toBeTruthy()
})
