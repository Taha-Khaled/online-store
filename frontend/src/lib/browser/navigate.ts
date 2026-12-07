// A full page load, for addresses that are not app pages (e.g. the 005 session-ended handler, which
// clears the cookies and redirects to login). Its own module so component tests can replace it.

export function navigateTo(href: string): void {
  window.location.assign(href)
}
