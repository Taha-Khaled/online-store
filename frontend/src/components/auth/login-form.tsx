'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { Button } from '@/components/ui/button'
import { loginAction } from '@/lib/auth/actions'
import { type LoginField, type LoginInput, loginSchema } from '@/lib/validation/auth-schemas'
import { FormField } from './form-field'

const FIELDS: readonly LoginField[] = ['email', 'password']

/** Checked in the browser with the API's rules, then sent to the login Server Action. */
export function LoginForm({ returnUrl }: Readonly<{ returnUrl?: string }>) {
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
      const result = await loginAction({ ...values, returnUrl })
      if (!result) return
      for (const field of FIELDS) {
        const message = result.fieldErrors?.[field]
        if (message) setError(field, { message })
      }
      setFormError(result.formError ?? null)
    })
  })

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {formError && (
        <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive">
          {formError}
        </p>
      )}
      <FormField id="login-email" label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
      <FormField
        id="login-password"
        label="Password"
        type="password"
        autoComplete="current-password"
        error={errors.password?.message}
        {...register('password')}
      />
      <Button type="submit" disabled={pending}>
        {pending ? 'Logging in…' : 'Log in'}
      </Button>
    </form>
  )
}
