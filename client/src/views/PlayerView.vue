<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { api, buildSearchParams, getfileUrl } from '../api'
import AlbumCover from '../components/AlbumCover.vue'
import HowlerPlayer from '../components/HowlerPlayer.vue'
import SpotifyPlayer from '../components/SpotifyPlayer.vue'
import LrcPlayer from '../components/LrcPlayer.vue'
import Toast from '../components/Toast.vue'
import { parseLrc } from '../utils/lrc'
import { selectSpotifyTrack } from '../spotify'
import { configState } from '../configStore'
import { GENRES } from '../data/genres'
import HintsPanel from '../components/HintsPanel.vue'
import QueryFilters from '../components/QueryFilters.vue'
import { useGeoFilterFields } from '../data/geoFilters'
import WebSearchLinks from '../components/WebSearchLinks.vue'
import YamlViewer from '../components/YamlViewer.vue'
import mp3LogoUrl from '../assets/svg/mp3_logo.svg'
import {
  firstMediaPath,
  hasAvailablePlaybackSource,
  loadNextTrack,
  loadTrackId,
} from '../nextTrack'
import {
  canGoBack,
  currentHistoryTrack,
  historyFilters,
  moveHistory,
  pushHistory,
} from '../playHistory'
import type { FilterField, TrackInfo, TrackMediaFile, TrackStreaming } from '../types'

/**
 * Port of player.html, including its inline jQuery script.
 *
 * Behavior: shows a random track matching the query-string filters; when local
 * playback is enabled, streams the file via /getfile and auto-advances to the
 * next random track when playback ends. Played tracks are kept in a cookie
 * history (see playHistory.ts) for the Previous/Next buttons, and the player
 * resumes the most recent track. Track info stays visible by default. With
 * auto-hide enabled, it collapses after 10 seconds without hover or keyboard
 * focus; explicitly reopening it keeps it visible until the
 * next track. With ?hints=1 ("name that tune"),
 * track details and cover are hidden until the user reveals them. Use
 * ?slideTrackInfo=1 to slide and fade track info. The slide takes 2500ms and
 * the fade takes 600ms, starting after 500ms by default; set
 * trackInfoFadeDelay to a non-negative number of milliseconds to change that.
 */
const props = defineProps<{ hints?: boolean }>()

const route = useRoute()
const router = useRouter()

const track = ref<TrackInfo | null>(null)
const mediaPath = ref<string | null>(null)
const mediaFiles = ref<TrackMediaFile[]>([])
const trackStreaming = ref<TrackStreaming[]>([])
const spotifyTrack = computed(() => selectSpotifyTrack(trackStreaming.value))
const spotifyRef = ref<InstanceType<typeof SpotifyPlayer> | null>(null)
const mediaError = ref<string | null>(null)
const streamingError = ref<string | null>(null)
const sourcesLoading = ref(false)
const sourcesVisible = ref(false)
const sourceRows = computed(() => [
  ...mediaFiles.value.map((item) => ({ kind: 'mediafile', item })),
  ...trackStreaming.value.map((item) => ({ kind: 'trackstreaming', item })),
])
const error = ref<string | null>(null)
/** Whether a newly selected track should start playing automatically. */
const autoplayPending = ref(false)
/** "name that tune": details/cover stay hidden until Show Details is clicked. */
const hintsRevealed = ref(false)
const trackInfoMinimized = ref(false)
const trackInfoAutoHide = ref(false)
const trackInfoMode = ref<'rolling' | 'all'>('rolling')
const trackInfoButtonLabel = computed(() => trackInfoMinimized.value
  ? 'Show track info one item at a time'
  : trackInfoMode.value === 'rolling' ? 'Show all track info' : 'Hide track info')
const trackInfoDuration = ref<number | string>(3)
const trackInfoIndex = ref(0)
const trackInfoFields = computed(() => {
  const selected = track.value
  if (!selected) return []
  return (['title', 'artist', 'albumartist', 'album', 'genre', 'year',
    'countryCode', 'regionCode', 'city', 'languageCode'] as const)
    .filter((field) => Boolean(selected[field]))
})
const currentTrackInfoField = computed(() => trackInfoFields.value[trackInfoIndex.value])
const playerSettingsDialog = ref<HTMLDialogElement | null>(null)
const trackInfoPinned = ref(false)
const trackInfoOnTop = ref(false)
const trackInfoHovered = ref(false)
const controlBarHovered = ref(false)
const trackInfoFocused = ref(false)
let trackInfoHideTimer: ReturnType<typeof setTimeout> | undefined

function clearTrackInfoHideTimer(): void {
  clearTimeout(trackInfoHideTimer)
  trackInfoHideTimer = undefined
}

function updateTrackInfoFocus(event: FocusEvent): void {
  const target = event.type === 'focusin' ? event.target : event.relatedTarget
  trackInfoFocused.value = target instanceof Element
    && event.currentTarget instanceof Element
    && event.currentTarget.contains(target)
    && target.closest('.cover-info, .control-bar') !== null
}

function toggleTrackInfo(): void {
  if (trackInfoMinimized.value) {
    trackInfoMode.value = 'rolling'
    trackInfoMinimized.value = false
    trackInfoPinned.value = true
  } else if (trackInfoMode.value === 'rolling') {
    trackInfoMode.value = 'all'
    trackInfoPinned.value = true
  } else {
    trackInfoMinimized.value = true
  }
}

onUnmounted(clearTrackInfoHideTimer)

const playerRef = ref<InstanceType<typeof HowlerPlayer> | null>(null)

type LyricsKind = 'txt' | 'lrc'
type YamlKind = 'track' | 'album' | 'artist'
type FileKind = LyricsKind | YamlKind
/** Lyrics buttons: plain-text (.txt) and synced (.lrc) lyrics files. */
const LYRICS_KINDS: { kind: LyricsKind; ext: '.txt' | '.lrc'; label: string }[] = [
  { kind: 'txt', ext: '.txt', label: 'Lyrics' },
  { kind: 'lrc', ext: '.lrc', label: 'LRC' },
]
const YAML_KINDS: { kind: YamlKind; label: string }[] = [
  { kind: 'track', label: 'Track YAML' },
  { kind: 'album', label: 'Album YAML' },
  { kind: 'artist', label: 'Artist YAML' },
]
const fileText = ref<Record<FileKind, string | null>>({
  txt: null, lrc: null, track: null, album: null, artist: null,
})
const yamlLoading = ref(false)
const yamlErrors = ref<Partial<Record<YamlKind, string>>>({})
const lyricsLoading = ref(false)
const shownFile = ref<FileKind | null>(null)
const karaokeMode = ref(false)
const shareMessage = ref('')
const shareToast = ref<InstanceType<typeof Toast> | null>(null)
const karaokeSource = ref<'local' | 'spotify' | null>(null)
const karaokePosition = ref(0)
let localPosition = 0
let spotifyPosition = 0
const lrcLines = computed(() => parseLrc(fileText.value.lrc ?? ''))
const karaokeAvailable = computed(() => lrcLines.value.some((line) => line.text.length > 0))
const lyricsErrors = ref<Partial<Record<LyricsKind, string>>>({})
/** Incremented per track so stale lyrics responses are ignored. */
let lyricsRequestId = 0

watch(karaokeAvailable, (available) => {
  karaokeMode.value = available
})

const localEnabled = computed(() => configState.config?.playbackMethodLocalEnabled ?? false)
const sourceTree = computed(() => sourceRows.value.map((row) => ({
  Type: row.kind,
  ...(row.kind === 'mediafile' && !localEnabled.value
    ? { 'Local playback disabled': 'Listed for reference only; media files are not served in this mode.' }
    : {}),
  Properties: row.item,
})))
const hintsMode = computed(() => props.hints || route.query.hints === '1')
watch([track, trackInfoMode], () => { trackInfoIndex.value = 0 })
watch(
  [trackInfoFields, trackInfoMode, trackInfoDuration, trackInfoMinimized,
    trackInfoHovered, trackInfoFocused, hintsMode, hintsRevealed],
  ([fields, mode, duration, minimized, hovered, focused, hints, revealed], _previous, onCleanup) => {
    if (mode !== 'rolling' || fields.length < 2 || minimized || hovered || focused || (hints && !revealed)) return
    const seconds = Number(duration)
    const interval = Number.isFinite(seconds) && seconds >= 0.1 ? seconds : 3
    const timer = setInterval(() => {
      trackInfoIndex.value = (trackInfoIndex.value + 1) % fields.length
    }, interval * 1000)
    onCleanup(() => clearInterval(timer))
  },
  { immediate: true },
)
const localPlayerVisible = computed(() =>
  localEnabled.value && (sourcesLoading.value || Boolean(mediaPath.value)),
)
const spotifyVisible = computed(() =>
  !hintsMode.value || hintsRevealed.value
  || (!localEnabled.value || (!sourcesLoading.value && !mediaPath.value)),
)
const spotifyInitialized = ref(false)
watch(() => spotifyVisible.value && Boolean(spotifyTrack.value.trackId), (visible) => {
  if (visible) spotifyInitialized.value = true
}, { immediate: true })
const slideTrackInfo = computed(() => route.query.slideTrackInfo === '1')
const trackInfoFadeDelayError = computed(() => {
  const value = route.query.trackInfoFadeDelay
  if (value === undefined) return null
  if (typeof value === 'string' && value.trim() !== ''
    && Number.isFinite(Number(value)) && Number(value) >= 0) return null
  return 'Invalid trackInfoFadeDelay: use a non-negative number of milliseconds. Using 500ms.'
})
const trackInfoFadeDelay = computed(() => {
  if (route.query.trackInfoFadeDelay === undefined || trackInfoFadeDelayError.value) return 500
  return Number(route.query.trackInfoFadeDelay)
})

watch(
  [
    track,
    () => !hintsMode.value || hintsRevealed.value,
    trackInfoMinimized,
    trackInfoPinned,
    trackInfoHovered,
    controlBarHovered,
    trackInfoFocused,
    trackInfoAutoHide,
  ],
  ([selected, visible, minimized, pinned, hovered, barHovered, focused, autoHide]) => {
    clearTrackInfoHideTimer()
    if (!visible) {
      trackInfoHovered.value = false
      controlBarHovered.value = false
      trackInfoFocused.value = false
    }
    if (!autoHide || !selected || !visible || minimized || pinned || hovered || barHovered || focused) return
    trackInfoHideTimer = setTimeout(() => {
      trackInfoHideTimer = undefined
      trackInfoMinimized.value = true
    }, 10_000)
  },
)

const filterFields: FilterField[] = [
  { key: 'artist', label: 'artist', multi: true },
  { key: 'albumartist', label: 'album artist' },
  { key: 'album', label: 'album', multi: true },
  { key: 'title', label: 'title' },
  { key: 'genre', label: 'genre', multi: true, options: GENRES },
  { key: 'explicitCover', label: 'explicit cover', options: ['true', 'false'] },
  { key: 'hasspotify', label: 'has spotify', options: ['true', 'false'] },
  { key: 'hasmedia', label: 'has media', options: ['true', 'false'] },
  { key: 'haslyricslrc', label: 'has lyrics lrc', options: ['true', 'false'] },
  { key: 'haslyricstxt', label: 'has lyrics txt', options: ['true', 'false'] },
  { key: 'year', label: 'year', multi: true, type: 'number' },
  { key: 'minYear', label: 'min year', type: 'number' },
  { key: 'maxYear', label: 'max year', type: 'number' },
  ...useGeoFilterFields(),
]

/** Filter params in the URL (excluding player behavior flags). */
function currentFilters(): string {
  const params = buildSearchParams(route.query)
  params.delete('hints')
  params.delete('slideTrackInfo')
  params.delete('trackInfoFadeDelay')
  params.delete('animdur')
  params.delete('autoplay')
  return params.toString()
}

/** Incremented per track change so stale random-track responses are ignored. */
let trackRequestId = 0
/** URL replacement for a selected track must not trigger another selection. */
let selectedTrackUrl: string | null = null
onUnmounted(() => { trackRequestId++ })

function showTrack(next: TrackInfo, autoplay: boolean): void {
  karaokeSource.value = null
  karaokePosition.value = 0
  localPosition = 0
  spotifyPosition = 0
  const samePath = next.path === track.value?.path
  error.value = null
  hintsRevealed.value = false
  trackInfoPinned.value = false
  trackInfoMinimized.value = false
  track.value = next
  // An unchanged source does not trigger the player's source watcher.
  autoplayPending.value = autoplay
  if (autoplay && samePath) restart()
}

async function hasPlaybackSource(
  candidate: TrackInfo,
  isCurrent: () => boolean,
): Promise<boolean> {
  const trackId = await loadTrackId(candidate, api.tracks, isCurrent)
  if (trackId === null || !isCurrent()) return false
  const query = { trackid: String(trackId) }
  const [media, streaming] = await Promise.all([
    localEnabled.value ? api.mediafiles(query) : Promise.resolve({ mediafiles: [] }),
    api.trackstreaming(query),
  ])
  return isCurrent() && hasAvailablePlaybackSource(
    media.mediafiles,
    streaming.trackstreaming,
    localEnabled.value,
  )
}

async function loadRandomTrack(autoplay: boolean, includeCurrent = false): Promise<void> {
  const requestId = ++trackRequestId
  error.value = null
  try {
    const selection = await loadNextTrack(
      route.query,
      includeCurrent ? undefined : track.value?.path,
      api.randomTrack,
      () => requestId === trackRequestId,
      hintsMode.value ? hasPlaybackSource : undefined,
      !hintsMode.value,
    )
    if (!selection || requestId !== trackRequestId) return
    const { track: next, query } = selection
    pushHistory(next, buildSearchParams(query).toString())
    showTrack(next, autoplay)
    if (route.query.hints !== undefined) query.hints = route.query.hints
    if (route.query.slideTrackInfo !== undefined) query.slideTrackInfo = route.query.slideTrackInfo
    if (route.query.trackInfoFadeDelay !== undefined) query.trackInfoFadeDelay = route.query.trackInfoFadeDelay
    const location = { path: route.path, query, hash: route.hash }
    const url = router.resolve(location).fullPath
    if (url !== route.fullPath) {
      selectedTrackUrl = url
      try {
        const failure = await router.replace(location)
        if (failure) throw failure
      } finally {
        if (selectedTrackUrl === url) selectedTrackUrl = null
      }
    }
  } catch (e) {
    if (requestId !== trackRequestId) return
    error.value = `Failed to load track(s). ${e instanceof Error ? e.message : String(e)}`
  }
}

/** Shows the previous/next eligible track from the play history. */
async function showHistoryTrack(step: -1 | 1, autoplay: boolean): Promise<boolean> {
  const requestId = ++trackRequestId
  const isCurrent = () => requestId === trackRequestId
  error.value = null
  try {
    let next = moveHistory(step)
    while (next && isCurrent()) {
      if (next.path !== track.value?.path
        && (!hintsMode.value || await hasPlaybackSource(next, isCurrent))) {
        if (!isCurrent()) return true
        showTrack(next, autoplay)
        return true
      }
      next = moveHistory(step)
    }
    return !isCurrent()
  } catch (e) {
    if (isCurrent()) {
      error.value = `Failed to load track sources. ${e instanceof Error ? e.message : String(e)}`
    }
    return true
  }
}

/**
 * The player resumes the most recently played track unless the URL has
 * different filters than it was loaded with; "name that tune" always starts
 * with a new random track.
 */
watch(
  () => route.fullPath,
  () => {
    if (route.fullPath === selectedTrackUrl) {
      selectedTrackUrl = null
      return
    }
    selectedTrackUrl = null
    trackRequestId++
    if (route.query.autoplay === '1') {
      void loadRandomTrack(true, true)
      return
    }
    const latest = currentHistoryTrack.value
    const filters = currentFilters()
    if (!hintsMode.value && latest && (filters === '' || filters === historyFilters.value)) {
      if (latest.path !== track.value?.path) showTrack(latest, false)
      return
    }
    void loadRandomTrack(false)
  },
  { immediate: true },
)

const audioSrc = computed(() =>
  mediaPath.value && localEnabled.value ? getfileUrl(mediaPath.value) : undefined,
)

watch(
  () => track.value,
  async (selected, _previous, onCleanup) => {
    let active = true
    onCleanup(() => { active = false })
    mediaPath.value = null
    mediaFiles.value = []
    trackStreaming.value = []
    sourcesVisible.value = false
    mediaError.value = null
    streamingError.value = null
    sourcesLoading.value = Boolean(selected)
    if (!selected) return
    try {
      const trackId = await loadTrackId(selected, api.tracks, () => active)
      if (trackId === null || !active) return
      const query = { trackid: String(trackId) }
      await Promise.all([
        (async () => {
          try {
            const result = await api.mediafiles(query)
            if (!active) return
            mediaFiles.value = result.mediafiles
            mediaPath.value = firstMediaPath(result.mediafiles)
          } catch (e) {
            if (!active) return
            mediaError.value = `Failed to load media file. ${e instanceof Error ? e.message : String(e)}`
          }
        })(),
        (async () => {
          try {
            const result = await api.trackstreaming(query)
            if (active) trackStreaming.value = result.trackstreaming
          } catch (e) {
            if (!active) return
            streamingError.value = `Failed to load track streaming. ${e instanceof Error ? e.message : String(e)}`
          }
        })(),
      ])
    } catch (e) {
      if (!active) return
      mediaError.value = `Failed to load track sources. ${e instanceof Error ? e.message : String(e)}`
    } finally {
      if (active) sourcesLoading.value = false
    }
  },
  { immediate: true },
)

watch(
  () => track.value?.path,
  async (path, _previous, onCleanup) => {
    const controller = new AbortController()
    onCleanup(() => { controller.abort() })
    fileText.value.track = null
    fileText.value.album = null
    fileText.value.artist = null
    yamlErrors.value = {}
    shownFile.value = null
    yamlLoading.value = Boolean(path)
    if (!path) return
    const albumDirectory = path.slice(0, path.lastIndexOf('/') + 1)
    const artistDirectory = albumDirectory.replace(/[^/]+\/$/, '')
    const paths: Record<YamlKind, string> = {
      track: path,
      album: `${albumDirectory}album.yml`,
      artist: `${artistDirectory}artist.yml`,
    }
    await Promise.all(YAML_KINDS.map(async ({ kind, label }) => {
      try {
        const text = await api.fileText(paths[kind], controller.signal)
        if (!controller.signal.aborted) fileText.value[kind] = text
      } catch (e) {
        if (controller.signal.aborted) return
        const message = `Failed to load ${label}. ${e instanceof Error ? e.message : String(e)}`
        yamlErrors.value[kind] = message
        console.error(message)
      }
    }))
    if (!controller.signal.aborted) yamlLoading.value = false
  },
  { immediate: true },
)

/**
 * Lyrics live alongside the media file with ".txt" / ".lrc" extensions.
 * They're fetched regardless of whether local playback is enabled.
 */
watch(
  () => mediaPath.value,
  async (path) => {
    const requestId = ++lyricsRequestId
    fileText.value.txt = null
    fileText.value.lrc = null
    lyricsErrors.value = {}
    if (shownFile.value === 'txt' || shownFile.value === 'lrc') shownFile.value = null
    if (!path) {
      lyricsLoading.value = false
      return
    }
    lyricsLoading.value = true
    lyricsErrors.value = {}
    const results = await Promise.all(
      LYRICS_KINDS.map(async ({ kind, ext }) => {
        try {
          return await api.lyrics(path, ext)
        } catch (e) {
          if (requestId === lyricsRequestId) {
            const message = `Failed to load ${kind.toUpperCase()} lyrics. ${e instanceof Error ? e.message : String(e)}`
            lyricsErrors.value[kind] = message
            console.error(message)
          }
          return null
        }
      }),
    )
    if (requestId !== lyricsRequestId) return
    fileText.value.txt = results[0]
    fileText.value.lrc = results[1]
    lyricsLoading.value = false
  },
  { immediate: true },
)

/** Text files would give the answer away in "name that tune" mode. */
function fileDisabled(kind: FileKind): boolean {
  return fileText.value[kind] === null || (hintsMode.value && !hintsRevealed.value)
}

function fileTitle(kind: FileKind, label: string): string {
  const isLyrics = kind === 'txt' || kind === 'lrc'
  if (isLyrics ? lyricsLoading.value : yamlLoading.value) return `Loading ${label}…`
  if (!isLyrics && yamlErrors.value[kind]) return yamlErrors.value[kind]
  if (fileText.value[kind] === null) return `${label} not available`
  return `Show/hide ${label}`
}

function toggleFile(kind: FileKind): void {
  if (fileDisabled(kind)) return
  shownFile.value = shownFile.value === kind ? null : kind
}

/** Links into the browse pages for the current track. */
const trackLinks = computed(() => {
  const t = track.value
  if (!t) return null
  return {
    album: { path: '/tracks', query: { artist: t.artist, album: t.album } },
    artist: { path: '/artist', query: { artist: t.artist } },
    albumartist: { path: '/artists', query: { albumartist: t.albumartist } },
    city: { path: '/artists', query: { city: t.city, countryCode: t.countryCode } },
    language: { path: '/artists', query: { languageCode: t.languageCode } },
    country: { path: '/artists', query: { countryCode: t.countryCode } },
    genre: { path: '/genre', query: { genre: t.genre } },
    region: { path: '/artists', query: { regionCode: t.regionCode } },
    year: { path: '/albums', query: { year: String(t.year) } },
    playLocal: {
      path: '/player',
      query: { artist: t.artist, album: t.album, title: t.title },
    },
  }
})

async function shareTrack(): Promise<void> {
  if (!track.value) return
  shareMessage.value = ''
  const { artist, album, title } = track.value
  const href = router.resolve({ path: '/player', query: { artist, album, title, autoplay: '1' } }).href
  const url = new URL(href, window.location.origin).href
  try {
    if (navigator.share) {
      await navigator.share({ title, url })
    } else {
      await navigator.clipboard.writeText(url)
      shareToast.value?.show('Link copied to clipboard.')
    }
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') return
    shareMessage.value = 'Unable to share the track link.'
  }
}

function togglePlayback(): void {
  playerRef.value?.togglePlayback()
}

function startKaraoke(source: 'local' | 'spotify'): void {
  karaokeSource.value = source
  karaokePosition.value = source === 'local' ? localPosition : spotifyPosition
}

function updateKaraokePosition(source: 'local' | 'spotify', seconds: number): void {
  if (source === 'local') localPosition = seconds
  else spotifyPosition = seconds
  if (karaokeSource.value === source) karaokePosition.value = seconds
}

function onLocalPlaying(): void {
  void spotifyRef.value?.pause()
  startKaraoke('local')
}

function restart(): void {
  playerRef.value?.restart()
}

function next(): void {
  void goForward(localEnabled.value)
}

async function previous(): Promise<void> {
  await showHistoryTrack(-1, localEnabled.value)
}

/** Replays the next track in the history if there is one, else loads a new random track. */
async function goForward(autoplay: boolean): Promise<void> {
  if (!await showHistoryTrack(1, autoplay)) await loadRandomTrack(autoplay)
}

/** Continuous shuffle: when a track ends, advance to the next one and play it. */
function onEnded(): void {
  void goForward(true)
}

</script>

<template>
  <div>
    <QueryFilters :fields="filterFields" />
    <div
      v-if="track && trackLinks"
      v-show="!hintsMode || hintsRevealed"
      id="cover"
      class="player-cover"
      :class="{ 'info-minimized': trackInfoMinimized, 'slide-track-info': slideTrackInfo }"
      :style="{ '--track-info-fade-delay': `${trackInfoFadeDelay}ms` }"
      @focusin="updateTrackInfoFocus"
      @focusout="updateTrackInfoFocus"
    >
      <AlbumCover
        :cover-path="track.coverPath"
        :query="{ artist: track.artist, album: track.album, title: track.title, year: String(track.year) }"
        :alt="`${track.album} album cover`"
        id="coverImg"
        class="cover-toggle"
        action-label="Minimize track info"
        aria-controls="coverTrackInfo"
        :aria-expanded="!trackInfoMinimized"
        @activate="trackInfoMinimized = true"
      />
      <div
        id="coverTrackInfo"
        class="cover-info"
        :class="{ 'track-info-on-top': trackInfoOnTop }"
        :inert="trackInfoMinimized"
        @mouseenter="trackInfoHovered = true"
        @mouseleave="trackInfoHovered = false"
      >
        <table class="playback-options track-info">
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'title'">
            <td>
              <span class="track-info-label">Title: </span>
              <a id="linkTitle" href="#" @click.prevent="togglePlayback">{{ track.title }}</a>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'artist'">
            <td>
              <span class="track-info-label">Artist: </span>
              <router-link id="linkArtist" :to="trackLinks.artist" target="_blank" rel="noopener noreferrer">{{
                track.artist
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'albumartist'">
            <td>
              <span class="track-info-label">Album Artist: </span>
              <router-link
                v-if="track.albumartist"
                id="linkAlbumArtist"
                :to="trackLinks.albumartist"
                target="_blank"
                rel="noopener noreferrer"
                >{{ track.albumartist }}</router-link
              >
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'album'">
            <td>
              <span class="track-info-label">Album: </span>
              <router-link id="linkAlbum" :to="trackLinks.album" target="_blank" rel="noopener noreferrer">{{
                track.album
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'genre'">
            <td>
              <span class="track-info-label">Genre: </span>
              <router-link id="linkGenre" :to="trackLinks.genre" target="_blank" rel="noopener noreferrer">{{
                track.genre
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'year'">
            <td>
              <span class="track-info-label">Year: </span>
              <router-link id="linkYear" :to="trackLinks.year" target="_blank" rel="noopener noreferrer">{{
                track.year
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'countryCode'">
            <td>
              <span class="track-info-label">Country: </span>
              <router-link id="linkCountry" :to="trackLinks.country" target="_blank" rel="noopener noreferrer">{{
                track.countryCode
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'regionCode'">
            <td>
              <span class="track-info-label">Region: </span>
              <router-link id="linkRegion" :to="trackLinks.region" target="_blank" rel="noopener noreferrer">{{
                track.regionCode
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'city'">
            <td>
              <span class="track-info-label">City: </span>
              <router-link id="linkCity" :to="trackLinks.city" target="_blank" rel="noopener noreferrer">{{
                track.city
              }}</router-link>
            </td>
          </tr>
          <tr v-show="trackInfoMode === 'all' || currentTrackInfoField === 'languageCode'">
            <td>
              <span class="track-info-label">Language: </span>
              <router-link id="linkLanguage" :to="trackLinks.language" target="_blank" rel="noopener noreferrer">{{
                track.languageCode
              }}</router-link>
            </td>
          </tr>
        </table>
      </div>
      <LrcPlayer
        v-if="karaokeMode && karaokeAvailable && karaokeSource"
        :lines="lrcLines"
        :position="karaokePosition"
      />
    </div>
    <div
      class="control-bar"
      @mouseenter="controlBarHovered = true"
      @mouseleave="controlBarHovered = false"
      @focusin="updateTrackInfoFocus"
      @focusout="updateTrackInfoFocus"
    >
      <button id="previousBtn" type="button" class="control-bar-button" aria-label="Previous" title="Previous" :disabled="!canGoBack" @click="previous">
        <i class="bi bi-rewind-circle-fill" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        class="control-bar-button control-bar-info-button"
        :aria-label="trackInfoButtonLabel"
        :title="trackInfoButtonLabel"
        aria-controls="coverTrackInfo"
        :aria-expanded="!trackInfoMinimized"
        :disabled="!track || (hintsMode && !hintsRevealed)"
        @click="toggleTrackInfo"
      >
        <i class="bi bi-info-circle-fill" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        class="control-bar-button"
        :aria-label="trackInfoOnTop ? 'Dim track info' : 'Brighten track info'"
        :title="trackInfoOnTop ? 'Dim track info' : 'Brighten track info'"
        :aria-pressed="trackInfoOnTop"
        :disabled="!track || (hintsMode && !hintsRevealed)"
        @click="trackInfoOnTop = !trackInfoOnTop"
      >
        <i :class="trackInfoOnTop ? 'bi bi-lightbulb-fill' : 'bi bi-lightbulb'" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        class="control-bar-button"
        aria-label="Player settings"
        aria-haspopup="dialog"
        aria-controls="playerSettingsDialog"
        title="Player settings"
        @click="playerSettingsDialog?.showModal()"
      >
        <i class="bi bi-gear-fill" aria-hidden="true"></i>
      </button>
      <button
        type="button"
        class="control-bar-button"
        aria-label="Share track"
        title="Share track"
        :disabled="!track || (hintsMode && !hintsRevealed)"
        @click="shareTrack"
      >
        <i class="bi bi-share-fill" aria-hidden="true"></i>
      </button>
      <button id="nextBtn" type="button" class="control-bar-button" aria-label="Next" title="Next" @click="next">
        <i class="bi bi-fast-forward-circle-fill" aria-hidden="true"></i>
      </button>
    </div>
    <div id="playerControls">
      <h1 v-if="hintsMode">Random track, can you name it?</h1>
      <div v-if="shareMessage" role="status">{{ shareMessage }}</div>
      <Toast ref="shareToast" />
      <table class="player-layout" role="presentation">
        <tbody>
          <tr>
            <td class="player-playback">
              <div class="player-panels">
                <HowlerPlayer
                  v-if="localPlayerVisible"
                  ref="playerRef"
                  :src="audioSrc"
                  :autoplay="autoplayPending"
                  :title="!hintsMode || hintsRevealed ? track?.title : undefined"
                  :artist="!hintsMode || hintsRevealed ? track?.artist : undefined"
                  :album="!hintsMode || hintsRevealed ? track?.album : undefined"
                  @ended="onEnded"
                  @next="next"
                  @previous="previous"
                  @playing="onLocalPlaying"
                  @progress="updateKaraokePosition('local', $event)"
                >
                  <button
                    id="playBtn"
                    class="button-link playback-toggle"
                    :aria-label="playerRef?.isPlaying ? 'Pause' : 'Play'"
                    :title="playerRef?.isPlaying ? 'Pause' : 'Play'"
                    :disabled="!audioSrc || !playerRef || playerRef.loading"
                    @click="togglePlayback"
                  >
                    <i
                      :class="playerRef?.isPlaying ? 'bi bi-pause-circle-fill' : 'bi bi-play-circle-fill'"
                      aria-hidden="true"
                    ></i>
                  </button>
                </HowlerPlayer>
                <div v-show="spotifyVisible && spotifyTrack.trackId" class="spotify-panel">
                  <SpotifyPlayer
                    v-if="spotifyInitialized"
                    ref="spotifyRef"
                    :track-id="spotifyTrack.trackId ?? undefined"
                    @playing="playerRef?.pause()"
                    @started="startKaraoke('spotify')"
                    @progress="updateKaraokePosition('spotify', $event)"
                  />
                </div>
              </div>
              <div v-if="spotifyVisible && spotifyTrack.error" class="error" role="alert">{{ spotifyTrack.error }}</div>
            </td>
          </tr>
        </tbody>
      </table>
      <div class="player-action-grid">
      <div class="player-action-contents">
        <button
          id="trackSourcesBtn"
          class="button-link"
          :class="{ active: sourcesVisible }"
          :aria-pressed="sourcesVisible"
          :aria-expanded="sourcesVisible"
          aria-controls="trackSources"
          :disabled="!track || (hintsMode && !hintsRevealed)"
          title="Show/hide Track Sources"
          @click="sourcesVisible = !sourcesVisible"
        >
          <i class="bi bi-list-ul" aria-hidden="true"></i> Track Sources
        </button>
        <button
          v-for="l in LYRICS_KINDS"
          :key="l.kind"
          :id="`${l.kind}LyricsBtn`"
          class="button-link"
          :class="{ active: shownFile === l.kind }"
          :aria-pressed="shownFile === l.kind"
          :disabled="fileDisabled(l.kind)"
          :title="fileTitle(l.kind, l.label)"
          @click="toggleFile(l.kind)"
        >
          <i class="bi bi-badge-cc"></i> {{ l.label }}
        </button>
      </div>
      <div class="player-action-contents">
        <button
          v-for="y in YAML_KINDS"
          :key="y.kind"
          :id="`${y.kind}YamlBtn`"
          class="button-link"
          :class="{ active: shownFile === y.kind }"
          :aria-pressed="shownFile === y.kind"
          :aria-controls="`${y.kind}Yaml`"
          :disabled="fileDisabled(y.kind)"
          :title="fileTitle(y.kind, y.label)"
          @click="toggleFile(y.kind)"
        >
          <i class="bi bi-file-earmark-text"></i> {{ y.label }}
        </button>
      </div>
      <dialog
        ref="playerSettingsDialog"
        id="playerSettingsDialog"
        aria-labelledby="playerSettingsTitle"
        @keydown.esc.prevent="playerSettingsDialog?.close()"
      >
        <h2 id="playerSettingsTitle">Player settings</h2>
        <form method="dialog">
          <div class="player-settings-option">
            <label for="trackInfoMode">Track info</label>
            <select id="trackInfoMode" v-model="trackInfoMode">
              <option value="rolling">One item at a time</option>
              <option value="all">All items</option>
            </select>
          </div>
          <div v-if="trackInfoMode === 'rolling'" class="player-settings-option">
            <label for="trackInfoDuration">Seconds per item</label>
            <input id="trackInfoDuration" v-model.number="trackInfoDuration" type="number" min="0.1" step="0.1" />
          </div>
          <label>
            <input v-model="trackInfoAutoHide" type="checkbox" autofocus />
            Auto-hide track info
          </label>
          <div v-if="karaokeAvailable" class="player-settings-option">
            <label class="karaoke-option">
              <input
                v-model="karaokeMode"
                type="checkbox"
                :disabled="hintsMode && !hintsRevealed"
                @change="karaokeMode && (trackInfoOnTop = false)"
              />
              Karaoke Mode
            </label>
          </div>
          <div class="player-settings-actions">
            <button type="submit" class="button-link">Done</button>
          </div>
        </form>
      </dialog>
      <HintsPanel
        v-if="hintsMode"
        class="player-action-contents"
        :track="track"
        @reveal="hintsRevealed = true"
      />
      </div>
    </div>
    <div v-if="error" class="error">{{ error }}</div>
    <div v-if="trackInfoFadeDelayError" class="error" role="alert">{{ trackInfoFadeDelayError }}</div>
    <div v-for="(message, kind) in lyricsErrors" :key="kind" class="error" role="alert">{{ message }}</div>
    <div
      v-if="shownFile && !fileDisabled(shownFile)"
      :id="shownFile === 'txt' || shownFile === 'lrc' ? `${shownFile}Lyrics` : `${shownFile}Yaml`"
    >
      <div v-if="shownFile === 'txt' || shownFile === 'lrc'" class="content-panel lyrics" role="region" :aria-label="shownFile === 'txt' ? 'Lyrics' : 'LRC'" tabindex="0">{{ fileText[shownFile] }}</div>
      <YamlViewer v-else :key="shownFile" :text="fileText[shownFile] ?? ''" />
    </div>
    <div v-show="!hintsMode || hintsRevealed" id="trackList">
      <div v-if="track" v-show="sourcesVisible" id="trackSources" :aria-busy="sourcesLoading">
        <div v-if="mediaError" class="error" role="alert">{{ mediaError }}</div>
        <div v-if="streamingError" class="error" role="alert">{{ streamingError }}</div>
        <div v-if="sourcesLoading" role="status">Loading track sources...</div>
        <div v-else-if="!mediaError && !streamingError && !sourceRows.length" role="status">No track sources available.</div>
        <YamlViewer v-if="sourceRows.length" :value="sourceTree" :link-keys="['streaming_track_url']" aria-label="Track media files and streaming items">
          <template #header><h2 class="track-sources-heading">Track Sources</h2></template>
        </YamlViewer>
      </div>
      <div v-if="track && trackLinks" class="playback-options-ribbon player-search-grid">
        <router-link
          v-if="localEnabled"
          id="playLocalMediaLink"
          class="playback-option"
          :to="trackLinks.playLocal"
          ><img :src="mp3LogoUrl" class="playback-link-icon" alt="" />Local Media</router-link
        >
        <WebSearchLinks :artist="track.artist" :album="track.album" :title="track.title" />
      </div>
    </div>

  </div>
</template>

<style scoped>
.track-sources-heading {
  margin: 0 0 8px;
  font-size: 1.1em;
}

.player-layout {
  max-width: 822px;
  margin-inline: auto;
  border: 0;
  table-layout: fixed;
}

.player-layout td {
  border: 0;
  vertical-align: middle;
}

.player-playback {
  width: 100%;
  overflow-wrap: anywhere;
}

.player-action-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  width: min(822px, 100%);
  margin-inline: auto;
}

.player-action-grid,
.player-search-grid {
  box-sizing: border-box;
  padding-block: 12px;
}

.player-action-contents {
  display: contents;
}

.player-action-grid :deep(.button-link) {
  box-sizing: border-box;
  width: 100%;
  min-width: 0;
  margin: 0;
  padding-inline: 4px;
  white-space: normal;
}

.player-action-grid :deep(.hint) {
  grid-column: 1 / -1;
}

.player-search-grid {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 6px;
  width: min(822px, 100%);
  margin-inline: auto;
}

.player-search-grid :deep(.playback-option) {
  min-width: 0;
  font-size: 0.65em;
  text-align: left;
  white-space: normal;
  overflow-wrap: anywhere;
}

.player-panels {
  display: grid;
  grid-auto-rows: 1fr;
}

.spotify-panel {
  display: flex;
  min-width: 0;
}

.player-cover {
  position: relative;
  container-type: inline-size;
  width: 822px;
  max-width: 100%;
  margin-inline: auto;
  margin-bottom: 0;
}

.cover-toggle {
  display: block;
  width: 100%;
  padding: 0;
  border: 0;
  background: none;
  cursor: pointer;
}

.cover-toggle:focus-visible,
.control-bar-button:focus-visible {
  outline: 2px solid white;
  outline-offset: 2px;
}

#coverImg {
  display: block;
  width: 100%;
  height: auto;
  aspect-ratio: 1;
  object-fit: cover;
}

.cover-info {
  position: absolute;
  z-index: 2;
  bottom: 0;
  inset-inline: 0;
  margin-inline: auto;
  width: min(85%, 30em);
  max-height: 100%;
  overflow: auto;
  font-size: clamp(12px, 3.9cqi, 1em);
  transform-origin: bottom left;
  transition: transform 600ms ease, opacity 600ms ease, visibility 600ms;
}

.cover-info.track-info-on-top {
  z-index: 4;
}

.info-minimized .cover-info {
  transform: translateY(42px) scaleY(0);
  opacity: 0;
  visibility: hidden;
}

.slide-track-info .cover-info {
  transition: transform 2500ms ease,
    opacity 600ms ease var(--track-info-fade-delay),
    visibility 0s;
}

.slide-track-info.info-minimized .cover-info {
  transform: translateY(100%);
  opacity: 0;
  visibility: hidden;
  transition: transform 2500ms ease,
    opacity 600ms ease var(--track-info-fade-delay),
    visibility 0s linear max(2500ms, calc(var(--track-info-fade-delay) + 600ms));
}

.cover-info .track-info {
  width: 100%;
  table-layout: fixed;
  margin: 0;
  background-color: rgba(13, 17, 23, 0.7);
}

.cover-info .track-info td {
  background-color: transparent;
  padding-inline: 8px;
  text-align: center;
}

.cover-info .track-info-label {
  color: #26951e;
  font-variant-caps: all-small-caps;
}

.cover-info .track-info td a {
  font-weight: 600;
}

.control-bar {
  display: flex;
  container-type: inline-size;
  width: min(822px, 100%);
  height: 60px;
  margin: 0 auto 12px;
  background: #333;
}

.control-bar-button {
  flex: 1;
  min-width: 0;
  height: 60px;
  padding: 0;
  border: 0;
  background: transparent;
  color: white;
  font-size: min(48px, 16cqi);
  line-height: 1;
  cursor: pointer;
}

.control-bar-button:hover:not(:disabled) {
  background-color: #7b3f3f;
}

.control-bar-button:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

#playerSettingsDialog {
  box-sizing: border-box;
  width: min(90%, 400px);
  padding: 24px;
  border: 0;
  border-radius: 12px;
  background-color: #333;
  color: white;
  text-align: center;
}

#playerSettingsDialog::backdrop {
  background-color: rgba(0, 0, 0, 0.9);
}

#playerSettingsTitle {
  margin-top: 0;
}

.player-settings-option {
  margin-top: 8px;
}

.player-settings-actions {
  margin-top: 16px;
}

.player-settings-actions .button-link {
  background-color: #555;
}

.player-settings-actions .button-link:hover {
  background-color: #7b3f3f;
}

@media (prefers-reduced-motion: reduce) {
  .cover-info {
    transition: opacity 600ms ease, visibility 600ms;
  }

  .info-minimized .cover-info {
    transform: none;
  }
}
</style>
