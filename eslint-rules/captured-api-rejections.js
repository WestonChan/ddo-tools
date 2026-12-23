const RATE_LIMIT_STATUS = 429

function possibleValues(expression) {
  if (!expression) return []
  if (expression.type === 'ConditionalExpression')
    return [...possibleValues(expression.consequent), ...possibleValues(expression.alternate)]
  if (expression.type === 'TSAsExpression' || expression.type === 'TSSatisfiesExpression')
    return possibleValues(expression.expression)
  return [expression]
}

function canBeRejection(status) {
  return possibleValues(status).some(
    ({ type, value }) =>
      type !== 'Literal' || (value >= 400 && value < 500 && value !== RATE_LIMIT_STATUS),
  )
}

export const capturedApiRejections = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      handWrittenRejection:
        'Answer with the API’s own rejection: capturedRejection(file) in Vitest, route.fulfill(capturedAnswer(file)) in Playwright, both from src/test/capturedAnswer.ts. Write any other status as a number.',
    },
  },
  create(context) {
    function reportRejections(answerOptions) {
      for (const answer of possibleValues(answerOptions)) {
        const status = answer.properties?.find(
          (property) => (property.key?.name ?? property.key?.value) === 'status',
        )
        if (status && canBeRejection(status.value))
          context.report({ node: status, messageId: 'handWrittenRejection' })
      }
    }
    return {
      'NewExpression[callee.name="Response"]'(response) {
        reportRejections(response.arguments[1])
      },
      'CallExpression[callee.object.name="Response"][callee.property.name="json"]'(response) {
        reportRejections(response.arguments[1])
      },
      'CallExpression[callee.property.name="fulfill"]'(call) {
        reportRejections(call.arguments[0])
      },
    }
  },
}
