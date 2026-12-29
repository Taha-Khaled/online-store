'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { loginAction } from '@/lib/auth/actions'
import { readGuestCart } from '@/lib/cart/guest-cart-store'
import { authSchemas, type LoginField, type LoginInput } from '@/lib/validation/auth-schemas'
import { applyActionFailure, FormError } from './action-failure'
import { FormField } from './form-field'

const FIELDS: readonly LoginField[] = ['email', 'password']

/** Checked in the browser with the API's rules, then sent to the login Server Action. */
export function LoginForm({ returnUrl }: Readonly<{ returnUrl?: string }>) {
  const t = useT()
  const { loginSchema } = authSchemas(t.validation)
  const [formError, setFormError] = useState<string | null>(null)
  const [pending, startTransition] = useTransition()
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<LoginInput>({ resolver: zodResolver(loginSchema), defaultValues: { email: '', password: '' } })

  const onSubmit = handleSubmit((values) => {
    setFormError(null)
    startTransition(async () => {
      // The guest cart goes along so the action can merge it after login (006 FR-019).
      const result = await loginAction({ ...values, returnUrl, guestCart: readGuestCart() })
      if (result) setFormError(applyActionFailure(result, FIELDS, setError))
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <FormError message={formError} />
      <FormField id="login-email" label={t.auth.email} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <FormField
        id="login-password"
        label={t.auth.password}
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" disabled={pending}>
        {pending ? t.auth.loggingIn : t.auth.logIn}
      </Button>
    </form>
  )
}
