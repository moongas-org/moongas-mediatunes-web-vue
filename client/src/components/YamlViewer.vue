<script setup lang="ts">
import { computed } from 'vue'
import { parse } from 'yaml'
import YamlTreeNode from './YamlTreeNode.vue'

const props = defineProps<{ text: string }>()
const document = computed(() => {
  try {
    return { value: parse(props.text, { maxAliasCount: 100 }), error: false }
  } catch {
    return { value: null, error: true }
  }
})
</script>

<template>
  <div class="yaml-viewer">
    <template v-if="document.error">
      <p role="alert">Unable to parse YAML. Showing original text.</p>
      <pre>{{ text }}</pre>
    </template>
    <YamlTreeNode v-else :value="document.value" />
  </div>
</template>

<style scoped>
.yaml-viewer {
  box-sizing: border-box;
  width: min(100% - 24px, 822px);
  max-height: 70vh;
  overflow: auto;
  margin: 10px auto;
  padding: 14px 18px;
  border: 1px solid #59636e;
  border-radius: 4px;
  background: #20252b;
  color: #e6edf3;
  font: 15px/1.5 monospace;
  text-align: left;
}

p { margin: 0 0 8px; color: #ffb4a9; }
pre { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
</style>