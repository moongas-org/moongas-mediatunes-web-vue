import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom' })
const { api }: { api: typeof import('../src/api.ts').api } =
  await server.ssrLoadModule('/src/api.ts')
after(() => server.close())

test('fetches YAML as unmodified text through the base-prefixed getfile endpoint', async (t) => {
  const text = 'trackData:\n  title: <b>Test Track</b>\n'
  const controller = new AbortController()
  t.mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    assert.equal(url, '/mediatunes/getfile/music/Artist/Album/track.yml')
    assert.equal(options.signal, controller.signal)
    return new Response(text, { headers: { 'content-type': 'application/yaml' } })
  })
  assert.equal(await api.fileText('/music/Artist/Album/track.yml', controller.signal), text)
})

test('missing optional YAML files are unavailable', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response('Missing', { status: 404 }))
  assert.equal(await api.fileText('/music/Artist/artist.yml'), null)
})

test('empty existing text files remain available', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => new Response(''))
  assert.equal(await api.fileText('/music/Artist/Album/album.yml'), '')
})

test('unexpected server errors and HTML responses are not treated as file contents', async (t) => {
  const fetchMock = t.mock.method(globalThis, 'fetch', async () =>
    new Response('Unavailable', { status: 500 }))
  await assert.rejects(api.fileText('/album.yml'), /failed: 500/)
  fetchMock.mock.mockImplementation(async () =>
    new Response('<html>Fallback</html>', { headers: { 'content-type': 'text/html' } }))
  await assert.rejects(api.fileText('/album.yml'), /returned HTML, not text/)
})

test('network errors propagate to the caller', async (t) => {
  const failure = new Error('Network unavailable')
  t.mock.method(globalThis, 'fetch', async () => { throw failure })
  await assert.rejects(api.fileText('/artist.yml'), failure)
})

test('lyrics continue to use media sidecar paths through the shared text fetcher', async (t) => {
  const urls: string[] = []
  t.mock.method(globalThis, 'fetch', async (url: string) => {
    urls.push(url)
    return new Response('Lyrics')
  })
  assert.equal(await api.lyrics('/music/track.mp3', '.txt'), 'Lyrics')
  assert.equal(await api.lyrics('/music/track.mp3', '.lrc'), 'Lyrics')
  assert.deepEqual(urls, [
    '/mediatunes/getfile/music/track.txt',
    '/mediatunes/getfile/music/track.lrc',
  ])
})

test('renders YAML as a tree with apiData collapsed and unsafe values escaped', async () => {
  const { default: viewer } = await server.ssrLoadModule('/src/components/YamlViewer.vue')
  const text = 'trackData:\n  title: "<script>alert(1)</script>"\n  artists:\n    - The Fall\n  apiData:\n    token: secret-value\n'
  const html = await renderToString(createSSRApp({ render: () => h(viewer, { text }) }))
  assert.match(html, /<details[^>]*open[^>]*>\s*<summary[^>]*>.*trackData/)
  assert.match(html, /artists/)
  assert.match(html, /The Fall/)
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/)
  assert.match(html, /<details class="yaml-branch yaml-api-data"[^>]*>\s*<summary[^>]*>.*apiData/)
  assert.doesNotMatch(html, /secret-value/)
})

test('renders malformed YAML as escaped original text and handles circular aliases', async () => {
  const { default: viewer } = await server.ssrLoadModule('/src/components/YamlViewer.vue')
  const render = (text: string) => renderToString(createSSRApp({ render: () => h(viewer, { text }) }))
  const invalid = await render('title: [<bad>')
  assert.match(invalid, /Unable to parse YAML/)
  assert.match(invalid, /title: \[&lt;bad&gt;/)
  const circular = await render('root: &root\n  self: *root\n')
  assert.match(circular, /\[Circular reference\]/)
})

test('renders structured source data with safe streaming links', async () => {
  const { default: viewer } = await server.ssrLoadModule('/src/components/YamlViewer.vue')
  const value = [
    { Type: 'mediafile', Properties: { path: '/music/song.mp3' } },
    { Type: 'trackstreaming', Properties: { streaming_track_url: 'https://example.test/track?a=1&b=2' } },
    { Type: 'trackstreaming', Properties: { streaming_track_url: 'javascript:alert(1)' } },
  ]
  const html = await renderToString(createSSRApp({
    render: () => h(viewer, { value, linkKeys: ['streaming_track_url'] }),
  }))
  assert.match(html, /mediafile/)
  assert.match(html, /\/music\/song\.mp3/)
  assert.match(html, /<a[^>]*href="https:\/\/example\.test\/track\?a=1&amp;b=2"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/)
  assert.match(html, /javascript:alert\(1\)/)
  assert.doesNotMatch(html, /href="javascript:/)
})
