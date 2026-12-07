<script setup lang="ts">
/**
 * Bluecone/RecordCard: an app body (core Component body) for a record's moment. A title line with an optional stage badge and the amount,
 * then short fact lines. Prototype for the Bluecone hero; it would live in Bluecone, registered under the name `Bluecone/RecordCard`.
 */
defineProps<{ title?: string; badge?: string; amount?: string; lines?: string[] }>();
</script>

<template>
    <div class="record">
        <div v-if="title || amount || badge" class="head">
            <span v-if="title" class="title">{{ title }}</span>
            <span v-if="badge" class="badge">{{ badge }}</span>
            <span v-if="amount" class="amount">{{ amount }}</span>
        </div>
        <p v-for="(line, index) in lines ?? []" :key="index" class="line" :class="{ ref: line.startsWith('For ') }">{{ line }}</p>
    </div>
</template>

<style scoped>
.record {
    display: flex; flex-direction: column; gap: 2px; max-width: 32rem; padding: 8px 12px; border-radius: 0.5rem;
    border: 1px solid var(--sf-well-border, color-mix(in oklab, var(--color-foreground) 8%, transparent));
    background: var(--sf-well, color-mix(in oklab, var(--color-card) 55%, transparent));
    font-size: 0.875em; line-height: 1.5; font-variant-numeric: tabular-nums;
}
:global(.dark) .record { background: var(--sf-well, color-mix(in oklab, var(--color-foreground) 3%, transparent)); }
.head { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 8px; }
.title { font-weight: 500; color: var(--color-foreground); }
.badge {
    align-self: center; padding: 0 8px; border-radius: 999px; font-size: 0.75rem; line-height: 1.25rem; font-weight: 500;
    color: var(--color-foreground); background: color-mix(in oklab, var(--color-foreground) 8%, transparent);
}
.amount { margin-left: auto; font-weight: 600; color: var(--color-foreground); }
.line { margin: 0; color: var(--muted-foreground); overflow-wrap: anywhere; }
</style>
