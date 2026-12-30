export function isCutShort(text: Element): boolean {
  const range = document.createRange()
  range.selectNodeContents(text)
  return range.getBoundingClientRect().width > text.getBoundingClientRect().width
}

export function setCutTextHint(anchor: HTMLElement, text: Element, wholeText: string): boolean {
  const isCut = isCutShort(text)
  if (isCut) anchor.dataset.tip = wholeText
  else delete anchor.dataset.tip
  return isCut
}
