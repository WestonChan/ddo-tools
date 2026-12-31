export type AddressSearch = Record<string, string[]>

export function parsedAddressSearch(search: string): AddressSearch {
  const values: AddressSearch = Object.create(null)
  for (const [name, text] of new URLSearchParams(search)) {
    ;(values[name] ??= []).push(text)
  }
  return values
}

export function addressSearchString(search: AddressSearch): string {
  const parameters = new URLSearchParams()
  for (const [name, values] of Object.entries(search)) {
    for (const text of values) parameters.append(name, text)
  }
  return parameters.size ? `?${parameters}` : ''
}
