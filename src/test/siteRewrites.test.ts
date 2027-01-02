import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import openapi from '../lib/api/openapi/v1.json'
import { router } from '../router'

interface SiteRewrite {
  source: string
  destination: string
}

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

const documentedApiPaths = Object.keys(openapi.paths).map((path) =>
  path.replaceAll('{slug}', 'legendary-stygian-wrath'),
)
const pagePaths = Object.keys(router.routesByPath).map((path) => path.replace(/\$\w*/g, 'v1'))

it('keeps every rewrite on the site', () => {
  expect(rewrites.map(({ destination }) => destination)).toEqual(['/index.html'])
})

it('includes the documented API addresses and site pages', () => {
  expect(documentedApiPaths.length).toBeGreaterThan(0)
  expect(pagePaths.length).toBeGreaterThan(1)
})

it.each([
  ...pagePaths,
  ...documentedApiPaths,
  '/v1/',
  '/v1/docs',
  '/v1/docs/',
  '/v1/openapi.json',
  '/v1/not-a-route',
  '/v1',
  '/v10/items',
  '/v2/items',
  '/resources/v1/items',
])('only the site answers %s', (path) => {
  expect(destinationsOf(path)).toEqual(['/index.html'])
})

it('does not rewrite a missing asset', () => {
  expect(destinationsOf('/assets/removed-by-a-deploy.js')).toEqual([])
})
