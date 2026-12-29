import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CategoryForm } from '@/components/admin/categories/category-form'
import { createCategoryAction } from '@/lib/admin/categories/actions'
import { CATEGORY_TREE } from '../../../fixtures/admin'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/categories/actions', () => ({ createCategoryAction: vi.fn() }))

const create = vi.mocked(createCategoryAction)
const nameInput = () => screen.getByLabelText('Name')
const parent = () => screen.getByLabelText('Parent')
const slugPreview = () => screen.getByText(/^Slug:/)
const submit = () => userEvent.click(screen.getByRole('button', { name: 'Create category' }))

beforeEach(() => {
  create.mockReset()
  render(<CategoryForm categories={CATEGORY_TREE} />)
})

describe('CategoryForm', () => {
  it('offers "None" and the top-level categories only, never a child (AC 9)', () => {
    expect(within(parent()).getAllByRole('option').map((o) => o.textContent)).toEqual(['None', 'Men', 'Shoes', 'Women'])
  })

  it('previews the slug the API will make (AC 9)', async () => {
    expect(screen.getByText('The slug is made from the name.')).toBeInTheDocument()
    await userEvent.type(nameInput(), 'Hoodies')
    expect(slugPreview()).toHaveTextContent('Slug: hoodies')
    expect(within(slugPreview()).getByText('hoodies').tagName).toBe('BDI')
    await userEvent.selectOptions(parent(), 'Men')
    expect(slugPreview()).toHaveTextContent('Slug: men-hoodies')
    await userEvent.selectOptions(parent(), 'None')
    expect(slugPreview()).toHaveTextContent('Slug: hoodies')
  })

  it('creates a child category, shows the saved slug and clears the form', async () => {
    create.mockResolvedValue({ ok: true, notice: 'Hoodies created with the slug men-hoodies.' })
    await userEvent.type(nameInput(), 'Hoodies')
    await userEvent.selectOptions(parent(), 'Men')
    await submit()
    expect(create).toHaveBeenCalledWith({ name: 'Hoodies', parentId: 1 })
    expect(await screen.findByRole('status')).toHaveTextContent('Hoodies created with the slug men-hoodies.')
    expect(nameInput()).toHaveValue('')
    expect(parent()).toHaveValue('')
  })

  it('creates a top-level category with no parent', async () => {
    create.mockResolvedValue({ ok: true })
    await userEvent.type(nameInput(), 'Kids')
    await submit()
    expect(create).toHaveBeenCalledWith({ name: 'Kids', parentId: null })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('checks the name in the browser without calling the action', async () => {
    await submit()
    expect(await screen.findByText('Name is required.')).toBeInTheDocument()
    await userEvent.type(nameInput(), '!!')
    await submit()
    expect(await screen.findByText('The name needs at least one letter or digit.')).toBeInTheDocument()
    expect(nameInput()).toHaveAccessibleDescription('The name needs at least one letter or digit.')
    expect(create).not.toHaveBeenCalled()
  })

  it("puts the action's field errors on the fields and keeps what was typed", async () => {
    create.mockResolvedValueOnce({ ok: false, message: 'A category with this slug already exists.', fieldErrors: { name: 'A category with this slug already exists.' } })
    create.mockResolvedValueOnce({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { parentId: 'Choose a top-level category.' } })
    await userEvent.type(nameInput(), 'T-Shirts')
    await userEvent.selectOptions(parent(), 'Men')
    await submit()
    expect(await screen.findByText('A category with this slug already exists.')).toBeInTheDocument()
    expect(nameInput()).toHaveValue('T-Shirts')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    await submit()
    expect(await screen.findByText('Choose a top-level category.')).toBeInTheDocument()
    expect(parent()).toHaveAccessibleDescription('Choose a top-level category.')
  })

  it('shows a failure without field errors above the form', async () => {
    create.mockResolvedValue({ ok: false, message: 'Something went wrong. Please try again.' })
    await userEvent.type(nameInput(), 'Kids')
    await submit()
    expect(await screen.findByRole('alert')).toHaveTextContent('Something went wrong. Please try again.')
  })
})

describe('CategoryForm in Arabic', () => {
  it('labels the form in Arabic, previews the slug and explains problems in Arabic', async () => {
    cleanup()
    renderWithI18n(<CategoryForm categories={CATEGORY_TREE} />, 'ar')
    const form = screen.getByRole('form', { name: 'قسم جديد' })
    expect(within(form).getByText('الرابط بيتعمل من الاسم.')).toBeInTheDocument()
    expect(within(form).getByRole('option', { name: 'مفيش' })).toBeInTheDocument()
    await userEvent.type(within(form).getByLabelText('الاسم'), 'Hoodies')
    await userEvent.selectOptions(within(form).getByLabelText('القسم الرئيسي'), 'Men')
    expect(within(form).getByText(/^الرابط:/)).toHaveTextContent('الرابط: men-hoodies')
    await userEvent.clear(within(form).getByLabelText('الاسم'))
    await userEvent.click(within(form).getByRole('button', { name: 'اعمل القسم' }))
    expect(within(form).getByLabelText('الاسم')).toHaveAccessibleDescription('اكتب الاسم.')
    expect(create).not.toHaveBeenCalled()
  })
})
