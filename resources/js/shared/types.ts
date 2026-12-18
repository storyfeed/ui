/**
 * Storyfeed Payload v1 contract types, with defensive renderer optionality.
 * W72 reconciles the W47 fields; newer contract gaps are recorded in its todo.
 */

export type FeedSingularRole =
    | 'actor'
    | 'object'
    | 'target'
    | 'context'
    | 'instrument'
    | 'origin'
    | 'result'
    | 'location'
    | 'generator';
export type FeedRole = `${FeedSingularRole}s`;
export type FeedEntities = Partial<Record<FeedSingularRole, FeedEntity | null>>;

export interface FeedEntity {
    type: string;
    id: string;
    /** Null when the snapshot is degraded; renderers must still read. */
    label: string | null;
    url: string | null;
    modal: boolean;
    media: FeedMedia | null;
    /** The entity's bodies, each a map naming its body type in `$body`. */
    body?: Record<string, unknown>[] | null;
    /** What a deleted entity left behind; null for a live one. */
    tombstone?: FeedTombstone | null;
    attributes?: Record<string, string>;
    /**
     * The key of this entity's `{ link, media }` in its page's `media` map
     * (core 0.26, additive). Null off a page. With core's `inline_media` off,
     * paginated entities carry no `link` or `media` of their own.
     */
    media_ref?: string | null;
    /**
     * The key of this entity in its page's `entities` map (core 0.27,
     * additive). Null off a page. With core's `inline_entities` off,
     * paginated entities are `{ type, id, entity_ref }` stubs.
     */
    entity_ref?: string | null;
    /** Core 0.17's single link shape, which replaces `url`, `modal` and `attributes`. */
    link?: { href: string | null; modal?: boolean; attributes?: Record<string, unknown> } | null;
    /**
     * App-specific extras. This kit still reads `initials` and `avatar_color`
     * when `media` declares neither; that fallback goes in the next release.
     */
    data?: Record<string, unknown> & {
        initials?: string;
        avatar_color?: string;
    };
}

/** A deleted entity: `type` is `storyfeed.tombstone`, `url` is null. */
export interface FeedTombstone {
    /** The deleted model's morph alias. */
    formerType: string;
    /** ISO time of the deletion, or null when nobody knows. */
    deleted: string | null;
    /** True when the trickle found the deletion rather than an event. */
    approximate: boolean;
    /** Reserved; always null. */
}

/** AS2's slot names: the slot is what the picture is FOR. */
export interface FeedMedia {
    icon: FeedImage | null;
    image: FeedImage | null;
    preview: FeedImage | null;
    url: FeedImage | null;
    /** The avatar's text when there is no icon. Absent in older payloads. */
    initials?: string | null;
    /** The avatar disc's colour, lowercase `#rrggbb`. Absent in older payloads. */
    color?: string | null;
    /** Absent in older cached payloads. */
    files?: FeedResource[];
}

export interface FeedResource {
    type: string;
    href: string;
    mediaType: string | null;
    name: string | null;
}

/** width/height are int or null, never zero, so an aspect box is safe when both are set. */
export interface FeedImage {
    src: string;
    mediaType: string | null;
    width: number | null;
    height: number | null;
    alt: string | null;
}

interface BaseNode extends FeedEntities {
    id: string;
    /** Null for a dateless entry (a composed feed's or a source's): no time is drawn. */
    published_at: string | null;
    headline_template: string | null;
    /** Pre-rendered fallback for closure-based grammar. */
    headline?: string | null;
    /**
     * Literal values for named tokens in the headline templates (core v0.24,
     * Payload v1 additive): `:recipient` renders `bindings.recipient` as
     * plain text. Null or absent when the node binds nothing.
     */
    bindings?: Record<string, string> | null;
    glyph: string | null;
    /**
     * What the glyph MEANS, when the app has said (storyfeed >= b465d1f,
     * additive). A free-form, app-owned string on a registry of its own —
     * core ships no vocabulary and no colours, and a renderer maps whatever
     * arrives onto its own palette. Null for every app that has not opted in,
     * which is why it is optional here as well as nullable.
     */
    glyph_intent?: string | null;
    /** The roles holding a tombstone, in role order. */
    tombstoned?: string[];
    /** One of them is a role the verb is about. */
    redundant?: boolean;
}

export interface ActivityNode extends BaseNode {
    kind: 'activity';
    /** Null for an entry that only has its own headline. */
    verb: string | null;
    /**
     * The role whose entity this activity features (storyfeed/storyfeed#76),
     * or null when it features none. Absent before core 0.19: the object.
     */
    featured?: FeedSingularRole | null;
    /**
     * The time range the activity describes (core 0.17, AS2 `startTime` /
     * `endTime`), beside `published_at` and never instead of it. Either end
     * may be null on its own: a range open at that end.
     */
    starts_at?: string | null;
    ends_at?: string | null;
    /**
     * The verb's own reading once `redundant` is true (additive): the app's
     * `->missingHeadline()`, as a template or pre-rendered. Null otherwise,
     * and null when the verb declares none. `headline_template` never swaps.
     */
    missing_headline_template?: string | null;
    missing_headline?: string | null;
    data?: Record<string, unknown>;
    /** Activity-scoped passage; group children carry it normally. */
    actor: FeedEntity | null;
    object: FeedEntity | null;
    target: FeedEntity | null;
    context: FeedEntity | null;
}

export interface GroupNode extends BaseNode {
    /** Initial disclosure override, shared with the Blade kit. */
    expanded?: boolean;
    kind: 'group';
    axis: string;
    /** Null when the members span more than one verb. */
    verb: string | null;
    /**
     * Supplied ONLY where the axis pins that role — one sampled entity, one distinct
     * value. Absent everywhere else on purpose: an unpinned role has no single
     * answer, so the server declines to name one rather than picking.
     */
    actor: FeedEntity | null;
    object: FeedEntity | null;
    target: FeedEntity | null;
    context: FeedEntity | null;
    /** The TRUE member total, which may exceed `children.length`. */
    count: number;
    children: ActivityNode[];
    children_truncated: boolean;
    /** Every role is a list, even when the axis pins it to one. */
    /** `featured` (storyfeed/storyfeed#93): each sampled member's featured entity, newest first; an entity can repeat. */
    sample: Partial<Record<FeedRole, FeedEntity[]>> & { featured?: FeedEntity[] };
    /** True distinct totals per role, for computing overflow; `featured` counts the members with a featured entity. */
    distinct: Partial<Record<FeedRole, number>> & { featured?: number };
    /** How many of the distinct entities per role are tombstones. */
    distinct_tombstoned?: Partial<Record<FeedRole, number>>;
    /**
     * A day summary row (`axis: "summary"`, from core v0.11's digest): names
     * no verb or headline, and reads as its actors, then each verb's phrase in
     * order. Current core no longer emits it; payloads that carry it still render.
     */
    phrases?: FeedPhrase[] | null;
    /** More verbs than phrases: the sentence ends "and N more" activities. */
    phrases_truncated?: boolean;
}

/** One verb's part of a day summary: its own grammar, sample and totals. */
export interface FeedPhrase {
    verb: string;
    count: number;
    headline_template: string | null;
    headline: string | null;
    sample: Partial<Record<FeedRole, FeedEntity[]>>;
    distinct: Partial<Record<FeedRole, number>>;
}

export type FeedNode = ActivityNode | GroupNode;

export interface FeedPayload {
    payload_version: number;
    items: FeedNode[];
    next_cursor: string | null;
    /**
     * Opaque marker for rewritten settled history. Compare for equality only;
     * this is not a timestamp. Null until the first rewrite.
     */
    sync_token: string | null;
}

/**
 * A page as core reads it from storyfeed/storyfeed#95: Laravel's cursor
 * paginator JSON, the nodes under `data`, with `payload_version` and
 * `sync_token` beside Laravel's keys. Read either shape with `readPage()`.
 */
export interface FeedPagePayload {
    data: FeedNode[];
    next_cursor: string | null;
    payload_version?: number;
    sync_token?: string | null;
    /** Core 0.26: each distinct `{ link, media }` by `media_ref`. Empty serializes as `[]`. */
    media?: FeedMediaMap | unknown[];
    /** Core 0.27: each distinct entity by `entity_ref`. Empty serializes as `[]`. */
    entities?: FeedEntityMap | unknown[];
    [key: string]: unknown;
}

/** A page's media map (storyfeed/storyfeed#242), keyed by `media_ref`. */
export type FeedMediaMap = Record<string, { link: FeedEntity['link']; media: FeedMedia | null }>;

/** A page's entity map (storyfeed/storyfeed#249), keyed by `entity_ref`. */
export type FeedEntityMap = Record<string, FeedEntity>;
