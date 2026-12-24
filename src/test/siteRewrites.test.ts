import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import openapi from '../lib/api/openapi/v1.json'
import { router } from '../router'

interface SiteRewrite {
  source: string
  destination: string
}

const API_ORIGIN = 'https://ddo-data.fly.dev'
const DATABASE_DOWNLOAD_PATH = '/v1/dump.sqlite'

const { rewrites }: { rewrites: SiteRewrite[] } = JSON.parse(readFileSync('vercel.json', 'utf8'))

function sourcePattern(source: string): RegExp {
  const isLiteralPrefixAndOneGroup = /^[\w/]*\([^:{}]*\)$/.test(source)
  if (!isLiteralPrefixAndOneGroup) {
    throw new Error(`${source} uses matcher syntax this test cannot read as a regular expression`)
  }
  return new RegExp(`^${source}$`)
}

function destinationsOf(path: string): string[] {
  return rewrites.flatMap(({ source, destination }) => {
    const pattern = sourcePattern(source)
    return pattern.test(path) ? [path.replace(pattern, destination)] : []
  })
}

const documentedApiPaths = Object.keys(openapi.paths)
  .filter((path) => path !== DATABASE_DOWNLOAD_PATH)
  .map((path) => path.replaceAll('{slug}', 'legendary-stygian-wrath'))

const pagePathsWithV1ForEveryParameter = Object.keys(router.routesByPath).map((path) =>
  path.replace(/\$\w*/g, 'v1'),
)

it('covers the addresses the API documents, the download among them, and the pages', () => {
  expect(documentedApiPaths.length).toBeGreaterThan(0)
  expect(Object.keys(openapi.paths)).toContain(DATABASE_DOWNLOAD_PATH)
  expect(pagePathsWithV1ForEveryParameter.length).toBeGreaterThan(1)
})

it.each([
  ...documentedApiPaths,
  '/v1/',
  '/v1/openapi.json',
  '/v1/not-a-route',
  '/v1/items/dump.sqlite',
  '/v1/dump.sqlite.txt',
  '/v1/docs.json',
  '/v1/items/docs',
])('only the API answers %s, at the same path', (path) => {
  expect(destinationsOf(path)).toEqual([`${API_ORIGIN}${path}`])
})

it.each([
  ...pagePathsWithV1ForEveryParameter,
  '/v1',
  '/v10/items',
  '/v2/items',
  '/resources/v1/items',
])('only the site answers %s', (path) => {
  expect(destinationsOf(path)).toEqual(['/index.html'])
})

it.each([DATABASE_DOWNLOAD_PATH, '/v1/docs', '/v1/docs/', '/assets/removed-by-a-deploy.js'])(
  'nothing answers %s',
  (path) => {
    expect(destinationsOf(path)).toEqual([])
  },
)
