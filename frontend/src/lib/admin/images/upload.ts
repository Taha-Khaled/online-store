import { adminEn } from '@/i18n/dictionaries/admin-en'
import { parseId } from '@/lib/admin/id'

// Image upload checks (specs/007-frontend-admin/data-model.md "Form models": Image upload `file`,
// `colorId`, `isMain`; contracts/upload.md). Pure: the upload form uses `checkImageFile` for a
// quick message before sending; the upload route uses `parseUploadFields` on what it received.
// The API stays the authority on the file's content (`invalidImage`). Messages come in the visitor's
// language (English by default).

/** 5 MiB: the API's largest image. */
export const MAX_IMAGE_BYTES = 5_242_880
/** The largest request body the upload route reads: one image plus the form's own overhead. */
export const MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES + 65_536

export const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']
export const IMAGE_EXTENSIONS: readonly string[] = ['.jpg', '.jpeg', '.png', '.webp']
/** For the file input's `accept`. */
export const IMAGE_ACCEPT = [...IMAGE_TYPES, ...IMAGE_EXTENSIONS].join(',')

export type UploadMessages = typeof adminEn.images.validation

const EN = adminEn.images.validation

export const CHOOSE_IMAGE_MESSAGE = EN.chooseImage
export const IMAGE_FILE_MESSAGE = EN.imageFile
export const IMAGE_COLOR_MESSAGE = EN.imageColor

export interface UploadFields {
  file: File
  colorId: number | null
  isMain: boolean
}

export type UploadFieldsResult = { ok: true; value: UploadFields } | { ok: false; fieldErrors: Record<string, string> }

const hasImageSize = (file: File) => file.size >= 1 && file.size <= MAX_IMAGE_BYTES
const hasImageType = (file: File) => IMAGE_TYPES.includes(file.type)

function hasImageExtension(name: string): boolean {
  const dot = name.lastIndexOf('.')
  return dot >= 0 && IMAGE_EXTENSIONS.includes(name.slice(dot).toLowerCase())
}

/** The browser's check before sending: the file message, or null when the file may be sent. */
export function checkImageFile(file: File | null | undefined, m: UploadMessages = EN): string | null {
  if (!file) return m.chooseImage
  if (!hasImageType(file) || !hasImageExtension(file.name) || !hasImageSize(file)) return m.imageFile
  return null
}

function parseColorId(value: FormDataEntryValue | null): number | null | undefined {
  if (value === null || value === '') return null
  if (typeof value !== 'string') return undefined
  return parseId(value) ?? undefined
}

function parseIsMain(value: FormDataEntryValue | null): boolean | undefined {
  if (value === null || value === 'false') return false
  if (value === 'true') return true
  return undefined
}

function fileError(files: FormDataEntryValue[], m: UploadMessages): string | null {
  const [file] = files
  if (files.length !== 1 || typeof file === 'string') return m.chooseImage
  return hasImageType(file) && hasImageSize(file) ? null : m.imageFile
}

/** The route's check of the received form: one image file, an optional color id, the main flag. */
export function parseUploadFields(form: FormData, m: UploadMessages = EN): UploadFieldsResult {
  const files = form.getAll('file')
  const colorId = parseColorId(form.get('colorId'))
  const isMain = parseIsMain(form.get('isMain'))

  const fieldErrors: Record<string, string> = {}
  const fileMessage = fileError(files, m)
  if (fileMessage) fieldErrors.file = fileMessage
  if (colorId === undefined) fieldErrors.colorId = m.imageColor
  if (isMain === undefined) fieldErrors.isMain = m.isMain

  if (fileMessage || colorId === undefined || isMain === undefined) return { ok: false, fieldErrors }
  return { ok: true, value: { file: files[0] as File, colorId, isMain } }
}
