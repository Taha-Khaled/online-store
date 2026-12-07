import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ImageGrid, type GridImage } from '@/components/admin/images/image-grid'
import { deleteImageAction, updateImageAction } from '@/lib/admin/images/actions'

vi.mock('@/lib/admin/images/actions', () => ({ updateImageAction: vi.fn(), deleteImageAction: vi.fn() }))
vi.mock('next/navigation', () => ({ useRouter: () => ({ refresh: vi.fn() }) }))

const update = vi.mocked(updateImageAction)
const remove = vi.mocked(deleteImageAction)

const image = (overrides: Partial<GridImage>): GridImage => ({
  id: 1,
  src: 'http://images.test/images/products/a.jpg',
  alt: 'Tee – Black',
  colorId: 1,
  colorName: 'Black',
  displayOrder: 1,
  isMain: false,
  ...overrides,
})

const IMAGES = [
  image({ id: 3, colorId: null, colorName: null, displayOrder: 1, isMain: true, alt: 'Tee' }),
  image({ id: 2, displayOrder: 2 }),
  image({ id: 1, displayOrder: 1, isMain: true }),
  image({ id: 4, colorId: 2, colorName: 'White', displayOrder: 1, isMain: true, alt: 'Tee – White' }),
]

function renderGrid(images = IMAGES) {
  return render(<ImageGrid productId={1} images={images} colors={[{ id: 1, name: 'Black' }]} />)
}

const card = (label: string) => screen.getByRole('listitem', { name: label })

beforeEach(() => {
  update.mockReset()
  remove.mockReset()
})

describe('ImageGrid', () => {
  it('groups the images by color, "No color" last, each in display order', () => {
    renderGrid()
    const region = screen.getByRole('region', { name: 'Images' })
    expect(within(region).getAllByRole('heading', { level: 3 }).map((h) => h.textContent)).toEqual(['Black', 'White', 'No color'])
    const black = within(screen.getByRole('region', { name: 'Black' })).getAllByRole('listitem')
    expect(black.map((item) => item.getAttribute('aria-label'))).toEqual(['Black image 1', 'Black image 2'])
    expect(within(black[0]).getByRole('img')).toHaveAttribute('alt', 'Tee – Black')
    expect(within(card('Black image 1')).getByRole('spinbutton', { name: 'Display order for Black image 1' })).toHaveValue(1)
    expect(within(card('Black image 2')).getByRole('spinbutton', { name: 'Display order for Black image 2' })).toHaveValue(2)
  })

  it('marks the main image of each group and offers Make main on the others', () => {
    renderGrid()
    expect(within(card('Black image 1')).getByText('Main')).toBeInTheDocument()
    expect(within(card('Black image 1')).queryByRole('button', { name: 'Make Black image 1 main' })).not.toBeInTheDocument()
    expect(within(card('Black image 2')).queryByText('Main')).not.toBeInTheDocument()
    expect(within(card('Black image 2')).getByRole('button', { name: 'Make Black image 2 main' })).toBeInTheDocument()
  })

  it('says when there are no images and still offers the upload form', () => {
    renderGrid([])
    expect(screen.getByText('No images yet. Upload one below.')).toBeInTheDocument()
    expect(screen.queryByRole('listitem')).not.toBeInTheDocument()
    expect(screen.getByRole('form', { name: 'Upload an image' })).toBeInTheDocument()
  })

  it('makes an image main (AC 8)', async () => {
    update.mockResolvedValue({ ok: true })
    renderGrid()
    await userEvent.click(screen.getByRole('button', { name: 'Make Black image 2 main' }))
    expect(update).toHaveBeenCalledWith({ productId: 1, imageId: 2, isMain: true })
    expect(await screen.findByRole('status')).toHaveTextContent('Black image 2 is now the main image.')
  })

  it('changes the display order (AC 8)', async () => {
    update.mockResolvedValue({ ok: true })
    renderGrid()
    const input = screen.getByRole('spinbutton', { name: 'Display order for Black image 2' })
    await userEvent.clear(input)
    await userEvent.type(input, '5')
    await userEvent.click(within(screen.getByRole('form', { name: 'Display order for Black image 2' })).getByRole('button', { name: 'Save' }))
    expect(update).toHaveBeenCalledWith({ productId: 1, imageId: 2, displayOrder: 5 })
    expect(await screen.findByRole('status')).toHaveTextContent('Display order for Black image 2 saved: 5.')
  })

  it.each([
    ['', 'Enter the display order.'],
    ['0', 'Display order must be between 1 and 1,000.'],
    ['2.5', 'Display order must be a whole number.'],
  ])('checks the display order %j in the browser without calling the action', async (value, message) => {
    renderGrid()
    const input = screen.getByRole('spinbutton', { name: 'Display order for Black image 2' })
    await userEvent.clear(input)
    if (value !== '') await userEvent.type(input, value)
    await userEvent.click(within(screen.getByRole('form', { name: 'Display order for Black image 2' })).getByRole('button', { name: 'Save' }))
    expect(screen.getByRole('alert')).toHaveTextContent(message)
    expect(input).toHaveAccessibleDescription(message)
    expect(update).not.toHaveBeenCalled()
  })

  it("shows the API's display order error on the field and other failures in the panel", async () => {
    update.mockResolvedValueOnce({ ok: false, message: 'Please check the highlighted fields.', fieldErrors: { displayOrder: 'Too big.' } })
    update.mockResolvedValueOnce({ ok: false, message: 'Please try again.' })
    renderGrid()
    await userEvent.click(within(screen.getByRole('form', { name: 'Display order for Black image 2' })).getByRole('button', { name: 'Save' }))
    expect(await screen.findByText('Too big.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Make Black image 2 main' }))
    expect(await screen.findByText('Please try again.')).toBeInTheDocument()
  })

  it('deletes after a confirmation, and says when that took the product out of the store (AC 8)', async () => {
    remove.mockResolvedValueOnce({ ok: true }).mockResolvedValueOnce({ ok: true, notice: "That was the product's last image, so the product was deactivated." })
    renderGrid()
    await userEvent.click(screen.getByRole('button', { name: 'Delete Black image 2' }))
    await userEvent.click(within(screen.getByRole('alertdialog', { name: 'Delete Black image 2?' })).getByRole('button', { name: 'Delete' }))
    expect(remove).toHaveBeenCalledWith({ productId: 1, imageId: 2 })
    expect(await screen.findByRole('status')).toHaveTextContent('Black image 2 deleted.')

    await userEvent.click(screen.getByRole('button', { name: 'Delete White image 1' }))
    await userEvent.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Delete' }))
    expect(await screen.findByText("That was the product's last image, so the product was deactivated.")).toBeInTheDocument()
  })

  it('does nothing when the admin keeps the image', async () => {
    renderGrid()
    await userEvent.click(screen.getByRole('button', { name: 'Delete Black image 1' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep image' }))
    expect(remove).not.toHaveBeenCalled()
  })

  it('restarts a card from the server values when its display order changes', async () => {
    const { rerender } = renderGrid()
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Display order for Black image 2' }), '9')
    rerender(<ImageGrid productId={1} images={[IMAGES[1], { ...IMAGES[2], displayOrder: 3 }]} colors={[]} />)
    expect(screen.getByRole('spinbutton', { name: 'Display order for Black image 2' })).toHaveValue(3)
  })
})
