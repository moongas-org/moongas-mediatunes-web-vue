<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { api } from '../api'
import { configState } from '../configStore'
import { geoValueLabel } from '../data/geoFilters'
import { formatPageResults } from '../utils/format'
import LoadingSpinner from '../components/LoadingSpinner.vue'
import PaginationControls from '../components/PaginationControls.vue'
import { usePagination } from '../utils/pagination'
import type { GeoCountItem, GeoKind } from '../types'

/**
 * Port of artist_geo_codes.html, covering the four geo pages:
 * /artist-countries, /artist-regions, /artist-cities, /artist-languages.
 */
const route = useRoute()

const items = ref<GeoCountItem[]>([])
const { pagination, setPagination } = usePagination()
const loading = ref(false)
const error = ref<string | null>(null)
let requestId = 0
onUnmounted(() => { requestId++ })

const kind = computed(() => (route.meta.geoKind ?? 'countries') as GeoKind)
const geoType = computed(() => items.value[0]?.name ?? '')
const shuffleQuery = computed(() => {
  const { offset, seed, ...query } = route.query
  return query
})

async function load(): Promise<void> {
  const currentRequestId = ++requestId
  loading.value = true
  error.value = null
  pagination.value = null
  try {
    const data = await api.artistGeo(kind.value, route.query)
    if (currentRequestId !== requestId) return
    items.value = data.items
    setPagination(data.pagination)
  } catch (e) {
    if (currentRequestId !== requestId) return
    error.value = e instanceof Error ? e.message : String(e)
    items.value = []
  } finally {
    if (currentRequestId === requestId) loading.value = false
  }
}

watch(() => [route.path, route.query], load, { immediate: true })

const maxResults = computed(() => configState.config?.maxResults ?? 50000)

/** Link to the artists page with this item's criteria (mirrors the url_for-built URLs). */
function itemQuery(item: GeoCountItem): Record<string, string> {
  return { sort: 'count', ...item.criteria }
}
</script>

<template>
  <div>
    <div class="results-info">
      <template v-if="!loading && !error">{{ formatPageResults(items.length, maxResults, pagination) }}</template>
      <PaginationControls :pagination="pagination" />
      <router-link class="button-link" aria-label="Shuffle" title="Shuffle" :to="{ path: '/player', query: shuffleQuery }"
        ><i class="bi bi-shuffle" aria-hidden="true"></i></router-link
      >:
    </div>
    <div v-if="error" class="error">{{ error }}</div>
    <LoadingSpinner v-else-if="loading" />
    <div v-else id="trackList">
      <table class="w-100">
        <tr>
          <th>Count</th>
          <th>{{ geoType }}</th>
        </tr>
        <tr v-for="item in items" :key="JSON.stringify(item.criteria)">
          <td>{{ item.count }}</td>
          <td>
            <router-link :to="{ path: '/artists', query: itemQuery(item) }">{{
              geoValueLabel(item.value)
            }}</router-link>
          </td>
        </tr>
      </table>
    </div>
    <PaginationControls :pagination="pagination" bottom />
  </div>
</template>
