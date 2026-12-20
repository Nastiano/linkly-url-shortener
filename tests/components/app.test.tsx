import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { Root } from '../../src/Root.tsx'

beforeEach(() => {
  window.location.hash = ''
  localStorage.clear()
  vi.restoreAllMocks()
})

async function setup() {
  const user = userEvent.setup()
  const utils = render(<Root navigate={() => {}} />)
  await screen.findByRole('heading', { name: 'Your links' })
  return { user, ...utils }
}

async function shorten(user: ReturnType<typeof userEvent.setup>, url: string, alias = '') {
  await user.clear(screen.getByLabelText(/^Long address/))
  if (url) await user.type(screen.getByLabelText(/^Long address/), url)
  const aliasField = screen.getByLabelText(/^Custom alias/)
  await user.clear(aliasField)
  if (alias) await user.type(aliasField, alias)
  await user.click(screen.getByRole('button', { name: 'Shorten' }))
}

describe('admin panel', () => {
  it('starts empty and says it is in local mode', async () => {
    await setup()
    expect(screen.getByText(/No links yet/)).toBeInTheDocument()
    expect(screen.getByTestId('mode')).toHaveTextContent('Local mode')
  })

  it('creates a link with a custom alias and shows the short address', async () => {
    const { user } = await setup()
    await shorten(user, 'https://example.com/a/long/path', 'My-Alias')
    const card = await screen.findByTestId('link')
    expect(card).toHaveAttribute('data-code', 'my-alias')
    expect(within(card).getByTestId('short')).toHaveTextContent('#/r/my-alias')
    expect(within(card).getByTestId('clicks')).toHaveTextContent('0 clicks')
    expect(screen.getByLabelText(/^Long address/)).toHaveValue('')
  })

  it('generates a random code when the alias is empty', async () => {
    const { user } = await setup()
    await shorten(user, 'https://example.org/x')
    const card = await screen.findByTestId('link')
    expect(card.getAttribute('data-code')).toMatch(/^[a-z2-9]{6}$/)
  })

  it.each([
    ['', 'Enter the address you want to shorten.'],
    ['javascript:alert(1)', 'Only http:// and https:// addresses can be shortened.'],
    ['https://user:pw@example.com', 'Addresses with a user name or password are not accepted.'],
    ['not a url', 'That is not a valid address.'],
  ])('rejects the address %j', async (value, message) => {
    const { user } = await setup()
    await shorten(user, value)
    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(screen.queryByTestId('link')).not.toBeInTheDocument()
  })

  it('rejects a reserved alias and a duplicate alias', async () => {
    const { user } = await setup()
    await shorten(user, 'https://example.com', 'admin')
    expect(await screen.findByRole('alert')).toHaveTextContent('reserved')
    await shorten(user, 'https://example.com', 'taken')
    await screen.findByTestId('link')
    await shorten(user, 'https://example.org', 'taken')
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('already taken'))
    expect(screen.getAllByTestId('link')).toHaveLength(1)
  })

  it('switches a link off and on', async () => {
    const { user } = await setup()
    await shorten(user, 'https://example.com', 'toggle')
    await user.click(await screen.findByRole('button', { name: 'Turn off toggle' }))
    await waitFor(() => expect(screen.getByTestId('link')).toHaveAttribute('data-active', 'false'))
    await user.click(screen.getByRole('button', { name: 'Turn on toggle' }))
    await waitFor(() => expect(screen.getByTestId('link')).toHaveAttribute('data-active', 'true'))
  })

  it('changes the destination and validates it', async () => {
    const { user } = await setup()
    await shorten(user, 'https://example.com/old', 'edit-me')
    await user.click(await screen.findByRole('button', { name: 'Change the address of edit-me' }))
    const dialog = await screen.findByRole('dialog', { name: 'Change the address' })
    const field = within(dialog).getByLabelText('New long address')
    await user.clear(field)
    await user.type(field, 'ftp://example.com')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Only http://')
    await user.clear(field)
    await user.type(field, 'https://example.org/new')
    await user.click(within(dialog).getByRole('button', { name: 'Save' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(screen.getByTestId('link')).toHaveTextContent('example.org')
  })

  it('asks before deleting and deletes on confirm', async () => {
    const { user } = await setup()
    await shorten(user, 'https://example.com', 'bye')
    await user.click(await screen.findByRole('button', { name: 'Delete bye' }))
    const dialog = await screen.findByRole('dialog', { name: 'Delete this link?' })
    await user.click(within(dialog).getByRole('button', { name: 'Cancel' }))
    expect(screen.getByTestId('link')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Delete bye' }))
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Delete' }))
    await waitFor(() => expect(screen.queryByTestId('link')).not.toBeInTheDocument())
  })

  it('copies the short address', async () => {
    const { user } = await setup()
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
    await shorten(user, 'https://example.com', 'copyme')
    await user.click(await screen.findByRole('button', { name: 'Copy the short link copyme' }))
    expect(writeText).toHaveBeenCalledWith(expect.stringContaining('#/r/copyme'))
    expect(await screen.findByText('Copied')).toBeInTheDocument()
  })

  it('tells the user when copying is blocked', async () => {
    const { user } = await setup()
    Object.defineProperty(navigator, 'clipboard', { value: { writeText: vi.fn().mockRejectedValue(new Error('no')) }, configurable: true })
    await shorten(user, 'https://example.com', 'nocopy')
    await user.click(await screen.findByRole('button', { name: 'Copy the short link nocopy' }))
    expect(await screen.findByText(/blocked copying/)).toBeInTheDocument()
  })

  it('adds the labelled examples once and stops at the limit', async () => {
    const { user } = await setup()
    await user.click(screen.getByRole('button', { name: 'Add example links' }))
    await waitFor(() => expect(screen.getAllByTestId('link')).toHaveLength(3))
    await user.click(screen.getByRole('button', { name: 'Add example links' }))
    await waitFor(() => expect(screen.getAllByTestId('link')).toHaveLength(3))
    expect(screen.getByText(/only to show how the panel works/)).toBeInTheDocument()
  })

  it('switches to Spanish', async () => {
    const { user } = await setup()
    await user.click(screen.getByRole('button', { name: 'ES' }))
    expect(await screen.findByRole('heading', { name: 'Tus enlaces' })).toBeInTheDocument()
  })
})

describe('redirect page', () => {
  it('counts one click and sends the visitor to the destination', async () => {
    const user = userEvent.setup()
    const navigate = vi.fn()
    const first = render(<Root navigate={() => {}} />)
    await screen.findByRole('heading', { name: 'Your links' })
    await shorten(user, 'https://example.com/landing', 'go-here')
    await screen.findByTestId('link')
    first.unmount()

    window.location.hash = '#/r/go-here'
    render(<Root navigate={navigate} />)
    await waitFor(() => expect(navigate).toHaveBeenCalledWith('https://example.com/landing'))
    expect(navigate).toHaveBeenCalledTimes(1)
    expect(screen.getByTestId('redirect')).toHaveTextContent('example.com')

    window.location.hash = ''
    render(<Root navigate={() => {}} />)
    await waitFor(() => expect(screen.getAllByTestId('clicks').at(-1)).toHaveTextContent('1 click'))
  })

  it('shows a clear message for an unknown code and never navigates', async () => {
    const navigate = vi.fn()
    window.location.hash = '#/r/nothing'
    render(<Root navigate={navigate} />)
    expect(await screen.findByRole('alert')).toHaveTextContent('does not exist')
    expect(navigate).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Open the Linkly panel' })).toHaveAttribute('href', '#/')
  })
})
