import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { CategoryMenu } from '@/components/layout/category-menu'
import { categories } from '../../fixtures/catalog'
import { renderWithI18n } from '../../helpers/i18n'

function renderMenu() {
  render(
    <div>
      <CategoryMenu categories={categories} />
      <p>Outside</p>
    </div>,
  )
  return screen.getByRole('button', { name: 'Categories' })
}

describe('CategoryMenu', () => {
  it('opens in Arabic, keeping category names as entered', async () => {
    renderWithI18n(<CategoryMenu categories={categories} />, 'ar')
    await userEvent.click(screen.getByRole('button', { name: 'الأقسام' }))
    const nav = screen.getByRole('navigation', { name: 'الأقسام' })
    expect(within(nav).getByRole('link', { name: 'Shoes' }).firstElementChild?.tagName).toBe('BDI')
  })

  it('starts closed', () => {
    const button = renderMenu()
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('navigation', { name: 'Categories' })).not.toBeInTheDocument()
  })

  it('shows Men, Women and Shoes with their children as product-list links', async () => {
    const button = renderMenu()
    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'true')

    const nav = screen.getByRole('navigation', { name: 'Categories' })
    expect(button).toHaveAttribute('aria-controls', nav.id)
    const links = within(nav).getAllByRole('link')
    expect(links.map((link) => link.textContent)).toEqual([
      'Men', 'T-Shirts', 'Shirts', 'Pants',
      'Women', 'Dresses', 'Tops', 'Pants',
      'Shoes', 'Sneakers', 'Formal', 'Sandals',
    ])
    expect(within(nav).getByRole('link', { name: 'Shoes' })).toHaveAttribute('href', '/products?category=shoes')
    expect(within(nav).getByRole('link', { name: 'Sneakers' })).toHaveAttribute('href', '/products?category=shoes-sneakers')
  })

  it('toggles closed with the button', async () => {
    const button = renderMenu()
    await userEvent.click(button)
    await userEvent.click(button)
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes with Escape and returns focus to the button', async () => {
    const button = renderMenu()
    await userEvent.click(button)
    await userEvent.keyboard('{Escape}')
    expect(button).toHaveAttribute('aria-expanded', 'false')
    expect(button).toHaveFocus()
  })

  it('ignores other keys', async () => {
    const button = renderMenu()
    await userEvent.click(button)
    await userEvent.keyboard('a')
    expect(button).toHaveAttribute('aria-expanded', 'true')
  })

  it('closes on a click outside, but not on a click inside', async () => {
    const button = renderMenu()
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('navigation', { name: 'Categories' }))
    expect(button).toHaveAttribute('aria-expanded', 'true')
    await userEvent.click(screen.getByText('Outside'))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('closes when a parent or child category is chosen', async () => {
    const button = renderMenu()
    await userEvent.click(button)
    await userEvent.click(screen.getByRole('link', { name: 'Women' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')

    await userEvent.click(button)
    await userEvent.click(screen.getByRole('link', { name: 'Formal' }))
    expect(button).toHaveAttribute('aria-expanded', 'false')
  })

  it('renders nothing without categories', () => {
    const { container } = render(<CategoryMenu categories={[]} />)
    expect(container).toBeEmptyDOMElement()
  })
})
