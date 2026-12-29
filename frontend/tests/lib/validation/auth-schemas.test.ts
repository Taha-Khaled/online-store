import { describe, expect, it } from 'vitest'
import { ar } from '@/i18n/dictionaries/ar'
import { en } from '@/i18n/dictionaries/en'
import { authSchemas, createPhoneSchema, loginSchema, registerSchema } from '@/lib/validation/auth-schemas'

const valid = { fullName: 'Nour Ali', email: 'nour@example.com', phone: '+20100123', password: 'secret123' }

function registerErrors(change: Partial<Record<keyof typeof valid, string>>) {
  const result = registerSchema.safeParse({ ...valid, ...change })
  if (result.success) return {}
  const errors: Record<string, string> = {}
  for (const issue of result.error.issues) errors[String(issue.path[0])] ??= issue.message
  return errors
}

describe('registerSchema', () => {
  it('accepts valid details and trims text fields', () => {
    expect(registerSchema.parse({ ...valid, fullName: '  Nour Ali ', email: ' nour@example.com ', phone: ' 0100 ' })).toEqual({
      ...valid,
      phone: '0100',
    })
  })

  it.each([
    ['fullName', 'A', 'Full name must be at least 2 characters.'],
    ['fullName', '   ', 'Full name must be at least 2 characters.'],
    ['fullName', 'x'.repeat(101), 'Full name must be at most 100 characters.'],
    ['email', '', 'Email is required.'],
    ['email', 'not-an-email', 'Enter a valid email address.'],
    ['email', `${'a'.repeat(251)}@x.com`, 'Email must be at most 256 characters.'],
    ['phone', '', 'Phone is required.'],
    ['phone', '20a', 'Use digits only, with an optional leading +.'],
    ['phone', '++20', 'Use digits only, with an optional leading +.'],
    ['phone', '20+1', 'Use digits only, with an optional leading +.'],
    ['phone', '٠١٢٣', 'Use digits only, with an optional leading +.'],
    ['phone', '1'.repeat(21), 'Phone must be at most 20 characters.'],
    ['password', 'abc1234', 'Password must be at least 8 characters.'],
    ['password', `a1${'x'.repeat(127)}`, 'Password must be at most 128 characters.'],
    ['password', '12345678', 'Password must contain at least one letter.'],
    ['password', 'abcdefgh', 'Password must contain at least one digit.'],
  ] as const)('rejects %s %j', (field, value, message) => {
    expect(registerErrors({ [field]: value })[field]).toBe(message)
  })

  it.each([
    ['2 and 100 characters of full name', { fullName: 'Al' }],
    ['100-character full name', { fullName: 'x'.repeat(100) }],
    ['20-digit phone with +', { phone: `+${'1'.repeat(19)}` }],
    ['8-character password', { password: 'abcdefg1' }],
    ['128-character password', { password: `a1${'x'.repeat(126)}` }],
    ['letters and digits of another script', { password: 'كلمةسر٣٤٥' }],
  ])('accepts the boundary case: %s', (_case, change) => {
    expect(registerErrors(change)).toEqual({})
  })
})

describe('loginSchema', () => {
  it('only requires both fields (no registration password rules)', () => {
    expect(loginSchema.safeParse({ email: 'customer@store.local', password: 'x' }).success).toBe(true)
  })

  it('requires email and password', () => {
    const result = loginSchema.safeParse({ email: ' ', password: '' })
    expect(result.success).toBe(false)
    expect(result.error?.issues.map((issue) => [issue.path[0], issue.message])).toEqual([
      ['email', 'Email is required.'],
      ['password', 'Password is required.'],
    ])
  })

  it('limits the password to 128 characters', () => {
    expect(loginSchema.safeParse({ email: 'a@b.c', password: 'x'.repeat(128) }).success).toBe(true)
    expect(loginSchema.safeParse({ email: 'a@b.c', password: 'x'.repeat(129) }).success).toBe(false)
  })
})

describe('authSchemas (008 research R7)', () => {
  const messages = (result: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
    result.error?.issues.map((issue) => [issue.path[0], issue.message])

  it('builds the English schemas by default', () => {
    expect(authSchemas(en.validation).loginSchema).toBe(loginSchema)
    expect(authSchemas(en.validation).registerSchema).toBe(registerSchema)
  })

  it('builds each language once', () => {
    expect(authSchemas(ar.validation)).toBe(authSchemas(ar.validation))
  })

  it('gives the login messages in Arabic', () => {
    expect(messages(authSchemas(ar.validation).loginSchema.safeParse({ email: ' ', password: '' }))).toEqual([
      ['email', ar.validation.emailRequired],
      ['password', ar.validation.passwordRequired],
    ])
  })

  it('gives the registration messages in Arabic, with the same rules', () => {
    const result = authSchemas(ar.validation).registerSchema.safeParse({ fullName: 'A', email: 'nope', phone: '20a', password: 'abcdefgh' })
    expect(messages(result)).toEqual([
      ['fullName', ar.validation.fullNameMin],
      ['email', ar.validation.emailFormat],
      ['phone', ar.validation.phoneFormat],
      ['password', ar.validation.passwordDigit],
    ])
    expect(authSchemas(ar.validation).registerSchema.safeParse(valid).success).toBe(true)
  })

  it.each([
    [{ email: '' }, 'email', 'emailRequired'],
    [{ email: `${'a'.repeat(251)}@b.com` }, 'email', 'emailMax'],
    [{ fullName: 'a'.repeat(101) }, 'fullName', 'fullNameMax'],
    [{ phone: '' }, 'phone', 'phoneRequired'],
    [{ phone: '1'.repeat(21) }, 'phone', 'phoneMax'],
    [{ password: 'abc1' }, 'password', 'passwordMin'],
    [{ password: `a1${'x'.repeat(127)}` }, 'password', 'passwordMax'],
    [{ password: '12345678' }, 'password', 'passwordLetter'],
  ] as const)('uses the Arabic message for %j', (change, field, key) => {
    const result = authSchemas(ar.validation).registerSchema.safeParse({ ...valid, ...change })
    expect(result.error?.issues.find((issue) => issue.path[0] === field)?.message).toBe(ar.validation[key])
  })

  it('accepts ASCII digits only in the phone', () => {
    expect(createPhoneSchema(en.validation).safeParse('+20100').success).toBe(true)
    expect(createPhoneSchema(en.validation).safeParse('٠١٠٠').success).toBe(false)
  })
})
