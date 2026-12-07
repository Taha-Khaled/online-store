# Contract: Admin Server Actions (007-frontend-admin)

Every action is `'use server'`, validates its input with the same zod schema as its form
([data-model.md](../data-model.md#form-models-zod-shared-by-the-form-and-its-server-action)), calls
the API through the 005 client (`auth: true`), and returns `AdminActionResult`
([data-model.md](../data-model.md#action-result-every-admin-server-action-and-the-upload-route)).
On success it calls `revalidatePath('/', 'layout')`. A 401 → `redirect('/auth/session-ended?returnUrl=<page>')`.
Codes not listed → `friendlyMessage(code)` (generic for unknown ones). Invalid input → field
errors from zod, no API call.

## Products — `lib/admin/products/actions.ts`

| Action | API | Errors → result |
|---|---|---|
| `createProductAction(input)` | `POST /api/admin/products` | `slugAlreadyExists` → `fieldErrors.slug` "This slug is already used by another product."; `validationFailed` → API field errors on `name`, `slug`, `description`, `price`, `categoryId` (the reserved `filters` arrives here on `slug`); success → `redirect('/admin/products/<id>')` |
| `updateProductAction(id, input)` | `PUT /api/admin/products/{id}` | as above; `productNotFound` → "This product no longer exists." |
| `setProductStatusAction({ productId, active })` | `PATCH /api/admin/products/{id}/status` | `productNotReady` → `missing: { variants: !hasVariants, images: !hasImages }`, message "Add at least one variant and one image before activating." (naming what is missing); success notice for deactivation "The product is no longer shown in the store." |

## Variants — `lib/admin/variants/actions.ts`

| Action | API | Errors → result |
|---|---|---|
| `addVariantAction({ productId, colorId, sizeId, stock })` | `POST /api/admin/products/{id}/variants` | `variantAlreadyExists` → "This product already has that color and size."; `validationFailed` → field errors |
| `updateStockAction({ variantId, stock, version })` | `PUT /api/admin/variants/{id}` | `stockChanged` → `conflict: { currentStock: details.stock, version: details.version }`, message "Stock changed to X since you opened this page."; `variantNotFound` → "This variant no longer exists." |
| `deleteVariantAction({ productId, variantId })` | `GET product` → `DELETE /api/admin/variants/{id}` → `GET product` | `variantInUse` → "This variant has been ordered, so it can't be deleted. Set its stock to 0 instead."; `stockChanged` → "Please try again."; success notice when the product went active → inactive: "That was the product's last variant, so the product was deactivated." |

## Images — `lib/admin/images/actions.ts`

| Action | API | Errors → result |
|---|---|---|
| `updateImageAction({ productId, imageId, isMain?, displayOrder? })` | `PATCH /api/admin/images/{id}` | `imageConflict` → "Please try again."; `imageNotFound` → "This image no longer exists."; field errors on `displayOrder` |
| `deleteImageAction({ productId, imageId })` | `GET product` → `DELETE /api/admin/images/{id}` → `GET product` | as above; success notice when active → inactive: "That was the product's last image, so the product was deactivated." |

Upload: [upload.md](upload.md).

## Categories — `lib/admin/categories/actions.ts`

| Action | API | Errors → result |
|---|---|---|
| `createCategoryAction({ name, parentId })` | `POST /api/admin/categories` | `slugAlreadyExists` → `fieldErrors.name` "A category with this slug already exists."; field errors on `name`, `parentId` |
| `renameCategoryAction({ categoryId, name })` | `PUT /api/admin/categories/{id}` | `categoryNotFound` → "This category no longer exists."; field errors on `name` |
| `deleteCategoryAction({ categoryId })` | `DELETE /api/admin/categories/{id}` | `categoryInUse` → "This category still has products or subcategories, so it can't be deleted."; `categoryNotFound` → as above |

## Orders — `lib/admin/orders/actions.ts`

| Action | API | Errors → result |
|---|---|---|
| `changeOrderStatusAction({ orderId, status })` | `PATCH /api/admin/orders/{id}/status` | `invalidStatusTransition` → revalidate + "This order changed since you opened it. Its current status is shown."; `orderConflict` → "Please try again."; `orderNotFound` → "This order no longer exists." |

## Error map additions (`friendlyMessage`)

`slugAlreadyExists`, `productNotReady`, `variantAlreadyExists`, `stockChanged`, `variantInUse`,
`invalidImage`, `imageNotFound`, `imageConflict`, `categoryInUse`, `categoryNotFound`,
`invalidStatusTransition` (004 codes; `variantNotFound`, `orderNotFound`, `orderConflict` exist
since 006 — their admin wording is set per action above).
