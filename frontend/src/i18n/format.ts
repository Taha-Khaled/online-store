import { createElement, Fragment, type ReactNode } from 'react'
import { formatCairoDate } from '@/lib/format/date'
import { formatMoney } from '@/lib/format/money'
import { type Direction, dir, type Locale } from './config'

// Message helpers (008 research R3). Pure (no server or browser APIs), so the server and the
// I18nProvider share them.

/**
 * A message that depends on a count. English uses `one` and `other`; Arabic also `zero`, `two`, `few`
 * (3–10) and `many` (11–99), chosen by the CLDR rules (Intl.PluralRules). A missing form uses `other`.
 */
export interface PluralForms {
  zero?: string
  one: string
  two?: string
  few?: string
  many?: string
  other: string
}

export type Vars = Record<string, string | number>

const PLACEHOLDER = /\{(\w+)\}/g

/**
 * Marks a data value (a name, slug or order number) as its own direction inside plain text: the
 * text form of `<bdi>` (FR-012), for messages that cannot hold elements.
 */
export function isolate(value: string): string {
  return `\u2068${value}\u2069`
}

/** Fills `{name}` placeholders; unknown ones are left as they are. */
export function interpolate(template: string, vars: Vars = {}): string {
  return template.replace(PLACEHOLDER, (match, name: string) => (name in vars ? String(vars[name]) : match))
}

/**
 * Fills placeholders with React nodes (e.g. an order number in `<bdi>`), keeping the text around
 * them. Returns a fragment.
 */
export function interpolateNodes(template: string, vars: Record<string, ReactNode>): ReactNode {
  const parts = template.split(PLACEHOLDER)
  // split with one capture group: even indexes are text, odd ones placeholder names.
  const children = parts.map((part, index) => (index % 2 === 0 ? part : part in vars ? vars[part] : `{${part}}`))
  return createElement(Fragment, null, ...children)
}

const pluralRules = new Map<Locale, Intl.PluralRules>()

function rulesFor(locale: Locale): Intl.PluralRules {
  let rules = pluralRules.get(locale)
  if (!rules) {
    rules = new Intl.PluralRules(locale)
    pluralRules.set(locale, rules)
  }
  return rules
}

/** The form for `count` with `{count}` (and any other vars) filled in. */
export function plural(locale: Locale, forms: PluralForms, count: number, vars: Vars = {}): string {
  const category = rulesFor(locale).select(count) as keyof PluralForms
  const template = forms[category] ?? forms.other
  return interpolate(template, { count, ...vars })
}

const numberFormats: Record<Locale, Intl.NumberFormat> = {
  en: new Intl.NumberFormat('en-EG'),
  // Latin digits in Arabic, like prices (research R3).
  ar: new Intl.NumberFormat('ar-EG', { numberingSystem: 'latn' }),
}

/** A count or other plain number in the locale's grouping, e.g. 1234 → "1,234". */
export function formatNumber(value: number, locale: Locale = 'en'): string {
  return numberFormats[locale].format(value)
}

/** Everything a component needs to show text in one language. `D` is the dictionary type. */
export interface I18n<D> {
  locale: Locale
  dir: Direction
  t: D
  format: (template: string, vars?: Vars) => string
  plural: (forms: PluralForms, count: number, vars?: Vars) => string
  money: (amount: number) => string
  number: (value: number) => string
  date: (value: string | Date) => string
}

export function createI18n<D>(locale: Locale, dictionary: D): I18n<D> {
  return {
    locale,
    dir: dir(locale),
    t: dictionary,
    format: interpolate,
    plural: (forms, count, vars) => plural(locale, forms, count, vars),
    money: (amount) => formatMoney(amount, locale),
    number: (value) => formatNumber(value, locale),
    date: (value) => formatCairoDate(value, locale),
  }
}
