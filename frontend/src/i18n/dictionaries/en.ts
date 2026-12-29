import type { PluralForms } from '../format'
import { adminEn } from './admin-en'

// English text of the store (008 research R2), and of the admin area under `admin` (admin-en.ts).
// `{name}` placeholders are filled by `format`; counts use plural forms (see `plural`).
// The Arabic dictionary is typed against this one, so a missing key fails the typecheck.

/** Marks a message as plural forms, so the Arabic dictionary may add its own forms. */
const forms = (value: PluralForms): PluralForms => value

export const en = {
  /** The admin area (admin-en.ts). */
  admin: adminEn,
  meta: {
    siteDescription: 'Clothes and shoes, delivered across Egypt. Prices in EGP, cash on delivery.',
  },
  common: {
    goHome: 'Go to the home page',
    anItem: 'An item',
    tryAgain: 'Try again',
    dismiss: 'Dismiss',
    close: 'Close',
    previous: 'Previous',
    next: 'Next',
    pageOf: 'Page {page} of {total}',
  },
  header: {
    categories: 'Categories',
    account: 'Account',
    logIn: 'Log in',
    register: 'Register',
    logOut: 'Log out',
    cart: 'Cart',
    cartWithCount: forms({ one: 'Cart, {count} item', other: 'Cart, {count} items' }),
    searchLabel: 'Search products',
    searchPlaceholder: 'Search products',
    search: 'Search',
    darkMode: 'Switch to dark theme',
    lightMode: 'Switch to light theme',
    language: 'Language',
  },
  footer: {
    tagline: 'Clothes and shoes. All prices in EGP. Cash on delivery.',
    navigation: 'Footer',
    allProducts: 'All products',
  },
  /** What changed when the guest cart joined the customer's cart at login (006 research R4). */
  mergeNotice: {
    title: 'Some items from your cart changed:',
    outOfStock: 'out of stock',
    quantityReduced: 'quantity reduced to {quantity}',
    cartFull: 'your cart is full',
    unavailable: 'no longer available',
    more: forms({ one: 'and {count} more item', other: 'and {count} more items' }),
  },
  errorPage: {
    title: 'Something went wrong',
  },
  /** Form rules, shared by the browser and the Server Actions (see lib/validation). */
  validation: {
    emailRequired: 'Email is required.',
    emailMax: 'Email must be at most 256 characters.',
    emailFormat: 'Enter a valid email address.',
    phoneRequired: 'Phone is required.',
    phoneMax: 'Phone must be at most 20 characters.',
    phoneFormat: 'Use digits only, with an optional leading +.',
    fullNameRequired: 'Full name is required.',
    fullNameMin: 'Full name must be at least 2 characters.',
    fullNameMax: 'Full name must be at most 100 characters.',
    passwordRequired: 'Password is required.',
    passwordMin: 'Password must be at least 8 characters.',
    passwordMax: 'Password must be at most 128 characters.',
    passwordLetter: 'Password must contain at least one letter.',
    passwordDigit: 'Password must contain at least one digit.',
    cityRequired: 'City is required.',
    cityMin: 'City must be at least 2 characters.',
    cityMax: 'City must be at most 100 characters.',
    addressRequired: 'Address is required.',
    addressMin: 'Address must be at least 5 characters.',
    addressMax: 'Address must be at most 300 characters.',
    notesMax: 'Notes must be at most 500 characters.',
  },
  /** Friendly text for API error codes (005 FR-011, 008 FR-008); unknown codes get `generic`. */
  errors: {
    generic: 'Something went wrong. Please try again.',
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
  },
}

export type Dictionary = typeof en
