import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { VariantsTable } from '@/components/admin/variants/variants-table'
import { addVariantAction, deleteVariantAction, updateStockAction } from '@/lib/admin/variants/actions'
import { adminProduct, COLORS, SIZES } from '../../../fixtures/admin'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/variants/actions', () => ({
  addVariantAction: vi.fn(),
  deleteVariantAction: vi.fn(),
  updateStockAction: vi.fn(),
}))

const add = vi.mocked(addVariantAction)
const remove = vi.mocked(deleteVariantAction)
const update = vi.mocked(updateStockAction)
const { variants } = adminProduct()

function renderTable(list = variants) {
  return render(<VariantsTable productId={1} variants={list} colors={COLORS} sizes={SIZES} />)
}

async function confirmDelete(label: string) {
  await userEvent.click(screen.getByRole('button', { name: `Delete ${label}` }))
  const dialog = screen.getByRole('alertdialog', { name: `Delete ${label}?` })
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }))
}

beforeEach(() => {
  add.mockReset()
  remove.mockReset()
  update.mockReset()
})

describe('VariantsTable', () => {
  it('lists color, size, SKU and the exact stock of each variant', () => {
    renderTable()
    const rows = within(screen.getByRole('table', { name: 'Variants' })).getAllByRole('row').slice(1)
    expect(rows.map((row) => within(row).getAllByRole('cell').slice(0, 3).map((cell) => cell.textContent))).toEqual([
      ['Black', 'M', 'MTS-001-BLK-M'],
      ['Black', 'L', 'MTS-001-BLK-L'],
    ])
    expect(screen.getByRole('spinbutton', { name: 'Stock for Black / M' })).toHaveValue(1)
    expect(screen.getByRole('spinbutton', { name: 'Stock for Black / L' })).toHaveValue(10)
  })

  it('says when there are no variants', () => {
    renderTable([])
    expect(screen.getByText('No variants yet. Add one below.')).toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
  })

  it('shows a saved stock in the panel', async () => {
    update.mockResolvedValue({ ok: true })
    renderTable()
    await userEvent.click(within(screen.getByRole('form', { name: 'Stock for Black / M' })).getByRole('button', { name: 'Save' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Stock for Black / M saved: 1.')
  })

  it('restarts a stock editor from the server values when its version changes', async () => {
    const { rerender } = renderTable()
    await userEvent.clear(screen.getByRole('spinbutton', { name: 'Stock for Black / L' }))
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Stock for Black / L' }), '4')
    rerender(<VariantsTable productId={1} variants={[variants[0], { ...variants[1], stock: 8, version: 'v2' }]} colors={COLORS} sizes={SIZES} />)
    expect(screen.getByRole('spinbutton', { name: 'Stock for Black / L' })).toHaveValue(8)
  })

  describe('delete', () => {
    it('deletes after a confirmation', async () => {
      remove.mockResolvedValue({ ok: true })
      renderTable()
      await confirmDelete('Black / M (MTS-001-BLK-M)')
      expect(remove).toHaveBeenCalledWith({ productId: 1, variantId: 11 })
      expect(await screen.findByRole('status')).toHaveTextContent('Black / M (MTS-001-BLK-M) deleted.')
    })

    it("explains that an ordered variant can't be deleted (AC 7)", async () => {
      const message = "This variant has been ordered, so it can't be deleted. Set its stock to 0 instead."
      remove.mockResolvedValue({ ok: false, message })
      renderTable()
      await confirmDelete('Black / L (MTS-001-BLK-L)')
      expect(await screen.findByRole('alert')).toHaveTextContent(message)
    })

    it('says when the last variant took the product out of the store', async () => {
      const notice = "That was the product's last variant, so the product was deactivated."
      remove.mockResolvedValue({ ok: true, notice })
      const { rerender } = renderTable([variants[0]])
      await confirmDelete('Black / M (MTS-001-BLK-M)')
      expect(await screen.findByRole('status')).toHaveTextContent(notice)
      rerender(<VariantsTable productId={1} variants={[]} colors={COLORS} sizes={SIZES} />)
      expect(screen.getByRole('status')).toHaveTextContent(notice)
    })

    it('does nothing when the admin keeps the variant', async () => {
      renderTable()
      await userEvent.click(screen.getByRole('button', { name: 'Delete Black / M (MTS-001-BLK-M)' }))
      await userEvent.click(screen.getByRole('button', { name: 'Keep variant' }))
      expect(remove).not.toHaveBeenCalled()
    })
  })

  describe('add', () => {
    const form = () => within(screen.getByRole('form', { name: 'Add a variant' }))

    async function fill(color: string, size: string, stock: string) {
      await userEvent.selectOptions(form().getByLabelText('Color'), color)
      await userEvent.selectOptions(form().getByLabelText('Size'), size)
      await userEvent.type(form().getByLabelText('Starting stock'), stock)
    }

    it('offers the colors and sizes from the lookups', () => {
      renderTable()
      expect(within(form().getByLabelText('Color')).getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Choose a color',
        'Black',
        'White',
        'Navy',
      ])
      expect(within(form().getByLabelText('Size')).getAllByRole('option').map((o) => o.textContent)).toEqual([
        'Choose a size',
        'XS',
        'S',
        'M',
        'L',
        'XL',
      ])
    })

    it('adds a variant and clears the form', async () => {
      add.mockResolvedValue({ ok: true })
      renderTable()
      await fill('White', 'M', '10')
      await userEvent.click(form().getByRole('button', { name: 'Add variant' }))
      expect(add).toHaveBeenCalledWith({ productId: 1, colorId: 2, sizeId: 3, stock: 10 })
      expect(await screen.findByRole('status')).toHaveTextContent('White / M added.')
      expect(form().getByLabelText('Color')).toHaveValue('')
    })

    it('checks the fields in the browser first', async () => {
      renderTable()
      await userEvent.click(form().getByRole('button', { name: 'Add variant' }))
      expect(await form().findByText('Choose a color.')).toBeInTheDocument()
      expect(form().getByText('Choose a size.')).toBeInTheDocument()
      expect(form().getByText('Enter the stock.')).toBeInTheDocument()
      expect(form().getByLabelText('Color')).toHaveAttribute('aria-invalid', 'true')
      expect(add).not.toHaveBeenCalled()
    })

    it('says when the product already has that color and size, keeping the choice', async () => {
      add.mockResolvedValue({ ok: false, message: 'This product already has that color and size.' })
      renderTable()
      await fill('Black', 'M', '3')
      await userEvent.click(form().getByRole('button', { name: 'Add variant' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('This product already has that color and size.')
      expect(form().getByLabelText('Color')).toHaveValue('1')
    })

    it("puts the API's field errors on the fields", async () => {
      add.mockResolvedValue({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { colorId: 'Unknown color.' } })
      renderTable()
      await fill('Navy', 'S', '1')
      await userEvent.click(form().getByRole('button', { name: 'Add variant' }))
      expect(await form().findByText('Unknown color.')).toBeInTheDocument()
    })
  })
})

describe('VariantsTable in Arabic', () => {
  it('shows the variants in Arabic, keeping color, size and SKU as entered', () => {
    renderWithI18n(<VariantsTable productId={1} variants={variants} colors={COLORS} sizes={SIZES} />, 'ar')
    expect(screen.getByRole('heading', { name: 'الأنواع' })).toBeInTheDocument()
    const table = screen.getByRole('table', { name: 'الأنواع' })
    expect(within(table).getAllByRole('columnheader').map((header) => header.textContent)).toEqual(['اللون', 'المقاس', 'الكود', 'المخزون', 'إجراءات'])
    expect(within(table).getByText('MTS-001-BLK-M').tagName).toBe('BDI')
    expect(within(table).getByRole('spinbutton', { name: 'مخزون Black / M' })).toHaveValue(1)
  })

  it('says in Arabic when there are no variants', () => {
    renderWithI18n(<VariantsTable productId={1} variants={[]} colors={COLORS} sizes={SIZES} />, 'ar')
    expect(screen.getByText('لسه مفيش أنواع. ضيف واحد تحت.')).toBeInTheDocument()
  })

  it('adds a variant in Arabic', async () => {
    add.mockResolvedValue({ ok: true })
    renderWithI18n(<VariantsTable productId={1} variants={variants} colors={COLORS} sizes={SIZES} />, 'ar')
    const form = screen.getByRole('form', { name: 'ضيف نوع' })
    await userEvent.click(within(form).getByRole('button', { name: 'ضيف النوع' }))
    expect(within(form).getByLabelText('اللون')).toHaveAccessibleDescription('اختار اللون.')
    expect(within(form).getByLabelText('المقاس')).toHaveAccessibleDescription('اختار المقاس.')
    expect(within(form).getByLabelText('المخزون في الأول')).toHaveAccessibleDescription('اكتب المخزون.')
    await userEvent.selectOptions(within(form).getByLabelText('اللون'), 'White')
    await userEvent.selectOptions(within(form).getByLabelText('المقاس'), 'S')
    await userEvent.type(within(form).getByLabelText('المخزون في الأول'), '4')
    await userEvent.click(within(form).getByRole('button', { name: 'ضيف النوع' }))
    expect(await screen.findByRole('status')).toHaveTextContent('White / S اتضاف.')
  })

  it('deletes a variant after an Arabic confirmation', async () => {
    remove.mockResolvedValue({ ok: true })
    renderWithI18n(<VariantsTable productId={1} variants={variants} colors={COLORS} sizes={SIZES} />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'امسح Black / M (MTS-001-BLK-M)' }))
    const dialog = screen.getByRole('alertdialog', { name: 'تمسح Black / M (MTS-001-BLK-M)؟' })
    expect(within(dialog).getByText('مش هتقدر ترجع فيها. والنوع اللي اتطلب قبل كده مينفعش يتمسح.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'سيب النوع' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'امسح' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Black / M (MTS-001-BLK-M) اتمسح.')
  })
})
