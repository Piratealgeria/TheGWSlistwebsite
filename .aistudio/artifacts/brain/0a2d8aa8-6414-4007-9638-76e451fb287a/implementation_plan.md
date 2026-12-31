# Unified Featured Series, Metadata Classification & Hardened Links

This plan standardizes every metadata label variant across the archive (`-Anime`, `-Anime Name's`, `-Manhwa`, `-Original/Credit`, `-Credits`, `-Full`, `-Source`, zero-width spaces, and typos) behind a single shared classification system. It keeps Featured Series strictly focused on clean anime, games, and media titles with zero credit noise, removes the 10-tag episode cap with expandable views, and upgrades all credit/source URLs into hardened, platform-labeled links with clean creator handles.

### User Review & Critical Decisions

> [!IMPORTANT]
> All three preferences from your answers are locked in and reflected throughout this plan.

- **Confirmed Decision 1 — Strict Series-Only Featured Series**: Featured Series (and episode filter tags) will contain strictly anime, game, movie, animation, cartoon, manga, manhwa, and series titles. Creator credits, channels, artists, wallpapers, trailers, and links (such as `-Original/Credit`, `-Credits`, `-Link`, `-Source`, `-Full`) are excluded from Featured Series completely.
- **Confirmed Decision 2 — Full Unique Tag Set with Expandable View**: The 10-tag-per-episode limit is removed so long episodes (like GWS121) retain every unique verified series tag for accurate search and ranking. Both the episode header and the home page Featured Series bar show a compact default row with an expandable toggle to reveal all remaining tags.
- **Confirmed Decision 3 — Hardened Platform-Labeled Credit Links**: URLs inside `-Original/Credit`, `-Credits`, `-Full`, `-Source`, `-Link`, and related rows are sanitized and rendered as safe clickable links with clear platform badges (YouTube, Instagram, X, Bilibili, NicoNico, Steam, Odysee, etc.) and clean extracted creator handles (`@handle` or channel name) alongside independently copyable creator names.

### 1. Overview & Core Concept

- **What It Does**: Creates one unified brain for recognizing, cleaning, categorizing, and displaying episode metadata across the entire archive—both when indexing Featured Series and when rendering individual episode tracklists.
- **Target Audience / Persona**: Archive visitors filtering by series or tracing back the anime, game, or original creator link behind any clip in an episode.
- **Key Value**: Eliminates dropped tags on long episodes, fixes misclassified/truncated titles (such as `Re:Zero`, `Mushoku Tensei`, or `Kami no Tou` being split at colons), removes noisy credits from Featured Series, and makes external credit links safer, cleaner, and far easier to scan.

### 2. User Experience & Visual Design

- **Key User Flows**:
  - **Browsing Featured Series on Home**: The filter strip opens with the top canonical series tags and includes a clean `More Series (+N)` / `Show Less` toggle so visitors can explore the full series catalog without cluttering the initial view.
  - **Viewing All Episode Tags**: Opening any episode shows its first batch of unique series chips right under the title. Episodes with many series (such as GWS121) include a crisp `+N More` / `Show Less` toggle to expand all unique tags inline, and every chip links directly to filtered archive search.
  - **Reading Hardened Credits & Source Links**: Inside an episode tracklist, variants like `-Original/Credit`, `-Credits/Original`, `-Credits`, `-Credit`, `-Full credits`, `-Video credits`, `-Source`, `-Full`, and `-Link` normalize cleanly into consistent, muted category labels (e.g., `Credit:`, `Source:`, `Full:`, `Link:`).
    - Raw URLs transform into structured platform links (e.g., `YouTube · @kilroy_is_here_`, `Instagram · @ghxz.edit`, `X · @napeeko`, `Bilibili · 544962202`, `NicoNico · sm44021166`, `Steam · Workshop`).
    - Hybrid rows containing both text and a URL (such as `UEV3 at https://youtu.be/...` or `@Nachoneko_dayo https://youtu.be/...`) keep the creator credit cleanly copyable on click while rendering the platform link right beside it.
    - Embedded videos are still reserved for genuine YouTube/Odysee clip embeds when appropriate, avoiding duplicate embeds of the episode's own main video.
- **Visual Identity & Theme**: Maintains the existing Swiss Brutalist Poster design language, sharp architectural borders, tabular monospace counters, and dark/light CSS theme tokens.
- **Interactive Feedback & Motion**: Preserves single-click copy feedback on creator names and series titles, adds accessible expand/collapse state attributes (`aria-expanded`), and keeps external link chips clearly distinguishable from copyable text chips.

### 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Single Shared Metadata Classifier**
  - *Chosen Approach*: Consolidate label normalization, canonical media vs. credit classification, invisible-character stripping, and series-title cleanup into a shared helper consumed by both the catalog indexer and the tracklist viewer.
  - *Why*: Eliminates drift where the indexer recognizes one set of labels (like `Filme` or `Anime Name's`) while the tracklist view misses them or treats `source\u200B` differently.
  - *Alternatives Considered*: Maintaining separate regex lists for indexing and display was rejected because every new typo or variant would have to be fixed twice.
- **Decision 2 — Colon-Aware Media Title Guard**
  - *Chosen Approach*: Recognize only known metadata labels before a colon (ignoring invisible zero-width characters, leading bullets, and stray apostrophes). Lines like `-Re:Zero kara Hajimeru Isekai Seikatsu`, `-Mushoku Tensei: Jobless Reincarnation`, or `-Kami no Tou: Tower of God` stay intact as single series titles instead of splitting at the colon.
  - *Why*: Fixes real truncation bugs discovered across the 103 episodes where colons inside anime names created bogus labels (`re`, `mushoku tensei`, `kami no tou`).
- **Decision 3 — Strict Series Allowlist for Featured Series**
  - *Chosen Approach*: Only extract Featured Series tags from explicit media categories (`Anime`, `Anims`, `Anime Names`, `Anime Name's`, `Anime List`, `Game`, `Games`, `Movie`, `Movies`, `Film`, `Filme`, `Animation`, `Cartoon`, `Manga`, `Manhwa`, `Series`, `Show`, `VTuber`, `Character from`), pipe/list blocks, and TSV anime columns—explicitly excluding `Original/Credit`, `Credits`, `Link`, `Channel`, `Artist`, `Wallpaper`, `Video`, `Trailer`, `Full`, and standalone URLs.
  - *Why*: Keeps Featured Series 100% focused on discoverable franchises and prevents creator links or stray labels from polluting counts or filter chips.
- **Decision 4 — Hardened URL Parsing & Tracking-Noise Stripping**
  - *Chosen Approach*: Parse every URL using standard URL validation, enforce `http:`/`https:` schemes only, reject embedded credentials, cap length safely, block bare IP/local hosts from rendering as clickable links, strip non-essential share/tracking parameters (`?feature=share`, `?si=`, `?igsh=`, `?utm_*`, `?list=LL`), preserve useful parameters like video timestamps (`?t=`), and display human-readable platform + handle badges.
  - *Why*: Hardens every external link across all 103 episodes while dramatically improving readability compared to long raw URLs.

### 4. Technical Architecture & Data Strategy *(Technical Reference)*

```text
┌────────────────────────────────────────────────────────────────────┐
│  SHARED METADATA & LINK INTELLIGENCE MODULE                        │
│  • Zero-width & entity sanitizer                                   │
│  • Unified Label Classifier:                                       │
│      - SERIES  (anime, animes, anime name's, game, movie, filme,   │
│                 cartoon, animation, manga, manhwa, series, vtuber) │
│      - LIST    (anime/game/movie list & names variants)            │
│      - CREDIT  (original/credit, credits/original, credit,         │
│                 credits, full credits, video credits, channel,     │
│                 artist, original, original video, video, trailer,  │
│                 source, full, link, wallpaper, refrence/reference) │
│  • Colon-safe title guard (protects Re:Zero, Mushoku Tensei, etc.) │
│  • Canonical series alias normalizer (strictly excludes credits)   │
│  • Hardened URL analyzer (safe scheme, tracking strip, platform,   │
│    clean @handle / ID extraction)                                  │
└───────────────────┬───────────────────────────┬────────────────────┘
                    │                           │
                    ▼                           ▼
┌───────────────────────────────┐   ┌────────────────────────────────┐
│ Catalog Indexer & Live API    │   │ Episode Tracklist Viewer       │
│ • Extracts ALL unique series  │   │ • Normalizes all label variants│
│   tags (no 10-tag cutoff)     │   │ • Renders copyable text +      │
│ • Keeps Featured Series       │   │   hardened platform link chips │
│   strictly anime/games/media  │   │ • Preserves clean line-by-line │
│ • Syncs static cache & SEO    │   │   copy without dashes/numbers  │
└───────────────┬───────────────┘   └────────────────────────────────┘
                │
                ▼
┌────────────────────────────────────────────────────────────────────┐
│ UI Views                                                           │
│ • Home Featured Series Bar: top tags + expandable "More Series"    │
│ • Episode Header Credits:   initial tags + expandable "+N More"    │
│ • Crate / Card Badges:      clean series-only counts & previews    │
└────────────────────────────────────────────────────────────────────┘
```

- **Data Model & State**:
  - Episode metadata keeps its existing shape; the `tags` array now contains **all** unique verified series titles per episode (no 10-tag truncation), deduplicated canonically and ordered with episode-unique series before recurring intro bumpers.
  - Both Home and Episode Detail hold lightweight local boolean expand states (`showAllSeries`, `showAllTags`) with keyboard-accessible buttons.
  - Structured tracklist blocks distinguish between `labeled` media rows, `credit`/`link` rows (with optional copyable creator label plus structured hardened link metadata containing `safeUrl`, `platform`, and `handle`), `listItem` rows, and `pipeList` rows.
- **Interactive Component & State Mapping**:
  - Clicking a series tag on Home toggles filtering for that series (works for both default top tags and expanded series).
  - Clicking `More Series (+N)` / `Show Less` smoothly toggles the full series chip set on Home; clicking `+N More` / `Show Less` on an episode header expands or collapses that episode's full unique series list.
  - Clicking a creator name inside a hybrid credit row copies only the clean name/handle; clicking the adjacent platform link opens the hardened URL safely in a new tab.
- **Key Safeguards**:
  - Every extracted URL passes strict scheme (`http:` / `https:`), host (blocking loopback, local, and embedded-credential URLs), and length validation before rendering as an anchor or embed.
  - All external credit links enforce `rel="noopener noreferrer"` and strip unsafe tracking or malformed trailing punctuation.
  - Invisible Unicode characters and HTML entities are stripped before classification and display so disguised labels or malformed handles cannot bypass validation.
