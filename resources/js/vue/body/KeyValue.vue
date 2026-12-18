<script setup lang="ts">
import { computed } from 'vue'

/** `Storyfeed/Body/KeyValue` — labelled rows under an optional title. A row
 * with no value is dropped unless the form supplied a word for its absence.
 * The title names what the rows describe, so the card reads on its own even
 * where the headline already says it. */
const props = defineProps<{ payload: Record<string, any> }>()

const rows = computed(() =>
    (props.payload.items ?? []).map((row: any) => ({
        ...row,
        placeholder: 'placeholder' in row ? row.placeholder
            : (props.payload.$v ?? 1) < 2 && 'missing' in row ? row.missing
                : 'defaultPlaceholder' in props.payload ? props.payload.defaultPlaceholder
                    : (props.payload.$v ?? 1) < 2 ? props.payload.missing : null,
    })).filter(
        (row: any) => !(row.value === null || row.value === '') || row.placeholder != null,
    ),
)

const disclosure = computed(() => typeof props.payload.disclosure === 'string' && props.payload.disclosure.trim() !== '' ? props.payload.disclosure : null)

const text = (value: unknown) => (typeof value === 'boolean' ? (value ? 'Yes' : 'No') : String(value))
</script>

<template>
    <!-- $meta.layout 'inline' draws the values as one chip, labels sr-only. The record (first value) reads in the foreground; $meta.strong names the key to emphasise (default: the first). -->
    <!-- Each fact stays whole (nowrap) and the facts flex-wrap. The dot belongs to the fact after it and sits in the gap; the list is shifted left by one gap inside a clipping well, so a dot that would start a line is clipped and none can end one. -->
    <div v-if="payload.$meta?.layout === 'inline' && rows.length" class="sf-facts sf-facts--inline block w-full max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-3 py-1.5 text-sm leading-[1.5] tabular-nums [--text-sm:0.875em] [--text-xs:0.75em]">
        <div class="overflow-hidden"><ul class="m-0 -ml-4 flex list-none flex-wrap items-baseline gap-y-0.5 p-0">
            <li v-for="(row, index) in rows" :key="row.key" :data-sf-key="row.key" class="relative max-w-full pl-4 before:absolute before:left-1.5 before:text-muted-foreground/60 before:content-['·']" :class="[(payload.$meta?.clamp ?? []).includes(row.key) ? 'min-w-0 shrink truncate' : 'flex-none whitespace-nowrap', row.key === (payload.$meta?.strong ?? rows[0].key) ? 'font-semibold text-foreground' : Number(index) === 0 ? 'font-medium text-foreground' : 'text-muted-foreground']"><span v-if="!String(row.value).startsWith(row.key + ' ')" class="sr-only">{{ row.key }}: </span>{{ row.value === null || row.value === '' ? row.placeholder : text(row.value) }}</li>
        </ul></div>
    </div>
    <component v-else-if="rows.length" :is="disclosure ? 'details' : 'figure'" class="sf-facts @container/facts m-0 flex max-w-128 flex-col rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-3 py-1.5 text-sm leading-[1.5] [--text-sm:0.875em] [--text-xs:0.75em]">
        <summary v-if="disclosure" class="cursor-pointer rounded-sm py-1 font-medium text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring">{{ disclosure }}</summary>
        <component :is="disclosure ? 'p' : 'figcaption'" v-if="payload.title" class="sf-facts__title border-b border-border pt-0.75 pb-1.25 font-semibold text-foreground">{{ payload.title }}</component>
        <dl class="sf-facts__rows m-0 grid grid-cols-[fit-content(40%)_minmax(0,1fr)] @max-[28rem]/facts:grid-cols-1">
            <div v-for="row in rows" :key="row.key" class="sf-facts__row col-span-full grid grid-cols-subgrid items-baseline gap-x-4 gap-y-1 border-b border-border py-0.75 last:border-b-0">
                <dt class="sf-facts__label [overflow-wrap:anywhere] text-muted-foreground">{{ row.key }}</dt>
                <dd
                    class="sf-facts__value m-0 min-w-0 text-left text-foreground tabular-nums [overflow-wrap:anywhere]"
                    :class="{ 'sf-facts__value--verbatim leading-(--text-sm--line-height) font-mono': row.verbatim, 'truncate': row.verbatim && !disclosure }"
                    :title="row.verbatim && typeof row.value === 'string' ? row.value : undefined"
                >
                    <span v-if="row.value === null || row.value === ''" class="sf-facts__value--absent block max-w-full text-muted-foreground italic">{{ row.placeholder }}</span>
                    <template v-else-if="row.verbatim">{{ text(row.value) }}</template>
                    <span v-else class="block max-w-full">{{ text(row.value) }}</span>
                </dd>
            </div>
        </dl>
    </component>
</template>
