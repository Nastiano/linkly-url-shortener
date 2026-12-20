import { expect, test, type Page } from '@playwright/test'

function trackErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()))
  return errors
}

const fits = async (page: Page) => expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width)

async function shorten(page: Page, url: string, alias = '') {
  await page.getByLabel(/^Long address/).fill(url)
  await page.getByLabel(/^Custom alias/).fill(alias)
  await page.getByRole('button', { name: 'Shorten' }).click()
}

/** The external site is never contacted: its navigation is answered by the test itself. */
async function stubExternal(page: Page) {
  const hits: string[] = []
  await page.route(/^https:\/\/example\.(com|org)\//, (route) => {
    hits.push(route.request().url())
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<title>Destination</title><h1>Destination reached</h1>' })
  })
  return hits
}

test('create, follow and manage a short link', async ({ page }) => {
  const errors = trackErrors(page)
  const hits = await stubExternal(page)
  await page.goto('./')
  await expect(page.getByText(/No links yet/)).toBeVisible()

  await shorten(page, 'https://example.com/landing?ref=demo', 'launch')
  const card = page.getByTestId('link')
  await expect(card).toHaveAttribute('data-code', 'launch')
  await expect(card.getByTestId('clicks')).toHaveText('0 clicks')
  await fits(page)

  const short = (await card.getByTestId('short').textContent())!
  expect(short).toContain('#/r/launch')

  // Following the short link counts a click and lands on the destination.
  const visitor = await page.context().newPage()
  await visitor.route(/^https:\/\/example\.com\//, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<h1>Destination reached</h1>' }))
  await visitor.goto(short)
  await expect(visitor.getByRole('heading', { name: 'Destination reached' })).toBeVisible()
  expect(visitor.url()).toBe('https://example.com/landing?ref=demo')
  await visitor.close()

  await page.reload()
  await expect(page.getByTestId('link').getByTestId('clicks')).toHaveText('1 click')
  expect(hits.length).toBeLessThanOrEqual(1)

  // Switch it off: the short link stops working.
  await page.getByRole('button', { name: 'Turn off launch' }).click()
  await expect(page.getByTestId('link')).toHaveAttribute('data-active', 'false')
  await page.goto(short)
  await expect(page.getByRole('alert')).toContainText('does not exist or has been switched off')

  // Back to the panel, switch on, change the destination, delete.
  await page.getByRole('link', { name: 'Open the Linkly panel' }).click()
  await page.getByRole('button', { name: 'Turn on launch' }).click()
  await page.getByRole('button', { name: 'Change the address of launch' }).click()
  const dialog = page.getByRole('dialog', { name: 'Change the address' })
  await dialog.getByLabel('New long address').fill('https://example.org/new')
  await dialog.getByRole('button', { name: 'Save' }).click()
  await expect(page.getByTestId('link')).toContainText('example.org')

  await page.getByRole('button', { name: 'Delete launch' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Delete' }).click()
  await expect(page.getByText(/No links yet/)).toBeVisible()
  expect(errors).toEqual([])
})

test('refuses unsafe or repeated input with a readable message', async ({ page }) => {
  await page.goto('./')
  await shorten(page, 'javascript:alert(1)')
  await expect(page.getByRole('alert')).toContainText('Only http:// and https://')
  await shorten(page, 'https://user:secret@example.com')
  await expect(page.getByRole('alert')).toContainText('user name or password')
  await shorten(page, 'https://example.com', 'admin')
  await expect(page.getByRole('alert')).toContainText('reserved')
  await shorten(page, 'https://example.com', 'same')
  await expect(page.getByTestId('link')).toHaveCount(1)
  await shorten(page, 'https://example.org', 'same')
  await expect(page.getByRole('alert')).toContainText('already taken')
  await expect(page.getByTestId('link')).toHaveCount(1)
})

test('an unknown code explains itself and offers a way back', async ({ page }) => {
  await page.goto('./#/r/nothing-here')
  await expect(page.getByRole('alert')).toContainText('does not exist')
  await fits(page)
  await page.getByRole('link', { name: 'Open the Linkly panel' }).click()
  await expect(page.getByRole('heading', { name: 'Your links' })).toBeVisible()
})

test('language and theme choices survive a reload and nothing overflows', async ({ page }) => {
  const errors = trackErrors(page)
  await page.goto('./')
  await page.getByRole('button', { name: 'ES', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Tus enlaces' })).toBeVisible()
  await page.getByRole('button', { name: 'Agregar enlaces de ejemplo' }).click()
  await expect(page.getByTestId('link')).toHaveCount(3)
  await fits(page)
  await page.getByRole('button', { name: /^Tema:/ }).click()
  await page.getByRole('button', { name: /^Tema:/ }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Tus enlaces' })).toBeVisible()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await fits(page)
  expect(errors).toEqual([])
})
