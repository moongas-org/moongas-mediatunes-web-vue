import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createRenderer, h, nextTick, ssrContextKey } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { TrackInfo } from '../src/types.ts'

const server = await createServer({
  server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  appType: 'custom',
})
after(() => server.close())

test('shares the selected track and opens shared links with autoplay', async (t) => {
  const track: TrackInfo = {
    path: '/track.yml', coverPath: '', artist: 'Artist & Guest', albumartist: '',
    album: 'Album + More', title: 'Song / Title', genre: '', year: 2000,
    countryCode: '', regionCode: '', city: '', languageCode: '',
  }
  const descriptors = new Map(['document', 'window', 'navigator'].map((key) =>
    [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  let copied = ''
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { cookie: '' } })
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: { origin: 'https://example.test', protocol: 'https:' } } })
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (value: string) => { copied = value } } } })
  t.after(() => {
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  })
  const { api } = await server.ssrLoadModule('/src/api.ts')
  const calls: unknown[] = []
  t.mock.method(api, 'randomTrack', async (query: unknown) => { calls.push(query); return track })
  t.mock.method(api, 'tracks', async () => ({ files: [{ id: 1, path: track.path }], coverPath: '' }))
  t.mock.method(api, 'mediafiles', async () => ({ mediafiles: [] }))
  t.mock.method(api, 'trackstreaming', async () => ({ trackstreaming: [] }))
  t.mock.method(api, 'artistGeo', async () => ({ items: [] }))
  t.mock.method(api, 'fileText', async () => null)
  const { default: component } = await server.ssrLoadModule('/src/views/PlayerView.vue')
  const renderer = createRenderer<object, object>({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
    parentNode: () => null, nextSibling: () => null,
  })
  const router = createRouter({ history: createMemoryHistory('/mediatunes/'), routes: [{ path: '/player', component }] })
  await router.push({ path: '/player', query: { genre: 'Rock' } })
  const app = renderer.createApp({ render: () => h(Object.assign(component, { render: () => null })) })
  app.use(router)
  app.provide(ssrContextKey, {})
  app.mount({})
  t.after(() => app.unmount())
  const flush = async () => { await new Promise((resolve) => setImmediate(resolve)); await nextTick() }
  await flush()
  const instance = app._instance?.subTree.component
  assert.ok(instance)
  let toastMessage = ''
  instance.setupState.shareToast = { show: (message: string) => { toastMessage = message } }
  await instance.setupState.shareTrack()
  const url = new URL(copied)
  assert.equal(url.origin, 'https://example.test')
  assert.equal(url.pathname, '/mediatunes/player')
  assert.deepEqual(Object.fromEntries(url.searchParams), {
    artist: track.artist, album: track.album, title: track.title, autoplay: '1',
  })
  assert.equal(toastMessage, 'Link copied to clipboard.')
  assert.equal(instance.setupState.shareMessage, '')
  navigator.clipboard.writeText = async () => { throw new Error('Clipboard unavailable') }
  await instance.setupState.shareTrack()
  assert.equal(instance.setupState.shareMessage, 'Unable to share the track link.')
  await router.push({ path: '/player', query: Object.fromEntries(url.searchParams) })
  await flush()
  assert.deepEqual(calls.at(-1), { artist: track.artist, album: track.album, title: track.title })
  assert.equal(instance.setupState.autoplayPending, true)
  assert.equal(router.currentRoute.value.query.autoplay, undefined)
})