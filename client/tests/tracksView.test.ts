import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { after, test, type TestContext } from 'node:test'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { createMemoryHistory, createRouter } from 'vue-router'
import type { MediaFile } from '../src/types'

const server = await createServer({
  server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  appType: 'custom',
})
after(() => server.close())

function mockViewport(t: TestContext): void {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window')
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }) },
  })
  t.after(() => {
    if (descriptor) Object.defineProperty(globalThis, 'window', descriptor)
    else Reflect.deleteProperty(globalThis, 'window')
  })
}

test('tracks table excludes genre and album artist columns for all results', async (t) => {
  Object.defineProperty(globalThis, 'document', { value: { cookie: '' }, configurable: true })
  t.after(() => { Reflect.deleteProperty(globalThis, 'document') })
  const { api } = await server.ssrLoadModule('/src/api.ts')
  const originalTracks = api.tracks
  const originalArtistGeo = api.artistGeo
  let response: MediaFile[] = []
  api.tracks = async () => ({ files: response, coverPath: '' })
  api.artistGeo = async () => ({ items: [] })
  t.after(() => {
    api.tracks = originalTracks
    api.artistGeo = originalArtistGeo
  })
  const { default: component } = await server.ssrLoadModule('/src/views/TracksView.vue')
  const originalSetup = component.setup
  const testComponent = {
    ...component,
    async setup(props: unknown, context: unknown) {
      const result = originalSetup(props, context)
      await Promise.resolve()
      return result
    },
  }

  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/tracks', component: testComponent },
      ...['albums', 'artists', 'player'].map((name) => ({ path: `/${name}`, component: { render: () => null } })),
    ],
  })

  const track = (path: string, album: string, albumartist: string, artist = 'Artist'): MediaFile => ({
    id: 1, hasspotify: false, hasmedia: false, haslyricslrc: false, haslyricstxt: false,
    path, size: 0, format: '', title: path, artist, albumartist, album, genre: 'Rock',
    year: 2000, duration: 0, countryCode: '', regionCode: '', city: '', languageCode: '',
  })

  for (const [index, files] of [
    [],
    [track('one', 'Album', 'Artist'), track('two', 'Album', 'Artist', 'Guest')],
    [track('one', 'Album', 'Artist'), track('two', 'Other album', 'Artist')],
    [track('one', 'Album', 'Artist'), track('two', 'Album', 'Other artist')],
    [track('one', 'Album', ''), track('two', 'Album', '')],
    [track('one', 'Album', ''), track('two', 'Album', '', 'Other artist')],
  ].entries()) {
    response = files
    await router.push({ path: '/tracks', query: { artist: 'example', year: String(index) } })
    const app = createSSRApp({ render: () => h(testComponent) })
    app.use(router)
    const html = await renderToString(app)
    const table = html.match(/<table\b[\s\S]*?<\/table>/)?.[0]
    assert.ok(table)
    const headers = [...table.matchAll(/<th\b[^>]*>([^<]*)<\/th>/g)].map((match) => match[1])
    assert.deepEqual(headers, ['Year', 'Artist', 'Album', 'Title'])
    const rows = [...table.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].slice(1)
    assert.equal(rows.length, files.length)
    for (const row of rows) assert.equal((row[1].match(/<td\b/g) ?? []).length, headers.length)
  }
})

test('limited listings send offsets and exclude them from shuffle links', async (t) => {
  mockViewport(t)
  Object.defineProperty(globalThis, 'document', { value: { cookie: '' }, configurable: true })
  t.after(() => { Reflect.deleteProperty(globalThis, 'document') })
  const { api } = await server.ssrLoadModule('/src/api.ts')
  const originalFetch = globalThis.fetch
  const originalArtistGeo = api.artistGeo
  const requests: string[] = []
  globalThis.fetch = async (input) => {
    requests.push(String(input))
    const body = String(input).includes('/albums?')
      ? { albums: [] }
      : { files: [{ path: 'track', artist: 'Artist', album: 'Album', title: 'Track', year: 2000 }], coverPath: '' }
    return new Response(JSON.stringify(body), { headers: { 'content-type': 'application/json' } })
  }
  api.artistGeo = async () => ({ items: [] })
  t.after(() => {
    globalThis.fetch = originalFetch
    api.artistGeo = originalArtistGeo
  })

  for (const name of ['Albums', 'Tracks']) {
    const { default: component } = await server.ssrLoadModule(`/src/views/${name}View.vue`)
    const testComponent = {
      ...component,
      async setup(props: unknown, context: unknown) {
        const result = component.setup(props, context)
        await new Promise((resolve) => setTimeout(resolve, 0))
        return result
      },
    }
    const path = `/${name.toLowerCase()}`
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path, component: testComponent },
        ...['albums', 'artists', 'player', 'tracks'].filter((route) => `/${route}` !== path)
          .map((route) => ({ path: `/${route}`, component: { render: () => null } })),
      ],
    })
    await router.push({ path, query: { artist: 'Example', offset: '20' } })
    const app = createSSRApp({ render: () => h(testComponent) })
    app.use(router)
    const html = await renderToString(app)
    const request = requests.find((url) => url.includes(`/api${path}?`))
    assert.ok(request)
    const params = new URL(request, 'http://localhost').searchParams
    assert.equal(params.get('artist'), 'Example')
    assert.equal(params.get('offset'), '20')
    assert.match(html, /href="[^"]*\/player\?artist=Example"/)
  }
})

test('an offset alone does not fetch unfiltered tracks', async (t) => {
  Object.defineProperty(globalThis, 'document', { value: { cookie: '' }, configurable: true })
  t.after(() => { Reflect.deleteProperty(globalThis, 'document') })
  const { api } = await server.ssrLoadModule('/src/api.ts')
  const originalTracks = api.tracks
  const originalArtistGeo = api.artistGeo
  let fetched = false
  api.tracks = async () => { fetched = true; return { files: [], coverPath: '' } }
  api.artistGeo = async () => ({ items: [] })
  t.after(() => { api.tracks = originalTracks; api.artistGeo = originalArtistGeo })
  const { default: component } = await server.ssrLoadModule('/src/views/TracksView.vue')
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/tracks', component }] })
  await router.push({ path: '/tracks', query: { offset: '20' } })
  const app = createSSRApp({ render: () => h(component) })
  app.use(router)
  const html = await renderToString(app)
  assert.equal(fetched, false)
  assert.match(html, /Add a filter to list tracks/)
})

test('paginated listings show the total rather than the current page count', async (t) => {
  mockViewport(t)
  Object.defineProperty(globalThis, 'document', { value: { cookie: '' }, configurable: true })
  t.after(() => { Reflect.deleteProperty(globalThis, 'document') })
  const { api } = await server.ssrLoadModule('/src/api.ts')
  const original = { albums: api.albums, tracks: api.tracks, artists: api.artists, artistGeo: api.artistGeo }
  const pagination = { seed: 'example', offset: 2, limit: 2, hasMore: true, total: 1234 }
  api.albums = async () => ({ albums: [], pagination })
  api.tracks = async () => ({ files: [], coverPath: '', pagination })
  api.artists = async () => ({ artists: [], pagination })
  api.artistGeo = async () => ({ items: [], pagination })
  t.after(() => Object.assign(api, original))

  for (const [view, path] of [
    ['Albums', '/albums'], ['Tracks', '/tracks'], ['Artists', '/artists'],
    ['ArtistGeoCodes', '/artist-cities'],
  ]) {
    const { default: component } = await server.ssrLoadModule(`/src/views/${view}View.vue`)
    const testComponent = {
      ...component,
      async setup(props: unknown, context: unknown) {
        const result = component.setup(props, context)
        await new Promise((resolve) => setTimeout(resolve, 0))
        return result
      },
    }
    const router = createRouter({
      history: createMemoryHistory(),
      routes: [
        { path, component: testComponent, meta: { geoKind: 'cities' } },
        ...['albums', 'artists', 'artist', 'player', 'tracks'].filter((name) => `/${name}` !== path)
          .map((name) => ({ path: `/${name}`, component: { render: () => null } })),
      ],
    })
    await router.push({ path, query: { artist: 'Example', seed: 'example', offset: '2' } })
    const app = createSSRApp({ render: () => h(testComponent) })
    app.use(router)
    const html = await renderToString(app)
    assert.match(html, /1,234 results/)
    assert.match(html, /Page 2.*of 617/)
    assert.equal((html.match(/aria-label="Previous page"/g) ?? []).length, 2)
    assert.equal((html.match(/aria-label="Next page"/g) ?? []).length, 2)
    assert.ok(html.indexOf('aria-label="Next page"') < html.indexOf('id="trackList"'))
    assert.ok(html.lastIndexOf('aria-label="Next page"') > html.indexOf('id="trackList"'))
    assert.doesNotMatch(html, /0\+? results/)
  }
})

test('pagination without total metadata does not present a page count as the total', async () => {
  const { formatPageResults } = await server.ssrLoadModule('/src/utils/format.ts')
  const pagination = { seed: 'example', offset: 2, limit: 2, hasMore: false }
  assert.equal(formatPageResults(1, 2, pagination), 'Total unavailable')
  assert.equal(formatPageResults(1, 2, { ...pagination, total: 0 }), '0 results')
  assert.equal(formatPageResults(0, 2, { ...pagination, total: 1 }), '1 result')
})

test('pagination shows rounded-up page totals when available', async () => {
  const { default: controls } = await server.ssrLoadModule('/src/components/PaginationControls.vue')
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/albums', component: { render: () => null } }],
  })
  await router.push('/albums')
  for (const [total, expected] of [[139, 'of 70'], [140, 'of 70'], [undefined, '']] as const) {
    const pagination = { seed: 'example', offset: 0, limit: 2, hasMore: true, total }
    const app = createSSRApp({ render: () => h(controls, { pagination }) })
    app.use(router)
    const html = await renderToString(app)
    assert.match(html, /Page 1/)
    if (expected) assert.ok(html.includes(expected))
    else assert.doesNotMatch(html, /of \d/)
  }
})
