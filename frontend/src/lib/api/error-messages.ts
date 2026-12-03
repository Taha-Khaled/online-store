// Friendly, user-facing text for API error codes (FR-011). Pure: also used by client error pages.

export const GENERIC_ERROR_MESSAGE = 'Something went wrong. Please try again.'

const MESSAGES: Record<string, string> = {
  validationFailed: 'Please check the highlighted fields.',
  invalidCredentials: 'Email or password is incorrect.',
  emailAlreadyExists: 'An account with this email already exists.',
  unauthorized: 'Please log in to continue.',
  invalidRefreshToken: 'Your session has ended. Please log in again.',
  forbidden: "You don't have access to this page.",
  notFound: "We couldn't find what you were looking for.",
  categoryNotFound: "We couldn't find that category.",
  productNotFound: "We couldn't find that product.",
  networkError: "We can't reach the store right now. Please try again in a moment.",
  // Shopping (003; specs/006-frontend-shopping/contracts/server-actions.md).
  cartEmpty: 'Your cart is empty.',
  maxQuantityExceeded: 'You can buy at most 5 of each item.',
  cartItemNotFound: 'This item is no longer in your cart.',
  variantNotFound: 'This item is no longer available.',
  orderNotFound: "We couldn't find that order.",
  // The actions add the amount still available from the error's details when there is one.
  insufficientStock: 'There is not enough stock for this item.',
  cartFull: 'Your cart is full (30 different items).',
  cartChanged: 'Some items in your cart changed.',
  checkoutConflict: 'Please try again.',
  orderCannotBeCancelled: 'This order can no longer be cancelled.',
  orderConflict: 'Please try again.',
  // Admin (004; specs/007-frontend-admin/contracts/server-actions.md). Actions refine these per form.
  slugAlreadyExists: 'This slug is already in use.',
  productNotReady: 'Add at least one variant and one image before activating.',
  variantAlreadyExists: 'This product already has that color and size.',
  stockChanged: 'The stock changed since you opened this page.',
  variantInUse: "This variant has been ordered, so it can't be deleted.",
  invalidImage: 'This file is not a JPEG, PNG or WebP image.',
  imageNotFound: 'This image no longer exists.',
  imageConflict: 'Please try again.',
  categoryInUse: "This category still has products or subcategories, so it can't be deleted.",
  invalidStatusTransition: 'This order changed since you opened it.',
}

export function friendlyMessage(code: string): string {
  return MESSAGES[code] ?? GENERIC_ERROR_MESSAGE
}
