import type { Router } from 'vue-router'

/**
 * Counts visits with our own Umami, without cookies and without saying who.
 *
 * Addresses here can hold a member's id, a private review link or a sign-in
 * code. So we never send the real address, only the kind of page it is, such as
 * /members/:id. Admin pages are not counted.
 */
type Page = { url: string; referrer: string; title: string }
type Umami = { track: (fill: (page: object) => object) => void }

const LIVE = 'senpaicollective.com'
const WEBSITE = '6be3242a-5f4c-4b73-a72e-5cde641daed7'
const server = import.meta.env.DEV ? 'http://localhost:8104' : 'https://stats.senpaifutures.com'
const on = import.meta.env.DEV || location.hostname === LIVE || location.hostname === `www.${LIVE}`

let page: Page | undefined
let waiting: (() => void)[] | undefined = []

const umami = () => (window as unknown as { umami?: Umami }).umami

function send(extra: object) {
  if (!on || !page) return
  const now = { ...page, ...extra }
  const go = () => umami()?.track((known) => ({ ...known, ...now }))
  if (waiting) waiting.push(go)
  else go()
}

/** Counts something a person did, such as sending an application. */
export function count(name: string, data?: Record<string, string>) {
  send({ name, data })
}

/** What brought them, from the end of the link. Everything else stays out. */
function source(query: Record<string, unknown>) {
  const kept = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (key.startsWith('utm_') && typeof value === 'string') kept.set(key, value)
  }
  return kept.size ? `?${kept}` : ''
}

function cameFrom() {
  try {
    const { origin } = new URL(document.referrer)
    return origin === location.origin ? '' : origin
  } catch {
    return ''
  }
}

export function countVisits(router: Router) {
  if (!on) return
  const script = document.createElement('script')
  script.src = `${server}/script.js`
  script.defer = true
  script.dataset.websiteId = WEBSITE
  script.dataset.autoTrack = 'false'
  script.onload = () => {
    const held = waiting
    waiting = undefined
    held?.forEach((go) => go())
  }
  script.onerror = () => { waiting = undefined }
  document.head.append(script)

  router.afterEach((to, from, failure) => {
    const kind = to.matched[to.matched.length - 1]?.path
    const sameKind = page && to.path === from.path
    if (failure || !kind || sameKind || kind.startsWith('/admin') || kind === '/auth/callback') return
    const name = kind.includes('pathMatch') ? '/not-found' : kind
    page = { url: name + source(to.query), referrer: page ? page.url : cameFrom(), title: name }
    send({})
  })
}
