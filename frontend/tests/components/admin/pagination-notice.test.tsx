import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { Notice } from '@/components/admin/notice'
import { AdminPagination } from '@/components/admin/pagination'

const hrefFor = (page: number) => `/admin/orders?status=Pending&page=${page}`

describe('AdminPagination', () => {
  it('is hidden for a single page', () => {
    const { container } = render(<AdminPagination page={1} totalPages={1} hrefFor={hrefFor} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('links only forward from the first page, keeping the other filters', () => {
    render(<AdminPagination page={1} totalPages={3} hrefFor={hrefFor} />)
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(nav).toHaveTextContent('Page 1 of 3')
    expect(within(nav).queryByRole('link', { name: /Previous/ })).not.toBeInTheDocument()
    expect(within(nav).getByRole('link', { name: /Next/ })).toHaveAttribute('href', '/admin/orders?status=Pending&page=2')
  })

  it('links only back from the last page', () => {
    render(<AdminPagination page={3} totalPages={3} hrefFor={hrefFor} />)
    const nav = screen.getByRole('navigation', { name: 'Pagination' })
    expect(within(nav).getByRole('link', { name: /Previous/ })).toHaveAttribute('href', '/admin/orders?status=Pending&page=2')
    expect(within(nav).queryByRole('link', { name: /Next/ })).not.toBeInTheDocument()
  })
})

describe('Notice', () => {
  it('announces news as a status and errors as an alert', () => {
    render(
      <>
        <Notice kind="status">Saved.</Notice>
        <Notice kind="alert">Please try again.</Notice>
      </>,
    )
    expect(screen.getByRole('status')).toHaveTextContent('Saved.')
    expect(screen.getByRole('alert')).toHaveTextContent('Please try again.')
  })

  it.each([null, undefined, ''])('renders nothing for %j', (content) => {
    const { container } = render(<Notice kind="alert">{content}</Notice>)
    expect(container).toBeEmptyDOMElement()
  })
})
