import type { Router } from 'vue-router'

export function installNavigationRecovery(router: Router): void {
  router.onError((error, to) => {
    if (!/Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(error.message)) return

    const href = router.resolve(to).href
    const key = `mediatunes:asset-recovery:${href}`
    try {
      if (window.sessionStorage.getItem(key)) return
      window.sessionStorage.setItem(key, '1')
    } catch {
      return
    }
    window.location.assign(href)
  })
}