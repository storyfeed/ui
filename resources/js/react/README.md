# Storyfeed React kit

React 19 function components, TypeScript and Tailwind v4, compatible with the
Laravel React starter kit and Inertia 2/3's React adapter. Install with:

```sh
php artisan storyfeed:ui react
npm install react@^19 react-dom@^19 lucide-react micromark micromark-extension-gfm-autolink-literal micromark-extension-gfm-strikethrough micromark-extension-gfm-table micromark-extension-gfm-task-list-item sanitize-html
npm install -D @types/react @types/react-dom @types/sanitize-html @tailwindcss/typography
```

The default destination is `resources/js/components/storyfeed`. `--path` changes
it. The command copies the framework-free core into `shared/` within that
destination and rewrites the kit's relative imports, so the copy is self-contained.
Commit the copied files. Rerunning adds missing files, skips identical files, and
keeps and reports differing files, including shared translations. Use `--diff`
to review changes (it exits 1 when the copy has drifted, for CI) and `--force`
to replace your edits.

Register the Typography plugin and, if needed, the kit in `resources/css/app.css`:

```css
@plugin "@tailwindcss/typography";
@source "../js/components/storyfeed";
```

If a Vite alias imports the kit straight from vendor instead, scan
`@source "../../vendor/storyfeed/ui/resources/js";`, not only `react/`:
the size utilities also live in `shared/`. See the root README's
[vendor-alias setup](../../../README.md#import-directly-from-vendor-vue-or-react).

Use Laravel starter-kit tokens: `background`, `foreground`, `card`, `muted`,
`muted-foreground`, `primary`, `primary-foreground`, `border`, and `ring`.
The kit adds no stylesheet. Rich `Prose`, `ItemList`, `Table` and `Code` render inside
Typography's `prose`, coloured from the same tokens. Dark mode follows your
starter-kit tokens. The `sf-*` classes remain semantic hooks.

## Inertia example

```tsx
import { Link, router } from '@inertiajs/react';
import { FeedProvider, FeedStream } from '@/components/storyfeed';
import type { FeedPagePayload, FeedPayload } from '@/components/storyfeed';

// `feed` is core's page JSON: nodes under `data` from storyfeed/storyfeed#95, under `items` before it.
export default function History({ feed }: { feed: FeedPagePayload | FeedPayload }) {
    return (
        <FeedProvider FEED_LINK={Link}>
            <FeedStream
                page={feed}
                onLoadMore={() =>
                    router.get('/history', { cursor: feed.next_cursor })
                }
            />
        </FeedProvider>
    );
}
```

When loading older pages, append them with `appendPage(previous, next)`: it
concatenates the nodes and merges each page's `entities` map (core 0.27),
which entities are read from by `entity_ref`, and its `media` map (core 0.26),
which they read `link` and `media` from by `media_ref`. Without it, a page from
an app with `storyfeed.payload.inline_entities` or `inline_media` off draws
bare stubs or no links and pictures.
Apps that pass `items` or keep their own list read each page with
`resolvePage(page)`, which returns its nodes with the maps applied;
`appendPage(resolvePage(first), next)` works too.
`loadingMore` disables the pager and changes its label while a request runs.
`empty` accepts a React node. `grouped={false}` hides day headings.

## Provider and render props

`FeedProvider` inherits surrounding options; explicitly supplied options win.
All provider names retain the Vue seams' meaning:

- `FEED_LINK`: a component accepting `href` and children. Entity attributes are
  forwarded; host components also receive `modal` when true, as does a
  CallToAction's action. Defaults to `a`.
- `FEED_BODIES`: a map of exact body types (`'Acme/Shipment'`) to renderers that
  receive `BodyProps`. Nested providers merge; one registered for a core type
  replaces the kit's. A type with no renderer draws its `$fallback` line as
  muted plain text, or nothing without one.
- `FEED_COMPONENTS`: a map of exact app-owned names to React components.
  `Storyfeed/Body/Component` forwards `payload.props`; unknown names render nothing.
- `FEED_FILE_LABELLER`: receives `{ name, mediaType }` and returns a label or null.
  Null uses the shared MIME map, then the MIME string. Names always remain visible;
  size uses decimal units. No extension guessing.
- `FEED_MEDIA_OBJECT_PLACEMENT`: `'beside'` (a compact picture beside the text),
  `'below'` (picture after prose) or `'figure'` (see below). Beside, a picture keeps its shape: an `icon` is a 4rem square; a picture with a declared `width` and `height` is 4rem tall at its own ratio, clamped between 1:1 and 2:1 (cropped only beyond that); one without shows whole at 6rem wide, up to 8rem tall. On a narrow card the picture stacks above the text.
  `'figure'` drops the card: subject, the picture at full width (up to 18rem
  tall), the whole text, the footnote, then the files.
  The `MediaObject` component's `imagePlacement` prop takes precedence.
- `FEED_IMAGE_LOADING`: `'lazy'` (default) or `'eager'` for Image bodies. Use
  `'eager'` when the host clips its feed, such as a slide: a lazy picture
  inside a clipping parent never loads.
- `FEED_HEADING_LEVEL`: a level from 1 to 6 draws row headlines as headings,
  so screen-reader users can jump between rows: a group's headline at that
  level and its members one below (never past `h6`). They look the same.
  Unset (the default), headlines stay plain text.
- `FEED_FILE_APPEARANCE`: `'text'` (default, a muted line) or `'chip'` (a
  bordered chip with a file icon) for FileAttachment bodies. The
  `FileAttachment` component's `appearance` prop takes precedence. A
  MediaObject's own file list is unchanged.
- `FEED_NOW`: pins the clock to a millisecond timestamp after mount. Without it,
  relative labels refresh every second/minute/hour according to age; timers are
  cleaned up on unmount or clock/input changes.
- `FEED_ICONS`: a map of glyph tokens to icon components, merged over the kit's
  own; nested providers merge. A re-copy with `--force` keeps them.
- `FEED_DATES`: `{ timeZone?, year? }`. `timeZone` (an IANA name such as
  `'America/Toronto'`) fixes day dividers, timestamps and hover labels to one
  zone for every viewer; unset, each viewer's own zone is used. `year` is
  `'auto'` (default: shown only outside the current year), `'always'` or `'never'`.
- `headlineText`: `(text: string) => ReactNode`, drawing a headline's own
  words: template text and the pre-rendered `headline` fallback, never entity
  names, lists, counts or "You". Without it, text renders escaped as before.
  The kit exports `inlineCode`, the built-in formatter: each pair of single
  backticks becomes a `<code>` styled with Tailwind utilities, the rest stays
  escaped text, and an unmatched backtick stays literal. Nothing else is
  Markdown. `<FeedProvider headlineText={inlineCode}>`, with `inlineCode`
  imported from `@/components/storyfeed`.

`body` and `annotations` are functions receiving `{ node }`; `time` receives
`{ node, label }`. They work on activities, groups and expanded children.
Return null from `time` to omit time while retaining leftover role metadata.
`marker` receives `{ node, isLast }` and replaces the disc and badge. `headline`
receives `{ node }` and replaces the headline; returning nothing draws no head
row. See the root README's [Progress / steps recipe](../../../README.md#progress--steps).

```tsx
<FeedStream
    items={feed.items}
    body={({ node }) => <AppPreview node={node} />}
    annotations={({ node }) => <RevisionInfo id={node.id} />}
    time={({ node, label }) => (
        <Link href={`/activity/${node.id}`}>{label}</Link>
    )}
/>
```

SSR and the first hydration render use ISO timestamp/hover text and UTC date
keys for day headings. After mounting, labels use the browser's locale and
calendar timezone. This avoids hydration mismatches across clocks, locales,
timezones and midnight; no timer runs during `renderToString`. A pinned clock
stays pinned. This initial ISO presentation is React-specific.

## Rails, groups and bodies

`rail` takes `actor`, `activity`, `actor-only`, `activity-only`, or a structured
`Rail`. `childRail` independently overrides expanded members; dense children
suppress badges. Several actors draw as a diagonal pair inside one disc's
square: the first in front at the bottom-right with the glyph badge, the second
behind at the top-left, each 2/3 of the disc, with a smaller glyph badge in the usual place; below a 1.5rem (24px) disc only the front
face shows. A face badge never stands for several actors. Explicit singular payload slots pin roles; `distinct=1` does not.

Groups use native `<details>` with keyboard disclosure and no JavaScript state.
Unnamed groups start open. True member totals and truncation remain visible.
Below the headline, a group draws a strip: one tile per member activity, newest first, each the
preview of what that member's row shows: the picture it draws (its featured
entity's Image body), else a quiet name tile with that entity's label, which
the member's headline names. Never initials, and a declared icon counts only
when an Image body draws it. Every tile is the same rounded square, spaced,
never overlapped, and links to its entity; a deleted entity is unlinked. Up to four tiles; past that, three
and a "+N" tile counting the members not shown. On a group that can open, the "+N" tile opens and
closes it like "Show all N". A strip of identical tiles is
skipped. Expanding a group hides the strip while its members show below, and
keeps the rail faces in place. `FeedMediaStrip` draws tiles built with `strip()`.
A group with several actors also draws an actor strip: every actor's face,
newest first, including the ones the headline names, as one row of
overlapping 24px avatars. Eight faces, then a "+N" chip counting the actors
not shown (core's `distinct.actors`); with eight or fewer, all of them and no
chip. The faces come from the members, so each is a member row's face once
the group opens. Like the feature strip, the chip opens the group and
expanding hides the strip. `FeedActorStrip` draws faces built with `actorStrip()`.
Summary rendering has been removed from all kits, mirroring core. Unknown extra
payload keys are ignored.

`dividers={{ [itemId]: 'History' }}` draws labels before items. Day headings
and these labels branch off the rail by default; `dividerStyle="dot"` draws a
dot on the rail instead. Body components size their text in em, so one mounted
on its own, outside a kit row, follows its host's `font-size`. Root utility properties
`--sf-font-size`, `--sf-prose-max-h`, `--sf-image-max-h`, `--sf-gutter`, `--sf-gap`, `--sf-disc`, `--sf-badge`, `--sf-badge-face`, `--sf-well`, `--sf-well-border`, `--sf-body-pt`, `--sf-body-leading`, `--sf-body-color`, `--sf-row-gap`, `--sf-rail-line-offset` and `--sf-rail-line-width` match Vue.
Glyph intent stays an app-owned `data-sf-intent`; edit `FeedIcon.tsx` to change
icon mapping. Avatars read `media.initials` and `media.color` first, then the
older snapshot `data.initials`/`data.avatar_color`, then the stable identity
hash; a declared colour gets black or white text, whichever contrasts more.
Tombstones remain muted and unlinked.

Metadata follows the headline: date, then unused instrument/origin/result/
location/generator roles in that order. Context appears only in the headline.
Translate lead-in words in `shared/messages.ts`.

Generic bodies are Component, KeyValue, Excerpt, FileAttachment (including
historical File), Prose, ItemList, Image, MediaObject, Table, CallToAction, Code and Callout. Activity data and the
object's body/data supply automatic previews; other roles are not previewed.
Published historical `$v` forms still render. Rich Markdown/HTML goes through
the same sanitizer as Vue; plain/verbatim source is escaped.

Code draws escaped `source` in `<pre><code>` inside `prose`, with an optional
`title` above and `language-<name>` on `<code>` when `language` is set. The host
owns highlighting. It uses the `muted`/`foreground` tokens and scrolls at
`--sf-prose-max-h`. Callout frames escaped `content`, with an optional title,
in neutral `note`, sky `info`, emerald `success`, amber `warning` or red
`danger`, in light and dark. Missing or unknown intents draw as `note`.
Neither body parses HTML or Markdown. The existing Tailwind scan covers both.

A row shows a picture only when one of its bodies asks for one. An Image body
draws its own `src` at its declared size when it stores one, else the entity's
media slot it names (`icon`, `preview`, `image`, or a custom `slots.<name>`
read from `media.slots`). One naming the icon slot (`image: "icon"`) draws as
a small thumbnail beside the row's other bodies rather than full width. The thumbnail
links to the object's link (`node.object.link.href`, or `url` before core 0.17) through `FEED_LINK`, with scalar entity attributes
except `href`, event handlers and invalid names. Missing URLs and tombstones
produce unlinked images. An app that registers its own Image renderer through
`FEED_BODIES` draws icon Image bodies in place instead. `FeedProvider` accepts `FEED_MEDIA`, a component
receiving `image`, `href`, `linkAttributes`, `label` (the entity's label when a
link's image has no alt text, else null) and `className`, for a host media
renderer such as a lightbox. It draws every picture: an Image body's own (with
`href` null, since a row's picture does not navigate), media objects and group
tiles.

For a custom Image body, use `<FeedMedia image={picture} payload={payload}
href={entityUrl} />`. It consumes inherited feed size variables; `payload`
applies the body's own size, and the frame follows the picture. See the root
README's [custom Image examples](../../../README.md#custom-image-renderers).

`interactive` defaults to true and keeps native `<details>` with its print
rules. Set false for a static feed; `collapsed` sets the group state (null
opens static groups), and a mounted group follows later changes with the same
morph as a click; a reader's toggle stands until `collapsed` changes again. Static collapsed members stay in the HTML with
`hidden print:block`, so print needs no JavaScript.
`mediaObjects={false}` leaves MediaObject bodies out of rows, groups and
expanded members, with no `.sf-media-object` markup.
