import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { DateRangeForm } from '@/components/admin/date-range-form'
import { REVERSED_MESSAGE, TOO_LONG_MESSAGE } from '@/lib/admin/dashboard/range'
import { renderWithI18n } from '../../helpers/i18n'

const form = () => screen.getByRole('form', { name: 'Date range' })

/** Fires submit like the browser would; returns whether the GET navigation would go ahead. */
function submit(): boolean {
  return fireEvent.submit(form())
}

describe('DateRangeForm', () => {
  it('is a GET form with two date inputs holding the current range', () => {
    render(<DateRangeForm action="/admin" from="2026-11-04" to="2026-12-03" />)
    expect(form()).toHaveAttribute('action', '/admin')
    expect(form()).toHaveAttribute('method', 'get')
    expect(screen.getByLabelText('From')).toHaveAttribute('type', 'date')
    expect(screen.getByLabelText('From')).toHaveValue('2026-11-04')
    expect(screen.getByLabelText('To')).toHaveValue('2026-12-03')
  })

  it('labels the form and its fields in Arabic', () => {
    renderWithI18n(<DateRangeForm action="/admin" from="2026-11-04" to="2026-12-03" />, 'ar')
    expect(screen.getByRole('form', { name: 'الفترة' })).toBeInTheDocument()
    expect(screen.getByLabelText('من')).toHaveValue('2026-11-04')
    expect(screen.getByLabelText('لحد')).toHaveValue('2026-12-03')
    expect(screen.getByRole('button', { name: 'اعرض' })).toBeInTheDocument()
  })

  it('lets a valid range through', () => {
    render(<DateRangeForm action="/admin" from="2026-11-04" to="2026-12-03" />)
    expect(submit()).toBe(true)
    expect(screen.queryByText(REVERSED_MESSAGE)).not.toBeInTheDocument()
  })

  it('stops a reversed range and explains it on the start date (US1-3)', async () => {
    render(<DateRangeForm action="/admin" from="2026-11-04" to="2026-12-03" />)
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-12-10' } })
    expect(submit()).toBe(false)
    expect(screen.getByLabelText('From')).toHaveAccessibleDescription(REVERSED_MESSAGE)
    expect(screen.getByLabelText('From')).toHaveAttribute('aria-invalid', 'true')
  })

  it('stops a range longer than 366 days and explains it on the end date', () => {
    render(<DateRangeForm action="/admin" from="2025-01-01" to="2026-12-03" />)
    expect(submit()).toBe(false)
    expect(screen.getByLabelText('To')).toHaveAccessibleDescription(TOO_LONG_MESSAGE)
  })

  it('explains a bad range in Arabic in the browser', () => {
    renderWithI18n(<DateRangeForm action="/admin" from="2025-01-01" to="2026-12-03" />, 'ar')
    fireEvent.submit(screen.getByRole('form', { name: 'الفترة' }))
    expect(screen.getByLabelText('لحد')).toHaveAccessibleDescription('الفترة متزيدش عن 366 يوم.')
  })

  it("shows the server's message for a range read from the address, and clears it once valid", async () => {
    render(<DateRangeForm action="/admin" from="2026-12-10" to="2026-12-01" error={{ field: 'from', message: REVERSED_MESSAGE }} />)
    expect(screen.getByLabelText('From')).toHaveAccessibleDescription(REVERSED_MESSAGE)
    await userEvent.clear(screen.getByLabelText('From'))
    fireEvent.change(screen.getByLabelText('From'), { target: { value: '2026-11-01' } })
    expect(submit()).toBe(true)
    expect(screen.queryByText(REVERSED_MESSAGE)).not.toBeInTheDocument()
  })
})
