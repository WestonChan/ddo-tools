export function cardNameIn(row: Element): HTMLElement {
  const [name, ...others] = row.querySelectorAll<HTMLElement>('.resources-hover-anchor')
  if (!name || others.length > 0)
    throw new Error(`Expected one name with a card in "${row.textContent}"`)
  return name
}
