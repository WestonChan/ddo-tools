import { CAPTURE_REFUSALS_PATH } from './captured-api.mjs'

export default async function checkApiCaptures({ webServer }) {
  const report = await fetch(new URL(CAPTURE_REFUSALS_PATH, webServer.url), { redirect: 'error' })
  if (report.status !== 204)
    throw new Error(`No capture answered these API requests:\n${await report.text()}`)
}
