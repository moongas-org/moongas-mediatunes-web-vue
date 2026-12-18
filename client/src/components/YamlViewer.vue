<script setup lang="ts">
import { computed } from 'vue'
import { parse } from 'yaml'
import YamlTreeNode from './YamlTreeNode.vue'

const props = defineProps<{ text?: string; value?: unknown; linkKeys?: string[] }>()
const document = computed(() => {
  if (props.text === undefined) return { value: props.value, error: false }
  try {
    return { value: parse(props.text, { maxAliasCount: 100 }), error: false }
  } catch {
    return { value: null, error: true }
  }
})
</script>

<template>
  <div class="content-panel yaml-viewer">
    <slot name="header" />
    <template v-if="document.error">
      <p role="alert">Unable to parse YAML. Showing original text.</p>
      <pre>{{ text }}</pre>
    </template>
    <YamlTreeNode v-else :value="document.value" :link-keys="linkKeys" />
  </div>
</template>

<style scoped>
.yaml-viewer {
  font: 15px/1.5 monospace;
  text-align: left;
}

p { margin: 0 0 8px; color: #ffb4a9; }
pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>