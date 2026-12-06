<script setup lang="ts">
import { onUnmounted, ref } from 'vue'

const message = ref('')
const visible = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined

function show(text: string, duration = 3000): void {
  clearTimeout(timer)
  message.value = text
  visible.value = true
  timer = setTimeout(() => { visible.value = false }, duration)
}

onUnmounted(() => clearTimeout(timer))

defineExpose({ show })
</script>

<template>
  <div class="toast-container" role="status" aria-live="polite" aria-atomic="true">
    <Transition name="toast">
      <div v-if="visible" class="toast-message">{{ message }}</div>
    </Transition>
  </div>
</template>

<style scoped>
.toast-container {
  position: fixed;
  z-index: 1000;
  top: 50%;
  left: 50%;
  width: max-content;
  max-width: calc(100% - 32px);
  transform: translate(-50%, -50%);
  pointer-events: none;
}

.toast-message {
  padding: 10px 16px;
  border: 1px solid #666;
  border-radius: 4px;
  background: #333;
  color: white;
  font-size: 16px;
  overflow-wrap: anywhere;
}

.toast-enter-active {
  transition: opacity 200ms ease;
}

.toast-leave-active {
  transition: opacity 150ms ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .toast-enter-active,
  .toast-leave-active {
    transition: none;
  }
}
</style>