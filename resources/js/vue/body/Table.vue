<script setup lang="ts">
import { computed, inject } from 'vue'
import { FEED_LINK } from '../keys'
import { readTable } from '../../shared/table'
import { bodyLink, linkProps, ownLink } from '../../shared/link'
import type { ResolvedLink } from '../../shared/link'

/**
 * `Storyfeed/Body/Table` — a standard table inside Typography's `prose`,
 * footer rows in a `<tfoot>`. Cells are plain text that keeps its line
 * breaks, a number, a link, or nothing (drawn as a dash).
 */
const props = defineProps<{ payload: Record<string, any>; entityUrl?: string | null; entityLink?: ResolvedLink | null }>()

const linkComponent = inject(FEED_LINK, 'a')
const table = computed(() => readTable(props.payload))
const sections = computed(() => table.value ? ([['tbody', table.value.rows], ['tfoot', table.value.footer]] as const).filter(([, rows]) => rows.length) : [])
// A link cell goes to its href, or to the entity's own.
const link = (cell: any) => bodyLink(cell, ownLink(props.entityLink, props.entityUrl))
</script>

<template>
    <figure v-if="table" class="sf-table-block m-0 min-w-0 max-w-144 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] px-4 py-3 [--text-sm:0.875em] [--text-xs:0.75em]">
        <figcaption v-if="table.title" class="sf-table__title mb-1 text-sm font-semibold text-foreground">{{ table.title }}</figcaption>
        <div class="sf-table__prose overflow-x-auto prose [&_th]:font-medium [&_th]:text-muted-foreground [&_td]:text-foreground max-w-none text-[length:var(--text-sm)] [overflow-wrap:anywhere] [--tw-prose-body:var(--muted-foreground)] [--tw-prose-headings:var(--foreground)] [--tw-prose-lead:var(--muted-foreground)] [--tw-prose-links:var(--primary)] [--tw-prose-bold:var(--foreground)] [--tw-prose-counters:var(--muted-foreground)] [--tw-prose-bullets:var(--muted-foreground)] [--tw-prose-hr:var(--border)] [--tw-prose-quotes:var(--foreground)] [--tw-prose-quote-borders:var(--border)] [--tw-prose-captions:var(--muted-foreground)] [--tw-prose-kbd:var(--foreground)] [--tw-prose-code:var(--foreground)] [--tw-prose-pre-code:var(--foreground)] [--tw-prose-pre-bg:var(--muted)] [--tw-prose-th-borders:var(--border)] [--tw-prose-td-borders:var(--border)] [&_table]:text-[length:1em] prose-headings:mt-[1.25em] prose-headings:mb-[0.5em] prose-headings:text-[length:1em] prose-headings:leading-[1.5] prose-h1:font-semibold prose-h2:font-semibold prose-h3:font-medium prose-h4:font-medium [&_h5]:font-medium [&_h6]:font-medium [&_:not(pre)>code]:rounded [&_:not(pre)>code]:bg-muted [&_:not(pre)>code]:px-[0.3em] [&_:not(pre)>code]:py-[0.1em] [&_:not(pre)>code]:font-normal [&_:not(pre)>code]:before:content-none [&_:not(pre)>code]:after:content-none [&_table]:my-0 [&_table]:w-full [&_:is(th,td)]:whitespace-pre-line [&_tfoot_td]:font-semibold [&_tfoot_td]:text-foreground" tabindex="0">
            <table class="sf-table">
                <thead v-if="table.headers.length"><tr><th v-for="(header, i) in table.headers" :key="i">{{ header }}</th></tr></thead>
                <component :is="section" v-for="[section, rows] in sections" :key="section">
                    <tr v-for="(row, r) in rows" :key="r">
                        <td v-for="(cell, c) in row" :key="c"><component
                            :is="linkComponent"
                            v-if="cell !== null && typeof cell === 'object' && link(cell)"
                            v-bind="linkProps(link(cell)!, linkComponent)"
                            class="sf-entity relative inline-block py-[max(0px,calc(12px-0.5lh))] -my-[max(0px,calc(12px-0.5lh))] font-medium text-foreground no-underline underline-offset-2 hover:underline"
                        >{{ cell.label }}</component><template v-else-if="cell !== null && typeof cell === 'object'">{{ cell.label }}</template><span v-else-if="cell === null" class="sf-table__empty text-muted-foreground">—</span><template v-else>{{ cell }}</template></td>
                    </tr>
                </component>
            </table>
        </div>
    </figure>
</template>
