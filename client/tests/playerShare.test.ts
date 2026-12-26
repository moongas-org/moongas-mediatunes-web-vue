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

test('rotates populated track info and allows the full table', async (t) => {
  const documentDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'document')
  Object.defineProperty(globalThis, 'document', { configurable: true, value: { cookie: '' } })
  t.after(() => {
    if (documentDescriptor) Object.defineProperty(globalThis, 'document', documentDescriptor)
    else Reflect.deleteProperty(globalThis, 'document')
  })
  const { api } = await server.ssrLoadModule('/src/api.ts')
  t.mock.method(api, 'tracks', async () => ({ files: [], coverPath: '' }))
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
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/player', component }] })
  await router.push('/player')
  const app = renderer.createApp({ render: () => h({ ...component, render: () => null }) })
  app.use(router)
  app.provide(ssrContextKey, {})
  app.mount({})
  t.after(() => app.unmount())
  const instance = app._instance?.subTree.component
  assert.ok(instance)

  let callback: (() => void) | undefined
  let delay = 0
  const clearRealInterval = globalThis.clearInterval
  t.mock.method(globalThis, 'setInterval', ((fn: () => void, milliseconds: number) => {
    callback = fn
    delay = milliseconds
    return 1
  }) as typeof setInterval)
  t.mock.method(globalThis, 'clearInterval', ((timer: ReturnType<typeof setInterval>) => {
    if (timer === (1 as unknown as ReturnType<typeof setInterval>)) callback = undefined
    else clearRealInterval(timer)
  }) as typeof clearInterval)

  const track: TrackInfo = {
    path: '/track.yml', coverPath: '', artist: 'The Fall', albumartist: '',
    album: '45 RPM', title: 'Sleep Debt Snatches', genre: '', year: 0,
    countryCode: '', regionCode: '', city: '', languageCode: '',
  }
  const state = instance.setupState
  state.track = track
  await nextTick()
  assert.equal(state.trackInfoMinimized, false)
  assert.equal(state.trackInfoOnTop, false)
  assert.equal(state.trackInfoButtonLabel, 'Show all track info')
  assert.ok(callback)
  state.toggleTrackInfo()
  assert.equal(state.trackInfoMinimized, false)
  assert.equal(state.trackInfoMode, 'all')
  assert.equal(state.trackInfoButtonLabel, 'Hide track info')
  assert.equal(state.trackInfoOnTop, false)
  assert.equal(state.trackInfoPinned, true)
  await nextTick()
  assert.equal(callback, undefined)
  state.trackInfoOnTop = true
  state.toggleTrackInfo()
  assert.equal(state.trackInfoMinimized, true)
  assert.equal(state.trackInfoButtonLabel, 'Show track info one item at a time')
  assert.equal(state.trackInfoOnTop, true)
  state.toggleTrackInfo()
  assert.equal(state.trackInfoMinimized, false)
  assert.equal(state.trackInfoMode, 'rolling')
  assert.equal(state.trackInfoButtonLabel, 'Show all track info')
  assert.equal(state.trackInfoOnTop, true)
  state.trackInfoMinimized = true
  state.toggleTrackInfo()
  assert.equal(state.trackInfoMinimized, false)
  assert.equal(state.trackInfoMode, 'rolling')
  await nextTick()
  assert.equal(state.trackInfoMode, 'rolling')
  assert.ok(callback)
  assert.equal(delay, 3000)
  assert.equal(state.currentTrackInfoField, 'title')
  callback?.()
  assert.equal(state.currentTrackInfoField, 'artist')
  callback?.()
  assert.equal(state.currentTrackInfoField, 'album')
  callback?.()
  assert.equal(state.currentTrackInfoField, 'title')

  state.trackInfoDuration = 1.5
  await nextTick()
  assert.equal(delay, 1500)
  callback?.()
  state.trackInfoHovered = true
  await nextTick()
  assert.equal(callback, undefined)
  state.trackInfoHovered = false
  await nextTick()
  callback?.()
  assert.equal(state.currentTrackInfoField, 'album')
  state.track = { ...track, path: '/next.yml' }
  await nextTick()
  assert.equal(state.currentTrackInfoField, 'title')
  state.trackInfoMode = 'all'
  await nextTick()
  assert.equal(callback, undefined)
  state.toggleTrackInfo()
  assert.equal(state.trackInfoMinimized, true)
  state.toggleTrackInfo()
  assert.equal(state.trackInfoMode, 'rolling')
  assert.equal(state.trackInfoMinimized, false)
  state.trackInfoMode = 'all'
  await nextTick()
  state.trackInfoMode = 'rolling'
  await nextTick()
  assert.equal(state.currentTrackInfoField, 'title')
  assert.ok(callback)

  const { configState } = await server.ssrLoadModule('/src/configStore.ts')
  const originalConfig = configState.config
  t.after(() => { configState.config = originalConfig })
  state.mediaFiles = [{ path: '/song.mp3', Type: 'original' }]
  state.trackStreaming = [{ trackid: 1, streaming_track_url: 'https://example.test/song' }]
  configState.config = { playbackMethodLocalEnabled: false }
  assert.deepEqual(state.sourceTree, [
    { Type: 'mediafile', 'Local playback disabled': 'Listed for reference only; media files are not served in this mode.', Properties: { path: '/song.mp3', Type: 'original' } },
    { Type: 'trackstreaming', Properties: { trackid: 1, streaming_track_url: 'https://example.test/song' } },
  ])
  configState.config = { playbackMethodLocalEnabled: true }
  assert.equal('Local playback disabled' in state.sourceTree[0], false)
})