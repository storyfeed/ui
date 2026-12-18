<script setup lang="ts">
import { provide, h, reactive, ref } from 'vue';
import MediaObject from '../../resources/js/vue/body/MediaObject.vue';
import FeedStream from '../../resources/js/vue/FeedStream.vue';
import ReferenceFeed from 'reference-feed';
import { FEED_NOW, FEED_COMPONENTS } from '../../resources/js/vue/keys';
import { FEED_NOW as REFERENCE_NOW } from 'reference-keys';
import payload from './sample-payload.json';
import bodies from './body-payload.json';
import cases from './cases.json';
import type { FeedNode } from '../../resources/js/vue/types';

const parity = __PARITY__;
// The axe check's load-more case (workbench/a11y.mjs); off the parity pages, where Blade's pager differs by design.
const a11y = new URLSearchParams(location.search).has('a11y');
const dark = new URLSearchParams(location.search).get('theme') === 'dark';
document.documentElement.classList.toggle('dark', dark);
const now = Date.parse('2026-08-14T15:00:00Z');
provide(FEED_NOW, now);
provide(REFERENCE_NOW, now);
provide(FEED_COMPONENTS, { 'App/Message': { props: ['message'], render() { return h('strong', this.message); } } });
const panes = parity ? [{ name: 'Reference', component: ReferenceFeed, css: 'reference' }, { name: 'Tailwind', component: FeedStream, css: 'converted' }] : [{ name: 'Tailwind', component: FeedStream, css: 'converted' }];
const bodyItems = bodies as FeedNode[];
const post = bodies.find(item => item.object?.body?.some(body => body.$body === 'Storyfeed/Body/MediaObject'))!.object!;
const postBody = post.body![0];
const stepItems = bodyItems.slice(0, 3).map((node, i) => ({ ...node, id: `step-${i}`, published_at: null })) as FeedNode[];
const rails = ['actor', 'activity', 'actor-only', 'activity-only'] as const;

// The motion harness (ui#30) stands in for a host: a Live arrival at the head,
// and a page of older activity under the rest.
const main = ref(payload.items as FeedNode[]);
// A host opening or closing a case's groups after they mount, by case name.
const collapsedCases = reactive<Record<string, boolean | null>>({});
let copies = 0;
const copy = (node: any) => ({ ...node, id: `${node.id}-copy-${++copies}` }) as FeedNode;
const grown = (group: any) => ({ ...group, count: group.count + 1, distinct: { ...group.distinct, objects: group.distinct.objects + 1 } }) as FeedNode;
(window as any).storyfeedWorkbench = {
    arrive: () => { main.value = [copy(payload.items[1]), ...main.value]; },
    page: () => { main.value = [...main.value, ...payload.items.slice(2, 4).map(copy)]; },
    // One more member in the first group: "and 4 more" becomes "and 5 more".
    collapse: (name: string, value: boolean | null) => { collapsedCases[name] = value; },
    grow: () => { main.value = main.value.map((node, i) => (i === main.value.findIndex(n => n.kind === 'group') ? grown(node) : node)); },
};
</script>

<template>
    <main class="comparison" :class="{ single: !parity }">
        <article v-for="pane in panes" :key="pane.name" class="pane" :class="pane.css">
            <h1>{{ pane.name }}</h1>
            <component :is="pane.component" :items="pane.css === 'converted' ? main : (payload.items as FeedNode[])" :next-cursor="payload.next_cursor" />
            <section class="example"><h2>Generic body forms</h2><component :is="pane.component" :items="bodyItems" :grouped="false" /></section>
            <section v-for="rail in rails" :key="rail" class="example"><h2>{{ rail }}</h2><component :is="pane.component" :items="bodyItems.slice(0, 1)" :grouped="false" :rail="rail" /></section>
            <section v-if="a11y" class="example"><h2>Load more</h2><component :is="pane.component" :items="bodyItems.slice(0, 1)" :grouped="false" next-cursor="workbench-next-page" /></section>
            <section class="example"><h2>Per-item divider</h2><component :is="pane.component" :items="bodyItems.slice(0, 1)" :grouped="false" :dividers="{ 'body-0': 'Timeline' }" /></section>
            <section v-if="pane.name === 'Tailwind'" class="example"><h2>Dot divider (option)</h2><FeedStream :items="bodyItems.slice(0, 1)" :grouped="false" :dividers="{ 'body-0': 'Timeline' }" divider-style="dot" /></section>
            <section v-for="example in cases" :key="example.name" class="example"><h2>{{ example.name }}</h2><component :is="pane.component" :items="(example.items as FeedNode[])" :rail="(example.rail as any) ?? null" :child-rail="(example.childRail as any) ?? null" :grouped="example.grouped ?? false" :interactive="example.interactive ?? true" :collapsed="(example.name in collapsedCases ? collapsedCases[example.name] : example.collapsed) ?? null" /></section>
            <section v-if="pane.name === 'Tailwind'" class="example"><h2>Steps</h2><FeedStream :items="stepItems"><template #marker="{ node, isLast }"><span class="sf-step flex size-8 shrink-0 items-center justify-center rounded-full border border-border text-sm" :data-last="isLast">{{ Number(node.id.slice(5)) + 1 }}</span></template><template #headline="{ node }"><template v-if="node.id !== 'step-1'">Step {{ Number(node.id.slice(5)) + 1 }}</template></template></FeedStream></section>
            <section class="example"><h2>MediaObject below</h2><div class="sf-feed text-sm leading-[1.6] text-muted-foreground"><MediaObject :payload="postBody" :entity-media="post.media" :entity-url="post.url" image-placement="below" /></div></section>
        </article>
    </main>
</template>
