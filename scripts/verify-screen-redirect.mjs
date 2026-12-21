// A row measures the route it was asked for (M26 26.7; review of PR #767): a signed-in route opened without `--signed-in yes` is sent to the
// sign-in page by the app, and every check passed on that page, so `verify:screen --route /study --final yes` printed RESULT: clean while its
// screenshots showed Đăng nhập. Each row records where the page ended (page.url()); a path other than the asked one fails the row.
// Only the path is compared: the query (`?write=true`, `?q=ne`, a `redirect=` back-link), a hash and a trailing slash are not a redirect.
// A route that only redirects (`/`, `/auth/callback`, `/study/streak`, `/admin/content`; `/settings/reminders` on the web) is kept out of the whole-site list by `skip:` in docs/screens/route-samples.yaml;
// its destination is measured on its own line.

/** The path of a route or URL, without a trailing slash (except for "/"). */
function pathOf(routeOrUrl) {
  const path = new URL(routeOrUrl, 'http://route.invalid').pathname
  return path.length > 1 ? path.replace(/\/+$/, '') : path
}

/** null when the page at `url` is still on the path of `route`, else { asked, landed }. */
export function redirectOf(route, url) {
  const [asked, landed] = [pathOf(route), pathOf(url)]
  return asked === landed ? null : { asked, landed }
}

/** The failure of a row whose page moved off the asked route. */
export function redirectFailures(row) {
  if (row.redirect == null) return []
  return [`asked for ${row.redirect.asked} but the app moved to ${row.redirect.landed}: the row measured another page (a signed-in route needs --signed-in yes; a route that only redirects is skipped in route-samples.yaml)`]
}
