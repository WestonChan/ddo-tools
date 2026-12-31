import type { AddressSearch } from '../../../lib/addressSearch'
import { commitNumericRange, type NumericRange } from './filterModel'

interface AddressField<Value> {
  defaultValue: Value
  read: (search: AddressSearch) => Value | undefined
  write: (search: AddressSearch, value: Value) => void
}

export type AddressForm<List> = { [Key in keyof List]-?: AddressField<List[Key]> }

export interface ListAddress<List> {
  read: (search: AddressSearch) => { list: List; hasList: boolean }
  search: (list: Partial<List>) => AddressSearch
}

export function listAddress<List>(form: AddressForm<List>): ListAddress<List> {
  const keys = Object.keys(form) as (keyof List)[]
  return {
    read(search: AddressSearch) {
      const list = {} as List
      let hasList = false
      for (const key of keys) {
        const field = form[key]
        const parsed = field.read(search)
        if (parsed !== undefined) hasList = true
        list[key] = parsed ?? field.defaultValue
      }
      return { list, hasList }
    },
    search(list: Partial<List>): AddressSearch {
      const search: AddressSearch = {}
      for (const key of keys) {
        const selected = list[key]
        if (selected !== undefined && selected !== form[key].defaultValue)
          form[key].write(search, selected)
      }
      return search
    },
  }
}

function singleField<Value>(
  name: string,
  defaultValue: Value,
  parsed: (text: string) => Value | undefined,
): AddressField<Value> {
  return {
    defaultValue,
    read(search) {
      const text = search[name]?.[0]
      return text?.trim() ? parsed(text) : undefined
    },
    write(search, selected) {
      search[name] = [String(selected)]
    },
  }
}

export function textField(name: string): AddressField<string> {
  return singleField(name, '', (text) => text)
}

export function choiceField<const Choice extends string>(
  name: string,
  choices: readonly Choice[],
  defaultValue: Choice,
): AddressField<Choice> {
  return singleField(name, defaultValue, (text) => choices.find((choice) => choice === text))
}

export function booleanField(name: string, isDefault: boolean): AddressField<boolean> {
  return singleField(name, isDefault, (text) =>
    text === 'true' ? true : text === 'false' ? false : undefined,
  )
}

export function textsField(name: string): AddressField<string[]> {
  return {
    defaultValue: [],
    read(search) {
      const texts = [...new Set(search[name]?.filter((text) => text.trim()))]
      return texts.length ? texts : undefined
    },
    write(search, texts) {
      if (texts.length) search[name] = texts
    },
  }
}

export function rangeField(
  minName: string,
  maxName: string,
  { minimum, maximum }: { minimum: number; maximum: number },
): AddressField<NumericRange> {
  return {
    defaultValue: { min: '', max: '' },
    read(search) {
      const range = commitNumericRange(
        search[minName]?.[0] ?? '',
        search[maxName]?.[0] ?? '',
        minimum,
        maximum,
      )
      return range.min || range.max ? range : undefined
    },
    write(search, { min, max }) {
      if (min) search[minName] = [min]
      if (max) search[maxName] = [max]
    },
  }
}
