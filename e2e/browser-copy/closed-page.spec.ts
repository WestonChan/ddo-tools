import { expect, test, type CDPSession, type Page } from '@playwright/test'
import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { PublishedSite } from '../standInPair'
import { pairNaming } from './namedPairs'

const ITEM_ADDRESS = `/resources/items/${capturedArmor.slug}`
const NAME_FROM_COPY = 'Plate from the copy'

async function closeAsThePhoneDoes(page: Page): Promise<CDPSession> {
  const devtools = await page.context().newCDPSession(page)
  await devtools.send('Network.enable')
  await devtools.send('Network.setBlockedURLs', { urls: ['*/v1/*'] })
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

test('after the browser closed the page only a click starts the copy', async ({
  page: downloadingPage,
  context,
}) => {
  const requests: string[] = []
  context.on('request', (request) => {
    if (new URL(request.url()).pathname.startsWith('/v1/')) requests.push(request.url())
  })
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
  let firstVisit: number | undefined
  for (let reload = 0; reload < 2; reload++) {
    await devtools.send('Page.reload')
    const visit = async (): Promise<number> =>
      Number(
        (await devtools.send('Runtime.evaluate', { expression: 'performance.timeOrigin' })).result
          .value,
      )
    if (firstVisit !== undefined) await expect.poll(visit).not.toBe(firstVisit)
    await expect.poll(() => shownText(devtools)).toContain('The browser closed this page')
    expect(await shownText(devtools)).not.toContain(NAME_FROM_COPY)
    firstVisit = await visit()
  }
  await devtools.send('Runtime.evaluate', {
    expression: `Array.from(document.querySelectorAll('button')).find(button=>button.textContent==='Open the game data again').click()`,
  })
  await expect.poll(() => shownText(devtools)).toContain(NAME_FROM_COPY)
  expect(requests).toEqual([])
})
