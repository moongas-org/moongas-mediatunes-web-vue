<img src="https://raw.githubusercontent.com/moongas-org/moongas-mediatunes-web-vue/refs/heads/main/client/public/moongas.svg" width="128" height="128">

# moongas-mediatunes-web-vue

> 🚧 **Status: Work in Progress (WIP)**  
> This project is currently under active development. Features, APIs, and documentation are subject to change.

---

## Overview

**A Deno-tooled TypeScript/Vue SPA for Moongas hybrid media collections, pairing with the separate `mediatunes-svc` backend to seemlessly blend offline and streaming playback.**

### A component of the `moongas` ecosystem of media library tools

- [moongas-collection-demo](https://github.com/moongas-org/moongas-collection-demo) [![CI](https://github.com/moongas-org/moongas-collection-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-collection-demo/actions/workflows/ci.yml) - Example Moongas media collection (metadata only)
- [moongas-mediatunes-web-vue](https://github.com/moongas-org/moongas-mediatunes-web-vue) [![CI](https://github.com/moongas-org/moongas-mediatunes-web-vue/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediatunes-web-vue/actions/workflows/ci.yml) - A Deno-tooled TypeScript/Vue SPA for Moongas hybrid media collections, pairing with the separate moongas-mediatunes-svc-python-blacksheep backend to seemlessly blend offline and streaming playback
- [moongas-mediatunes-svc-python-blacksheep](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep) [![CI](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep/actions/workflows/ci.yml) - Python+BlackSheep implementation of API service for Moongas hybrid media collections—backend for Moongas mediatunes web application (moongas-mediatunes-web-vue)
- [moongas-mediatunes-svc-java-javalin](https://github.com/moongas-org/moongas-mediatunes-svc-java-javalin) [![CI](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediatunes-svc-java-javalin/actions/workflows/ci.yml) - Java+Javalin implementation of API service for Moongas hybrid media collections—backend for Moongas mediatunes web application (moongas-mediatunes-web-vue)
- [moongas-mediascan-go](https://github.com/moongas-org/moongas-mediascan-go) [![CI](https://github.com/moongas-org/moongas-mediascan-go/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediascan-go/actions/workflows/ci.yml) - Golang module to scan media collections and Moongas Yaml metatadata, outputs Moongas database
- [moongas-mediascan-python](https://github.com/moongas-org/moongas-mediascan-python) [![CI](https://github.com/moongas-org/moongas-mediascan-python/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediascan-python/actions/workflows/ci.yml) - Python library with data classes for loading Moongas mediascan databases and Yaml metadata files
- [moongas-mediascripts-python](https://github.com/moongas-org/moongas-mediascripts-python) [![CI](https://github.com/moongas-org/moongas-mediascripts-python/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediascripts-python/actions/workflows/ci.yml) - Python scripts for working with Moongas media collections.
- [moongas-mediatest-python-pytest](https://github.com/moongas-org/moongas-mediatest-python-pytest) [![CI](https://github.com/moongas-org/moongas-mediatest-python-pytest/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediatest-python-pytest/actions/workflows/ci.yml) - Python tool for enforcing media collection rules (implemented with `pytest`)

## Live Demos
- [Live Demo](https://moongas.org/mediatunes)

```mermaid
graph TD;
    A[Start] --- B(Choose Frontend and Backend);
    B --- C{Choose Backend};
    C ---|Python| D[mediatunes-svc-python-blacksheep];
    C ---|Java| E[mediatunes-svc-java-javalin];
    B --- F{Choose Frontend};
    F ---|Deno+Vue| G[mediatunes-web-vue];
    F ---|TBD| H[tbd];
    D ---|has dependency| I[mediascan-python];
    I ---|loads| J[mediascan.db];
    J ---|generates| K[mediascan-go];
    E ---|loads| J[mediascan.db];
    J ---|validates| L[mediatest-python-pytest];
    J ---|reads readonly| M[mediascripts-python];


# Quick Start

### Production

```sh
deno task build     # builds client/ to client/dist
deno task serve     # http://localhost:8000 (env: PORT, BACKEND_URL, BACKEND_URL_PREFIX)
```

### Development

```sh
deno task install   # first time only
deno task dev       # http://localhost:5173
```

### Type checking

```sh
deno task check     # runs vue-tsc on client/ and deno check on server/
```

### Player tests

```sh
deno task test      # player selection regression tests (Node.js 24+)
```

Track information is centered horizontally at the bottom of the album cover.
Albums, tracks, artists, and artist geography listings have page controls when
the Python media service reports more results. Randomly ordered pages use a
server-generated seed, so navigating between pages preserves their order.
Changing filters starts a new result set. The Java service does not yet support
this pagination protocol.
The info button in the control bar cycles through one item at a time, all items
at once, and hidden. The adjacent light bulb switches track information
between bright and dim, including when it is hidden. The gear button opens
**Player settings**, where **Auto-hide track info** can be turned on or off.
It is off by default. Reveal and optional slide/fade behavior are unchanged.

The player and Name That Tune select metadata via `/api/random-track`, then
look up the selected track's ID in `/api/tracks` and request
`/api/mediafiles?trackid=<id>` and `/api/trackstreaming?trackid=<id>`.
Name That Tune skips candidates with neither media files nor streaming sources.
It preserves all selected filters when retrying repeated or unavailable tracks.
After ten unsuccessful attempts it reports an error instead of removing filters.
When local playback is unavailable, an available Spotify player is shown before
the answer is revealed.
The **Track Sources** tree below the player buttons and above the track links
lists media-file items first, followed by track-streaming items. Each source
shows its **Type** and a collapsible **Properties** branch containing all
returned property keys and values, using the same display as the YAML viewer.
Streaming items' `streaming_track_url` values are hyperlinks that open in a
new tab, with the same link colors and hover effect as the track info table.
Long keys and values wrap to fit the available horizontal space.
When local playback is disabled, media-file rows remain visible with a
**Local playback disabled** notice explaining that they are listed for reference
only and media files are not served in this mode. Streaming rows are unchanged.
The entire Track Sources section is hidden by default. The **Track Sources**
button, to the left of **Lyrics** and **LRC**, toggles its visibility, including
source-loading status and errors. The YAML buttons are on a separate row below.
They display metadata as a collapsible tree; `apiData` branches start collapsed
and expand into syntax-highlighted YAML. Invalid YAML is shown as original text.
Selecting another track hides it
again. Name That Tune disables the toggle until details are revealed; revealing
details does not automatically open the section. Source lookups still run while
the section is hidden so playback remains available. Lookup
failures are displayed independently, so a streaming error does not prevent
local playback. Playback and lyrics use the first media file's
path, not the track's YAML path. The same lookup applies to resumed tracks and
Previous/Next history navigation. Media files are optional: an empty media-file
result leaves local playback and lyrics unavailable without an error, and any
streaming sources still appear. If neither lookup returns sources, the section
shows **No track sources available.**

### Karaoke Mode

When the selected media file has usable timestamped `.lrc` lyrics, a
**Karaoke Mode** checkbox appears in Player settings. Enable it and start local or
Spotify playback to show synchronized lyrics above the album cover and any
expanded track information. The light bulb brings track information above the
lyrics when bright and places it behind the lyrics when dim. Turning Karaoke
Mode off and back on brings the lyrics to the front again. The active line is
highlighted with up to two preceding and two following lines. Seeking updates
the lyrics, and pausing keeps the overlay visible at the paused position.

The checkbox is remembered while the player view remains open, including
across track changes. Tracks without timed LRC lyrics show neither the checkbox
nor the overlay. Name That Tune disables Karaoke Mode until details are
revealed. Turning the checkbox off removes the overlay without stopping audio.
The existing LRC button still displays the original text independently.
Standard minute/second timestamps, fractional seconds, repeated timestamps,
and millisecond `[offset:...]` metadata are supported.

### Spotify Web Playback SDK

When track-streaming results include `streaming_service: spotify`, the player
shows a separate Spotify control panel for the **first** Spotify entry's
`streaming_track_id` (for example `1DEs2q7YZCTy8M7kTYp3ia`). Legacy
`streamingservice` / `streamingtrackid` keys are also accepted. An invalid first
Spotify ID displays an error rather than selecting a different entry.

Create a Spotify developer application with Web Playback SDK and Web API access.
Register the exact callback URL, for example:

- Production: `https://your-host/mediatunes/spotify/callback`
- Development: `http://127.0.0.1:5173/mediatunes/spotify/callback`

Spotify requires HTTPS except for explicit loopback IP addresses; `localhost`
is not an accepted redirect hostname. Users need Spotify Premium and must be
allowed to use your Spotify app (including its development-mode restrictions).
Spotify's developer terms and streaming-use restrictions apply.

Set these environment variables on the **Deno web server** before starting it:

```sh
export SPOTIFY_API_CLIENT_ID="your-client-id"
export SPOTIFY_API_CLIENT_SECRET="your-client-secret"
# Optional; recommended behind a reverse proxy. Must match the registered URL.
export SPOTIFY_REDIRECT_URI="https://your-host/mediatunes/spotify/callback"
deno task serve
```

Do not put the secret in client source, `VITE_*` variables, or committed files.
The server performs Authorization Code OAuth, stores refresh tokens in memory,
and uses an HttpOnly, SameSite session cookie. Only short-lived access tokens
reach the SDK. Sessions expire after seven days and are lost on server restart;
multi-instance deployments need sticky sessions or a shared session store.
The callback must reach this web server, not the separate media-service backend.

For Vite development, run the Deno web server alongside `deno task dev`, use
`http://127.0.0.1:5173`, and set the server's `SPOTIFY_REDIRECT_URI` to the
development URL above. Vite proxies `/mediatunes/spotify/` to
`http://127.0.0.1:8000`; override `SPOTIFY_AUTH_URL` in the Vite environment if
the Deno server runs elsewhere. No Spotify credentials are needed in Vite.

#### Configuring Spotify with systemd

Configure the **Deno web frontend service**, not `mediatunes-svc.service`.
The latter runs the Python media backend and does not handle Spotify OAuth.
Adding the variables only to that backend service will not enable Spotify.
The commands below assume the frontend unit is named `mediatunes-web.service`,
as in the [repository's service template](./mediatunes-web.service); substitute
your installed frontend unit name if it differs.

1. Deploy the updated code and build the frontend from this repository:

   ```sh
   deno task build
   ```

2. Create a drop-in for the frontend service:

   ```sh
   sudo systemctl edit mediatunes-web.service
   ```

   Add:

   ```ini
   [Service]
   EnvironmentFile=/etc/mediatunes-spotify.env
   ```

3. Create a root-owned credentials file, readable only by root. On first setup:

   ```sh
   sudo install -o root -g root -m 600 /dev/null /etc/mediatunes-spotify.env
   sudoedit /etc/mediatunes-spotify.env
   ```

   If the file already exists, use only `sudoedit`; the `install` command above
   would overwrite its contents. Add these values without `export`:

   ```ini
   SPOTIFY_API_CLIENT_ID=your-client-id
   SPOTIFY_API_CLIENT_SECRET=your-client-secret
   SPOTIFY_REDIRECT_URI=https://moongas.org/mediatunes/spotify/callback
   ```

   Replace `moongas.org` with your actual public hostname. Systemd reads this
   file before starting the process, so the service's configured `User` does
   not need direct read access to it. Do not commit this file or share its
   contents.

4. Register the **exact same callback URL** in your Spotify developer app.
   Ensure your reverse proxy routes `/mediatunes/spotify/*` to the **Deno
   frontend server**, not the Python backend. The existing configuration that
   sends all `/mediatunes/*` traffic to Deno already covers these routes.
   Setting `SPOTIFY_REDIRECT_URI` is recommended behind a reverse proxy so the
   server uses the public HTTPS callback rather than an internal address.

5. Reload systemd and restart the frontend:

   ```sh
   sudo systemctl daemon-reload
   sudo systemctl restart mediatunes-web.service
   sudo systemctl status mediatunes-web.service --no-pager
   ```

   To inspect startup failures:

   ```sh
   sudo journalctl -u mediatunes-web.service -n 50 --no-pager
   ```

6. Open a track with a Spotify streaming entry, choose **Connect Spotify
   Premium**, authorize the app, and press **Play** in the Spotify panel.

No changes to the Python backend service are needed. After future credential
changes, restart the frontend service to load the updated environment file.
Restarting also clears the in-memory Spotify sessions, so users must sign in
again.

Choose **Connect Spotify Premium** to sign in, then **Play** to start the
selected Spotify track. The SDK device initializes after sign-in; playback
requires a button click (including on mobile). The panel includes play/pause,
seek, volume, a link to the Spotify track, and disconnect controls. Starting
Spotify pauses local audio and starting local audio pauses Spotify. Spotify
does not autoplay or trigger continuous shuffle; existing Previous/Next buttons
still select mediatunes tracks. Name That Tune hides the Spotify panel until
details are revealed, unless Spotify is needed because local playback is unavailable.
Track changes pause Spotify and reset its playback controls, but reuse the same
SDK device, including while the next track's sources load. Leaving the player
or disconnecting Spotify releases the device. Rejected access tokens are refreshed
and playback is retried once. If Spotify reports a missing device, the player
refreshes authentication and reconnects the SDK without requiring sign-out;
press **Play** again after the reconnection notice. Errors report both the HTTP
status and Spotify's error status when they differ.

Track YAML, Album YAML, and Artist YAML buttons alongside Lyrics/LRC display
available text fetched through `/getfile`. The track uses its YAML path;
`album.yml` is fetched from the track's directory and `artist.yml` from its
parent directory. Missing files leave their buttons disabled. Only one text
panel is shown at a time, and Name That Tune keeps these buttons disabled
until details are revealed.

### Filter by media availability and lyrics

Albums, Artists, Tracks, and Player (including Name That Tune) offer boolean
filters for **hasspotify** (has spotify), **hasmedia** (has media),
**haslyricslrc** (has lyrics lrc), and **haslyricstxt** (has lyrics txt), each
with `true` and `false` choices. The selection is stored in the URL and sent
to the API using the same query parameter names. Removing a filter includes
both matching and non-matching results. Filtering is performed by the backend;
track API results expose these boolean properties. Artist sorting and the main
Shuffle links preserve the filters.

The Albums view also offers **hascover** (has cover), with `true` and `false`
choices, to filter by cover availability.

Examples:

- `/mediatunes/albums?hascover=true`
- `/mediatunes/albums?hasspotify=true`
- `/mediatunes/artists?hasspotify=false`
- `/mediatunes/tracks?hasspotify=true`
- `/mediatunes/player?hasspotify=true`
- `/mediatunes/name-that-tune/?hasspotify=true`
- `/mediatunes/tracks?hasmedia=true`
- `/mediatunes/player?haslyricslrc=true`
- `/mediatunes/albums?haslyricstxt=false`

### Filter by year range

[moongas.org/mediatunes/albums?minYear=1990&maxYear=2004](https://moongas.org/mediatunes/albums?minYear=1990&maxYear=2004)

### Filter by year range and genre(s)

[moongas.org/mediatunes/player?minYear=1960&maxYear=2024&genre=Industrial+Metal&genre=Punk&genre=Punk+Rock&genre=Heavy+Metal&genre=Hip+Hop&genre=Urbano&genre=Thrash+Metal&genre=Nu+Metal&genre=Rock+en+español&genre=Funk+Metal&genre=Hip-Hop+français](https://moongas.org/mediatunes/player?minYear=1960&maxYear=2024&genre=Industrial+Metal&genre=Punk&genre=Punk+Rock&genre=Heavy+Metal&genre=Hip+Hop&genre=Urbano&genre=Thrash+Metal&genre=Nu+Metal&genre=Rock+en+español&genre=Funk+Metal&genre=Hip-Hop+français)

### Filter by artist, album and title

[moongas.org/mediatunes/player?artist=Rush&album=Grace%20Under%20Pressure&title=The%20Body%20Electric](https://moongas.org/mediatunes/player?artist=Rush&album=Grace%20Under%20Pressure&title=The%20Body%20Electric)

On views with filters, the **Add filter** control is next to the view selector
in the header ribbon. Filter chips still appear in the page content.
The view selector always displays the active view, including detail and artist
geography views. Adding or removing filters does not change its selection.

On the Tracks view, the `title` query parameter is available as the `title`
filter.

## Screenshots

[Screenshots](./doc/screenshots/README.md)

## Vue + TypeScript frontend (Deno + Vite)

The web UI is a single-page application built with [Deno](https://deno.com/), [Vite](https://vite.dev/), [Vue 3](https://vuejs.org/) and TypeScript:

- `client/` — the Vue SPA (all TypeScript; uses npm `d3` + `d3-cloud` for the word clouds). Routes mirror the API paths (`/albums`, `/tracks`, `/artists`, `/player`, `/genres-cloud`, etc.).
- `server/main.ts` — plain `Deno.serve` production server: serves the Vite build from `client/dist`, proxies `/api/*` and `/getfile/*` to the backend, and falls back to `index.html` for client-side routes.

The SPA consumes a JSON API (`<base>/api/config`, `<base>/api/albums`, `<base>/api/album`, `<base>/api/tracks`, `<base>/api/artists`, `<base>/api/artist`, `<base>/api/genres`, `<base>/api/artist-geo/<kind>`, `<base>/api/wordcloud/*`, `<base>/api/random-track`) and media files via `<base>/getfile/*`, where `<base>` is the public base path (default `/mediatunes`, matching the Vite `base`). The frontend strips the base prefix and proxies both to the mediatunes-svc backend at `BACKEND_URL` (default `http://127.0.0.1:5000`); the JSON API is served under `BACKEND_URL_PREFIX` (default `/api`) while media files are served at the backend root (`/getfile/<path>`, no prefix). In production, nginx routes all `/mediatunes/*` traffic (including `/mediatunes/api/*` and `/mediatunes/getfile/*`) to this frontend server.

### Explicit album covers and age verification

The albums, player, and name-that-tune views offer an **explicit cover** filter
with `true` and `false` choices. The `explicitCover=true` URL parameter includes
only albums marked explicit; `explicitCover=false` excludes those albums.
Removing the filter includes both. Filtering is performed by the backend using
album metadata, before result limits or random-track selection, and is independent
of age verification. It requires backend support for the `explicitCover` query
parameter on both `/api/albums` and `/api/random-track`.

Album grids require the boolean `explicitCover` field on each
`<base>/api/albums` result and do not need per-cover metadata requests.
The player (including "name that tune") and track listings fetch
`<base>/api/album` metadata.
Covers marked `explicitCover: true` are blurred unless
the user has revealed that cover, or both age verification and automatic unblurring
are remembered. Image space is reserved while each image
and its metadata load; artwork is shown only once its blur state is determined.
The blur filter is applied only when `explicitCover` is exactly `true`, never
while metadata is pending or for non-explicit covers. If metadata fails, the
image is shown without blur; failures are logged and shown in the cover's tooltip.
The album grid starts covers in display order with up to six covers loading
concurrently. Image downloads and any required metadata requests run in parallel;
each completed cover starts the next without waiting for animation frames.
Failed images or metadata requests release their loading slot.
Backends must provide the list's boolean `explicitCover` field and the album
metadata endpoint for player and track views.

The age-verification dialog never opens automatically, regardless of the backend's
`ageVerification` setting. Clicking or keyboard-activating a blurred cover opens
the dialog instead of navigating to tracks or minimizing player details.
Cancel dismisses it without revealing the cover; declining still exits the site.
Clicking **Yes, I am 18+** saves `ageConfirmed=true` and opens a second dialog
with an **Automatically unblur explicit album covers** checkbox (unchecked by
default) and an **Unblur** button. Age verification alone does not reveal any art.

Clicking **Unblur** with the checkbox unchecked reveals only the clicked cover.
Other covers remain blurred, and individual reveals are not persisted: covers
are blurred again after a reload or when the displayed album changes.
Subsequent blurred-cover clicks skip the age question and open the second dialog
directly, including after a reload. Checking the box and clicking **Unblur**
reveals all explicit covers and remembers automatic unblurring across reloads.
The `autoUnblurExplicitCovers` cookie stores the checkbox choice independently
of age verification; existing age cookies without this preference do not enable it.
Both cookies last one year, are scoped to the app's base path, and use
`SameSite=Lax` and `Secure` on HTTPS.
Existing local-storage confirmations are not used in place of the cookie.
The explicit-cover blur applies regardless of the backend's age-verification setting.
This is a visual content warning, not access control for the underlying media files.

### Play history

Local playback uses Howler.js in native HTML5 audio mode, streaming directly from
the backend's `/getfile` endpoint without downloading the whole file into a blob
or decoding it in Web Audio first. The browser manages buffering and can start
playback before the entire file has downloaded. Seeking requires HTTP byte-range
support end-to-end: the backend and any proxies must preserve `Range` requests
and `206 Partial Content` responses with `Content-Range` and `Content-Length`.
Native media-ended events allow automatic
advancement without relying on Web Audio's JavaScript end timers, which mobile
browsers can delay while the screen is locked.
The player includes
play/pause, a seekable progress bar with elapsed and total time, and volume
control. Restart and clicking the track title control the same playback engine.
Audio is unloaded when switching tracks or leaving the player. Load and playback
errors (including blocked autoplay) are displayed with a Play-to-retry action.
Where supported, Media Session exposes play, pause, seek, Previous, and Next to
lock-screen and Bluetooth controls, with track metadata (hidden in name-that-tune
mode until revealed). Browser-native audio manages Bluetooth device routing.
Audio is unloaded when switching tracks or leaving the player.
Background playback still depends on the browser and OS allowing
the page to run and make network requests; it cannot survive a terminated tab.
Next, Previous, and automatic advancement retain the history and filter fallback
behavior below. Playback controls are hidden when local playback is disabled.

The player and "name that tune" share a history of played tracks, stored in the
`playHistory` cookie (one year, scoped to the app's base path, `SameSite=Lax`,
`Secure` on HTTPS). Because cookies are limited to about 4 KB, only the most
recent tracks (typically around ten) are kept; the oldest are dropped first.

- **Previous** (left side of the control bar) goes back one track in the history and is
  disabled at the oldest remembered track.
- **Next** (right side of the control bar) and the end of playback go forward through the history when
  replaying earlier tracks, and loads a new random track once the latest track
  is reached. Loading a new track while earlier in the history discards the
  tracks after the current one.
- The player resumes the most recently played track when opened without
  filters, or with the same filters that track was loaded with; any other
  filters load a new matching random track. With no history, a random track is
  loaded.
- "Name that tune" always starts with a new random track.

When a random selection returns the currently loaded track, the player retries
without the **title** filter, then without **album**, then removes the remaining
filter arguments one at a time in URL order. Repeated values for a filter are
removed together. Once a different track is found, the URL and filter controls
are updated to the relaxed query using browser-history replacement; the
`hints` flag is preserved. Next and automatic advancement skip consecutive
copies of the same file in older play histories.

With no filters left, the player makes at most **10 unfiltered attempts** to
find a different track. If none is returned, or an API request fails, it shows
an error instead of repeating the current track. The current audio is left
intact (so it can finish if still playing); Next can be used to try again.

### Runtimes

- **Node 24+** runs the client toolchain: `deno task install` (dependency install), `dev`, `build`, and `check` (vue-tsc) all execute under Node.
- **Deno** runs the production web server, `server/main.ts` (`deno task serve`).

## Features

- Simple minimalist web interface
- Perfect for a party jukebox hosted on your home WiFi network
- Multiple playback options (configurable):
    1. Play local media files in the browser (using HTML5 `<audio>` tag)
    2. "Play" by opening YouTube search for _"(artist) (album) (title) video"_ (configurable)
        - Great for finding music videos of your favorite music
        - Great for creating YouTube playlists of music videos meeting certain filter criteria (e.g. 80s New Wave music videos for your 80s party)
        - IMHO mediatunes + YouTube premium (no ads) is better than YouTube Music or Spotify
    3. (Default) Display both options
- Album art displayed at a beautiful `1000x1000px` resolution
    - (bandwidth optimized by converting to `.webp` at 80% quality if hosted by yours truly)
- Continuous shuffle playback with filtering options
- Fast (tested with a library of 20,000+ music files)
- Versatile filtering and sorting via a common set of intuitive url parameters
- Comprehensive browsing options—browse by _artist_, _album_, _genre_, _year_, _year range_, and more
- _Name That Tune_—plays a song without displaying the info, but offering hints, challenging the user to name the artist/tune
- Direct download of music files via hyperlinks
- Accessible from mobile devices (tested in Chrome on Android)


## Limitations

- Doesn't work with some `.m4a` files
    - Error: html5 audio element can't decode
- Requires that your music library be scanned with [moongas-mediascan-golang](https://github.com/moongas-org/moongas-mediascan-golang)
    - `moongas-mediascan-golang/cmd/mediascan-db` scans your music library and outputs a `mediascan.db` file
    - This must be repeated to update the music library (e.g. add new files)
    - Album art may be extracted (and converted to .webp) using the mediascan copy covers script
    - I cannot share my music files, of course, as they are copyrighted, but I can share my mediascan database with over 20,000+ tracks, allowing you to browse my extensive and painstakingly organized music library (with accurate tags, genre and year) and _play_ any track by opening a YouTube search for it. 
- Requires that music library be organized with the directory and file structure that Moongas expects
    - For example:
        - Artist folders containing album folders with `cover.jpg` (or `cover.webp`) files
        - Music filenames do not contain prohibited characters such as `+`
    - You can enforce these requirements by testing your music library with Moongas [mediatest](https://github.com/moongas-org/moongas-mediatest-python-pytest)

## Coming soon

- Play entire albums
- Playlists
- Sort by modified time

## Dependencies

- [moongas-mediatunes-svc-python-blacksheep](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep) [![CI](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep/actions/workflows/ci.yml/badge.svg)](https://github.com/moongas-org/moongas-mediatunes-svc-python-blacksheep/actions/workflows/ci.yml) - Python+BlackSheep API service for Moongas hybrid media collections—backend for Moongas mediatunes web application (moongas-mediatunes-web-vue)

## Installation

### Scan your music library with moongas-mediascan-golang

- Modify the mediascan config (`mediascan-config.yml`) values (`mediadirs` etc.) as needed
- Run the `scantodb` command (requires [go](https://go.dev/doc/install))
```bash
cd moongas-mediascan-golang
go run cmd/mediascan-db mediascan-config.yml ../mediascan.db
```

### Install the web app from GitHub source

- Clone the repo
```bash
git clone git@github.com:moongas-org/moongas-mediatunes-web-vue.git
cd moongas-mediatunes-web-vue
```
- Install client dependencies and build the SPA
```bash
deno task install
deno task build
```
- Run the web server
```bash
deno task serve
```

### Automatically start and run as a SystemD service

A systemd unit is provided for the web frontend:

- [`mediatunes-web.service`](./mediatunes-web.service) — the Deno web frontend (serves the Vue SPA)

To set it up:

- Customize the .service file as required
- Build the frontend with `deno task build` (so `client/dist` exists)
- Update [`mediatunes-web.service`](./mediatunes-web.service): set `ExecStart` to the output of `which deno` on the host
- Copy the `.service` file into the systemd system folder to install it as a systemd service
```bash
sudo cp mediatunes-web.service /etc/systemd/system/
cd /etc/systemd/system
sudo chmod 644 mediatunes-web.service
```
- Enable the service with `systemctl enable`:
```bash
sudo systemctl enable mediatunes-web.service
```
- Start the service
```bash
systemctl start mediatunes-web
```
- Use `systemctl status` to verify that `mediatunes-web` is running
```bash
systemctl status mediatunes-web
```
- If you make changes to the unit file, use the `systemctl daemon-reload` command to force systemd to reload it
```bash
systemctl daemon-reload
systemctl restart mediatunes-web
```
- Once you have it set up to run as a service, re-scanning your library is as easy as this:
```bash
cd moongas-mediascan-golang
go run cmd/mediascan-db ../mediascan-config.yml ../mediascan.db
sudo systemctl restart mediatunes-svc
sudo systemctl restart mediatunes-web
systemctl status mediatunes-svc
systemctl status mediatunes-wen
journalctl -b -f -u mediatunes-web
```
- Use `-u` to specify the unit by name (`mediatunes-web`)
- Use `-f` to follow the log so you can watch the server startup
- Use `-b` to only show output since last boot (avoids showing old output)

## Nginx Configuration

You will need to add something similar to this to your Nginx site config:

Simplest:

```bash
    # Everything under /mediatunes/ (SPA, assets, /mediatunes/api/*, and
    # /mediatunes/getfile/*) is handled by the frontend server on :8000,
    # which serves static files and proxies api/getfile to the backend on :5000.
    location /mediatunes/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
```

More efficient:

```bash
    # API + media: strip the /mediatunes prefix and send straight to the
    # backend (mediatunes-svc on :5000), which serves /api/* and /getfile/*
    # at its root. The trailing URI on proxy_pass replaces the matched prefix:
    #   /mediatunes/api/config     -> /api/config
    #   /mediatunes/getfile/x.mp3  -> /getfile/x.mp3
    location /mediatunes/api/ {
        proxy_pass http://127.0.0.1:5000/api/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    location /mediatunes/getfile/ {
        proxy_pass http://127.0.0.1:5000/getfile/;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Everything else under /mediatunes/ (SPA HTML, JS/CSS assets, client-side
    # routes) goes to the frontend server on :8000. No URI part on proxy_pass,
    # so the /mediatunes prefix is preserved and the Deno server strips it.
    location /mediatunes/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

```
