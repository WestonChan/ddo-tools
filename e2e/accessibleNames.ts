import type { Page } from '@playwright/test'

export async function browserAccessibleNames(page: Page, role: string): Promise<string[]> {
  const session = await page.context().newCDPSession(page)
  const { nodes } = await session.send('Accessibility.getFullAXTree')
  await session.detach()
  return nodes.filter((node) => node.role?.value === role).map((node) => node.name!.value)
}
