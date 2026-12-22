<script setup lang="ts">
import { computed, inject, toRef } from 'vue';
import type { Ref } from 'vue';
import { imageOf } from './body';
import { formsIn, resolve } from './body';
import { FEED_BODIES, FEED_HEADING_LEVEL } from './keys';
import { bodyFrame, iconOf, isMediaObject } from '../shared/body';
import ImageBody from './body/Image.vue';
import EntityAvatar from './EntityAvatar.vue';
import FeedHeadline from './FeedHeadline.vue';
import FeedIcon from './FeedIcon.vue';
import FeedMediaStrip from './FeedMediaStrip.vue';
import FeedMeta from './FeedMeta.vue';
import FeedMedia from './FeedMedia.vue';
import { entityLink } from '../shared/link';
import { featuredOf } from '../shared/strip';
import { leading, rail as parseRail, railFor, withoutSecondary } from '../shared/rail';
import type { Rail, RailName } from '../shared/rail';
import { FeedHeadRow } from './slots';
import type { ActivityNode } from '../shared/types';
import { useRelativeTime } from './useRelativeTime';

const feedImageSize = inject<Ref<string | undefined>>('FEED_IMAGE_SIZE', computed(() => 'full'));

const props = withDefaults(
    defineProps<{
        item: ActivityNode;
        /** Compact rendering for group children: tighter spacing, no badge. */
        dense?: boolean;
        /** Hide the rail below this row (last visible row). */
        isLast?: boolean;
        /**
         * Which fact the rail answers first — `actor`, `activity`,
         * `activity-only`, `actor-only`. See `rail.ts` for the model.
         */
        rail?: Rail | RailName | null;
        /** False drops MediaObject bodies: no `.sf-media-object` markup at all. */
        mediaObjects?: boolean;
    }>(),
    { dense: false, isLast: false, rail: null, mediaObjects: true },
);

const bodies = inject(FEED_BODIES, {});
const headingLevel = inject(FEED_HEADING_LEVEL, null);

const time = useRelativeTime(toRef(() => props.item.published_at));

// Once redundant, a verb may have its own reading. This kit draws it in place
// of the headline; the ordinary one stays in the payload beside it.
const reading = computed(() =>
    props.item.redundant &&
    (props.item.missing_headline_template || props.item.missing_headline)
        ? {
              template: props.item.missing_headline_template ?? null,
              headline: props.item.missing_headline ?? null,
          }
        : {
              template: props.item.headline_template,
              headline: props.item.headline ?? null,
          },
);

/**
 * THE KIT'S DEFAULT IS WHAT IT ALREADY DREW. A row with no rail asked for shows
 * one face and no badge (`actor-only`); a group child shows the verb alone
 * (`activity-only`). Both are legal configurations, so naming them costs no
 * existing page a repaint. The Filament plugin's default is `actor` — a face
 * with the verb badged onto it — and a page that wants to show it says so.
 *
 * When a rail IS asked for, `dense` means exactly what it means in the plugin:
 * the same rail without its badge, not a fifth configuration.
 */
const resolved = computed<Rail>(() => {
    const lead = (props.item as any).rail;

    if (props.rail === null) {
        return leading(parseRail(props.dense ? 'activity-only' : 'actor-only'), lead);
    }

    const asked = leading(parseRail(props.rail), lead);

    return props.dense ? withoutSecondary(asked) : asked;
});

/**
 * A collapsed group shows a SAMPLE of its members' photographs. A tile stands
 * for an entity, so it keeps that entity's link, and the overflow counts the
 * entities not shown rather than the members.
 */
const strip = computed(() => {
    const sample = (props.item as any).sample?.objects ?? [];
    const tiles = sample
        .map((entity: any) => ({
            image: imageOf(entity),
            href: entityLink(entity)?.href ?? null,
        }))
        .filter((tile: any) => tile.image !== null);

    return { tiles, overflow: 0 };
});

/**
 * The forms this node carries: the activity's own, then its featured role's.
 *
 * A detail lands at an APP-CHOSEN key inside the app's own map, so finding one
 * means walking `data` rather than reading a fixed key. An unrecognised form
 * yields nothing and the activity renders as it always would, minus the block.
 *
 * ONE ROLE IS READ: the one the activity features (storyfeed/storyfeed#76),
 * the object by default and none when `featured` is null. Every entity may
 * carry a detail, whatever role it fills, but reading them all draws an actor's
 * detail again under every row that person acts in, so one cook and fifty rows
 * is the same card fifty times. The featured role is what a row is about, so
 * its detail is the one that belongs beneath the sentence.
 */
const featured = computed(() => featuredOf(props.item));

const found = computed(() => {
    const object = featured.value;

    const link = entityLink(object);
    const attributed = (found: any) => ({
        ...found,
        entityLabel: object?.label ?? null,
        entityUrl: link?.href ?? null,
        entityLink: link,
        entityMedia: object?.media ?? null,
    });

    return ([
        // The activity's own map, still walked: an app may put a form at a key
        // of its own and this kit will find it.
        ...formsIn(props.item.data, 4, bodies),
        // The featured entity's `body` — the slot — read directly, because that is the
        // whole point of it being a slot and not a key somebody chose.
        ...resolve(object?.body, bodies).map(attributed),
        ...formsIn(object?.data, 4, bodies).map(attributed),
    ] as any[]).filter((form) => props.mediaObjects || !isMediaObject(form.payload));
});

/**
 * A row shows a picture only when a body asks: an Image naming the icon slot
 * draws as the small thumbnail beside the other bodies, unless the app draws
 * Image bodies itself.
 */
const lead = computed(() => {
    const index = found.value.findIndex((form: any) => form.component === ImageBody && iconOf(form.payload, form.entityMedia, feedImageSize.value ?? 'full') !== null);

    return index === -1 ? null : { index, icon: iconOf(found.value[index].payload, (found.value[index] as any).entityMedia)! };
});
const icon = computed(() => lead.value?.icon ?? null);
const forms = computed(() => found.value.filter((_, index) => index !== lead.value?.index));

/** The body's own maximum height, if it sets one (see `bodyFrame()`). */
function frameAttributes(payload: Record<string, any>) {
    const frame = bodyFrame(payload);

    return {
        ...(frame.style ? { style: frame.style } : {}),
        ...(frame.capped ? { class: 'max-h-(--sf-body-max-h) overflow-y-auto', tabindex: 0 } : {}),
    };
}

const slots = computed(() =>
    railFor(resolved.value, {
        actors: props.item.actor ? 1 : 0,
        glyph: Boolean(props.item.glyph),
    }),
);
</script>

<template>
    <div data-sf-row class="sf-row relative flex items-start gap-(--sf-gap-v) [--spacing:calc(var(--sf-font-size,1rem)/4)] [--text-xs:calc(var(--sf-font-size,1rem)*0.75)] [--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)] [--sf-gutter-v:var(--sf-gutter,--spacing(8))] [--sf-gap-v:var(--sf-gap,--spacing(3))] [--sf-disc-v:var(--sf-disc,--spacing(8))] [--sf-badge-v:var(--sf-badge,--spacing(3.5))] [--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6]">
        <div data-sf-rail class="sf-rail flex w-(--sf-gutter-v) shrink-0 flex-col items-center self-stretch">
            <!--
                THE DISC. One of three things: the face, the verb, or the blank
                mark that says the row belongs to the history it sits in when
                neither arrived. Activities are never hidden by the read path,
                so a rail may be empty and may never be broken.
            -->
            <slot v-if="$slots.marker" name="marker" :node="item" :is-last="isLast" />
            <div v-else class="sf-rail__disc relative flex shrink-0">
                <EntityAvatar
                    v-if="slots.disc === 'actor'"
                    :entity="item.actor"
                />
                <FeedIcon
                    v-else-if="slots.disc === 'activity'"
                    :icon="item.glyph"
                    :intent="item.glyph_intent"
                />
                <span
                    v-else
                    class="sf-icon flex size-[var(--sf-disc,--spacing(8))] shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground [&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)] sf-icon--blank border-dashed"
                    aria-hidden="true"
                />

                <!--
                    THE BADGE, on the disc's lower corner. It is why this rail
                    can answer "who" and "what" in the same 2rem instead of
                    choosing one.
                -->
                <FeedIcon
                    v-if="slots.badge === 'activity'"
                    :icon="item.glyph"
                    variant="badge"
                />
                <EntityAvatar
                    v-else-if="slots.badge === 'actor'"
                    :entity="item.actor"
                    size="badge"
                />
            </div>
            <div v-if="!isLast" aria-hidden="true" data-sf-rail-line class="sf-rail__line mt-[var(--sf-rail-line-offset,--spacing(1))] w-[var(--sf-rail-line-width,1px)] flex-1 bg-[var(--sf-rail,var(--border))]" />
        </div>

        <div
            data-sf-body
            class="sf-body min-w-0 flex-1 pt-[var(--sf-body-pt,max(0px,calc((var(--sf-disc-v)-1lh)/2)))] [line-height:var(--sf-body-leading)] [color:var(--sf-body-color)]"
            :class="[
                isLast ? '' : 'sf-body--spaced pb-[var(--sf-row-gap,--spacing(5))]',
                dense ? 'sf-body--dense' : '',
            ]"
        >
            <FeedHeadRow v-if="$slots.headline" :level="headingLevel"><slot name="headline" :node="item" /></FeedHeadRow>
            <FeedHeadRow v-else :level="headingLevel">
                <FeedHeadline
                    :template="reading.template"
                    :headline="reading.headline"
                    :bindings="item.bindings"
                    :entities="{
                        actor: item.actor,
                        object: item.object,
                        target: item.target,
                        context: item.context,
                        instrument: item.instrument,
                        origin: item.origin,
                        result: item.result,
                        location: item.location,
                        generator: item.generator,
                    }"
                    :verb="item.verb"
                />
            </FeedHeadRow>
            <FeedMeta :node="item" :templates="[reading.template]">
                <template v-if="$slots.time">
                    <slot name="time" :node="item" :label="time.label.value" />
                </template>
                <!-- A dateless entry draws no time. -->
                <time
                    v-else-if="item.published_at !== null"
                    :datetime="item.published_at"
                    :title="time.full.value"
                    class="sf-time text-sm text-muted-foreground"
                >
                    <!--
                        Slot so an app can make the timestamp a permalink to
                        the activity's Activity Streams 2.0 document, without
                        this component knowing your routes.
                    -->
                    {{ time.label.value }}
                </time>
            </FeedMeta>

            <!--
                Body slot: render a preview under the headline — a comment's
                text, a document thumbnail. Left empty by default because what
                belongs here is entirely app-specific.
            -->
            <div :class="icon ? 'sf-object-media mt-2 flex items-start gap-3' : 'contents'">
                <FeedMedia
                    v-if="icon"
                    :image="icon"
                    :href="entityLink(featured)?.href ?? null"
                    :link-attributes="entityLink(featured)?.attributes"
                    :label="featured?.label"
                    class="mt-0! size-10! shrink-0 rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!"
                />
                <div :class="icon ? 'min-w-0 flex-1' : 'contents'">
                    <slot name="body" :node="item" />

                    <FeedMediaStrip
                        v-if="strip.tiles.length"
                        :tiles="strip.tiles"
                        :overflow="strip.overflow"
                    />

                    <!--
                        Recognised detail forms, drawn from the app's own `data`. One
                        block per detail, in the order the walk found them.
                    -->
                    <div
                        v-for="(found, index) in forms"
                        :key="index"
                        class="sf-body-form mt-2 max-w-176 empty:hidden"
                        v-bind="frameAttributes(found.payload)"
                    >
                        <component
                            :is="found.component"
                            :payload="found.payload"
                            :entity-label="(found as any).entityLabel"
                            :entity-url="(found as any).entityUrl"
                            :entity-media="(found as any).entityMedia"
                            :entity-link="(found as any).entityLink"
                        />
                    </div>

                </div>
            </div>
            <!--
                Annotations slot: for documentation and debugging surfaces that
                need to explain a node rather than render it — a slot mapping, a
                payload dump, a curation trace. Separate from `body` on purpose,
                so annotating a feed never costs you the app's own previews.
            -->
            <slot name="annotations" :node="item" />
        </div>
    </div>
</template>
