import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import type { Pagination } from '../types'

export function usePagination() {
  const route = useRoute()
  const router = useRouter()
  const pagination = ref<Pagination | null>(null)

  function setPagination(value: Pagination | undefined): void {
    pagination.value = value ?? null
    if (value && route.query.seed !== value.seed) {
      void router.replace({ query: { ...route.query, seed: value.seed } })
    }
  }

  return { pagination, setPagination }
}