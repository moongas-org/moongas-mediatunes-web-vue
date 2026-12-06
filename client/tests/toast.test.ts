import assert from 'node:assert/strict'
import { createServer as createHttpServer } from 'node:http'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import { createRenderer, h, ssrContextKey } from 'vue'

const server = await createServer({
  server: { middlewareMode: true, hmr: { server: createHttpServer() } },
  appType: 'custom',
})
after(() => server.close())

test('toast dismisses after its duration and restarts the timer when shown again', async (t) => {
  const { default: component } = await server.ssrLoadModule('/src/components/Toast.vue')
  const renderer = createRenderer<object, object>({
    createElement: () => ({}), createText: () => ({}), createComment: () => ({}),
    insert() {}, remove() {}, setText() {}, setElementText() {}, patchProp() {},
    parentNode: () => null, nextSibling: () => null,
  })
  const app = renderer.createApp({ render: () => h(Object.assign(component, { render: () => null })) })
  app.provide(ssrContextKey, {})
  app.mount({})
  const instance = app._instance?.subTree.component
  assert.ok(instance)
  t.mock.timers.enable({ apis: ['setTimeout'] })
  instance.setupState.show('First')
  assert.equal(instance.setupState.visible, true)
  t.mock.timers.tick(2500)
  instance.setupState.show('Second')
  assert.equal(instance.setupState.message, 'Second')
  t.mock.timers.tick(2999)
  assert.equal(instance.setupState.visible, true)
  t.mock.timers.tick(1)
  assert.equal(instance.setupState.visible, false)
  instance.setupState.show('Custom duration', 1000)
  t.mock.timers.tick(1000)
  assert.equal(instance.setupState.visible, false)
  instance.setupState.show('Unmounted')
  app.unmount()
  t.mock.timers.tick(3000)
  assert.equal(instance.setupState.visible, true)
})