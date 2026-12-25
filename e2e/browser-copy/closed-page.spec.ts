import { expect, test, type CDPSession, type Page } from '@playwright/test'
import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { PublishedSite } from '../standInPair'
import { pairNaming } from './namedPairs'

const ITEM_ADDRESS = `/resources/items/${capturedArmor.slug}`
const NAME_FROM_COPY = 'Plate from the copy'

async function closeAsThePhoneDoes(page: Page): Promise<CDPSession> {
  const devtools = await page.context().newCDPSession(page)
  const crashed = page.waitForEvent('crash')
  devtools.send('Page.crash').catch(() => undefined)
  await crashed
  return devtools
}

async function shownText(devtools: CDPSession): Promise<string> {
  const { result } = await devtools.send('Runtime.evaluate', {
    expression: 'document.body.innerText',
  })
  return String(result.value)
}

test('after the browser closed the page the server answers once, and then the copy again', async ({
  page: downloadingPage,
  context,
}) => {
  await new PublishedSite(pairNaming(NAME_FROM_COPY)).serveTo(downloadingPage)
  await downloadingPage.goto(ITEM_ADDRESS)
  await expect(
    downloadingPage.getByRole('heading', { name: NAME_FROM_COPY, exact: true }),
  ).toBeVisible()
  await downloadingPage.close()

  const page = await context.newPage()
  await page.goto(ITEM_ADDRESS)
  await expect(page.getByRole('heading', { name: NAME_FROM_COPY, exact: true })).toBeVisible()
  const devtools = await closeAsThePhoneDoes(page)
  await devtools.send('Page.reload')
  await expect.poll(() => shownText(devtools)).toContain(capturedArmor.name)
  expect(await shownText(devtools)).not.toContain(NAME_FROM_COPY)
  await devtools.send('Page.reload')
  await expect.poll(() => shownText(devtools)).toContain(NAME_FROM_COPY)
})
