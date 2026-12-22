<script setup lang="ts">
import { computed, inject, nextTick, provide, ref, toRef, useId, watch } from 'vue';
import EntityAvatar from './EntityAvatar.vue';
import FeedHeadline from './FeedHeadline.vue';
import FeedIcon from './FeedIcon.vue';
import FeedItem from './FeedItem.vue';
import FeedActorStrip from './FeedActorStrip.vue';
import FeedMediaStrip from './FeedMediaStrip.vue';
import FeedMeta from './FeedMeta.vue';
import { actorStrip } from '../shared/actors';
import { strip as stripOf } from '../shared/strip';
import { leading, rail as parseRail, railFor } from '../shared/rail';
import type { Rail, RailName } from '../shared/rail';
import { FeedHeadRow, headingLevel as validLevel } from './slots';
import { FEED_HEADING_LEVEL } from './keys';
import type { GroupNode, FeedSingularRole } from '../shared/types';
import { useRelativeTime } from './useRelativeTime';
import { MORPH_CLASSES, morph } from '../shared/motion';

const props = withDefaults(
    defineProps<{
        item: GroupNode;
        isLast?: boolean;
        /** Which fact the rail answers first. Null keeps this kit's default. */
        rail?: Rail | RailName | null;
        /** Override the rail for expanded members independently of their group. */
        childRail?: Rail | RailName | null;
        interactive?: boolean;
        collapsed?: boolean | null;
        /** False drops MediaObject bodies from expanded members. */
        mediaObjects?: boolean;
    }>(),
    { isLast: false, rail: null, interactive: true, collapsed: null, mediaObjects: true },
);

/** See `FeedItem` for why an unasked-for rail is `actor-only` here. */
const resolved = computed<Rail>(() =>
    leading(parseRail(props.rail === null ? 'actor-only' : props.rail), (props.item as any).rail),
);

// A group's faces come from its sample, at most two, drawn as a diagonal pair:
// the first in front at the bottom-right with the glyph badge, the second
// behind. A face BADGE never stands for several actors (see `railFor()`).
const faces = computed(() => (props.item.sample.actors ?? []).slice(0, 2));

const slots = computed(() =>
    railFor(resolved.value, {
        actors: faces.value.length,
        glyph: Boolean(props.item.glyph),
    }),
);

// A group the package declined to name (no template, no headline) has nothing
// to summarize, so it opens on its members instead of hiding them behind a
// count. Reachable by design — the payload contract requires renderers to
// handle it, and it is not an error state.
const unnamed = computed(() => !props.item.headline_template && !props.item.headline);

// The members' container, which both toggles control (ui#27).
// Opt-in headings: this group's headline at the feed's level, its members one below.
const headingLevel = validLevel(inject(FEED_HEADING_LEVEL, null));
provide(FEED_HEADING_LEVEL, headingLevel ? Math.min(headingLevel + 1, 6) : null);
const membersId = `sf-members-${useId()}`;

// What the host and the payload ask for. The group opens on it, and follows
// each later change, so a host can open or close a mounted group.
const requested = computed(() => props.item.expanded || (props.collapsed === null ? (!props.interactive || unnamed.value) : !props.collapsed));

const expanded = ref(requested.value);

// Every toggle morphs: the strip's tiles fly into the member rows (ui#30).
const row = ref<HTMLElement | null>(null);

// What the latest request shows, ahead of a morph still pending: each morph
// applies it when it runs, so the last request wins.
let wanted = expanded.value;

function show(open: boolean) {
    wanted = open;
    morph(row.value, async () => {
        expanded.value = wanted;
        await nextTick();
    });
}

function toggle() {
    show(!wanted);
}

// A reader's toggle stands until the host asks again; a request for what
// already shows does nothing.
watch(requested, (open) => {
    if (open !== wanted) {show(open);}
});

const time = useRelativeTime(toRef(() => props.item.published_at));

// Only core's explicit slots pin a group role; distinct=1 is not a pin.
const singular = (role: FeedSingularRole) => props.item[role] ?? null;

const entities = computed(() => ({
    actor: singular('actor'),
    object: singular('object'),
    target: singular('target'),
    context: singular('context'),
    instrument: singular('instrument'),
    origin: singular('origin'),
    result: singular('result'),
    location: singular('location'),
    generator: singular('generator'),
}));

/**
 * The group's strip: one tile per member activity, the picture its row draws,
 * else its featured entity's name (see `strip()`). It previews the members, so
 * expanding hides it while they show below; the head row stays put (ui#47).
 */
const strip = computed(() => stripOf(props.item) ?? { tiles: [], overflow: 0 });

// Nothing to reveal when the strip already shows every member (ui#126).
const togglable = computed(
    () =>
        props.interactive &&
        props.item.children.length > 0 &&
        !(strip.value.tiles.length >= props.item.count && strip.value.overflow === 0),
);

/**
 * The group's actor strip: every actor's face, newest first, up to eight, then
 * "+N" (ui#48). Hidden when expanded, like the feature strip.
 */
const actors = computed(() => actorStrip(props.item) ?? { faces: [], overflow: 0 });

// `count` is the TRUE total and `children` is capped by the server, so the
// remainder has to be stated rather than implied by the list length.
const hiddenBeyondChildren = computed(
    () => props.item.count - props.item.children.length,
);
</script>

<template>
    <div ref="row" data-sf-row :class="MORPH_CLASSES" class="sf-row relative flex items-start gap-(--sf-gap-v) [--spacing:calc(var(--sf-font-size,1rem)/4)] [--text-xs:calc(var(--sf-font-size,1rem)*0.75)] [--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)] [--sf-gutter-v:var(--sf-gutter,--spacing(8))] [--sf-gap-v:var(--sf-gap,--spacing(3))] [--sf-disc-v:var(--sf-disc,--spacing(8))] [--sf-badge-v:var(--sf-badge,--spacing(3.5))] [--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6]">
        <!-- Several actors draw as a diagonal pair inside one disc's square (ui#25): the first in front at the bottom-right, where the verb badge sits, the second behind at the top-left. Below a 1.5rem (24px) disc only the front face shows. -->
        <div data-sf-rail class="sf-rail box-content flex w-(--sf-gutter-v) shrink-0 flex-col items-center self-stretch">
            <slot v-if="$slots.marker" name="marker" :node="item" :is-last="isLast" />
            <div v-else class="sf-rail__disc relative flex w-(--sf-disc-v) shrink-0 [&:has(>.sf-avatars)>.sf-badge]:[--sf-badge-v:calc(var(--sf-badge,--spacing(3.5))*11/14)] [&:has(>.sf-avatars)>.sf-badge]:[--sf-badge-anchor-v:--spacing(2.75)] [&:has(>.sf-avatars)>.sf-badge_svg]:size-[calc(var(--sf-badge-v)*8/11)]">
                <div v-if="slots.disc === 'actor' && faces.length > 1" class="sf-avatars @container/pair relative size-(--sf-disc-v) shrink-0">
                    <span v-for="(actor, index) in faces" :key="actor.id" :class="index === 0 ? 'sf-avatars__face absolute right-0 bottom-0 z-10 flex size-[calc(var(--sf-disc-v)*2/3)] @max-[1.5rem]/pair:size-full' : 'sf-avatars__face absolute top-0 left-0 flex size-[calc(var(--sf-disc-v)*2/3)] @max-[1.5rem]/pair:hidden'">
                        <EntityAvatar :entity="actor" size="pair" />
                    </span>
                </div>
                <EntityAvatar v-else-if="slots.disc === 'actor'" :entity="faces[0] ?? null" />
                <!--
                    One dividend of the flip: an activity-centric group is a
                    single glyph, so the stacking case simply does not arise.
                -->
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

                <FeedIcon
                    v-if="slots.badge === 'activity'"
                    :icon="item.glyph"
                    variant="badge"
                />
                <EntityAvatar
                    v-else-if="slots.badge === 'actor'"
                    :entity="faces[0] ?? null"
                    size="badge"
                />
            </div>
            <div
                v-if="!isLast || expanded"
                aria-hidden="true"
                data-sf-rail-line class="sf-rail__line mt-[var(--sf-rail-line-offset,--spacing(1))] w-[var(--sf-rail-line-width,1px)] flex-1 bg-[var(--sf-rail,var(--border))]"
            />
        </div>

        <div
            data-sf-body
            class="sf-body min-w-0 flex-1 pt-[var(--sf-body-pt,max(0px,calc((var(--sf-disc-v)-1lh)/2)))] [line-height:var(--sf-body-leading)] [color:var(--sf-body-color)]"
            :class="isLast && !expanded ? '' : 'sf-body--spaced pb-[var(--sf-row-gap,--spacing(5))]'"
        >
            <FeedHeadRow v-if="$slots.headline" :level="headingLevel"><slot name="headline" :node="item" /></FeedHeadRow>
            <FeedHeadRow v-else :level="headingLevel">
                <FeedHeadline
                    :template="item.headline_template"
                    :headline="item.headline"
                    :bindings="item.bindings"
                    :entities="entities"
                    :sample="item.sample"
                    :distinct="item.distinct"
                    :count="item.count"
                    :verb="item.verb"
                    aggregate
                />
            </FeedHeadRow>
            <FeedMeta
                :node="item"
                :templates="[item.headline_template]"
            >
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
                    {{ time.label.value }}
                </time>
            </FeedMeta>

            <!--
                A group is a node too, so it gets the same annotations slot an
                activity does — otherwise a documentation surface can annotate
                every kind of node except the interesting one.
            -->
            <FeedActorStrip
                v-if="actors.faces.length && !expanded"
                :faces="actors.faces"
                :overflow="actors.overflow"
                :toggle="togglable ? { expanded, controls: membersId, label: `Show all ${item.count}` } : null"
                @toggle="toggle"
            />

            <FeedMediaStrip
                v-if="strip.tiles.length && !expanded"
                :tiles="strip.tiles"
                :overflow="strip.overflow"
                :toggle="togglable ? { expanded, controls: membersId, label: `Show all ${item.count}` } : null"
                @toggle="toggle"
            />

            <slot name="body" :node="item" />

            <slot name="annotations" :node="item" />

            <button
                v-if="togglable"
                type="button"
                data-sf-toggle
                class="sf-toggle mt-1 inline-flex min-h-6 items-center cursor-pointer border-0 bg-transparent p-0 text-sm leading-[1.6] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring print:hidden"
                :aria-expanded="expanded"
                :aria-controls="membersId"
                @click="toggle"
            >
                {{ expanded ? 'Show less' : `Show all ${item.count}` }}
            </button>

            <div v-if="item.children.length" :id="membersId" data-sf-children class="sf-children mt-3" :class="{ 'hidden print:block': !expanded }">
                <FeedItem
                    v-for="(child, index) in item.children"
                    :key="child.id"
                    :item="child"
                    dense
                    :media-objects="mediaObjects"
                    :rail="childRail ?? rail"
                    :is-last="
                        index === item.children.length - 1 &&
                        hiddenBeyondChildren === 0
                    "
                >
                    <template #time="slotProps">
                        <slot name="time" v-bind="slotProps">{{
                            slotProps.label
                        }}</slot>
                    </template>
                    <template #body="slotProps">
                        <slot name="body" v-bind="slotProps" />
                    </template>
                    <template #annotations="slotProps">
                        <slot name="annotations" v-bind="slotProps" />
                    </template>
                    <template v-if="$slots.marker" #marker="slotProps"
                        ><slot name="marker" v-bind="slotProps"
                    /></template>
                    <template v-if="$slots.headline" #headline="slotProps"
                        ><slot name="headline" v-bind="slotProps"
                    /></template>
                </FeedItem>
                <p v-if="hiddenBeyondChildren > 0" class="sf-overflow pl-[calc(var(--sf-gutter-v)+var(--sf-gap-v))] text-sm leading-[1.6] text-muted-foreground">
                    …and {{ hiddenBeyondChildren }} more not shown
                </p>
            </div>
        </div>
    </div>
</template>
