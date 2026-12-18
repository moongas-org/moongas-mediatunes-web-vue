<script setup lang="ts">
import { computed, ref } from 'vue'
import hljs from 'highlight.js/lib/core'
import yamlLanguage from 'highlight.js/lib/languages/yaml'
import { stringify } from 'yaml'

hljs.registerLanguage('yaml', yamlLanguage)

const props = defineProps<{
  value: unknown
  name?: string
  ancestors?: object[]
  linkKeys?: string[]
}>()

const expanded = ref(false)
const isObject = computed(() => props.value !== null && typeof props.value === 'object')
const circular = computed(() => isObject.value && (props.ancestors ?? []).includes(props.value as object))
const entries = computed(() => isObject.value && !circular.value
  ? Object.entries(props.value as object)
  : [])
const nextAncestors = computed(() => isObject.value
  ? [...(props.ancestors ?? []), props.value as object]
  : props.ancestors ?? [])
const scalar = computed(() => {
  if (circular.value) return '[Circular reference]'
  if (props.value === null) return 'null'
  if (props.value === '') return '""'
  if (isObject.value) return Array.isArray(props.value) ? '[]' : '{}'
  return String(props.value)
})
const link = computed(() => {
  if (!props.name || !props.linkKeys?.includes(props.name) || typeof props.value !== 'string') return null
  try {
    const url = new URL(props.value)
    return url.protocol === 'http:' || url.protocol === 'https:' ? props.value : null
  } catch {
    return null
  }
})
const highlightedYaml = computed(() => {
  if (!expanded.value) return ''
  const text = typeof props.value === 'string' ? props.value : stringify(props.value)
  return hljs.highlight(text, { language: 'yaml' }).value
})
</script>

<template>
  <details v-if="name === 'apiData'" class="yaml-branch yaml-api-data" @toggle="expanded = ($event.target as HTMLDetailsElement).open">
    <summary><span class="yaml-key">{{ name }}</span></summary>
    <pre v-if="expanded"><code class="hljs" v-html="highlightedYaml"></code></pre>
  </details>
  <details v-else-if="name !== undefined && entries.length" class="yaml-branch" open>
    <summary><span class="yaml-key">{{ name }}</span></summary>
    <div class="yaml-children">
      <YamlTreeNode v-for="[key, child] in entries" :key="key" :name="key" :value="child" :ancestors="nextAncestors" :link-keys="linkKeys" />
    </div>
  </details>
  <div v-else-if="name === undefined && entries.length" class="yaml-root">
    <YamlTreeNode v-for="[key, child] in entries" :key="key" :name="key" :value="child" :ancestors="nextAncestors" :link-keys="linkKeys" />
  </div>
  <div v-else class="yaml-leaf">
    <span v-if="name !== undefined" class="yaml-key">{{ name }}: </span><a v-if="link" class="yaml-link" :href="link" target="_blank" rel="noopener noreferrer">{{ scalar }}</a><span v-else class="yaml-value">{{ scalar }}</span>
  </div>
</template>

<style scoped>
.yaml-branch,
.yaml-leaf {
  margin: 3px 0;
}

summary {
  cursor: pointer;
  padding: 2px 0;
}

summary:focus-visible {
  outline: 2px solid #90c9ff;
  outline-offset: 2px;
}

.yaml-children {
  margin-left: 0.6em;
  padding-left: 1em;
  border-left: 1px solid #59636e;
}

.yaml-key {
  color: #a7d7ff;
  font-weight: 600;
  overflow-wrap: anywhere;
}

.yaml-value {
  color: #e6edf3;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}

.yaml-link {
  color: #d6a5ff;
  overflow-wrap: anywhere;
}

.yaml-link:hover { color: #ecd6ff; }

pre {
  max-width: 100%;
  overflow: auto;
  margin: 6px 0 8px;
  padding: 12px;
  background: #0d1117;
  border: 1px solid #49515a;
  border-radius: 4px;
  white-space: pre;
}

:deep(.hljs) { color: #e6edf3; }
:deep(.hljs-attr), :deep(.hljs-attribute) { color: #79c0ff; }
:deep(.hljs-string), :deep(.hljs-meta) { color: #a5d6a7; }
:deep(.hljs-number), :deep(.hljs-literal) { color: #ffa657; }
:deep(.hljs-comment) { color: #9da7b3; }
</style>