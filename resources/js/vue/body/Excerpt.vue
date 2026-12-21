<script setup lang="ts">
import { isTruncated } from '../../shared/body'
import MiddleTruncate from '../MiddleTruncate.vue'

/** `Storyfeed/Body/Excerpt` — a passage, and where it came from. */
defineProps<{ payload: Record<string, any> }>()
</script>

<template>
    <figure v-if="payload.text" class="sf-excerpt-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none px-4 py-3 dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] [--text-sm:0.875em] [--text-xs:0.75em]">
        <blockquote class="sf-excerpt m-0 text-sm whitespace-pre-wrap text-muted-foreground italic">
            {{ payload.text }}<span v-if="isTruncated(payload)" aria-hidden="true">…</span>
        </blockquote>
        <figcaption v-if="payload.from" class="sf-excerpt__from mt-1.5 text-xs text-muted-foreground"><MiddleTruncate :value="payload.from" :min-tail="10" /></figcaption>
    </figure>
</template>
