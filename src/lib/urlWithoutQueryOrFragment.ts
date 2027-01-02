export function urlWithoutQueryOrFragment(url: string): string {
  try {
    const parsedUrl = new URL(url)
    return parsedUrl.origin + parsedUrl.pathname
  } catch {
    return url.split(/[?#]/, 1)[0] ?? url
  }
}

export function textWithoutUrlDetails(text: string): string {
  if (!/[?#]/.test(text)) return text
  return text.replace(/[^\s"<>;{}]+/g, (word) => {
    const suffix = word.search(/[?#]/)
    if (suffix < 0) return word
    const beforeSuffix = word.slice(0, suffix)
    const path = beforeSuffix.slice(beforeSuffix.lastIndexOf(',') + 1)
    if (!path.includes('/') && !/\?\S/.test(word) && !/^[\w.-]+#/.test(word)) return word
    const wrapper = beforeSuffix.match(/^.*[(']/)?.[0] ?? ''
    const closing = wrapper.endsWith('(') ? ')' : "'"
    const punctuation = wrapper && word.endsWith(closing) ? closing : ''
    return wrapper + urlWithoutQueryOrFragment(word.slice(wrapper.length)) + punctuation
  })
}
