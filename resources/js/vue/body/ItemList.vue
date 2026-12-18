<script setup lang="ts">
import { computed, inject } from 'vue'
import { FEED_LINK } from '../keys'
import { bodyLink, linkProps, ownLink } from '../../shared/link'
import type { ResolvedLink } from '../../shared/link'

/**
 * `Storyfeed/Body/ItemList` — several things, each a name and maybe a link.
 *
 * An item is a string or a link, stored as the union rather than flattened,
 * because text that leads nowhere and text that leads somewhere are different
 * facts. `ordered` says whether the sequence carries meaning; the numbering
 * is this renderer's answer to that fact, not an instruction from the payload.
 *
 * HOW MANY TO SHOW IS NOT IN THE PAYLOAD and never will be — a threshold
 * depends on the viewport, which a server cannot know. `totalItems` says how
 * many exist when more were not sent, and `more` is where those live.
 */
const props = defineProps<{
    payload: Record<string, any>
    entityUrl?: string | null
    entityLink?: ResolvedLink | null
}>()

const linkComponent = inject(FEED_LINK, 'a')

// A string leads nowhere; a link goes to its href, or to the entity's own.
const link = (value: any) => typeof value === 'string'
    ? { label: value, link: null }
    : { label: value.label, link: bodyLink(value, ownLink(props.entityLink, props.entityUrl)) }
const items = computed(() => (props.payload.items ?? []).filter(Boolean).map(link))
const more = computed(() => props.payload.more ? link(props.payload.more) : null)
const remaining = computed(() => {
    const total = props.payload.totalItems

    return typeof total === 'number' ? Math.max(total - items.value.length, 0) : 0
})
</script>

<template>
    <figure v-if="items.length" class="sf-list-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3 [--text-sm:0.875em] [--text-xs:0.75em]">
        <figcaption v-if="payload.title" class="sf-list__title mb-1 text-sm font-semibold text-foreground">{{ payload.title }}</figcaption>

        <div class="sf-list__prose prose max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none">
            <component :is="payload.ordered ? 'ol' : 'ul'" class="sf-list">
                <li v-for="(item, index) in items" :key="index" class="sf-list__item">
                    <component
                        :is="linkComponent"
                        v-if="item.link"
                        v-bind="linkProps(item.link, linkComponent)"
                        class="sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline"
                    >{{ item.label }}</component>
                    <template v-else>{{ item.label }}</template>
                </li>
            </component>
        </div>

        <figcaption v-if="remaining || more" class="sf-list__more mt-1 flex gap-2 text-xs text-muted-foreground">
            <span v-if="remaining">and {{ remaining }} more</span>
            <component
                :is="linkComponent"
                v-if="more?.link"
                v-bind="linkProps(more.link, linkComponent)"
                class="sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline"
            >{{ more.label }}</component>
            <span v-else-if="more">{{ more.label }}</span>
        </figcaption>
    </figure>
</template>
