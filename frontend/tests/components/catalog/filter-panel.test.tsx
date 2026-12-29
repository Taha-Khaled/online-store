import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { FilterPanel } from '@/components/catalog/filter-panel'
import { parseProductQuery } from '@/lib/catalog/product-query'
import { filterOptions } from '../../fixtures/catalog'
import { renderWithI18n } from '../../helpers/i18n'

const push = vi.fn()
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }))

beforeEach(() => push.mockReset())

const shoes = filterOptions('shoes')

function renderPanel(params: Record<string, string | string[]> = {}, options = shoes) {
  render(<FilterPanel query={parseProductQuery(params)} options={options} />)
}

describe('FilterPanel', () => {
  it('offers only the colors and sizes of the current category', () => {
    renderPanel({ category: 'shoes' })
    const colors = screen.getByRole('group', { name: 'Colors' })
    expect(within(colors).getAllByRole('checkbox').map((box) => box.closest('label')?.textContent)).toEqual(
      shoes.colors.map((c) => c.name),
    )
    const sizes = screen.getByRole('group', { name: 'Sizes' })
    expect(within(sizes).getAllByRole('checkbox')).toHaveLength(8)
    expect(within(sizes).queryByRole('checkbox', { name: 'M' })).not.toBeInTheDocument()
  })

  it('shows the category price range as hints', () => {
    renderPanel()
    expect(screen.getByLabelText('Minimum price')).toHaveAttribute('placeholder', 'From 400')
    expect(screen.getByLabelText('Maximum price')).toHaveAttribute('placeholder', 'To 2200')
  })

  it('labels every control in Arabic, keeping color and size names as entered', async () => {
    renderWithI18n(<FilterPanel query={parseProductQuery({ color: shoes.colors[0].name })} options={shoes} />, 'ar')
    const colors = screen.getByRole('group', { name: 'الألوان' })
    expect(within(colors).getByText(shoes.colors[0].name).tagName).toBe('BDI')
    expect(screen.getByRole('group', { name: 'المقاسات' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'السعر (جنيه)' })).toBeInTheDocument()
    expect(screen.getByLabelText('أقل سعر')).toHaveAttribute('placeholder', 'من 400')
    expect(screen.getByLabelText('أعلى سعر')).toHaveAttribute('placeholder', 'لحد 2200')
    expect(screen.getByRole('checkbox', { name: 'المميز بس' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'امسح الفلاتر' })).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('أقل سعر'), '900')
    await userEvent.type(screen.getByLabelText('أعلى سعر'), '100')
    await userEvent.click(screen.getByRole('button', { name: 'طبق السعر' }))
    expect(screen.getByRole('alert')).toHaveTextContent('أقل سعر مينفعش يكون أكبر من أعلى سعر.')
  })

  it('falls back to Arabic hints when the category has no prices', () => {
    renderWithI18n(<FilterPanel query={parseProductQuery({})} options={{ colors: [], sizes: [], minPrice: null, maxPrice: null }} />, 'ar')
    expect(screen.getByLabelText('أقل سعر')).toHaveAttribute('placeholder', 'من')
    expect(screen.getByLabelText('أعلى سعر')).toHaveAttribute('placeholder', 'لحد')
  })

  it('falls back to plain hints when the category has no prices', () => {
    renderPanel({}, { colors: [], sizes: [], minPrice: null, maxPrice: null })
    expect(screen.getByLabelText('Minimum price')).toHaveAttribute('placeholder', 'Min')
    expect(screen.getByLabelText('Maximum price')).toHaveAttribute('placeholder', 'Max')
    expect(screen.queryByRole('group', { name: 'Colors' })).not.toBeInTheDocument()
    expect(screen.queryByRole('group', { name: 'Sizes' })).not.toBeInTheDocument()
  })

  it('adds a size to the URL and resets the page, keeping search and category', async () => {
    renderPanel({ category: 'shoes', search: 'run', page: '2' })
    await userEvent.click(screen.getByRole('checkbox', { name: '42' }))
    expect(push).toHaveBeenCalledWith('/products?search=run&category=shoes&size=42')
  })

  it('removes a color that was selected', async () => {
    renderPanel({ color: ['Black', 'White'] })
    expect(screen.getByRole('checkbox', { name: 'Black' })).toBeChecked()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Black' }))
    expect(push).toHaveBeenCalledWith('/products?color=White')
  })

  it('adds a color', async () => {
    renderPanel()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Brown' }))
    expect(push).toHaveBeenCalledWith('/products?color=Brown')
  })

  it('toggles featured only', async () => {
    renderPanel()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Featured only' }))
    expect(push).toHaveBeenCalledWith('/products?featured=true')
  })

  it('turns featured off again', async () => {
    renderPanel({ featured: 'true' })
    await userEvent.click(screen.getByRole('checkbox', { name: 'Featured only' }))
    expect(push).toHaveBeenCalledWith('/products')
  })

  it('applies a price range', async () => {
    renderPanel({ sort: 'priceAsc' })
    await userEvent.type(screen.getByLabelText('Minimum price'), '500')
    await userEvent.type(screen.getByLabelText('Maximum price'), '1500')
    await userEvent.click(screen.getByRole('button', { name: 'Apply price' }))
    expect(push).toHaveBeenCalledWith('/products?minPrice=500&maxPrice=1500&sort=priceAsc')
  })

  it('clears a price when its box is emptied', async () => {
    renderPanel({ minPrice: '500', maxPrice: '900' })
    expect(screen.getByLabelText('Minimum price')).toHaveValue(500)
    await userEvent.clear(screen.getByLabelText('Minimum price'))
    await userEvent.click(screen.getByRole('button', { name: 'Apply price' }))
    expect(push).toHaveBeenCalledWith('/products?maxPrice=900')
  })

  it('refuses a minimum above the maximum with a message', async () => {
    renderPanel()
    await userEvent.type(screen.getByLabelText('Minimum price'), '900')
    await userEvent.type(screen.getByLabelText('Maximum price'), '100')
    await userEvent.click(screen.getByRole('button', { name: 'Apply price' }))
    expect(screen.getByRole('alert')).toHaveTextContent('The minimum price must not be above the maximum.')
    expect(push).not.toHaveBeenCalled()

    await userEvent.clear(screen.getByLabelText('Maximum price'))
    await userEvent.click(screen.getByRole('button', { name: 'Apply price' }))
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(push).toHaveBeenCalledWith('/products?minPrice=900')
  })

  it('clears every filter but keeps search, category and sort', async () => {
    renderPanel({ search: 'run', category: 'shoes', sort: 'nameAsc', size: '42', color: 'Black', minPrice: '1', featured: 'true' })
    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }))
    expect(push).toHaveBeenCalledWith('/products?search=run&category=shoes&sort=nameAsc')
  })

  it('hides "Clear filters" when no filter is set', () => {
    renderPanel({ category: 'shoes' })
    expect(screen.queryByRole('button', { name: 'Clear filters' })).not.toBeInTheDocument()
  })
})
