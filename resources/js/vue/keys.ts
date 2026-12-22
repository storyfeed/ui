import type { FeedDateOptions } from '../shared/dateParts';
import type { Component, InjectionKey, VNodeChild } from 'vue';
import type { FileLabeller } from '../shared/fileLabels';
import type { FeedViewer } from '../shared/viewer';

/** Draws headline text only, never entities, lists, counts or viewer labels. */
export const FEED_HEADLINE_TEXT = Symbol('feedHeadlineText') as InjectionKey<(text: string) => VNodeChild>;

/** Complete media override, receiving image, href, linkAttributes and the kit classes. */
export const FEED_MEDIA = Symbol('feedMedia') as InjectionKey<Component>;

/** Host file-kind presentation; null delegates to the built-in MIME labels. */
export const FEED_FILE_LABELLER = Symbol('feedFileLabeller') as InjectionKey<FileLabeller>;

/**
 * Default picture placement for automatic MediaObject bodies; a body prop wins.
 * `figure` drops the card for a full-width picture under the subject.
 */
export const FEED_MEDIA_OBJECT_PLACEMENT = Symbol('feedMediaObjectPlacement') as InjectionKey<'beside' | 'below' | 'figure'>;

/** How FileAttachment bodies draw: a muted line (`text`, default) or a bordered `chip` with a file icon. */
export const FEED_FILE_APPEARANCE = Symbol('feedFileAppearance') as InjectionKey<'text' | 'chip'>;

/**
 * How Image bodies load their picture: `lazy` (default) waits until it nears the
 * viewport; `eager` loads it at once, for a host that clips its feed (a slide,
 * a carousel), where a lazy picture out of view never loads.
 */
export const FEED_IMAGE_LOADING = Symbol('feedImageLoading') as InjectionKey<'lazy' | 'eager'>;

/**
 * The component used to render an entity link. Defaults to a plain `<a>`.
 *
 * Provide your router's link component — Inertia's `Link`, `RouterLink`,
 * Next's `Link` — to get client-side navigation without forking a file.
 * Whatever you provide receives `href` plus the entity's `attributes`.
 */
export const FEED_LINK = Symbol('feedLink') as InjectionKey<Component | string>;

/**
 * A fixed "now", as a millisecond timestamp.
 *
 * Provide it when the page is prerendered against static sample data:
 * otherwise a build-time render bakes "2h ago" into the HTML and the phrase
 * drifts further from the truth every day the page is not rebuilt. With it,
 * relative times are stable and honest about their reference point.
 */
export const FEED_NOW = Symbol('feedNow') as InjectionKey<number>;

/**
 * Renderers for app body types, keyed by the exact body type
 * (`'Acme/Shipment'`). Each receives the props a built-in body does:
 * `payload`, and `entityLabel`, `entityUrl` and `entityMedia` for the entity
 * that carries it. A core type registered here replaces the kit's renderer.
 * Install several maps with the `feedBodies()` plugin, which merges them.
 */
export const FEED_BODIES = Symbol('feedBodies') as InjectionKey<
    Readonly<Record<string, Component>>
>;

/** App-owned Component bodies, keyed by their exact payload name. */
export const FEED_COMPONENTS = Symbol('feedComponents') as InjectionKey<
    Readonly<Record<string, Component>>
>;

/**
 * Who is reading the feed (ui#75): `{ type, id }` or `'type:id'`. Headlines
 * name that entity "You". Provide it from the page; the payload stays the
 * same for every reader.
 */
export const FEED_VIEWER = Symbol('feedViewer') as InjectionKey<FeedViewer | null>;

/** App icons by glyph token, merged over the kit's map, so a re-copy with --force keeps them. */
export const FEED_ICONS = Symbol('feedIcons') as InjectionKey<Readonly<Record<string, Component>>>;

/**
 * Opt-in heading level (1 to 6) for row headlines: a group's headline is that
 * heading, and the rows inside a group one level below. Unset, headlines stay
 * plain text.
 */
export const FEED_HEADING_LEVEL = Symbol('feedHeadingLevel') as InjectionKey<number | null>;

/** Date display: a fixed IANA time zone for every viewer (viewer-local when unset), and when to show the year ('auto' default: only when not the current year). */
export const FEED_DATES = Symbol('feedDates') as InjectionKey<FeedDateOptions>;
