import { parseId } from '@/lib/admin/id'

// Image upload checks (specs/007-frontend-admin/data-model.md "Form models": Image upload `file`,
// `colorId`, `isMain`; contracts/upload.md). Pure: the upload form uses `checkImageFile` for a
// quick message before sending; the upload route uses `parseUploadFields` on what it received.
// The API stays the authority on the file's content (`invalidImage`).

/** 5 MiB: the API's largest image. */
export const MAX_IMAGE_BYTES = 5_242_880
/** The largest request body the upload route reads: one image plus the form's own overhead. */
export const MAX_UPLOAD_BYTES = MAX_IMAGE_BYTES + 65_536

export const IMAGE_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp']
export const IMAGE_EXTENSIONS: readonly string[] = ['.jpg', '.jpeg', '.png', '.webp']
/** For the file input's `accept`. */
export const IMAGE_ACCEPT = [...IMAGE_TYPES, ...IMAGE_EXTENSIONS].join(',')

export const CHOOSE_IMAGE_MESSAGE = 'Choose an image to upload.'
export const IMAGE_FILE_MESSAGE = 'Use a JPEG, PNG or WebP image of up to 5 MB.'
export const IMAGE_COLOR_MESSAGE = "Choose one of the product's colors."
const IS_MAIN_MESSAGE = 'Choose whether this image becomes the main one.'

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
export function checkImageFile(file: File | null | undefined): string | null {
  if (!file) return CHOOSE_IMAGE_MESSAGE
  if (!hasImageType(file) || !hasImageExtension(file.name) || !hasImageSize(file)) return IMAGE_FILE_MESSAGE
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

function fileError(files: FormDataEntryValue[]): string | null {
  const [file] = files
  if (files.length !== 1 || typeof file === 'string') return CHOOSE_IMAGE_MESSAGE
  return hasImageType(file) && hasImageSize(file) ? null : IMAGE_FILE_MESSAGE
}

/** The route's check of the received form: one image file, an optional color id, the main flag. */
export function parseUploadFields(form: FormData): UploadFieldsResult {
  const files = form.getAll('file')
  const colorId = parseColorId(form.get('colorId'))
  const isMain = parseIsMain(form.get('isMain'))

  const fieldErrors: Record<string, string> = {}
  const fileMessage = fileError(files)
  if (fileMessage) fieldErrors.file = fileMessage
  if (colorId === undefined) fieldErrors.colorId = IMAGE_COLOR_MESSAGE
  if (isMain === undefined) fieldErrors.isMain = IS_MAIN_MESSAGE

  if (fileMessage || colorId === undefined || isMain === undefined) return { ok: false, fieldErrors }
  return { ok: true, value: { file: files[0] as File, colorId, isMain } }
}
