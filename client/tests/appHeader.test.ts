import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createRenderer, h, nextTick, ssrContextKey, type Component } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'

const server = await createServer({
  server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  appType: 'custom',
})
after(() => server.close())

test('view selection survives filters and trailing slashes on every header route', async (t) => {
  const { default: component }: { default: Component } =
    await server.ssrLoadModule('/src/components/AppHeader.vue')
  const paths = [
    'albums', 'artists', 'genres', 'player', 'name-that-tune', 'tracks',
    'artist', 'genre', 'artist-countries', 'artist-regions', 'artist-cities', 'artist-languages',
  ]
  const router = createRouter({
    history: createMemoryHistory(),
    routes: paths.map((name) => ({ path: `/${name}`, name, component: { render: () => null } })),
  })
  await router.push('/albums')
  const renderer = createRenderer<object, object>({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
    parentNode: () => null, nextSibling: () => null,
  })
  const app = renderer.createApp({
    render: () => h(Object.assign(component, { render: () => null })),
  })
  app.use(router)
  app.provide(ssrContextKey, {})
  app.mount({})
  t.after(() => app.unmount())
  const instance = app._instance?.subTree.component
  assert.ok(instance)
  for (const path of paths) {
    for (const suffix of ['', '/', '?year=2000', '/?year=2000&genre=Rock']) {
      await router.push(`/${path}${suffix}`)
      await nextTick()
      assert.equal(instance.setupState.selectedView, `/${path}`)
      const options: { label: string; path: string }[] = instance.setupState.viewLinks
      assert.ok(options.some((option) => option.path === `/${path}`))
      assert.ok(options.every((option) => option.path !== '' && option.label !== 'Select a view'))
    }
  }

  class TestSelect {
    value: string
    constructor(value: string) { this.value = value }
  }
  const originalSelect = Object.getOwnPropertyDescriptor(globalThis, 'HTMLSelectElement')
  const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window')
  const opened: unknown[][] = []
  Object.defineProperty(globalThis, 'HTMLSelectElement', { value: TestSelect, configurable: true })
  Object.defineProperty(globalThis, 'window', {
    value: { open: (...args: unknown[]) => opened.push(args) }, configurable: true,
  })
  t.after(() => {
    if (originalSelect) Object.defineProperty(globalThis, 'HTMLSelectElement', originalSelect)
    else Reflect.deleteProperty(globalThis, 'HTMLSelectElement')
    if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow)
    else Reflect.deleteProperty(globalThis, 'window')
  })

  await router.push('/artist?artist=Zircon+Lounge')
  instance.setupState.changeView({ target: new TestSelect('/albums') })
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(router.currentRoute.value.path, '/albums')
  assert.deepEqual(router.currentRoute.value.query, {})
  assert.equal(opened.length, 0)

  await router.push('/player')
  instance.setupState.changeView({ target: new TestSelect('/artists') })
  assert.equal(router.currentRoute.value.path, '/player')
  assert.deepEqual(opened, [['/artists', '_blank', 'noopener,noreferrer']])
})

test('pagination persists its seed, navigates pages, and resets when filters change', async (t) => {
  const { usePagination } = await server.ssrLoadModule('/src/utils/pagination.ts')
  const { default: controls } = await server.ssrLoadModule('/src/components/PaginationControls.vue')
  const { default: filters } = await server.ssrLoadModule('/src/components/QueryFilters.vue')
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/albums', component: { render: () => null } }],
  })
  await router.push('/albums?genre=Rock')
  const renderer = createRenderer<object, object>({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
    parentNode: () => null, nextSibling: () => null,
  })
  const page = { seed: 'generated-seed', offset: 0, limit: 10, hasMore: true }
  const app = renderer.createApp({
    setup() { return usePagination() },
    render() { return h(Object.assign(controls, { render: () => null }), { pagination: page }) },
  })
  app.use(router)
  app.provide(ssrContextKey, {})
  app.mount({})
  t.after(() => app.unmount())
  app._instance?.setupState.setPagination(page)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(router.currentRoute.value.query.seed, 'generated-seed')
  const controlsInstance = app._instance?.subTree.component
  assert.ok(controlsInstance)
  controlsInstance.setupState.navigate(10)
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(router.currentRoute.value.query, { genre: 'Rock', seed: 'generated-seed', offset: '10' })
  router.back()
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(router.currentRoute.value.query, { genre: 'Rock', seed: 'generated-seed' })

  await router.push('/albums?genre=Rock&seed=generated-seed&offset=10')
  const filterApp = renderer.createApp({
    render: () => h(Object.assign(filters, { render: () => null }), {
      fields: [{ key: 'genre', label: 'genre', multi: true }],
    }),
  })
  filterApp.use(router)
  filterApp.provide(ssrContextKey, {})
  filterApp.mount({})
  t.after(() => filterApp.unmount())
  filterApp._instance?.subTree.component?.setupState.setValues('genre', ['Jazz'])
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(router.currentRoute.value.query, { genre: ['Jazz'] })
})
