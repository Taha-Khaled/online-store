// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import {
  CHOOSE_IMAGE_MESSAGE,
  checkImageFile,
  IMAGE_ACCEPT,
  IMAGE_COLOR_MESSAGE,
  IMAGE_FILE_MESSAGE,
  MAX_IMAGE_BYTES,
  MAX_UPLOAD_BYTES,
  parseUploadFields,
} from '@/lib/admin/images/upload'

const fileOf = (name: string, type: string, size = 10) => new File([new Uint8Array(size)], name, { type })
const png = (size = 10) => fileOf('shirt.png', 'image/png', size)

function form(entries: [string, string | File][]): FormData {
  const data = new FormData()
  for (const [key, value] of entries) data.append(key, value)
  return data
}

describe('limits', () => {
  it('allows 5 MiB per image and 64 KiB of form overhead', () => {
    expect(MAX_IMAGE_BYTES).toBe(5 * 1024 * 1024)
    expect(MAX_UPLOAD_BYTES).toBe(MAX_IMAGE_BYTES + 64 * 1024)
    expect(IMAGE_ACCEPT).toBe('image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp')
  })
})

describe('checkImageFile (browser)', () => {
  it.each([
    ['a.jpg', 'image/jpeg'],
    ['a.JPEG', 'image/jpeg'],
    ['a.png', 'image/png'],
    ['a.webp', 'image/webp'],
  ])('accepts %s (%s)', (name, type) => {
    expect(checkImageFile(fileOf(name, type))).toBeNull()
  })

  it.each([
    ['notes.jpg', 'text/plain'],
    ['a.gif', 'image/gif'],
    ['a.png.txt', 'image/png'],
    ['png', 'image/png'],
    ['a.jpg', ''],
  ])('refuses %s (%j)', (name, type) => {
    expect(checkImageFile(fileOf(name, type))).toBe(IMAGE_FILE_MESSAGE)
  })

  it('accepts exactly 5 MiB and refuses 0 B and 5 MiB + 1 B', () => {
    expect(checkImageFile(png(MAX_IMAGE_BYTES))).toBeNull()
    expect(checkImageFile(png(0))).toBe(IMAGE_FILE_MESSAGE)
    expect(checkImageFile(png(MAX_IMAGE_BYTES + 1))).toBe(IMAGE_FILE_MESSAGE)
  })

  it('asks for a file when none is chosen', () => {
    expect(checkImageFile(null)).toBe(CHOOSE_IMAGE_MESSAGE)
    expect(checkImageFile(undefined)).toBe(CHOOSE_IMAGE_MESSAGE)
  })
})

describe('parseUploadFields (route)', () => {
  it('reads the file with no color and not main by default', () => {
    const file = png()
    expect(parseUploadFields(form([['file', file]]))).toEqual({ ok: true, value: { file: expect.any(File), colorId: null, isMain: false } })
  })

  it('reads a color and the main flag', () => {
    const result = parseUploadFields(form([['file', png()], ['colorId', '3'], ['isMain', 'true']]))
    expect(result).toMatchObject({ ok: true, value: { colorId: 3, isMain: true } })
    expect(parseUploadFields(form([['file', png()], ['colorId', ''], ['isMain', 'false']]))).toMatchObject({
      ok: true,
      value: { colorId: null, isMain: false },
    })
  })

  it.each(['image/jpeg', 'image/png', 'image/webp'])('accepts the MIME type %s', (type) => {
    expect(parseUploadFields(form([['file', fileOf('x', type)]])).ok).toBe(true)
  })

  it('accepts exactly 5 MiB', () => {
    expect(parseUploadFields(form([['file', png(MAX_IMAGE_BYTES)]])).ok).toBe(true)
  })

  it.each([
    ['0 B', png(0)],
    ['5 MiB + 1 B', png(MAX_IMAGE_BYTES + 1)],
    ['a text file', fileOf('notes.jpg', 'text/plain')],
  ])('refuses %s', (_, file) => {
    expect(parseUploadFields(form([['file', file]]))).toEqual({ ok: false, fieldErrors: { file: IMAGE_FILE_MESSAGE } })
  })

  it.each([
    ['no file', [] as [string, string | File][]],
    ['two files', [['file', png()], ['file', png()]] as [string, string | File][]],
    ['a text field instead of a file', [['file', 'hello']] as [string, string | File][]],
  ])('asks for one image with %s', (_, entries) => {
    expect(parseUploadFields(form(entries))).toEqual({ ok: false, fieldErrors: { file: CHOOSE_IMAGE_MESSAGE } })
  })

  it.each(['0', '-1', 'abc', '1.5', '2147483648'])('refuses the color id %j', (colorId) => {
    expect(parseUploadFields(form([['file', png()], ['colorId', colorId]]))).toEqual({
      ok: false,
      fieldErrors: { colorId: IMAGE_COLOR_MESSAGE },
    })
  })

  it('refuses a file sent as the color id', () => {
    expect(parseUploadFields(form([['file', png()], ['colorId', png()]]))).toMatchObject({ fieldErrors: { colorId: IMAGE_COLOR_MESSAGE } })
  })

  it.each(['yes', 'TRUE', '1', ''])('refuses the main flag %j', (isMain) => {
    expect(parseUploadFields(form([['file', png()], ['isMain', isMain]]))).toEqual({
      ok: false,
      fieldErrors: { isMain: 'Choose whether this image becomes the main one.' },
    })
  })

  it('reports every bad field at once', () => {
    expect(parseUploadFields(form([['colorId', 'x'], ['isMain', 'x']]))).toEqual({
      ok: false,
      fieldErrors: { file: CHOOSE_IMAGE_MESSAGE, colorId: IMAGE_COLOR_MESSAGE, isMain: 'Choose whether this image becomes the main one.' },
    })
  })
})

describe('upload checks in Arabic', () => {
  const m = ar.admin.images.validation

  it('explains the file in Arabic in the browser', () => {
    expect(checkImageFile(undefined, m)).toBe(m.chooseImage)
    expect(checkImageFile(fileOf('notes.txt', 'text/plain'), m)).toBe(m.imageFile)
    expect(checkImageFile(png(), m)).toBeNull()
  })

  it('explains every field in Arabic on the server', () => {
    expect(parseUploadFields(form([['colorId', 'x'], ['isMain', 'maybe']]), m)).toEqual({
      ok: false,
      fieldErrors: { file: m.chooseImage, colorId: m.imageColor, isMain: m.isMain },
    })
    expect(parseUploadFields(form([['file', fileOf('a.gif', 'image/gif')]]), m)).toEqual({ ok: false, fieldErrors: { file: m.imageFile } })
  })
})
