<script setup lang="ts">
import { computed, inject } from 'vue'
import { FEED_LINK, FEED_MEDIA_OBJECT_PLACEMENT } from '../keys'
import FeedMedia from '../FeedMedia.vue'
import { mediaObjectPicture, pictureShape } from '../../shared/picture'
import { bodyLink, linkProps, ownLink } from '../../shared/link'
import type { ResolvedLink } from '../../shared/link'

/**
 * `Storyfeed/Body/MediaObject` — the shape of a post: a title line, some
 * prose, one picture, the files it names, and a line of small print.
 *
 * `image` is usually a slot NAME — icon, preview or image — and the picture is
 * the entity's media for that slot, minted at read time. A row recorded under
 * an old thumbnail conversion draws the current one, and a slot the resolver
 * left empty draws no picture and no placeholder. It may instead be an image
 * the body stores itself, `{src, alt, width, height}`, drawn as given.
 *
 * A supplied subject is always shown. A link without an href uses the owning
 * entity's current URL; a plain string remains unlinked.
 */
const props = defineProps<{
    payload: Record<string, any>
    entityLabel?: string | null
    entityUrl?: string | null
    entityLink?: ResolvedLink | null
    entityMedia?: Record<string, any> | null
    imagePlacement?: 'beside' | 'below' | 'figure'
}>()

const linkComponent = inject(FEED_LINK, 'a')
const defaultPlacement = inject(FEED_MEDIA_OBJECT_PLACEMENT, 'beside')
const placement = computed(() => props.imagePlacement ?? defaultPlacement)
/**
 * A figure drops the card: subject, full-width picture, unclamped content,
 * footnote, files. The picture keeps the below position in the markup and
 * `order` draws the text after it.
 */
const figure = computed(() => placement.value === 'figure')

const subject = computed(() => {
    const value = props.payload.subject
    const label = typeof value === 'string' ? value : value?.label

    return label ? { label, link: typeof value === 'string' ? null : bodyLink(value, ownLink(props.entityLink, props.entityUrl)) } : null
})

const files = computed(() => {
    const listed = 'files' in props.payload ? props.payload.files
        : (props.payload.$v ?? 1) < 2 ? props.payload.attachments : []

    return Array.isArray(listed) ? listed : []
})

const picture = computed(() => mediaObjectPicture(props.payload.image, props.entityMedia))

/** Beside the text, a picture keeps its own shape (see `shared/picture.ts`). */
const shape = computed(() => pictureShape(props.payload.image, picture.value))
const frames = {
    icon: { wrapper: 'sf-media-object__image w-16 flex-none', media: 'mt-0! size-16! rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!' },
    ratio: { wrapper: 'sf-media-object__image h-16 w-[calc(--spacing(16)*var(--sf-picture-ratio))] flex-none', media: 'mt-0! size-full! max-w-none! aspect-auto! rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!' },
    free: { wrapper: 'sf-media-object__image w-24 flex-none', media: 'mt-0! w-full! max-w-none! rounded-md! [&_img]:h-auto! [&_img]:max-h-32 [&_img]:object-contain!' },
} as const
const frame = computed(() => frames[shape.value.shape])

const footnote = computed(() => {
    const value = props.payload.footnote

    return typeof value === 'string' ? { label: value, link: null }
        : value ? { label: value.label, link: bodyLink(value, ownLink(props.entityLink, props.entityUrl)) } : null
})
</script>

<template>
    <p v-if="!subject && !payload.content && !picture && !files.length && footnote" class="sf-media-object__footnote mt-0.5 mb-0 text-xs leading-[1.6] text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]">
        <component :is="linkComponent" v-if="footnote.link" v-bind="linkProps(footnote.link, linkComponent)" class="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-ring">{{ footnote.label }}</component>
        <template v-else>{{ footnote.label }}</template>
    </p>
    <div v-else-if="subject || payload.content || picture || files.length" :class="figure ? 'sf-media-object mt-0 flex min-w-0 max-w-md flex-wrap items-start gap-3 [--text-sm:0.875em] [--text-xs:0.75em]' : 'sf-media-object mt-1.5 flex min-w-0 max-w-128 flex-wrap items-start gap-3 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] p-3 [--text-sm:0.875em] [--text-xs:0.75em]'">
        <div v-if="picture && placement === 'beside'" :class="frame.wrapper" :style="shape.shape === 'ratio' ? { '--sf-picture-ratio': shape.ratio } : undefined">
            <FeedMedia :image="picture" :class="frame.media" />
        </div>
        <div :class="figure ? 'sf-media-object__body flex min-w-0 flex-[1_1_--spacing(48)] flex-col gap-0 [overflow-wrap:anywhere]' : 'sf-media-object__body flex min-w-0 flex-[1_1_--spacing(48)] flex-col gap-1 [overflow-wrap:anywhere]'">
            <p v-if="subject" :class="figure ? 'sf-media-object__subject mt-0 mb-1 text-sm font-semibold text-foreground' : 'sf-media-object__subject m-0 text-sm font-semibold text-foreground'">
                <component :is="linkComponent" v-if="subject.link" v-bind="linkProps(subject.link, linkComponent)" data-sf-media-object-link class="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))]">{{ subject.label }}</component>
                <template v-else>{{ subject.label }}</template>
            </p>

            <p v-if="payload.content" :class="figure ? 'sf-prose order-2 mt-1.5 mb-0 text-sm leading-[1.6] whitespace-pre-wrap sf-media-object__content text-muted-foreground' : 'sf-prose m-0 text-sm leading-[1.6] whitespace-pre-wrap sf-media-object__content line-clamp-3 text-muted-foreground'">{{ payload.content }}</p>

            <FeedMedia v-if="picture && (placement === 'below' || figure)" :image="picture" :class="figure ? 'mt-0! max-h-72 w-full! max-w-none! rounded-md! border border-border' : undefined" />

            <ul v-if="files.length" :class="figure ? 'sf-media-object__attachments order-4 mt-1.5 mb-0 flex list-none flex-col gap-[max(--spacing(0.5),calc(25px-1lh))] p-0 text-sm' : 'sf-media-object__attachments mt-0.5 mb-0 flex list-none flex-col gap-[max(--spacing(0.5),calc(25px-1lh))] p-0 text-sm'">
            <li v-for="(file, i) in files ?? []" :key="i" class="sf-file m-0 text-muted-foreground">
                <component :is="linkComponent" :href="file.href" class="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))]">{{ file.name ?? file.href }}</component>
                <span v-if="file.mediaType"> · {{ file.mediaType }}</span>
            </li>
            </ul>

            <p v-if="footnote" :class="figure ? 'sf-media-object__footnote order-3 mt-1 mb-0 text-xs leading-[1.6] text-muted-foreground' : 'sf-media-object__footnote mt-0.5 mb-0 text-xs leading-[1.6] text-muted-foreground'">
                <component :is="linkComponent" v-if="footnote.link" v-bind="linkProps(footnote.link, linkComponent)" class="relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))]">{{ footnote.label }}</component>
                <template v-else>{{ footnote.label }}</template>
            </p>
        </div>
    </div>
</template>
