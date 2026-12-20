// Takes the README screenshots from the production build served by `npm run preview`.
// They show the three labelled example links (example.com / example.org) that the visitor adds with one button,
// plus one link created by hand; nothing else is staged.
import { chromium, devices } from '@playwright/test'

const URL = 'http://127.0.0.1:4188/linkly-url-shortener/'
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_PATH })

async function shoot(context, file, fullPage, scrollToList) {
  const page = await context.newPage()
  await page.goto(URL)
  await page.getByRole('button', { name: 'Add example links' }).click()
  await page.getByTestId('links').waitFor()
  await page.getByLabel(/^Long address/).fill('https://example.org/reports/2026/quarterly-summary?team=ops')
  await page.getByLabel(/^Custom alias/).fill('q-summary')
  await page.getByRole('button', { name: 'Shorten' }).click()
  await page.locator('[data-code="q-summary"]').waitFor()
  if (scrollToList) await page.getByRole('heading', { name: 'Your links' }).evaluate((el) => el.scrollIntoView({ block: 'start' }))
  await page.waitForTimeout(500)
  await page.screenshot({ path: file, fullPage })
  await page.close()
}

const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, colorScheme: 'light' })
await shoot(desktop, 'docs/screenshot.png', false)
const phone = await browser.newContext({ ...devices['iPhone 17'], colorScheme: 'light' })
await shoot(phone, 'docs/screenshot-phone.png', false, true)
await browser.close()
