import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createMemoryHistory, createRouter } from 'vue-router'
import { installNavigationRecovery } from '../src/navigationRecovery.ts'

test('stale route assets reload the destination only once per session', async (t) => {
  const stored = new Map<string, string>()
  const reloads: string[] = []
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      sessionStorage: {
        getItem: (key: string) => stored.get(key) ?? null,
        setItem: (key: string, value: string) => stored.set(key, value),
      },
      location: { assign: (href: string) => reloads.push(href) },
    },
  })
  t.after(() => {
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
    else Reflect.deleteProperty(globalThis, 'window')
  })

  let failure: Error = new TypeError('Failed to fetch dynamically imported module: /mediatunes/assets/ArtistView-old.js')
  const router = createRouter({
    history: createMemoryHistory('/mediatunes/'),
    routes: [{ path: '/artist', component: async () => { throw failure } }],
  })
  installNavigationRecovery(router)
  const destination = '/artist?artist=Zircon+Lounge#details'
  await assert.rejects(router.push(destination), failure)
  assert.deepEqual(reloads, ['/mediatunes/artist?artist=Zircon+Lounge#details'])
  await assert.rejects(router.push(destination), failure)
  assert.equal(reloads.length, 1)

  for (const message of ['Importing a module script failed.', 'error loading dynamically imported module']) {
    failure = new TypeError(message)
    await assert.rejects(router.push({ path: '/artist', query: { artist: message } }), failure)
  }
  assert.equal(reloads.length, 3)

  failure = new Error('Unrelated application error')
  await assert.rejects(router.push('/artist?artist=Other'), failure)
  assert.equal(reloads.length, 3)

  Object.defineProperty(window, 'sessionStorage', { get: () => { throw new Error('Storage unavailable') } })
  failure = new TypeError('Failed to fetch dynamically imported module')
  await assert.rejects(router.push('/artist?artist=Unavailable'), failure)
  assert.equal(reloads.length, 3)
})