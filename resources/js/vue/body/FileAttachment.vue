<script setup lang="ts">
import { computed, inject } from 'vue'
import { FEED_FILE_APPEARANCE, FEED_FILE_LABELLER } from '../keys'
import { fileLabel } from '../../shared/fileLabels'

/**
 * `Storyfeed/Body/FileAttachment` — what an artefact is and how big, never its URL.
 *
 * The supplied filename is always visible. Core currently carries no kind
 * label; the kind is presentation owned by the MIME map or the host labeller.
 */
const props = defineProps<{ payload: Record<string, any>; entityLabel?: string | null; appearance?: 'text' | 'chip' }>()

const labeller = inject(FEED_FILE_LABELLER, null)
const defaultAppearance = inject(FEED_FILE_APPEARANCE, 'text')
const chip = computed(() => (props.appearance ?? defaultAppearance) === 'chip')
const kind = computed(() => fileLabel({ name: props.payload.name ?? null, mediaType: props.payload.mediaType ?? null }, labeller))

const human = (bytes: unknown) => {
    if (typeof bytes !== 'number') {return null}

    const units = ['bytes', 'KB', 'MB', 'GB']
    let value = bytes
    let unit = 0

    while (value >= 1000 && unit < units.length - 1) { value /= 1000; unit++ }

    return `${unit === 0 ? value : value.toFixed(value < 10 ? 1 : 0)} ${units[unit]}`
}

const description = computed(() => [kind.value, human(props.payload.size)].filter(Boolean).join(' · '))
</script>

<template>
    <!-- The name at body size; its kind and size one step smaller (ui#23). -->
    <p v-if="chip && (payload.name || description)" class="sf-file mx-0 -mt-0.5 mb-0 inline-flex max-w-full items-center gap-2 rounded-md border border-border bg-muted/40 px-2.5 py-1.5 text-xs text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]"><svg class="size-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 22a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h8a2.4 2.4 0 0 1 1.704.706l3.588 3.588A2.4 2.4 0 0 1 20 8v12a2 2 0 0 1-2 2zM14 2v5a1 1 0 0 0 1 1h5M10 9H8M16 13H8M16 17H8" /></svg>{{ payload.name ?? '' }}<span v-if="description" class="sf-file__meta">{{ payload.name ? ' ' : '' }}{{ description }}</span></p>
    <p v-else-if="payload.name || description" class="sf-file m-0 text-sm text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]">{{ payload.name ?? '' }}<span v-if="description" class="sf-file__meta text-[calc(0.75em/0.875)] leading-(--text-xs--line-height)">{{ payload.name ? ' ' : '' }}{{ description }}</span></p>
</template>
