'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { registerAction } from '@/lib/auth/actions'
import { readGuestCart } from '@/lib/cart/guest-cart-store'
import { authSchemas, type RegisterField, type RegisterInput } from '@/lib/validation/auth-schemas'
import { applyActionFailure, FormError } from './action-failure'
import { FormField } from './form-field'

const FIELDS: readonly RegisterField[] = ['fullName', 'email', 'phone', 'password']

/**
 * Checked in the browser with the API's rules, then sent to the register Server Action.
 * Server errors (e.g. an existing email) land on their fields; the other values stay as typed.
 */
export function RegisterForm({ returnUrl }: Readonly<{ returnUrl?: string }>) {
  const { registerSchema } = authSchemas(useT().validation)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: '', email: '', phone: '', password: '' },
  })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      // The guest cart goes along so the action can merge it after login (006 FR-019).
      const result = await registerAction({ ...values, returnUrl, guestCart: readGuestCart() })
      if (result) setFormError(applyActionFailure(result, FIELDS, setError))
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormError message={formError} />
      <FormField id="register-name" label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
      <FormField id="register-email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <FormField id="register-phone" label="Phone" type="tel" autoComplete="tel" error={errors.phone?.message} {...register('phone')} />
      <FormField
        id="register-password"
        label="Password"
        type="password"
        autoComplete="new-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <p className="-mt-2 text-xs text-muted-foreground">At least 8 characters, with a letter and a digit.</p>
      <Button type="submit" disabled={pending}>
        {pending ? 'Creating account…' : 'Create account'}
      </Button>
    </form>
  )
}
