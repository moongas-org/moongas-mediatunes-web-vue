<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import type { Pagination } from '../types'

const props = defineProps<{ pagination: Pagination | null; bottom?: boolean }>()
const route = useRoute()
const router = useRouter()

function navigate(offset: number): void {
  if (!props.pagination) return
  void router.push({ query: { ...route.query, seed: props.pagination.seed, offset: String(offset) } })
}
</script>

<template>
  <span v-if="pagination && pagination.limit > 0 && (pagination.offset > 0 || pagination.hasMore)" class="pagination" :class="{ 'pagination--bottom': bottom }">
    <button type="button" class="button-link" title="Previous page" aria-label="Previous page"
      :disabled="pagination.offset <= 0" @click="navigate(Math.max(0, pagination.offset - pagination.limit))">
      <i class="bi bi-chevron-left" aria-hidden="true"></i>
    </button>
    <span>
      Page {{ Math.floor(pagination.offset / pagination.limit) + 1 }}<template v-if="pagination.total !== undefined"> of {{ Math.ceil(pagination.total / pagination.limit) }}</template>
    </span>
    <button type="button" class="button-link" title="Next page" aria-label="Next page"
      :disabled="!pagination.hasMore" @click="navigate(pagination.offset + pagination.limit)">
      <i class="bi bi-chevron-right" aria-hidden="true"></i>
    </button>
  </span>
</template>

<style scoped>
.pagination {
  display: inline-flex;
  align-items: center;
  gap: 0.4em;
  white-space: nowrap;
}

.pagination--bottom {
  display: flex;
  justify-content: center;
  width: fit-content;
  margin: 1em auto 0;
}
</style>