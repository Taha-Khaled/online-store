import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'

type Tree = { [key: string]: string | Tree }

const PLURAL_KEYS = new Set(['zero', 'one', 'two', 'few', 'many', 'other'])
const ARABIC_FORMS = ['zero', 'one', 'two', 'few', 'many', 'other']

function isPlural(node: Tree): boolean {
  const keys = Object.keys(node)
  return keys.includes('other') && keys.every((key) => PLURAL_KEYS.has(key))
}

/** Every message as [path, value]; plural forms are reported as one entry. */
function entries(node: Tree, path: string[] = []): [string, string | Tree][] {
  return Object.entries(node).flatMap(([key, value]): [string, string | Tree][] => {
    const here = [...path, key]
    if (typeof value === 'string' || isPlural(value)) return [[here.join('.'), value]]
    return entries(value, here)
  })
}

function lookup(node: Tree, path: string): string | Tree | undefined {
  return path.split('.').reduce<string | Tree | undefined>((current, key) => (typeof current === 'object' ? current[key] : undefined), node)
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort()
}

const english = entries(en as unknown as Tree)
const arabic = ar as unknown as Tree

describe('dictionaries', () => {
  it('has the same messages in Arabic as in English', () => {
    expect(english.length).toBeGreaterThan(50)
    const missing = english.filter(([path]) => lookup(arabic, path) === undefined).map(([path]) => path)
    expect(missing).toEqual([])
    expect(entries(arabic).map(([path]) => path).sort()).toEqual(english.map(([path]) => path).sort())
  })

  it('has no empty message in either language', () => {
    const strings = (tree: Tree) => JSON.stringify(tree).match(/"[^"]*"/g) ?? []
    for (const tree of [en as unknown as Tree, arabic]) {
      expect(strings(tree).filter((value) => value === '""')).toEqual([])
    }
  })

  it('actually translates: Arabic messages are written in Arabic', () => {
    const untranslated = entries(arabic)
      .filter(([, value]) => typeof value === 'string' && !/[\u0600-\u06FF]/.test(value))
      .map(([path]) => path)
    expect(untranslated).toEqual([])
  })

  it('keeps every placeholder of the English message', () => {
    for (const [path, value] of english) {
      const translated = lookup(arabic, path)!
      if (typeof value === 'string') {
        expect(placeholders(translated as string), path).toEqual(placeholders(value))
      } else {
        const allowed = new Set(placeholders(value.other as string))
        for (const form of Object.values(translated as Tree) as string[]) {
          expect(placeholders(form).every((name) => allowed.has(name)), `${path}: ${form}`).toBe(true)
        }
      }
    }
  })

  it('gives every Arabic plural message all six forms', () => {
    const plurals = english.filter(([, value]) => typeof value !== 'string')
    expect(plurals.length).toBeGreaterThan(0)
    for (const [path] of plurals) {
      expect(Object.keys(lookup(arabic, path) as Tree).sort(), path).toEqual([...ARABIC_FORMS].sort())
    }
  })
})
