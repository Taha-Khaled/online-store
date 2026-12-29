import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ProductForm, SAVED_MESSAGE, SLUG_KEPT_MESSAGE } from '@/components/admin/products/product-form'
import { createProductAction, updateProductAction } from '@/lib/admin/products/actions'
import { CATEGORY_TREE } from '../../../fixtures/admin'
import { ar } from '@/i18n/dictionaries/ar'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/products/actions', () => ({ createProductAction: vi.fn(), updateProductAction: vi.fn() }))

const create = vi.mocked(createProductAction)
const update = vi.mocked(updateProductAction)
const field = (label: string) => screen.getByLabelText(label)
const submit = (name: string) => userEvent.click(screen.getByRole('button', { name }))

const current = {
  name: 'Classic Cotton T-Shirt',
  slug: 'classic-cotton-t-shirt',
  description: 'Soft cotton tee.',
  price: 350,
  categoryId: 4,
  isFeatured: true,
}

async function fillValid() {
  await userEvent.type(field('Name'), 'Test Hoodie')
  await userEvent.type(field('Description'), 'Warm.')
  await userEvent.type(field('Price (EGP)'), '450.5')
  await userEvent.selectOptions(field('Category'), 'T-Shirts')
}

beforeEach(() => {
  create.mockReset()
  update.mockReset()
})

describe('ProductForm — create', () => {
  it('previews the slug the API will generate while the slug is empty', async () => {
    render(<ProductForm categories={CATEGORY_TREE} />)
    expect(screen.getByText('Leave empty to generate it from the name.')).toBeInTheDocument()
    await userEvent.type(field('Name'), 'Café  Crème--Tee')
    const preview = screen.getByText(/^Leave empty to use:/)
    expect(preview).toHaveTextContent('Leave empty to use: cafe-creme-tee')
    expect(within(preview).getByText('cafe-creme-tee').tagName).toBe('BDI')
    await userEvent.type(field('Slug (optional)'), 'my-tee')
    expect(screen.queryByText(/Leave empty/)).not.toBeInTheDocument()
  })

  it('offers only child categories, grouped by parent', () => {
    render(<ProductForm categories={CATEGORY_TREE} />)
    const select = field('Category')
    expect(within(select).getAllByRole('group').map((group) => group.getAttribute('label'))).toEqual(['Men', 'Shoes', 'Women'])
    expect(within(select).getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Choose a category',
      'Shirts',
      'T-Shirts',
      'Sneakers',
      'Tops',
    ])
  })

  it('checks the fields in the browser before sending anything', async () => {
    render(<ProductForm categories={CATEGORY_TREE} />)
    await userEvent.type(field('Name'), '!!')
    await userEvent.type(field('Slug (optional)'), 'filters')
    await submit('Create product')
    expect(await screen.findByText('The name needs at least one letter or digit.')).toBeInTheDocument()
    expect(screen.getByText('This slug is reserved. Choose another one.')).toBeInTheDocument()
    expect(screen.getByText('Enter a price.')).toBeInTheDocument()
    expect(screen.getByText('Choose a category.')).toBeInTheDocument()
    expect(field('Category')).toHaveAttribute('aria-invalid', 'true')
    expect(create).not.toHaveBeenCalled()
  })

  it('shows a description that is too long on its field', async () => {
    render(<ProductForm categories={CATEGORY_TREE} />)
    await fillValid()
    await userEvent.click(field('Description'))
    await userEvent.paste('x'.repeat(2001))
    await submit('Create product')
    expect(await screen.findByText('Description must be at most 2000 characters.')).toBeInTheDocument()
    expect(field('Description')).toHaveAccessibleDescription('Description must be at most 2000 characters.')
  })

  it('sends the details to the create action', async () => {
    create.mockResolvedValue(undefined as never)
    render(<ProductForm categories={CATEGORY_TREE} />)
    await fillValid()
    await userEvent.click(field('Featured'))
    await submit('Create product')
    expect(create).toHaveBeenCalledWith({
      name: 'Test Hoodie',
      slug: '',
      description: 'Warm.',
      price: 450.5,
      categoryId: 4,
      isFeatured: true,
    })
  })

  it.each([
    ['slugAlreadyExists', 'This slug is already used by another product.'],
    ['the reserved filters', "The slug 'filters' is reserved."],
  ])('shows the server error for %s on the slug field and keeps what was typed', async (_, message) => {
    create.mockResolvedValue({ ok: false, message, fieldErrors: { slug: message } })
    render(<ProductForm categories={CATEGORY_TREE} />)
    await fillValid()
    await userEvent.type(field('Slug (optional)'), 'classic-cotton-t-shirt')
    await submit('Create product')
    expect(await screen.findByText(message)).toBeInTheDocument()
    expect(field('Slug (optional)')).toHaveAccessibleDescription(message)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(field('Name')).toHaveValue('Test Hoodie')
    expect(field('Price (EGP)')).toHaveValue(450.5)
  })

  it('shows a failure without field errors at the top', async () => {
    create.mockResolvedValue({ ok: false, message: 'Something went wrong. Please try again.' })
    render(<ProductForm categories={CATEGORY_TREE} />)
    await fillValid()
    await submit('Create product')
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.')
  })

  it('sends one request for a double click', async () => {
    let finish: (value: never) => void = () => {}
    create.mockReturnValue(new Promise((resolve) => (finish = resolve)))
    render(<ProductForm categories={CATEGORY_TREE} />)
    await fillValid()
    await userEvent.dblClick(screen.getByRole('button', { name: 'Create product' }))
    expect(create).toHaveBeenCalledTimes(1)
    expect(screen.getByRole('button', { name: 'Create product' })).toBeDisabled()
    finish(undefined as never)
  })
})

describe('ProductForm — edit', () => {
  it('starts with the current details and slug, and has no preview', () => {
    render(<ProductForm categories={CATEGORY_TREE} product={{ id: 1, values: current }} />)
    expect(field('Name')).toHaveValue('Classic Cotton T-Shirt')
    expect(field('Slug (optional)')).toHaveValue('classic-cotton-t-shirt')
    expect(field('Price (EGP)')).toHaveValue(350)
    expect(field('Category')).toHaveValue('4')
    expect(field('Featured')).toBeChecked()
    expect(screen.queryByText(/Leave empty/)).not.toBeInTheDocument()
  })

  it('says the current slug is kept when the field is cleared', async () => {
    render(<ProductForm categories={CATEGORY_TREE} product={{ id: 1, values: current }} />)
    await userEvent.clear(field('Slug (optional)'))
    expect(screen.getByText(SLUG_KEPT_MESSAGE)).toBeInTheDocument()
    expect(screen.queryByText(/Leave empty/)).not.toBeInTheDocument()
  })

  it('saves through the update action and says so', async () => {
    update.mockResolvedValue({ ok: true })
    render(<ProductForm categories={CATEGORY_TREE} product={{ id: 1, values: current }} />)
    await userEvent.clear(field('Name'))
    await userEvent.type(field('Name'), 'Classic Tee')
    await submit('Save details')
    expect(update).toHaveBeenCalledWith(1, { ...current, name: 'Classic Tee' })
    expect(await screen.findByRole('status')).toHaveTextContent(SAVED_MESSAGE)
  })

  it('shows that the product no longer exists', async () => {
    update.mockResolvedValue({ ok: false, message: 'This product no longer exists.' })
    render(<ProductForm categories={CATEGORY_TREE} product={{ id: 1, values: current }} />)
    await submit('Save details')
    expect(await screen.findByRole('alert')).toHaveTextContent('This product no longer exists.')
  })
})

describe('ProductForm in Arabic', () => {
  it('labels the create form in Arabic and explains problems in Arabic', async () => {
    renderWithI18n(<ProductForm categories={CATEGORY_TREE} />, 'ar')
    expect(screen.getByRole('form', { name: 'بيانات المنتج' })).toBeInTheDocument()
    expect(screen.getByText('سيبه فاضي عشان يتعمل من الاسم.')).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('الاسم'), 'Tee')
    expect(screen.getByText(/^سيبه فاضي عشان يبقى:/)).toHaveTextContent('سيبه فاضي عشان يبقى: tee')
    await userEvent.click(screen.getByRole('button', { name: 'اعمل المنتج' }))
    expect(screen.getByLabelText('السعر (جنيه)')).toHaveAccessibleDescription(ar.admin.products.validation.priceRequired)
    expect(screen.getByLabelText('القسم')).toHaveAccessibleDescription(ar.admin.products.validation.categoryRequired)
    expect(screen.getByRole('option', { name: 'اختار القسم' })).toBeInTheDocument()
    expect(screen.getByLabelText('مميز')).not.toBeChecked()
    expect(create).not.toHaveBeenCalled()
  })

  it('saves in Arabic and keeps the current slug', async () => {
    update.mockResolvedValue({ ok: true })
    renderWithI18n(<ProductForm categories={CATEGORY_TREE} product={{ id: 1, values: current }} />, 'ar')
    await userEvent.clear(screen.getByLabelText('الرابط (اختياري)'))
    expect(screen.getByText('الرابط الحالي هيفضل زي ما هو.')).toBeInTheDocument()
    expect(screen.getByLabelText('الوصف')).toHaveValue('Soft cotton tee.')
    await userEvent.click(screen.getByRole('button', { name: 'احفظ البيانات' }))
    expect(await screen.findByRole('status')).toHaveTextContent('بيانات المنتج اتحفظت.')
  })
})
