import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { missingText, StatusPanel } from '@/components/admin/products/status-panel'
import { setProductStatusAction } from '@/lib/admin/products/actions'
import { ar } from '@/i18n/dictionaries/ar'
import { renderWithI18n } from '../../../helpers/i18n'

vi.mock('@/lib/admin/products/actions', () => ({ setProductStatusAction: vi.fn() }))

const action = vi.mocked(setProductStatusAction)
const NOT_READY = 'Add at least one variant and one image before activating.'

beforeEach(() => action.mockReset())

describe('StatusPanel', () => {
  it('activates an inactive product at once', async () => {
    action.mockResolvedValue({ ok: true })
    render(<StatusPanel productId={7} productName="Test Hoodie" isActive={false} />)
    expect(screen.getByText('Inactive')).toBeInTheDocument()
    expect(screen.getByText('This product is hidden from the store.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(action).toHaveBeenCalledWith({ productId: 7, active: true })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it.each([
    [{ variants: true, images: true }, 'It has no variants and no images yet.'],
    [{ variants: false, images: true }, 'It has no images yet.'],
    [{ variants: true, images: false }, 'It has no variants yet.'],
  ])('names what is missing when the product is not ready (AC 4)', async (missing, text) => {
    action.mockResolvedValue({ ok: false, message: NOT_READY, missing })
    render(<StatusPanel productId={7} productName="Test Hoodie" isActive={false} />)
    await userEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(`${NOT_READY} ${text}`)
  })

  it('shows other failures as they are', async () => {
    action.mockResolvedValue({ ok: false, message: 'This product no longer exists.' })
    render(<StatusPanel productId={7} productName="Test Hoodie" isActive={false} />)
    await userEvent.click(screen.getByRole('button', { name: 'Activate' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(/^This product no longer exists\.$/)
  })

  it('asks before deactivating and says the product leaves the store at once (FR-015)', async () => {
    action.mockResolvedValue({ ok: true, notice: 'The product is no longer shown in the store.' })
    render(<StatusPanel productId={1} productName="Classic Cotton T-Shirt" isActive />)
    expect(screen.getByText('Customers can find and buy this product.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate' }))
    const dialog = screen.getByRole('alertdialog', { name: 'Deactivate Classic Cotton T-Shirt?' })
    expect(dialog).toHaveTextContent('It disappears from the store at once.')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    expect(action).toHaveBeenCalledWith({ productId: 1, active: false })
    expect(await screen.findByRole('status')).toHaveTextContent('The product is no longer shown in the store.')
  })

  it('changes nothing when the admin keeps it active', async () => {
    render(<StatusPanel productId={1} productName="Classic Cotton T-Shirt" isActive />)
    await userEvent.click(screen.getByRole('button', { name: 'Deactivate' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep it active' }))
    expect(action).not.toHaveBeenCalled()
  })
})

describe('missingText', () => {
  it('says nothing when nothing is missing', () => {
    expect(missingText({ variants: false, images: false })).toBeUndefined()
  })
})

describe('StatusPanel in Arabic', () => {
  it('shows the status, hints and confirmation in Arabic, with the name kept as entered', async () => {
    action.mockResolvedValue({ ok: true, notice: ar.admin.products.messages.deactivated })
    renderWithI18n(<StatusPanel productId={7} productName="Test Hoodie" isActive />, 'ar')
    expect(screen.getByRole('heading', { name: 'الحالة' })).toBeInTheDocument()
    expect(screen.getByText('متاح')).toBeInTheDocument()
    expect(screen.getByText('العملاء يقدروا يلاقوا المنتج ده ويشتروه.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'وقفه' }))
    const dialog = screen.getByRole('alertdialog', { name: 'توقف Test Hoodie؟' })
    expect(within(dialog).getByText('Test Hoodie').tagName).toBe('BDI')
    await userEvent.click(within(dialog).getByRole('button', { name: 'وقفه' }))
    expect(await screen.findByRole('status')).toHaveTextContent(ar.admin.products.messages.deactivated)
  })

  it('names what is missing in Arabic', async () => {
    action.mockResolvedValue({ ok: false, message: ar.admin.products.messages.notReady, missing: { variants: true, images: false } })
    renderWithI18n(<StatusPanel productId={7} productName="Test Hoodie" isActive={false} />, 'ar')
    expect(screen.getByText('المنتج ده مستخبي من المتجر.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'شغله' }))
    expect(await screen.findByRole('alert')).toHaveTextContent(`${ar.admin.products.messages.notReady} لسه مفيهوش أنواع.`)
  })

  it('has every missing text in Arabic', () => {
    const m = ar.admin.products.status
    expect(missingText({ variants: true, images: true }, m)).toBe(m.missingBoth)
    expect(missingText({ variants: false, images: true }, m)).toBe(m.missingImages)
    expect(missingText({ variants: false, images: false }, m)).toBeUndefined()
  })
})
