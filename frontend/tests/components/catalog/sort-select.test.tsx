import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SortSelect } from '@/components/catalog/sort-select'
import { parseProductQuery } from '@/lib/catalog/product-query'
import { renderWithI18n } from '../../helpers/i18n'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

beforeEach(() => push.mockReset())

describe('SortSelect', () => {
  it('shows the current sort with readable labels', () => {
    render(<SortSelect query={parseProductQuery({ sort: 'priceDesc' })} />)
    const select = screen.getByRole('combobox', { name: 'Sort by' })
    expect(select).toHaveValue('priceDesc')
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'Newest',
      'Price: low to high',
      'Price: high to low',
      'Name: A to Z',
    ])
  })

  it('labels the sorts in Arabic', () => {
    renderWithI18n(<SortSelect query={parseProductQuery({})} />, 'ar')
    expect(screen.getByRole('combobox', { name: 'رتب حسب' })).toBeInTheDocument()
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual([
      'الأحدث',
      'السعر: من الأرخص للأغلى',
      'السعر: من الأغلى للأرخص',
      'الاسم: من أ لـ ي',
    ])
  })

  it('writes the new sort to the URL and goes back to page 1, keeping the filters', async () => {
    render(<SortSelect query={parseProductQuery({ category: 'shoes', page: '2' })} />)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'Price: low to high')
    expect(push).toHaveBeenCalledWith('/products?category=shoes&sort=priceAsc')
  })

  it('drops the sort parameter when going back to the default', async () => {
    render(<SortSelect query={parseProductQuery({ sort: 'nameAsc' })} />)
    await userEvent.selectOptions(screen.getByRole('combobox', { name: 'Sort by' }), 'Newest')
    expect(push).toHaveBeenCalledWith('/products')
  })

  it('ignores a value that is not a known sort', () => {
    render(<SortSelect query={parseProductQuery({})} />)
    const select = screen.getByRole('combobox', { name: 'Sort by' })
    const injected = document.createElement('option')
    injected.value = 'hacked'
    select.appendChild(injected)
    fireEvent.change(select, { target: { value: 'hacked' } })
    expect(push).not.toHaveBeenCalled()
  })
})
