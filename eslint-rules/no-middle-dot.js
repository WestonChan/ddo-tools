const MIDDLE_DOT = String.fromCodePoint(0xb7)
const UNESCAPED_BACKSLASH = String.raw`(?<!\\)(?:\\\\)*\\`
const CODE_POINT_ESCAPE = String.raw`(?:u00[bB]7|u\{0*[bB]7\}|x[bB]7)`
const HTML_ENTITY = '&(?:middot|#0*183|#[xX]0*[bB]7);'
const WRITTEN_MIDDLE_DOT = new RegExp(
  `${MIDDLE_DOT}|${UNESCAPED_BACKSLASH}${CODE_POINT_ESCAPE}|${HTML_ENTITY}`,
  'g',
)

export const noMiddleDot = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Facts are separated by SeparatedFacts or by ordinary punctuation',
    },
    messages: {
      noMiddleDot:
        'No middle dot: draw facts with SeparatedFacts, or use ordinary punctuation in a sentence, a hint or a name (docs/styling.md).',
    },
    schema: [],
  },
  create(context) {
    const { sourceCode } = context
    return {
      Program() {
        for (const { index, 0: text } of sourceCode.text.matchAll(WRITTEN_MIDDLE_DOT))
          context.report({
            loc: {
              start: sourceCode.getLocFromIndex(index),
              end: sourceCode.getLocFromIndex(index + text.length),
            },
            messageId: 'noMiddleDot',
          })
      },
    }
  },
}
