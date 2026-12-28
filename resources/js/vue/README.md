# Storyfeed Vue kit

Vue 3, TypeScript and Tailwind v4. Copied files belong to the app. Import
`FeedStream.vue` and pass core's page JSON as `page` (nodes under `data` from
storyfeed/storyfeed#95, under `items` before it), or `items` and
`next-cursor` yourself; handle `@load-more` for pagination. Append each loaded
page with `appendPage(previous, next)` from `shared/page.ts`, which merges the
pages' `entities` maps (core 0.27) that entities are read from and `media`
maps (core 0.26) that they read `link` and `media` from.
Apps that pass `items` or keep their own list read each page with
`resolvePage(page)`, which returns its nodes with the maps applied;
`appendPage(resolvePage(first), next)` works too. No kit CSS is required.
Install its dependencies:

```bash
npm install @lucide/vue micromark micromark-extension-gfm-autolink-literal micromark-extension-gfm-strikethrough micromark-extension-gfm-table micromark-extension-gfm-task-list-item sanitize-html
npm install -D @tailwindcss/typography
```

Rich `Prose`, `ItemList`, `Table` and `Code` render inside Typography's `prose`, so register the
plugin in `resources/css/app.css`:

```css
@plugin "@tailwindcss/typography";
```

The copy command includes the framework-free core in a self-contained `shared/` directory.

Scan `@source "../js/components/storyfeed";` in `resources/css/app.css` for
the copied kit. If a Vite alias imports the kit straight from vendor instead,
scan `@source "../../vendor/storyfeed/ui/resources/js";`, not only `vue/`:
the size utilities also live in `shared/`. See the root README's
[vendor-alias setup](../../../README.md#import-directly-from-vendor-vue-or-react).

Use the Laravel Vue starter-kit tokens: `background`, `foreground`, `card`,
`muted`, `muted-foreground`, `primary`, `primary-foreground`, `border` and `ring`.
Define these tokens in a non-starter-kit app. Theme colours come from tokens.
Avatars are content: an entity's `media.icon` wins, then its declared
`media.initials` on a disc of `media.color`; the older `entity.data.initials`
and `entity.data.avatar_color` still apply when `media` declares neither, until
the next release. Otherwise the source palette and stable `type:id` hash
distinguish identities. A declared colour gets black or white text, whichever
contrasts more; other live avatars keep white text. Tombstones use `bg-muted` and never apply their
former colour or icon. Primary tokens are a fallback if no colour is derived.
Glyph intent is preserved as `data-sf-intent`. A disc colours the intents
`info` (sky), `success` (emerald), `warning` (amber), `danger` (red) and
`neutral` (foreground); any other intent stays uncoloured. Edit `FeedIcon.vue`
to change the colours or map your app's own intents. The rail line takes
`--sf-rail` (default: the `border` token).

A row can lead with its own fact: when its payload carries `rail: 'actor'` or
`rail: 'activity'` (core's `->rail()` on a verb), that fact takes the disc, and
the feed's rail still decides whether a badge shows.

Verbatim code has a `dark:` override because foreground/background tokens
invert and code needs a dark surface in both themes.

## Seams

- Provide `FEED_LINK` from `keys.ts` with Inertia's `Link` (or any Vue component
  accepting `href`) to replace anchors. Entity attributes are forwarded, and a
  CallToAction whose link is `modal` passes `modal` to it.
- Provide `FEED_NOW` with a millisecond timestamp for deterministic SSR/static
  rendering. Otherwise the calendar ladder updates after mount. Dates keep
  machine-readable datetimes, absolute hover titles and the `#time` slot.
- Provide `FEED_ICONS` with a map of glyph tokens to icon components, such as
  `{ truck: Truck }`. It merges over the kit's own map (an app token with the
  same name wins), so a re-copy with `--force` keeps your icons.
- Provide `FEED_DATES` with `{ timeZone?, year? }`. `timeZone` (an IANA name
  such as `'America/Toronto'`) fixes day labels, timestamps and hover titles to
  one zone for every viewer; unset, each viewer's own zone is used. `year` is
  `'auto'` (the default: shown only outside the current year), `'always'` or
  `'never'`.
- Install `feedBodies({ 'Acme/Shipment': Shipment })` from `body/index.ts` with
  `app.use()`, or provide `FEED_BODIES` from `keys.ts`, to draw app body types
  by their exact type. Each install merges. A renderer receives `payload`,
  `entityLabel`, `entityUrl` and `entityMedia`; one registered for a core type
  replaces the kit's. A type with no renderer draws its `$fallback` line as
  muted plain text, or nothing without one.
- Provide `FEED_COMPONENTS` with an app-owned map of exact body names to Vue
  components. A `Storyfeed/Body/Component` body's `props` are forwarded. Unknown
  names render nothing. The docs' `Note` and `Orders/Progress` demos are excluded:
  they are consumer-specific body-slot examples, not generic body forms.
- Provide `FEED_FILE_LABELLER` with a function receiving `{ name, mediaType }`
  and returning a label or null. A host label wins; null uses `fileLabels.ts`'s
  MIME map (PDF, CSV, Word, images, etc.), then the supplied MIME string.
  Filename extensions are never inferred by the kit. File names always show,
  even when the headline names the entity; sizes use decimal units (21 MB,
  76 KB). The payload is unchanged.
- Provide `FEED_HEADLINE_TEXT` from `keys.ts` with a function
  `(text: string) => VNodeChild` to draw a headline's own words: template text
  and the pre-rendered `headline` fallback, never entity names, lists, counts
  or "You". Without it, text renders escaped as before. `inlineCode` from
  `inlineCode.ts` is the built-in formatter: each pair of single backticks
  becomes a `<code>` styled with Tailwind utilities, the rest stays escaped
  text, and an unmatched backtick stays literal. Nothing else is Markdown.

  ```ts
  import { FEED_HEADLINE_TEXT } from '@/components/storyfeed/keys';
  import { inlineCode } from '@/components/storyfeed/inlineCode';

  app.provide(FEED_HEADLINE_TEXT, inlineCode);
  ```
- `MediaObject.vue` accepts `image-placement="beside|below|figure"`. Beside is the
  compact picture beside the text, which keeps its shape: an `icon` is a 4rem square;
  a picture with a declared `width` and `height` is 4rem tall at its own ratio, clamped between 1:1 and 2:1 (cropped only beyond that); one without shows whole at 6rem wide, up to 8rem tall. On a narrow card the picture stacks above the text.
  Below draws the photograph after the prose at its normal
  media width. Provide `FEED_MEDIA_OBJECT_PLACEMENT` with `'below'` to apply
  that posture to automatic body rendering throughout a feed; a prop wins.
  `figure` drops the card: subject, the picture at full width (up to 18rem
  tall), the whole text, the footnote, then the files.
- Provide `FEED_IMAGE_LOADING` with `'eager'` to load Image bodies at once
  instead of lazily (`'lazy'`, the default), for a host that clips its feed,
  such as a slide: a lazy picture inside a clipping parent never loads.
- Provide `FEED_HEADING_LEVEL` with a level from 1 to 6 to draw row headlines
  as headings, so screen-reader users can jump between rows: a group's headline
  at that level and its members one below (never past `h6`). They look the
  same. Unset (the default), headlines stay plain text.
- Provide `FEED_FILE_APPEARANCE` with `'chip'` to draw FileAttachment bodies
  as a bordered chip with a file icon instead of a muted line (`'text'`, the
  default). `FileAttachment.vue`'s `appearance` prop wins. A MediaObject's own
  file list is unchanged.
- `#body`, `#annotations` and `#time` receive the node on both activities and
  groups, including expanded children. Generic body forms are rendered from the
  activity's data and the object's body/data; other roles are not previewed.

## Rails and dividers

`rail` takes `actor`, `activity`, `actor-only` or `activity-only`, or the
structured `Rail` type in `rail.ts`. Dense children suppress the secondary badge.
Use `rail="actor"` for an actor avatar with an activity badge. With that
parent posture, dense children retain actor discs; pass
`child-rail="activity-only"` on `FeedStream`, `FeedNode` or `FeedGroup` for
independent glyph-only members. An omitted child rail inherits the parent.
Group avatar samples never imply that one actor represents many.

Groups consume core's explicit pinned singular slots; distinct=1 alone does
not pin a role. Groups read their own headline/template; Summary rendering
has been removed, mirroring core. Unknown extra payload keys are ignored.
Below the headline, a group draws a strip: one tile per member activity, newest first, each the
preview of what that member's row shows: the picture it draws (its featured
entity's Image body), else a quiet name tile with that entity's label, which
the member's headline names. Never initials, and a declared icon counts only
when an Image body draws it. Every tile is the same rounded square, spaced,
never overlapped, and links to its entity; a deleted entity is unlinked. Up to four tiles; past that, three
and a "+N" tile counting the members not shown. On a group that can open, the "+N" tile opens and
closes it like "Show all N". A strip of identical tiles is
skipped. Expanding the group hides it; the head row stays put.

A group with several actors also draws an actor strip: every actor's face,
newest first, including the ones the headline names, as one row of
overlapping 24px avatars. Eight faces, then a "+N" chip counting the actors
not shown (core's `distinct.actors`); with eight or fewer, all of them and no
chip. The faces come from the members, so each is a member row's face once
the group opens. Like the feature strip, the chip opens the group and
expanding hides the strip. `FeedActorStrip` draws faces built with `actorStrip()`.

`grouped=false` hides day headings. `dividers` maps item IDs to labels to render
before those items. Dividers branch off the rail by default, a curve into the
label; `divider-style="dot"` draws a dot on the rail instead. `isLast` suppresses the
trailing rail; a next cursor keeps it connected to the pager.

`--sf-font-size` (default `1rem`) scales the whole feed, and every row sizes
from it, never from the host page: headline 1em, meta and bodies 0.875em,
footnotes and captions 0.75em (see the root README's type scale). Bodies size
their text in em from the text around them, so a body component mounted on its
own, outside a kit row, follows its host's `font-size`. Verbatim
Prose uses `--sf-code-bg`/`--sf-code-fg`. Flowing text is never
capped; code and verbatim blocks scroll past `--sf-prose-max-h` (default `24rem`),
and a body's own `$meta.maxHeight` overrides either; see the root README.
`--sf-gutter`, `--sf-gap`, `--sf-disc`, `--sf-badge` and `--sf-badge-face`
size the rail. Set them on the `FeedStream`, a lone row or any element around
either, for example `style="--sf-gutter: 2.5rem"`; unset, they scale with
`--sf-font-size`. The primary avatar/icon
size follows `--sf-disc`; stacked faces share that size and overlap downward
along the rail, keeping the headline aligned with single-actor rows.
Initials and icons scale with the disc or badge they sit in, and a badge
keeps its centre where its default size puts it, so a larger one grows
outward from the disc's corner.
`--sf-image-max-h` caps every picture's height, whatever its size (see the
root README's image sizes). `--sf-well` and `--sf-well-border` set the fill and edge of card-shaped
bodies from any ancestor; unset, both mix from your tokens (see the root README).
`--sf-body-pt`, `--sf-body-leading`, `--sf-body-color`, `--sf-row-gap`,
`--sf-rail-line-offset` and `--sf-rail-line-width` tune a row's body and rail;
unset, each draws the kit's default (see "Tune the rows" in the root README).
The `sf-*` classes remain semantic hooks; styling lives in utilities.

Metadata follows the headline: date, then unused instrument/origin/result/
location/generator roles. Context appears only when named by the headline.
Lead-in words live in `messages.ts`; time uses local calendar boundaries.

Generic bodies include KeyValue, Excerpt, FileAttachment (plus legacy File),
Prose, ItemList, Image, MediaObject, Table, CallToAction, Code and Callout. Rich Markdown/HTML is sanitized;
verbatim and plain text are escaped and preserve whitespace. Published
historical `$v` forms continue to render.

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
a small thumbnail beside the row's other bodies rather than full width. The thumbnail links to the object's link
(`node.object.link.href`, or `url` before core 0.17) through `FEED_LINK` and forwards scalar entity attributes,
excluding `href`, event handlers and invalid names. A missing URL or tombstone
renders an unlinked image. An app that registers its own Image renderer through
`FEED_BODIES` draws icon Image bodies in place instead. Provide `FEED_MEDIA` with a component receiving
`image`, `href`, `linkAttributes`, `label` (the entity's label when a link's image has no alt text,
else null) and the kit classes to render media yourself
(for example, a lightbox button). It draws every picture: an Image body's own
(with `href` null, since a row's picture does not navigate), media objects and
group tiles.

For a custom Image body, use `<FeedMedia :image="picture" :payload="payload"
:href="entityUrl" />`. It consumes inherited feed size variables; `payload`
applies the body's own size, and the frame follows the picture. See the root
README's [custom Image examples](../../../README.md#custom-image-renderers).

`FeedStream`, `FeedNode`, `FeedGroup` and `FeedItem` take a `#marker` slot, with
`{ node, isLast }`, that replaces the disc and badge, and a `#headline` slot, with
`{ node }`, that replaces the headline. An empty `#headline` draws no head row.
Both reach expanded members. See the root README's
[Progress / steps recipe](../../../README.md#progress--steps).

`interactive` defaults to true. Set it false for a static feed; `collapsed`
selects the group state (null opens static groups), and a mounted group follows
later changes with the same morph as a click; a reader's toggle stands until
`collapsed` changes again. Collapsed members
stay in the HTML with `hidden print:block`, so print needs no JavaScript.
`:media-objects="false"` leaves MediaObject bodies out of rows, groups and
expanded members, with no `.sf-media-object` markup.

## FeedPlayer

`FeedPlayer.vue` plays a composed story, such as a homepage hero: `frames` is a
list of feeds where frame k is the feed after k rows, newest first. It shows
one row at a time in a scrollable window, with play, step, speed (0.5×, 1×,
2×, 4×) and a scrubber below. Scrolling the window pauses playback.

Props: `frames`, `autoplay` (true), `start` (1), `lineMs` (2400), `bodyMs`
(3600) and `endHoldMs` (5000) at 1×, `overlay` (false: true lays the feed over
a photo with the controls as a glass bar along the foot), `arrival` (`'chat'`:
the actor's face and typing dots hold a beat, then morph into the row;
`'calm'`: the row appears), `components` (provided as `FEED_COMPONENTS`),
`timeZone` (provided as `FEED_DATES` with `year: 'never'`, so the story never
looks dated) and `system` (`{ id, label }`: the product as an actor, whose disc
waits dimmed instead of typing). Reduced motion uses a crossfade.

The typing animation reads two tokens from the host's `@theme`:

```css
@theme {
    --animate-typing-in: typing-in 0.2s ease-out;
    --animate-typing-dot: typing-dot 1s infinite ease-in-out;
    @keyframes typing-in { from { opacity: 0; } }
    @keyframes typing-dot {
        0%, 60%, 100% { opacity: 0.35; transform: translateY(0); }
        30% { opacity: 1; transform: translateY(-3px); }
    }
}
```
