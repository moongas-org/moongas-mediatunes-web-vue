import type { Pagination } from '../types'

/**
 * Port of the Jinja `result_or_results` filters from app/__init__.py:
 * "1,234+ results" / "1 result".
 */
export function formatResults(count: number, maxResults: number, hasMore?: boolean, total?: number): string {
  const displayedCount = total ?? count
  const plus = total === undefined && (hasMore ?? (maxResults > 0 && count >= maxResults)) ? '+' : ''
  const noun = displayedCount === 1 ? 'result' : 'results'
  return `${displayedCount.toLocaleString('en-US')}${plus} ${noun}`
}

export function formatPageResults(count: number, maxResults: number, pagination?: Pagination | null): string {
  if (pagination && pagination.total === undefined) return 'Total unavailable'
  return formatResults(count, maxResults, pagination?.hasMore, pagination?.total)
}

/** Format a web-search playback URL by substituting track metadata. */
export function formatSearchQueryUrl(
  searchQueryUrlFormat: string,
  artist: string,
  album: string,
  title: string,
): string {
  return searchQueryUrlFormat
    .replaceAll('{artist}', encodeURIComponent(artist))
    .replaceAll('{album}', encodeURIComponent(album))
    .replaceAll('{title}', encodeURIComponent(title))
}
