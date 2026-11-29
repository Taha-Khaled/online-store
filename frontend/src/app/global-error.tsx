'use client'

import { ErrorMessage } from '@/components/layout/error-message'
import { STORE_NAME } from '@/lib/site'
import './globals.css'

/** Replaces the root layout when the layout itself fails (contracts/routes.md). */
export default function GlobalError({ retry }: Readonly<{ error: unknown; retry: () => void }>) {
  return (
    <html lang="en" dir="ltr">
      <body>
        <title>{`Something went wrong | ${STORE_NAME}`}</title>
        <main>
          <ErrorMessage retry={retry} />
        </main>
      </body>
    </html>
  )
}
