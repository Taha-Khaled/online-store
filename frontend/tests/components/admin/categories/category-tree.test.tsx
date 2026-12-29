import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { CategoryTree } from '@/components/admin/categories/category-tree'
import { deleteCategoryAction, renameCategoryAction } from '@/lib/admin/categories/actions'
import { CATEGORY_TREE } from '../../../fixtures/admin'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/categories/actions', () => ({ renameCategoryAction: vi.fn(), deleteCategoryAction: vi.fn() }))

const rename = vi.mocked(renameCategoryAction)
const remove = vi.mocked(deleteCategoryAction)
const IN_USE = "This category still has products or subcategories, so it can't be deleted."

function renderTree(categories = CATEGORY_TREE) {
  return render(<CategoryTree categories={categories} />)
}

async function confirmDelete(name: string) {
  await userEvent.click(screen.getByRole('button', { name: `Delete ${name}` }))
  await userEvent.click(within(screen.getByRole('alertdialog', { name: `Delete ${name}?` })).getByRole('button', { name: 'Delete' }))
}

async function openRename(name: string) {
  await userEvent.click(screen.getByRole('button', { name: `Rename ${name}` }))
  return screen.getByRole('textbox', { name: `New name for ${name}` })
}

beforeEach(() => {
  rename.mockReset()
  remove.mockReset()
})

describe('CategoryTree', () => {
  it('shows each category with its slug, children under their parent', () => {
    renderTree()
    const top = within(screen.getByRole('list', { name: 'Categories' }))
      .getAllByRole('listitem')
      .filter((li) => li.parentElement?.getAttribute('aria-label') === 'Categories')
    expect(top.map((li) => li.getAttribute('aria-label'))).toEqual(['Men', 'Shoes', 'Women'])
    const shoes = screen.getByRole('listitem', { name: 'Shoes' })
    expect(within(shoes).getByText('shoes')).toBeInTheDocument()
    expect(within(within(shoes).getByRole('listitem', { name: 'Sneakers' })).getByText('shoes-sneakers')).toBeInTheDocument()
  })

  it('says when there are no categories', () => {
    renderTree([])
    expect(screen.getByText('No categories yet. Create one below.')).toBeInTheDocument()
  })

  describe('rename', () => {
    it('says the slug stays, then renames (AC 9)', async () => {
      rename.mockResolvedValue({ ok: true, notice: 'Renamed to Tees. The slug stays men-t-shirts.' })
      renderTree()
      const input = await openRename('T-Shirts')
      expect(input).toHaveValue('T-Shirts')
      expect(input).toHaveAccessibleDescription('The slug stays men-t-shirts.')
      await userEvent.clear(input)
      await userEvent.type(input, ' Tees ')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(rename).toHaveBeenCalledWith({ categoryId: 4, name: 'Tees' })
      expect(await screen.findByRole('status')).toHaveTextContent('Renamed to Tees. The slug stays men-t-shirts.')
      expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    })

    it('falls back to a plain notice when the action sends none', async () => {
      rename.mockResolvedValue({ ok: true })
      renderTree()
      const input = await openRename('Men')
      await userEvent.type(input, 'swear')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByRole('status')).toHaveTextContent('Renamed to Menswear.')
    })

    it('checks the name in the browser without calling the action', async () => {
      renderTree()
      const input = await openRename('Men')
      await userEvent.clear(input)
      await userEvent.type(input, 'A')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByRole('alert')).toHaveTextContent('Name must be at least 2 characters.')
      expect(input).toHaveAccessibleDescription('Name must be at least 2 characters. The slug stays men.')
      expect(rename).not.toHaveBeenCalled()
    })

    it("shows the action's name error on the field and other failures in the panel", async () => {
      rename.mockResolvedValueOnce({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { name: 'Too long.' } })
      rename.mockResolvedValueOnce({ ok: false, message: 'This category no longer exists.' })
      renderTree()
      await openRename('Men')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Too long.')
      await userEvent.click(screen.getByRole('button', { name: 'Save' }))
      expect(await screen.findByText('This category no longer exists.')).toBeInTheDocument()
    })

    it('cancels without saving and starts again from the current name', async () => {
      renderTree()
      const input = await openRename('Men')
      await userEvent.type(input, 'xyz')
      await userEvent.click(screen.getByRole('button', { name: 'Cancel' }))
      expect(rename).not.toHaveBeenCalled()
      expect(await openRename('Men')).toHaveValue('Men')
    })
  })

  describe('delete', () => {
    it('deletes an unused category after a confirmation', async () => {
      remove.mockResolvedValue({ ok: true })
      renderTree()
      await confirmDelete('Sneakers')
      expect(remove).toHaveBeenCalledWith({ categoryId: 10 })
      expect(await screen.findByRole('status')).toHaveTextContent('Sneakers deleted.')
    })

    it('explains that a category in use cannot be deleted (AC 9)', async () => {
      remove.mockResolvedValue({ ok: false, message: IN_USE })
      renderTree()
      await confirmDelete('Men')
      expect(await screen.findByRole('alert')).toHaveTextContent(IN_USE)
    })

    it('does nothing when the admin keeps the category', async () => {
      renderTree()
      await userEvent.click(screen.getByRole('button', { name: 'Delete Men' }))
      await userEvent.click(screen.getByRole('button', { name: 'Keep category' }))
      expect(remove).not.toHaveBeenCalled()
    })
  })
})

describe('CategoryTree in Arabic', () => {
  const renderArabic = (categories = CATEGORY_TREE) => renderWithI18n(<CategoryTree categories={categories} />, 'ar')

  it('shows the tree in Arabic, keeping names as entered', () => {
    renderArabic()
    expect(screen.getByRole('heading', { name: 'شجرة الأقسام' })).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'الأقسام' })
    expect(within(list).getByRole('list', { name: 'الأقسام الفرعية في Men' })).toHaveClass('ms-6')
    expect(within(list).getAllByText('Men')[0].tagName).toBe('BDI')
    expect(within(list).getByText('men-t-shirts').tagName).toBe('BDI')
  })

  it('says in Arabic when there are no categories', () => {
    renderArabic([])
    expect(screen.getByText('لسه مفيش أقسام. اعمل واحد تحت.')).toBeInTheDocument()
  })

  it('renames a category in Arabic', async () => {
    rename.mockResolvedValue({ ok: true })
    renderArabic()
    await userEvent.click(screen.getByRole('button', { name: 'غير اسم Shoes' }))
    const form = screen.getByRole('form', { name: 'غير اسم Shoes' })
    expect(within(form).getByText(/^الرابط هيفضل/)).toHaveTextContent('الرابط هيفضل shoes.')
    const input = within(form).getByRole('textbox', { name: 'الاسم الجديد لـ Shoes' })
    await userEvent.clear(input)
    await userEvent.click(within(form).getByRole('button', { name: 'احفظ' }))
    expect(within(form).getByRole('alert')).toHaveTextContent('اكتب الاسم.')
    await userEvent.type(input, 'Footwear')
    await userEvent.click(within(form).getByRole('button', { name: 'احفظ' }))
    expect(await screen.findByRole('status')).toHaveTextContent('الاسم بقى Footwear.')
  })

  it('cancels a rename in Arabic', async () => {
    renderArabic()
    await userEvent.click(screen.getByRole('button', { name: 'غير اسم Shoes' }))
    await userEvent.click(screen.getByRole('button', { name: 'إلغاء' }))
    expect(screen.getByRole('button', { name: 'غير اسم Shoes' })).toHaveTextContent('غير الاسم')
  })

  it('deletes a category after an Arabic confirmation', async () => {
    remove.mockResolvedValue({ ok: true })
    renderArabic()
    await userEvent.click(screen.getByRole('button', { name: 'امسح Sneakers' }))
    const dialog = screen.getByRole('alertdialog', { name: 'تمسح Sneakers؟' })
    expect(within(dialog).getByText('مش هتقدر ترجع فيها. والقسم اللي لسه فيه منتجات أو أقسام فرعية مينفعش يتمسح.')).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: 'سيب القسم' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'امسح' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Sneakers اتمسح.')
  })
})
