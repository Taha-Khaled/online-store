'use client'

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { useT } from '@/i18n/client'

interface ClearCartButtonProps {
  onConfirm: () => void
  disabled?: boolean
}

/** "Clear cart", only after the user confirms (spec FR-014). */
export function ClearCartButton({ onConfirm, disabled = false }: Readonly<ClearCartButtonProps>) {
  const { cart } = useT()
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="outline" disabled={disabled}>
          {cart.clear}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{cart.clearTitle}</AlertDialogTitle>
          <AlertDialogDescription>{cart.clearBody}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>{cart.keepItems}</AlertDialogCancel>
          <AlertDialogAction variant="destructive" onClick={onConfirm}>
            {cart.clear}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
