import { RuleTester, type Rule } from 'eslint'
import tseslint from 'typescript-eslint'
import { capturedApiRejections } from './captured-api-rejections.js'

const tester = new RuleTester({ languageOptions: { parser: tseslint.parser } })
const errors = [{ messageId: 'handWrittenRejection' }]

tester.run('captured-api-rejections', capturedApiRejections as Rule.RuleModule, {
  valid: [
    "capturedRejection('src/lib/api/fixtures/rejected-sort.json')",
    'new Response(JSON.stringify(item))',
    'new Response(JSON.stringify(item), { status: 200 })',
    "new Response('Unavailable', { status: 500 })",
    "new Response('Rate limited', { status: 429 })",
    'Response.json(item)',
    'Response.json(item, { status: 503 })',
    'route.fulfill({ json: item })',
    'route.fulfill({ status: item ? 200 : 500, json: item })',
    "route.fulfill(capturedAnswer('src/lib/api/fixtures/rejected-sort.json'))",
    'expect(responses).toEqual([{ status: 400, body: capturedBody }])',
    "new ApiError('api-http', 400, 'message')",
  ],
  invalid: [
    { code: "new Response('Unknown sort', { status: 400 })", errors },
    { code: 'new Response(JSON.stringify({ error: `unknown set` }), { status: 400 })', errors },
    { code: 'new Response(null, { status: 404 })', errors },
    { code: 'new Response(body, { status: item ? 200 : 404 })', errors },
    { code: 'new Response(body, isMissing ? { status: 404 } : { status: 200 })', errors },
    { code: "new Response(body, { 'status': 400 })", errors },
    { code: 'new Response(body, { status })', errors },
    { code: 'new Response(body, { status: answer.status })', errors },
    { code: 'new Response(body, { status: isMissing ? missingStatus : 200 })', errors },
    { code: 'new Response(body, { status: 404 } as ResponseInit)', errors },
    { code: "Response.json({ error: 'not found' }, { status: 404 })", errors },
    { code: "route.fulfill({ status: 400, body: 'Unknown field: order' })", errors },
    { code: "await route.fulfill({ status: 400, json: { error: 'no' } })", errors },
    { code: 'route.fulfill(isMissing ? { status: 404, json: missing } : { json: item })', errors },
    { code: 'route.fulfill({ status: item ? 200 : 404, json: item ?? missing })', errors },
  ],
})
