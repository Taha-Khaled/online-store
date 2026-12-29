import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { FilterDrawer } from '@/components/catalog/filter-drawer'
import { parseProductQuery } from '@/lib/catalog/product-query'
import { filterOptions } from '../../fixtures/catalog'
import { renderWithI18n } from '../../helpers/i18n'

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }))

describe('FilterDrawer', () => {
  it('has a sidebar for wide screens', () => {
    render(<FilterDrawer query={parseProductQuery({})} options={filterOptions()} />)
    const sidebar = screen.getByRole('complementary', { name: 'Filters' })
    expect(sidebar).toHaveClass('hidden', 'md:block')
    expect(within(sidebar).getByRole('group', { name: 'Colors' })).toBeInTheDocument()
  })

  it('opens the filters in Arabic, with the active count', async () => {
    renderWithI18n(<FilterDrawer query={parseProductQuery({ color: 'Black', featured: 'true' })} options={filterOptions()} />, 'ar')
    expect(screen.getByRole('complementary', { name: 'الفلاتر' })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'الفلاتر (2)' }))
    const dialog = screen.getByRole('dialog', { name: 'الفلاتر' })
    expect(within(dialog).getByText('فلتر المنتجات حسب اللون والمقاس والسعر.')).toBeInTheDocument()
  })

  it('opens from the start side: the right in Arabic, with an Arabic close button at the end', async () => {
    renderWithI18n(<FilterDrawer query={parseProductQuery({})} options={filterOptions()} />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'الفلاتر' }))
    const dialog = screen.getByRole('dialog', { name: 'الفلاتر' })
    expect(dialog).toHaveAttribute('data-side', 'right')
    expect(within(dialog).getByRole('button', { name: 'اقفل' })).toHaveClass('end-3')
  })

  it('opens from the left in English, as before', async () => {
    render(<FilterDrawer query={parseProductQuery({})} options={filterOptions()} />)
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    expect(screen.getByRole('dialog', { name: 'Filters' })).toHaveAttribute('data-side', 'left')
  })

  it('opens the same filters in a drawer on phones', async () => {
    render(<FilterDrawer query={parseProductQuery({})} options={filterOptions()} />)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Filters' }))
    const dialog = screen.getByRole('dialog', { name: 'Filters' })
    expect(within(dialog).getByRole('group', { name: 'Sizes' })).toBeInTheDocument()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('counts the active filters on the drawer button', () => {
    render(
      <FilterDrawer
        query={parseProductQuery({ color: ['Black', 'White'], size: '42', minPrice: '1', maxPrice: '9', featured: 'true' })}
        options={filterOptions()}
      />,
    )
    expect(screen.getByRole('button', { name: 'Filters (6)' })).toBeInTheDocument()
  })
})
