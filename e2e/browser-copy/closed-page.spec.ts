import { expect, test, type CDPSession } from '@playwright/test'
import capturedArmor from '../../src/features/resources/queries/fixtures/item-beholder-plate-armor.json' with { type: 'json' }
import { PublishedSite } from '../standInPair'
import { pairNaming } from './namedPairs'

const ITEM_ADDRESS = `/resources/items/${capturedArmor.slug}`
const NAME_FROM_COPY = 'Plate from the copy'

async function crashPage(devtools: CDPSession): Promise<void> {
  const crashed = new Promise<void>((resolve) =>
    devtools.once('Inspector.targetCrashed', () => resolve()),
  )
  devtools.send('Page.crash').catch(() => undefined)
  await crashed
}

async function shownText(devtools: CDPSession): Promise<string> {
  const { result } = await devtools.send('Runtime.evaluate', {
    expression: 'document.body.innerText',
  })
  return String(result.value)
}

test('one crash restarts the copy and two crashes require a click through reloads', async ({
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
  const devtools = await context.newCDPSession(page)
  await devtools.send('Inspector.enable')
  await devtools.send('Network.enable')
  await devtools.send('Network.setBlockedURLs', { urls: ['*/v1/*'] })
  await crashPage(devtools)
  await devtools.send('Page.reload')
  await expect.poll(() => shownText(devtools)).toContain(NAME_FROM_COPY)
  await crashPage(devtools)
  let firstVisit: number | undefined
  for (let reload = 0; reload < 2; reload++) {
    await devtools.send('Page.reload')
    const visit = async (): Promise<number> =>
      Number(
        (await devtools.send('Runtime.evaluate', { expression: 'performance.timeOrigin' })).result
          .value,
      )
    if (firstVisit !== undefined) await expect.poll(visit).not.toBe(firstVisit)
    await expect.poll(() => shownText(devtools)).toContain('This page keeps closing')
    expect(await shownText(devtools)).not.toContain(NAME_FROM_COPY)
    firstVisit = await visit()
  }
  await devtools.send('Runtime.evaluate', {
    expression: `Array.from(document.querySelectorAll('button')).find(button=>button.textContent==='Try again').click()`,
  })
  await expect.poll(() => shownText(devtools)).toContain(NAME_FROM_COPY)
  expect(requests).toEqual([])
})
