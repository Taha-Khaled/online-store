'use client'

import { zodResolver } from '@hookform/resolvers/zod'
import { type FormEvent, useRef, useState, useTransition } from 'react'
import { useForm } from 'react-hook-form'
import { applyActionFailure, FormError } from '@/components/auth/action-failure'
import { FormField } from '@/components/auth/form-field'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'
import { type ChangedItem, placeOrderAction } from '@/lib/orders/actions'
import { CHECKOUT_FIELDS, type CheckoutInput, createCheckoutSchema } from '@/lib/validation/checkout-schema'
import { ChangedItems } from './changed-items'

/**
 * Shipping details, checked in the browser with the API's rules, then sent to the place-order
 * Server Action. Only the name is prefilled (the shipping phone may differ from the account's).
 * Whatever was typed stays on every failure (spec FR-027).
 */
export function CheckoutForm({ defaultName }: Readonly<{ defaultName: string }>) {
  const checkoutSchema = createCheckoutSchema(useT().validation)
  const [formError, setFormError] = useState<string | null>(null)
  const [changedItems, setChangedItems] = useState<ChangedItem[] | null>(null)
  const [pending, startTransition] = useTransition()
  // Set synchronously, so a second click before React re-renders sends nothing (research R9).
  const submitting = useRef(false)
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CheckoutInput>({
    resolver: zodResolver(checkoutSchema),
    defaultValues: { shippingName: defaultName, shippingPhone: '', city: '', addressLine: '', notes: '' },
  })

  const placeOrder = (values: CheckoutInput) => {
    if (submitting.current) return
    submitting.current = true
    setFormError(null)
    setChangedItems(null)
    startTransition(async () => {
      try {
        // On success the action redirects to the confirmation and returns nothing here.
        const result = await placeOrderAction(values)
        if (!result) return
        if ('changedItems' in result) setChangedItems(result.changedItems)
        else setFormError(applyActionFailure(result, CHECKOUT_FIELDS, setError))
      } finally {
        submitting.current = false
      }
    })
  }

  // handleSubmit is called in the event, so the ref is only ever read when the form is submitted.
  const onSubmit = (event: FormEvent<HTMLFormElement>) => handleSubmit(placeOrder)(event)

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4" aria-label="Shipping details">
      {changedItems && <ChangedItems items={changedItems} />}
      <FormError message={formError} />
      <FormField
        id="checkout-name"
        label="Full name"
        autoComplete="name"
        error={errors.shippingName?.message}
        {...register('shippingName')}
      />
      <FormField
        id="checkout-phone"
        label="Phone"
        type="tel"
        autoComplete="tel"
        error={errors.shippingPhone?.message}
        {...register('shippingPhone')}
      />
      <FormField id="checkout-city" label="City" autoComplete="address-level2" error={errors.city?.message} {...register('city')} />
      <FormField
        id="checkout-address"
        label="Address"
        autoComplete="street-address"
        error={errors.addressLine?.message}
        {...register('addressLine')}
      />
      <FormField id="checkout-notes" label="Notes (optional)" error={errors.notes?.message} {...register('notes')} />
      <p className="text-sm text-muted-foreground">Payment: cash on delivery. You pay when your order arrives.</p>
      <Button type="submit" size="lg" className="h-11" disabled={pending}>
        {pending ? 'Placing your order…' : 'Place order'}
      </Button>
    </form>
  )
}
