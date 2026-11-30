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
}

export function friendlyMessage(code: string): string {
  return MESSAGES[code] ?? GENERIC_ERROR_MESSAGE
}
