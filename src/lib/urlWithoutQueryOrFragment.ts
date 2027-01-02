export function urlWithoutQueryOrFragment(url: string): string {
  return url.split(/[?#]/, 1)[0] ?? url
}

export function textWithoutUrlDetails(text: string): string {
  if (!/[?#]/.test(text)) return text
  return text.replace(/[^\s"<>]+/g, (word) => {
    const prefix = urlWithoutQueryOrFragment(word)
    if (prefix === word) return word
    if (!prefix.includes('/') && !/\?\S/.test(word)) return word
    if (word.startsWith("'") && word.endsWith("'")) return prefix + "'"
    if (word.startsWith('(') && word.endsWith(')')) return prefix + ')'
    return prefix
  })
}

const CSS_URL = /\burl\(\s*(?:"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'|((?:\\.|[^\\)"'\s])*))\s*\)/gi

export function cssWithoutUrlDetails(css: string): string {
  return css.replace(CSS_URL, (reference, doubleQuoted, singleQuoted, unquoted) => {
    const url = doubleQuoted ?? singleQuoted ?? unquoted
    if (url.startsWith('#')) return reference
    return reference.replace(url, () => urlWithoutQueryOrFragment(url))
  })
}
