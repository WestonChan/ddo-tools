import { readFileSync, readdirSync } from 'node:fs'
import { join, relative } from 'node:path'
import stylelint from 'stylelint'
import { expect, it } from 'vitest'

function cssFiles(directory: string): string[] {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const path = join(directory, entry.name)
    return entry.isDirectory() ? cssFiles(path) : entry.name.endsWith('.css') ? [path] : []
  })
}

async function auditedCss(css: string): Promise<{
  layoutDeclarations: string[]
  invalidTokens: string[]
  proxyInsets: { selector: string; property: string; value: string }[]
  rootTokens: Map<string, string>
}> {
  const checked = await stylelint.lint({ code: css, configFile: 'stylelint.config.mjs' })
  const layoutDeclarations = checked.results.flatMap((result) =>
    result.warnings
      .filter((warning) => warning.rule === 'ddo/no-hover-layout')
      .map((warning) => warning.text.replace(/ \(ddo\/no-hover-layout\)$/, '')),
  )
  const invalidTokens: string[] = []
  const proxyInsets: { selector: string; property: string; value: string }[] = []
  const rootTokens = new Map<string, string>()
  const auditRule: stylelint.Rule = Object.assign(
    () => (root: Parameters<ReturnType<stylelint.Rule>>[0]) => {
      root.walkRules((rule) => {
        let selector = rule.selector
        let parent = rule.parent
        while (parent?.type === 'rule') {
          selector = selector.includes('&')
            ? selector.replaceAll('&', parent.selector)
            : `${parent.selector} ${selector}`
          parent = parent.parent
        }
        rule.walkDecls((declaration) => {
          if (declaration.parent !== rule) return
          if (selector === ':root') rootTokens.set(declaration.prop, declaration.value)
          if (/^--focus-ring-proxy-(top|bottom)$/.test(declaration.prop))
            proxyInsets.push({ selector, property: declaration.prop, value: declaration.value })
        })
      })
      root.walkDecls(/^--detail-card-/, (declaration) => {
        const property = declaration.prop
        const value = declaration.value.trim()
        const scale = property.endsWith('-padding')
          ? /^(?:0|var\(--space-[a-z0-9-]+\))(?:\s+(?:0|var\(--space-[a-z0-9-]+\))){0,3}$/
          : property.endsWith('-height')
            ? /^(?:1lh|var\(--space-[a-z0-9-]+\))$/
            : property.endsWith('-size')
              ? /^var\(--fs-[a-z0-9-]+\)$/
              : property.endsWith('-shadow')
                ? /^(?:var\(--(?:shadow|inset|ring|glow)-[a-z0-9-]+\)|none)$/
                : /^(?:0|transparent|none|var\(--(?:space|surface|border)-[a-z0-9-]+\)|1px solid var\(--border-[a-z0-9-]+\)|calc\(var\(--space-[a-z0-9-]+\) \* \d+\))$/
        if (!scale.test(value)) invalidTokens.push(`${property}: ${value}`)
      })
    },
    { ruleName: 'detail-card/no-hover-layout', messages: {} },
  )
  const auditPlugin = stylelint.createPlugin('detail-card/no-hover-layout', auditRule)
  await stylelint.lint({
    code: css,
    config: { plugins: [auditPlugin], rules: { 'detail-card/no-hover-layout': true } },
  })
  return { layoutDeclarations, invalidTokens, proxyInsets, rootTokens }
}

function cssPixels(value: string, tokens: ReadonlyMap<string, string>): number {
  const expression = value
    .replace(/var\((--[\w-]+)\)/g, (_, token: string) => {
      const tokenValue = tokens.get(token)
      if (tokenValue === undefined) throw new Error(`Unknown CSS token: ${token}`)
      return String(cssPixels(tokenValue, tokens))
    })
    .replace(/([\d.]+)rem/g, (_, number: string) => String(Number(number) * 16))
    .replaceAll('px', '')
    .replaceAll('calc', '')
    .replace(/\s/g, '')
  const terms = expression.match(/\d*\.?\d+|[()+*/-]/g) ?? []
  if (terms.join('') !== expression) throw new Error(`Unresolved CSS expression: ${value}`)
  let position = 0
  function factor(): number {
    const term = terms[position++]
    if (term === '-') return -factor()
    if (term === '+') return factor()
    if (term === '(') {
      const result = sum()
      if (terms[position++] !== ')') throw new Error(`Unclosed CSS expression: ${value}`)
      return result
    }
    if (term === undefined || !Number.isFinite(Number(term)))
      throw new Error(`Invalid CSS factor: ${value}`)
    return Number(term)
  }
  function product(): number {
    let result = factor()
    while (terms[position] === '*' || terms[position] === '/') {
      const operator = terms[position++]
      const operand = factor()
      result = operator === '*' ? result * operand : result / operand
    }
    return result
  }
  function sum(): number {
    let result = product()
    while (terms[position] === '+' || terms[position] === '-') {
      const operator = terms[position++]
      const operand = product()
      result = operator === '+' ? result + operand : result - operand
    }
    return result
  }
  const result = sum()
  if (position !== terms.length || !Number.isFinite(result))
    throw new Error(`Invalid CSS expression: ${value}`)
  return result
}

it('bounds every proxy inset and the native ring by the declared vertical reach', async () => {
  const { rootTokens } = await auditedCss(readFileSync('src/index.css', 'utf8'))
  const reach = cssPixels('var(--focus-ring-vertical-reach)', rootTokens)
  const nativeReach = cssPixels(
    'calc(var(--focus-ring-outset) + var(--focus-ring-width))',
    rootTokens,
  )
  expect(nativeReach).toBeLessThanOrEqual(reach)
  for (const path of cssFiles('src')) {
    for (const { selector, property, value } of (await auditedCss(readFileSync(path, 'utf8')))
      .proxyInsets)
      expect(
        -cssPixels(value, rootTokens),
        `${path}: ${selector}: ${property}`,
      ).toBeLessThanOrEqual(reach)
  }
})

it.each([
  '.hover-card .resources-socket-name',
  '.hover-card .resources-craft-cost',
  '.hover-card .a-new-descendant',
  '.hover-card p',
  '.hover-card [data-row-key]',
  '.detail-card--hover > *',
  ':is(.hover-card, .detail-card--hover) .new-piece',
  '[data-hover-card] .new-piece',
  '[class~="hover-card"] .new-piece',
  ':where(.hover-card) > .new-piece',
  ':is(.hover-card .new-piece)',
  '.hover-card .resources\\-socket-name',
  ':nth-child(1 of .hover-card .new-piece)',
])('rejects an ordinary declaration on %s', async (selector) => {
  expect((await auditedCss(`${selector} { display: none }`)).layoutDeclarations).toEqual([
    `${selector}: display`,
  ])
})

it('finds direct and nested hover layout overrides in any stylesheet', async () => {
  expect(
    (await auditedCss('.hover-card .new-piece { --focus-ring-proxy-top: var(--space-1); }'))
      .layoutDeclarations,
  ).toEqual([])
  for (const className of ['cost-line-list', 'cost-line', 'cost-line__name'])
    expect(
      (await auditedCss(`.hover-card .${className} { display: block }`)).layoutDeclarations,
    ).toEqual([`.hover-card .${className}: display`])
  expect(
    (await auditedCss('.hover-card .detail-card__facts { flex-direction: column }'))
      .layoutDeclarations,
  ).toEqual(['.hover-card .detail-card__facts: flex-direction'])
  expect(
    (await auditedCss('.hover-card { & .resources-detail-description { color: red } }'))
      .layoutDeclarations,
  ).toEqual(['.hover-card .resources-detail-description: color'])
  expect(
    (
      await auditedCss(
        '.hover-card, .detail-card--hover { @media (width > 1px) { & > [data-row-key] { display: none } } }',
      )
    ).layoutDeclarations,
  ).toEqual([
    '.hover-card > [data-row-key]: display',
    ' .detail-card--hover > [data-row-key]: display',
  ])
  expect(
    (await auditedCss('.hover-card .new-piece { @media (width > 1px) { display: none } }'))
      .layoutDeclarations,
  ).toEqual(['.hover-card .new-piece: display'])
  expect(
    (await auditedCss('@scope (.hover-card) { .new-piece { display: none } }')).layoutDeclarations,
  ).toEqual(['.hover-card .new-piece: display'])
  expect(
    (
      await auditedCss(
        '@scope (:is(.hover-card, .detail-card--hover)) to (.boundary) { .new-piece { display: none } }',
      )
    ).layoutDeclarations,
  ).toEqual([':is(.hover-card, .detail-card--hover) .new-piece: display'])
  expect(
    (await auditedCss('.hover-card { @scope (.inner) { .new-piece { display: none } } }'))
      .layoutDeclarations,
  ).toEqual(['.hover-card .inner .new-piece: display'])
  expect(
    (
      await auditedCss(
        '.hover-card, .unrelated { padding: var(--space-1) } .hover-card__content { display: flex } :not(.hover-card) .unrelated { display: block }',
      )
    ).layoutDeclarations,
  ).toEqual([])
  expect(
    (await auditedCss('.detail-card { --detail-card-body-padding: 7px }')).invalidTokens,
  ).toEqual(['--detail-card-body-padding: 7px'])
  expect(
    (await auditedCss('.detail-card { --detail-card-kicker-row-height: 21px }')).invalidTokens,
  ).toEqual(['--detail-card-kicker-row-height: 21px'])
})

it('keeps shared detail layout and its tokens on the same scales in every stylesheet', async () => {
  const results = await Promise.all(
    cssFiles('src').map(async (stylesheet) => ({
      stylesheet,
      audit: await auditedCss(readFileSync(stylesheet, 'utf8')),
    })),
  )
  expect(
    results.flatMap(({ stylesheet, audit }) =>
      audit.layoutDeclarations.map((declaration) => `${relative('.', stylesheet)}: ${declaration}`),
    ),
  ).toEqual([])
  expect(
    results.flatMap(({ stylesheet, audit }) =>
      audit.invalidTokens.map((token) => `${relative('.', stylesheet)}: ${token}`),
    ),
  ).toEqual([])
})

it.each([
  ['--detail-card-body-padding', 'var(--space-3) var(--space-3-5)', true],
  ['--detail-card-body-padding', 'var(--space-3) 7px', false],
  ['--detail-card-body-padding', '0 0 0 0 0', false],
  ['--detail-card-header-body-gap', 'var(--space-3) var(--space-3-5)', false],
] as const)('checks the spacing shape of %s: %s', async (property, value, isAllowed) => {
  const { invalidTokens } = await auditedCss(`.detail-card { ${property}: ${value} }`)
  expect(invalidTokens).toEqual(isAllowed ? [] : [`${property}: ${value}`])
})
