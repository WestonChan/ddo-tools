export function urlWithoutQueryOrFragment(url: string): string {
  try {
    const parsedUrl = new URL(url)
    return parsedUrl.origin + parsedUrl.pathname
  } catch {
    return url.split(/[?#]/, 1)[0] ?? url
  }
}

function wordWithoutUrlDetails(word: string): string {
  const suffix = word.search(/[?#]/)
  if (suffix < 0) return word
  const beforeSuffix = word.slice(0, suffix)
  if (!beforeSuffix.includes('/') && !/\?\S/.test(word) && !/^[\w.-]+#/.test(word)) return word
  const wrapper = beforeSuffix.match(/^.*[(']/)?.[0] ?? ''
  const closing = wrapper.endsWith('(') ? ')' : "'"
  const punctuation = wrapper && word.endsWith(closing) ? closing : ''
  return wrapper + urlWithoutQueryOrFragment(word.slice(wrapper.length)) + punctuation
}

export function textWithoutUrlDetails(text: string): string {
  if (!/[?#]/.test(text)) return text
  return text.replace(/[^\s"<>;{}]+/g, (word) => {
    if (!/^(?:[\w-]+:)?url\(/i.test(word)) return wordWithoutUrlDetails(word)
    return word
      .split(/(?<=\)),/)
      .map(wordWithoutUrlDetails)
      .join(',')
  })
}
