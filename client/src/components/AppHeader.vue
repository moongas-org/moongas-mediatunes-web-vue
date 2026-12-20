<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter, type LocationQueryRaw } from 'vue-router'

const route = useRoute()
const router = useRouter()

interface NavLink {
  label: string
  path: string
}

const links: NavLink[] = [
  { label: 'albums', path: '/albums' },
  { label: 'artists', path: '/artists' },
  { label: 'genres', path: '/genres' },
  { label: 'player', path: '/player' },
  {
    label: 'name that tune',
    path: '/name-that-tune',
  },
  { label: 'tracks', path: '/tracks' },
]

const selectedView = computed(() => route.path.replace(/\/+$/, '') || '/')
const viewLinks = computed(() => {
  if (links.some((link) => link.path === selectedView.value)) return links
  return [
    ...links,
    {
      label: String(route.name ?? selectedView.value.slice(1)).replace(/-/g, ' '),
      path: selectedView.value,
    },
  ]
})

function changeView(event: Event): void {
  const select = event.target
  if (!(select instanceof HTMLSelectElement)) return
  const path = select.value
  select.value = selectedView.value
  if (path === selectedView.value) return
  if (selectedView.value === '/player') {
    window.open(router.resolve(path).href, '_blank', 'noopener,noreferrer')
  } else {
    void router.push(path)
  }
}

/** Year prev/next nav (header_impl_years.html); suppressed on routes with meta.noYears. */
const year = computed<number | null>(() => {
  if (route.meta.noYears === true) return null
  const raw = route.query.year
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  return Number.isFinite(n) && n > 0 ? n : null
})

function yearQuery(y: number): LocationQueryRaw {
  const { offset, seed, ...query } = route.query
  return { ...query, year: String(y) }
}
</script>

<template>
  <header>
    <div id="header">
      <label class="view-navigation">
        <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" fill="currentColor" class="bi bi-eye" viewBox="0 0 16 16" aria-hidden="true">
          <path d="M16 8s-3-5.5-8-5.5S0 8 0 8s3 5.5 8 5.5S16 8 16 8M1.173 8a13 13 0 0 1 1.66-2.043C4.12 4.668 5.88 3.5 8 3.5s3.879 1.168 5.168 2.457A13 13 0 0 1 14.828 8c-.058.087-.122.183-.195.288-.335.48-.83 1.12-1.465 1.755C11.879 11.332 10.119 12.5 8 12.5s-3.879-1.168-5.168-2.457A13 13 0 0 1 1.172 8z"/>
          <path d="M8 5.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5M4.5 8a3.5 3.5 0 1 1 7 0 3.5 3.5 0 0 1-7 0"/>
        </svg>
        :
        <select :value="selectedView" aria-label="View" @change="changeView">
          <option v-for="link in viewLinks" :key="link.path" :value="link.path">
            {{ link.label }}
          </option>
        </select>
      </label>
      <span id="header-filter-controls"></span>
      <details class="about-menu">
        <summary aria-label="Help and about">
          <i class="bi bi-question-circle" aria-hidden="true"></i>
        </summary>
        <div class="about-menu-items">
          <a href="https://moongas-org.github.io/">About</a>
        </div>
      </details>
    </div>
    <nav v-if="year !== null" class="year-navigation" aria-label="Year navigation">
      <router-link :to="{ path: route.path, query: yearQuery(year - 1) }">{{ year - 1 }}</router-link>
      <b>
        <router-link :to="{ path: route.path, query: yearQuery(year) }">{{ year }}</router-link>
      </b>
      <router-link :to="{ path: route.path, query: yearQuery(year + 1) }">{{ year + 1 }}</router-link>
    </nav>
  </header>
</template>

<style scoped>
#header {
  --header-control-height: 1.3em;
  position: relative;
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  align-items: center;
  gap: 6px;
}

#header-filter-controls {
  display: contents;
}

.view-navigation {
  display: inline-flex;
  align-items: center;
  gap: 0.25em;
  padding: 4px;
}

.view-navigation select {
  box-sizing: border-box;
  block-size: var(--header-control-height);
}

.about-menu {
  position: absolute;
  top: 50%;
  right: 6px;
  transform: translateY(-50%);
}

.about-menu summary {
  cursor: pointer;
  list-style: none;
  padding: 4px;
}

.about-menu summary::-webkit-details-marker {
  display: none;
}

.about-menu-items {
  position: absolute;
  z-index: 1;
  top: 100%;
  right: 0;
  min-width: max-content;
  padding: 6px 10px;
  background: #333;
  text-align: left;
}

.about-menu-items a {
  color: inherit;
  text-decoration: none;
}

.about-menu-items a:hover {
  text-decoration: underline;
}

.year-navigation {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 1em;
  padding: 4px;
}
</style>
