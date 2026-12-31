import type { AddressSearch } from '../../../lib/addressSearch'
import { commitNumericRange, type NumericRange } from './filterModel'

interface AddressField<Value> {
  defaultValue: Value
  read: (search: AddressSearch) => Value | undefined
  correct: (value: Value) => Value | undefined
  equal: (left: Value, right: Value) => boolean
  write: (search: AddressSearch, value: Value) => void
}

export type AddressForm<List> = { [Key in keyof List]-?: AddressField<List[Key]> }

export interface ListAddress<List> {
  read: (search: AddressSearch) => { list: List; hasList: boolean }
  corrected: <Key extends keyof List>(key: Key, value: List[Key]) => List[Key]
  sameList: (left: List, right: List) => boolean
  search: (list: Partial<List>) => AddressSearch
}

export function listAddress<List>(form: AddressForm<List>): ListAddress<List> {
  const keys = Object.keys(form) as (keyof List)[]
  function corrected<Key extends keyof List>(key: Key, value: List[Key]): List[Key] {
    const field = form[key]
    return field.correct(value) ?? field.defaultValue
  }
  return {
    corrected,
    read(search: AddressSearch) {
      const list = {} as List
      let hasList = false
      for (const key of keys) {
        const field = form[key]
        const value = field.read(search)
        const parsed = value === undefined ? undefined : field.correct(value)
        if (parsed !== undefined) hasList = true
        list[key] = parsed ?? field.defaultValue
      }
      return { list, hasList }
    },
    sameList(left, right) {
      return keys.every((key) =>
        form[key].equal(corrected(key, left[key]), corrected(key, right[key])),
      )
    },
    search(list: Partial<List>): AddressSearch {
      const search: AddressSearch = {}
      for (const key of keys) {
        const selected = list[key]
        if (selected === undefined) continue
        const field = form[key]
        const value = field.correct(selected)
        if (value !== undefined && !field.equal(value, field.defaultValue))
          field.write(search, value)
      }
      return search
    },
  }
}

function singleField<Value>(
  name: string,
  defaultValue: Value,
  parsed: (text: string) => Value | undefined,
  correct: (value: Value) => Value | undefined = (value) => value,
): AddressField<Value> {
  return {
    defaultValue,
    correct,
    equal: Object.is,
    read(search) {
      const text = search[name]?.[0]
      return text === undefined ? undefined : parsed(text)
    },
    write(search, selected) {
      search[name] = [String(selected)]
    },
  }
}

export function textField(name: string): AddressField<string> {
  return singleField(
    name,
    '',
    (text) => text,
    (text) => text.trim() || undefined,
  )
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
      return search[name]
    },
    correct(values) {
      const texts = [...new Set(values.filter((text) => text.trim()))]
      return texts.length ? texts : undefined
    },
    equal(left, right) {
      return left.length === right.length && left.every((value) => right.includes(value))
    },
    write(search, texts) {
      search[name] = texts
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
      return { min: search[minName]?.[0] ?? '', max: search[maxName]?.[0] ?? '' }
    },
    correct({ min, max }) {
      const range = commitNumericRange(min, max, minimum, maximum)
      return range.min || range.max ? range : undefined
    },
    equal(left, right) {
      return left.min === right.min && left.max === right.max
    },
    write(search, { min, max }) {
      if (min) search[minName] = [min]
      if (max) search[maxName] = [max]
    },
  }
}
