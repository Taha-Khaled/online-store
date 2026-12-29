import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { StockEditor } from '@/components/admin/variants/stock-editor'
import { updateStockAction } from '@/lib/admin/variants/actions'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/variants/actions', () => ({ updateStockAction: vi.fn() }))

const action = vi.mocked(updateStockAction)
const onSaved = vi.fn()
const input = () => screen.getByRole('spinbutton', { name: 'Stock for Navy / L' })
const button = (name: string) => screen.getByRole('button', { name })

function renderEditor() {
  render(<StockEditor productId={2} variantId={31} variantLabel="Navy / L" stock={10} version="v1" onSaved={onSaved} />)
}

async function typeStock(value: string) {
  await userEvent.clear(input())
  if (value !== '') await userEvent.type(input(), value)
}

const conflict = (currentStock: number, version: string) => ({
  ok: false as const,
  message: `Stock changed to ${currentStock} since you opened this page.`,
  conflict: { currentStock, version },
})

beforeEach(() => {
  action.mockReset()
  onSaved.mockReset()
})

describe('StockEditor', () => {
  it('saves the number with the version the page loaded', async () => {
    action.mockResolvedValue({ ok: true })
    renderEditor()
    expect(input()).toHaveValue(10)
    await typeStock('25')
    await userEvent.click(button('Save'))
    expect(action).toHaveBeenCalledWith({ productId: 2, variantId: 31, stock: 25, version: 'v1' })
    expect(onSaved).toHaveBeenCalledWith('Stock for Navy / L saved: 25.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    ['', 'Enter the stock.'],
    ['-1', 'Stock must be between 0 and 10,000.'],
    ['10001', 'Stock must be between 0 and 10,000.'],
    ['2.5', 'Stock must be a whole number.'],
  ])('checks %j in the browser without calling the action', async (value, message) => {
    renderEditor()
    await typeStock(value)
    await userEvent.click(button('Save'))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(input()).toHaveAccessibleDescription(message)
    expect(action).not.toHaveBeenCalled()
  })

  it('shows the current stock after a sale and saves nothing by itself (AC 6, SC-003)', async () => {
    action.mockResolvedValue(conflict(9, 'v2'))
    renderEditor()
    await typeStock('25')
    await userEvent.click(button('Save'))
    expect(await screen.findByRole('alert')).toHaveTextContent('Stock changed to 9 since you opened this page.')
    expect(button('Apply 25 anyway')).toBeInTheDocument()
    expect(button('Keep 9')).toBeInTheDocument()
    expect(input()).toBeDisabled()
    expect(button('Save')).toBeDisabled()
    expect(action).toHaveBeenCalledTimes(1)
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('applies the number on purpose with the new version', async () => {
    action.mockResolvedValueOnce(conflict(9, 'v2')).mockResolvedValueOnce({ ok: true })
    renderEditor()
    await typeStock('25')
    await userEvent.click(button('Save'))
    await userEvent.click(await screen.findByRole('button', { name: 'Apply 25 anyway' }))
    expect(action).toHaveBeenLastCalledWith({ productId: 2, variantId: 31, stock: 25, version: 'v2' })
    expect(onSaved).toHaveBeenCalledWith('Stock for Navy / L saved: 25.')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('keeps the current stock without calling the API, and saves later with the new version', async () => {
    action.mockResolvedValueOnce(conflict(9, 'v2')).mockResolvedValueOnce({ ok: true })
    renderEditor()
    await typeStock('25')
    await userEvent.click(button('Save'))
    await userEvent.click(await screen.findByRole('button', { name: 'Keep 9' }))
    expect(input()).toHaveValue(9)
    expect(input()).toBeEnabled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(action).toHaveBeenCalledTimes(1)

    await typeStock('12')
    await userEvent.click(button('Save'))
    expect(action).toHaveBeenLastCalledWith({ productId: 2, variantId: 31, stock: 12, version: 'v2' })
  })

  it('repeats the choice when the stock changes again before applying', async () => {
    action.mockResolvedValueOnce(conflict(9, 'v2')).mockResolvedValueOnce(conflict(7, 'v3')).mockResolvedValueOnce({ ok: true })
    renderEditor()
    await typeStock('25')
    await userEvent.click(button('Save'))
    await userEvent.click(await screen.findByRole('button', { name: 'Apply 25 anyway' }))
    expect(await screen.findByText('Stock changed to 7 since you opened this page.')).toBeInTheDocument()
    expect(button('Keep 7')).toBeInTheDocument()
    expect(action).toHaveBeenCalledTimes(2)
    await userEvent.click(button('Apply 25 anyway'))
    expect(action).toHaveBeenLastCalledWith({ productId: 2, variantId: 31, stock: 25, version: 'v3' })
    expect(action).toHaveBeenCalledTimes(3)
  })

  it('shows other failures', async () => {
    action.mockResolvedValueOnce({ ok: false, message: 'This variant no longer exists.' })
    action.mockResolvedValueOnce({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { stock: 'Too many.' } })
    renderEditor()
    await userEvent.click(button('Save'))
    expect(await screen.findByRole('alert')).toHaveTextContent('This variant no longer exists.')
    await userEvent.click(button('Save'))
    expect(await screen.findByText('Too many.')).toBeInTheDocument()
  })

  it('sends one save for a double click', async () => {
    let finish: (value: { ok: true }) => void = () => {}
    action.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    renderEditor()
    await userEvent.dblClick(button('Save'))
    expect(action).toHaveBeenCalledTimes(1)
    finish({ ok: true })
  })
})

describe('StockEditor in Arabic', () => {
  const renderArabic = () =>
    renderWithI18n(<StockEditor productId={2} variantId={31} variantLabel="Navy / L" stock={10} version="v1" onSaved={onSaved} />, 'ar')
  const arabicInput = () => screen.getByRole('spinbutton', { name: 'مخزون Navy / L' })

  it('saves and reports in Arabic', async () => {
    action.mockResolvedValue({ ok: true })
    renderArabic()
    await userEvent.clear(arabicInput())
    await userEvent.type(arabicInput(), '7')
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }))
    expect(onSaved).toHaveBeenCalledWith('مخزون Navy / L اتحفظ: 7.')
  })

  it('explains a bad number in Arabic', async () => {
    renderArabic()
    await userEvent.clear(arabicInput())
    await userEvent.type(arabicInput(), '2.5')
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }))
    expect(screen.getByRole('alert')).toHaveTextContent('المخزون لازم يكون رقم صحيح.')
    expect(action).not.toHaveBeenCalled()
  })

  it('offers the conflict choices in Arabic', async () => {
    action.mockResolvedValue(conflict(8, 'v2'))
    renderArabic()
    await userEvent.clear(arabicInput())
    await userEvent.type(arabicInput(), '50')
    await userEvent.click(screen.getByRole('button', { name: 'احفظ' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('المخزون بقى 8 من ساعة ما فتحت الصفحة دي.')
    expect(screen.getByRole('button', { name: 'احفظ 50 برضه' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'سيبه 8' }))
    expect(arabicInput()).toHaveValue(8)
  })
})
