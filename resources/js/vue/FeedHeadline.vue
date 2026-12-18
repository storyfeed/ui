<script setup lang="ts">
import { computed, inject, onMounted, onUpdated, ref } from 'vue';
import EntityLink from './EntityLink.vue';
import type { FeedEntities, FeedEntity, FeedPhrase, FeedRole, FeedSingularRole } from '../shared/types';
import { FEED_HEADLINE_TEXT, FEED_VIEWER } from './keys';
import { isViewer, you, VIEWER_CLASSES } from '../shared/viewer';
import { fadeChanged } from '../shared/motion';

// The page's reader, named "You" wherever a headline names them (ui#75).
const viewer = inject(FEED_VIEWER, null);
const headlineText = inject(FEED_HEADLINE_TEXT, null);
const HeadlineText = (props: { text: string }) => headlineText ? headlineText(props.text) : props.text;

const props = defineProps<{
    template: string | null;
    /** Pre-rendered fallback for closure-based grammar; template wins when present. */
    headline?: string | null;
    /** Singular slots — only ever filled for roles the axis pins. */
    entities: FeedEntities;
    /** Aggregate context (group nodes): sample lists and their true totals. */
    sample?: Partial<Record<FeedRole, FeedEntity[]>>;
    distinct?: Partial<Record<FeedRole, number>>;
    count?: number;
    /** Last-resort fallback when no grammar was authored at all. */
    verb: string | null;
    /**
     * Group nodes must never fall back to singular prose: a null headline
     * means the package refused to name roles the axis does not pin, so
     * naming one actor here would re-introduce the lie server-side.
     */
    aggregate?: boolean;
    /** Literal values for named tokens; rendered as plain text, never as markup. */
    bindings?: Record<string, string> | null;
    /** A day summary's per-verb phrases, read after its actors when it has no grammar of its own. */
    phrases?: FeedPhrase[] | null;
    phrasesTruncated?: boolean;
}>();

/** What list and count tokens read: the node's own aggregate, or one summary phrase's. */
type Source = Pick<FeedPhrase, 'sample' | 'distinct'> & { count?: number };

type Part =
    | { type: 'text'; text: string }
    | { type: 'entity'; role: FeedSingularRole }
    | { type: 'list'; role: FeedRole; source: Source }
    | { type: 'count'; source: Source }
    | { type: 'more'; count: number }
    | { type: 'others' }
    | { type: 'binding'; text: string };

const PLURALS: Record<string, FeedRole> = {
    ':actors': 'actors',
    ':objects': 'objects',
    ':targets': 'targets',
    ':contexts': 'contexts',
    ':instruments': 'instruments',
    ':origins': 'origins',
    ':results': 'results',
    ':locations': 'locations',
    ':generators': 'generators',
};

// One generic pass over /:(\w+)/ — new tokens in the payload never require
// a renderer change: known tokens resolve, unknown tokens render literally.
const parts = computed<Part[]>(() => {
    const own: Source = { sample: props.sample ?? {}, distinct: props.distinct ?? {}, count: props.count };

    if (props.template) {
        return parse(props.template, own);
    }

    const phrases = props.headline ? [] : (props.phrases ?? []);
    if (phrases.length === 0) {
        return [];
    }

    // A day summary reads as its actors, then each verb's phrase in order:
    // "Jasper shipped Manifest and pitched Manifest to Laracon US 2026".
    // Truncated phrases end "and N more", counting the activities left over.
    const more = props.phrasesTruncated ? Math.max(0, (props.count ?? 0) - phrases.reduce((sum, phrase) => sum + phrase.count, 0)) : 0;

    return [
        { type: 'list', role: 'actors', source: own },
        ...phrases.flatMap((phrase, index): Part[] => [
            { type: 'binding', text: index === 0 ? ' ' : index === phrases.length - 1 && more === 0 ? ' and ' : ', ' },
            ...(phrase.headline_template
                ? parse(phrase.headline_template, phrase)
                : [{ type: 'text', text: phrase.headline ?? phrase.verb } as Part]),
        ]),
        ...(more > 0 ? [{ type: 'more', count: more } as Part] : []),
    ];
});

function parse(template: string, source: Source): Part[] {
    return template
        .split(/(:[a-z_]+)/g)
        .filter((segment) => segment.length > 0)
        .map((segment): Part => {
            if (segment in PLURALS) {
                return { type: 'list', role: PLURALS[segment]!, source };
            }

            switch (segment) {
                case ':actor':
                case ':object':
                case ':target':
                case ':context':
                case ':instrument':
                case ':origin':
                case ':result':
                case ':location':
                case ':generator':
                    return {
                        type: 'entity',
                        role: segment.slice(1) as FeedSingularRole,
                    };
                case ':count':
                    return { type: 'count', source };
                case ':others':
                    return { type: 'others' };

                default: {
                    // A bound token is a literal value, never authored text:
                    // it skips the text hook and is never re-split (core v0.24).
                    const bound = boundText(segment);

                    return bound === null
                        ? { type: 'text', text: segment }
                        : { type: 'binding', text: bound };
                }
            }
        });
}

function boundText(segment: string): string | null {
    const name = segment.slice(1);
    const bindings = props.bindings ?? {};

    return Object.hasOwn(bindings, name) ? String(bindings[name]) : null;
}

function shown(role: FeedRole, source: Source = props): FeedEntity[] {
    return source.sample?.[role] ?? [];
}

/**
 * The collapsed remainder for a role: what the server counted, minus what it
 * gave us names for. A pinned role is a list of one with nothing left over.
 *
 * Note this is `distinct - shown`, never `- 1`: the sample list may hold
 * several names, and subtracting one would overcount every time it does.
 */
function overflow(role: FeedRole, source: Source = props): number {
    return Math.max(0, (source.distinct?.[role] ?? 0) - shown(role, source).length);
}

const actorOverflow = computed(() => overflow('actors'));

// A number that changes in place fades in on its own (ui#30).
const root = ref<HTMLElement | null>(null);
onMounted(() => fadeChanged(root.value));
onUpdated(() => fadeChanged(root.value));
</script>

<template>
    <span ref="root" data-sf-headline class="sf-headline leading-[1.6] text-pretty text-muted-foreground [overflow-wrap:anywhere]">
        <template v-if="parts.length > 0">
            <template v-for="(part, index) in parts" :key="index">
                <template v-if="part.type === 'text'"><HeadlineText v-if="headlineText" :text="part.text" /><template v-else>{{ part.text }}</template></template>

                <template v-else-if="part.type === 'binding'">{{ part.text }}</template>

                <span v-else-if="part.type === 'entity' && isViewer(viewer, entities[part.role])" data-sf-subject :class="VIEWER_CLASSES">{{ you(index === 0) }}</span>

                <EntityLink
                    v-else-if="part.type === 'entity'"
                    :entity="entities[part.role] ?? null"
                    :fallback="part.role === 'actor' ? 'Someone' : undefined"
                    subject
                />

                <!--
                    Plural roles read the sample list and append the true
                    remainder, so the collapsed dimension is named rather than
                    counted: "Onboarding Portal, Analytics Dashboard and 2 more".
                -->
                <template v-else-if="part.type === 'list'">
                    <template
                        v-for="(entity, entityIndex) in shown(part.role, part.source)"
                        :key="entity.id"
                    >
                        <span v-if="isViewer(viewer, entity)" data-sf-subject :class="VIEWER_CLASSES">{{ you(index === 0 && entityIndex === 0) }}</span><EntityLink v-else :entity="entity" subject /><template
                            v-if="
                                overflow(part.role, part.source) === 0 &&
                                entityIndex === shown(part.role, part.source).length - 2
                            "
                        >
                            and </template
                        ><template
                            v-else-if="entityIndex < shown(part.role, part.source).length - 1"
                            >,
                        </template>
                    </template>
                    <template v-if="overflow(part.role, part.source) > 0">
                        and <span data-sf-part="more">{{ overflow(part.role, part.source) }}</span> more</template
                    >
                </template>

                <span v-else-if="part.type === 'count'" data-sf-part="count">{{
                    part.source.count ?? 0
                }}</span>

                <template v-else-if="part.type === 'more'"> and <span data-sf-part="more">{{ part.count }}</span> more</template>

                <template v-else-if="part.type === 'others'"
                    ><span data-sf-part="others">{{ actorOverflow }}</span> others</template
                >
            </template>
        </template>

        <template v-else-if="headline"><HeadlineText v-if="headlineText" :text="headline" /><template v-else>{{ headline }}</template></template>

        <!--
            No grammar authored. Groups get the count only — the avatar stack
            names who, the children carry what. Activities keep singular prose,
            where every role is genuinely the one activity's own.
        -->
        <template v-else-if="aggregate"> <span data-sf-part="count">{{ count ?? 0 }}</span> activities </template>

        <template v-else>
            <span v-if="isViewer(viewer, entities.actor)" data-sf-subject :class="VIEWER_CLASSES">{{ you(true) }}</span>
            <EntityLink v-else :entity="entities.actor ?? null" fallback="Someone" subject />
            <template v-if="verb">{{ ' ' + verb }}</template>
            <template v-if="entities.object">
                {{ ' ' }}<EntityLink :entity="entities.object" subject />
            </template>
        </template>
    </span>
</template>
