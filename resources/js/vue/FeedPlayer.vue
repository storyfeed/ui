<script setup lang="ts">
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    watch,
} from 'vue';
import type { Component } from 'vue';
import FeedStream from './FeedStream.vue';
import { FEED_COMPONENTS, FEED_DATES } from './keys';

/**
 * The hero's story as a feed player: `frames` are composed Storyfeed feeds (frame k = the feed after k rows, newest first), played one row at a
 * time in a fixed-height window, with quiet playback controls pinned below. The host's @theme supplies the typing keyframes (see the Vue kit README).
 */
const props = withDefaults(
    defineProps<{
        frames: any[][];
        autoplay?: boolean;
        start?: number;
        /** At 1×: how long a one-line row holds, a row with a body, and the finished story before it restarts. */
        lineMs?: number;
        bodyMs?: number;
        endHoldMs?: number;
        /** The player covers its whole photo: the feed keeps to --hero-feed-width on the left and the controls run along the foot as a glass bar, like a video player's. */
        overlay?: boolean;
        /** How a row lands: chat (TalkingFeed's style, the default: the actor's face and typing dots hold one beat, then morph into the row), or calm (it appears). */
        arrival?: 'calm' | 'chat';
        /** The story's app bodies by their Component name (`Acme/RecordCard`), kept out of the app's real feeds. */
        components?: Record<string, Component>;
        /** The tenant's zone: every viewer sees the same working day, and no year, so the story never looks dated (feeds guide 10e). */
        timeZone?: string;
        /** The product as an actor on system rows: it has a mark, not a face, so its disc waits dimmed instead of typing (10g). */
        system?: { id: string; label: string };
    }>(),
    {
        autoplay: true,
        start: 1,
        lineMs: 2400,
        bodyMs: 3600,
        endHoldMs: 5000,
        overlay: false,
        arrival: 'chat',
        components: () => ({}),
        system: () => ({ id: '', label: '' }),
    },
);
provide(FEED_COMPONENTS, props.components);
provide(FEED_DATES, { timeZone: props.timeZone, year: 'never' });
const frames = props.frames;
const total = frames.length;
const k = ref(props.start);
const playing = ref(props.autoplay);
// Speeds match TalkingFeed's replay (0.5×, 1×, 2×, 4×); every hold is divided by the speed. "Has a body" is the newest row's.
const SPEEDS = [0.5, 1, 2, 4];
const speed = ref(1);

function cycleSpeed() {
    speed.value = SPEEDS[(SPEEDS.indexOf(speed.value) + 1) % SPEEDS.length];
    schedule();
}

// A row's body lives on the entity it shows (object, target, result, location, or a group's first sample), not on the row itself.
const hasBody = (row: any): boolean =>
    [row?.object, row?.target, row?.result, row?.location, row?.sample?.objects?.[0]].some(
        (entity) => entity?.body?.length > 0,
    );
const hold = () =>
    (k.value >= total
        ? props.endHoldMs
        : hasBody(frames[k.value - 1][0])
          ? props.bodyMs
          : props.lineMs) / speed.value;
// Chat arrival (the default, TalkingFeed's style), as a morph: the new row takes its slot at the start of the beat, hidden, so nothing below
// moves again. The actor's face sits on the row's disc and typing dots where its headline will be; on resolve the face glides and shrinks
// into the actor badge (FLIP), the dots give way to the headline, and the body and any new date divider fade up a beat later. A system actor
// has no face: its disc waits dimmed and scales in. Reduced motion: a plain crossfade. Scaled by speed like every hold.
const ANTICIPATE_MS = 700;
const RESOLVE_MS = 380;
const EASE = 'cubic-bezier(.2,.8,.2,1)';
const typing = ref<{
    icon?: string;
    label: string;
    disc: { x: number; y: number; s: number };
    head: { x: number; y: number };
} | null>(null);
// The pending row and divider are hidden by data-morph and an !important rule, which survive re-renders and the kit's own arrival animations.
let hidden: HTMLElement[] = [];
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

function cancelTyping() {
    hidden.forEach((e) => delete e.dataset.morph);
    hidden = [];
    typing.value = null;
}

async function beginTyping() {
    const l = list.value!;
    const dividers = l.querySelectorAll('.sf-divider').length;
    k.value += 1;
    await nextTick();
    const row = l.querySelector<HTMLElement>('[data-sf-row]')!;
    const first = l.querySelector<HTMLElement>('.sf-divider');
    const newDay =
        l.querySelectorAll('.sf-divider').length > dividers &&
        first !== null &&
        (first.compareDocumentPosition(row) &
            Node.DOCUMENT_POSITION_FOLLOWING) !==
            0;
    const next = frames[k.value - 1][0];
    const actor = next?.actor ?? next?.sample?.actors?.[0];
    const icon: string | undefined =
        actor?.media?.icon?.src ??
        (typeof actor?.media?.icon === 'string' ? actor.media.icon : undefined);
    const human = !!icon && actor?.id !== props.system.id;
    hidden = [row, ...(newDay ? [first!] : [])];
    row.dataset.morph = human || reduced() ? 'pending' : 'pending-system';

    if (newDay) {
        first!.dataset.morph = 'pending';
    }

    const lr = l.getBoundingClientRect();
    const dr = row.querySelector('.sf-rail__disc > :first-child')!.getBoundingClientRect();
    const hr = row.querySelector('.sf-headline')!.getBoundingClientRect();
    typing.value = {
        icon: human ? icon : undefined,
        label: actor?.label ?? props.system.label,
        disc: { x: dr.left - lr.left, y: dr.top - lr.top, s: dr.width },
        head: { x: hr.left - lr.left, y: hr.top - lr.top },
    };
}

function resolveTyping() {
    const l = list.value;
    const row = l?.querySelector<HTMLElement>('[data-sf-row]');

    if (!l || !row || !typing.value) {
        return cancelTyping();
    }

    const d = RESOLVE_MS / speed.value;
    const face = l.querySelector<HTMLElement>('.typing-face');
    const dots = l.querySelector<HTMLElement>('.typing-dots');
    const divider = hidden.find((e) => e !== row);
    hidden.forEach((e) => delete e.dataset.morph);
    hidden = [];
    // Body wrappers are display: contents, which opacity skips, so the visible boxes are their children.
    const els = [
        ...row.querySelectorAll<HTMLElement>(
            '.sf-rail__disc > *, .sf-body > :not(.contents), .sf-body .contents > :not(.contents)',
        ),
        ...(divider ? [divider] : []),
    ];

    if (reduced()) {
        els.forEach((e) =>
            e.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 150 }),
        );
        [face, dots].forEach((e) =>
            e?.animate([{ opacity: 1 }, { opacity: 0 }], {
                duration: 150,
                fill: 'forwards',
            }),
        );
    } else {
        const disc = row.querySelector<HTMLElement>('.sf-rail__disc > :first-child')!;
        // The face glides to wherever the row draws its actor: the disc itself on an actor-led row (payload `rail`), else the badge.
        const badge = disc.classList.contains('sf-avatar')
            ? disc
            : row.querySelector<HTMLElement>('.sf-rail__disc .sf-avatar--badge, .sf-rail__disc .sf-badge');
        disc.animate(
            face
                ? [
                      { opacity: 0, transform: 'scale(.6)' },
                      { opacity: 1, transform: 'none' },
                  ]
                : [
                      { opacity: 0.55, transform: 'scale(.85)' },
                      { opacity: 1, transform: 'none' },
                  ],
            { duration: d, easing: EASE },
        );

        if (face && badge) {
            const fr = face.getBoundingClientRect();
            const br = badge.getBoundingClientRect();
            face.animate(
                [
                    { transform: 'none' },
                    {
                        transform: `translate(${br.left - fr.left}px, ${br.top - fr.top}px) scale(${br.width / fr.width})`,
                    },
                ],
                { duration: d, easing: EASE, fill: 'forwards' },
            );
            badge.animate(
                [{ opacity: 0 }, { opacity: 0, offset: 0.9 }, { opacity: 1 }],
                { duration: d },
            );
        }

        const [head, ...rest] = els
            .filter((e) => !e.closest('.sf-rail__disc'))
            .sort((a) => (a.classList.contains('sf-head') ? -1 : 0));
        dots?.animate(
            [
                { opacity: 1, transform: 'none' },
                { opacity: 0, transform: 'scale(1.8, 1.3)' },
            ],
            { duration: d * 0.6, easing: EASE, fill: 'forwards' },
        );
        head?.animate(
            [
                { opacity: 0, transform: 'translateX(-6px)' },
                { opacity: 1, transform: 'none' },
            ],
            { duration: d, easing: EASE },
        );
        rest.forEach((e) =>
            e.animate(
                [
                    { opacity: 0, transform: 'translateY(6px)' },
                    { opacity: 1, transform: 'none' },
                ],
                {
                    duration: d,
                    delay: d * 0.45,
                    easing: EASE,
                    fill: 'backwards',
                },
            ),
        );
    }

    setTimeout(() => (typing.value = null), reduced() ? 150 : d);
}

let timer: ReturnType<typeof setTimeout> | undefined;

function schedule() {
    clearTimeout(timer);

    // A pause, scroll or speed change mid-anticipation drops the resolve callback, so reveal the pending row now.
    if (hidden.length) {
        cancelTyping();
    }

    if (!playing.value) {
        return;
    }

    timer = setTimeout(() => {
        if (k.value < total && props.arrival === 'chat') {
            void beginTyping().then(() => {
                timer = setTimeout(() => {
                    resolveTyping();
                    schedule();
                }, ANTICIPATE_MS / speed.value);
            });

            return;
        }

        k.value = k.value >= total ? 1 : k.value + 1;
        schedule();
    }, hold());
}

function toggle() {
    playing.value = !playing.value;
    schedule();
}

// A step or scrub is the reader asking for that row, so the window returns to the newest row first.
// Otherwise the kit would hold every stepped-in row behind its "N new" pill while the window is scrolled.
function go(n: number) {
    cancelTyping();
    feed.value?.scrollTo({ top: 0, behavior: 'instant' });
    k.value = Math.min(total, Math.max(1, n));
    schedule();
    // The kit can still hold the stepped-in rows (a row easing in sits above the window's top for a moment, which it reads as scrolled away,
    // and once one waits every later one does), so once they render they are let in the way a tap on the pill does. That tap also scrolls the
    // page to the feed, so the page and the window are put back where they were.
    void nextTick(() => {
        const pill = list.value?.querySelector<HTMLElement>('.sf-new__pill');

        if (!pill) {
            return;
        }

        const y = window.scrollY;
        pill.click();
        window.scrollTo({ top: y, behavior: 'instant' });
        feed.value?.scrollTo({ top: 0, behavior: 'instant' });
    });
}

function onKey(e: KeyboardEvent) {
    // Inside the feed window the keys scroll it, as in any scroller; the player keys work everywhere else.
    if (feed.value?.contains(e.target as Node)) {
        return;
    }

    // Controls, text fields and anything editable keep their own keys.
    if ((e.target as HTMLElement | null)?.closest?.('input, textarea, select, button, [contenteditable]:not([contenteditable="false"])')) {
        return;
    }

    if (e.key === ' ') {
        e.preventDefault();
        toggle();
    }

    if (e.key === 'ArrowLeft') {
        go(k.value - 1);
    }

    if (e.key === 'ArrowRight') {
        go(k.value + 1);
    }
}

onMounted(() => {
    schedule();
    addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
    clearTimeout(timer);
    removeEventListener('keydown', onKey);
});
const items = computed(() => frames[k.value - 1]);
// A step forward: the new row eases in at the top and the rows already shown glide down, under a fixed-height window.
const list = ref<HTMLElement | null>(null);
// The window scrolls by touch, wheel and keyboard. Reading pauses playback, so the rows stay put while browsed. Scroll chaining is left on, so at
// either end a swipe carries on to the page: no scroll trap.
const feed = ref<HTMLElement | null>(null);
const SCROLL_KEYS = [
    'ArrowUp',
    'ArrowDown',
    'PageUp',
    'PageDown',
    'Home',
    'End',
    ' ',
];

function browse(e: Event) {
    if (e instanceof KeyboardEvent && !SCROLL_KEYS.includes(e.key)) {
        return;
    }

    if (!playing.value) {
        return;
    }

    playing.value = false;
    schedule();
}

// The kit's "N new" pill (FeedStream) releases the held rows and scrolls to the top; here it also resumes playback. The window goes to the top
// first, instantly, so the kit sees it there and leaves the page where it is.
function onFeedClick(e: MouseEvent) {
    if (!(e.target as Element).closest('.sf-new__pill')) {
        return;
    }

    feed.value?.scrollTo({ top: 0, behavior: 'instant' });
    playing.value = true;
    schedule();
}

// Play and the step buttons bring the window back to the newest row.
watch(playing, (on) => {
    if (on) {
        feed.value?.scrollTo({ top: 0 });
    }
});
let before = 0;
watch(
    k,
    () => {
        before = list.value?.scrollHeight ?? 0;
    },
    { flush: 'pre' },
);
watch(k, async (now, was) => {
    await nextTick();
    const el = list.value;

    if (
        !el ||
        now !== was + 1 ||
        (feed.value?.scrollTop ?? 0) > 0 ||
        matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
        return;
    }

    const delta = el.scrollHeight - before;

    if (delta <= 0) {
        return;
    }

    el.animate(
        [
            { transform: `translateY(${-delta}px)` },
            { transform: 'translateY(0)' },
        ],
        { duration: 550, easing: 'cubic-bezier(.2,.8,.2,1)' },
    );
    el.querySelector('[data-sf-row]')?.animate(
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 450, easing: 'ease-out' },
    );
});
// The player's own look, as Tailwind classes (styling.pure-tailwind); the storyfeed rows it renders are reached from resources/css/hero-feed.css.
const BUTTON =
    'grid size-[1.875rem] cursor-pointer place-items-center rounded-full border-0 text-inherit enabled:hover:bg-[color-mix(in_oklab,var(--foreground)_10%,transparent)] enabled:hover:text-(--foreground) disabled:cursor-default disabled:opacity-35';
const ICON =
    'size-4 fill-none stroke-current stroke-2 [stroke-linecap:round] [stroke-linejoin:round]';
// The storyfeed rows the player renders but doesn't own, reached from the scroller:
// - the chat arrival's morph: the pending row's visible boxes hide until the resolve;
// - a comment's text takes the hero's grey (storyfeed/ui pins rich text to --color-muted-foreground, which resolves at :root; storyfeed/ui#139);
// - role tokens are semibold until storyfeed/ui 0.18.0 ships it.
const ROWS = [
    '[&_[data-morph^=pending]_:is(.sf-body>:not(.contents),.sf-body_.contents>:not(.contents))]:opacity-0!',
    String.raw`[&_[data-morph=pending]_.sf-rail\_\_disc>*]:opacity-0!`,
    String.raw`[&_[data-morph=pending-system]_.sf-rail\_\_disc>.sf-avatar--badge]:opacity-0!`,
    '[&_.sf-divider[data-morph]]:opacity-0!',
    '[&_[data-morph=pending-system]_.sf-icon]:opacity-55!',
    '[&_[data-morph=pending-system]_.sf-icon]:[transform:scale(0.85)]',
    '[&_.sf-rich-text]:[--tw-prose-body:var(--muted-foreground)]',
    '[&_.sf-prose]:text-(--muted-foreground)',
    '[&_.sf-headline_.sf-entity]:font-semibold',
];
const DOT =
    'size-1.5 animate-typing-dot rounded-full bg-(--muted-foreground) motion-reduce:animate-none';
</script>
<template>
    <div class="flex h-full flex-col" :class="{ '@container': overlay }">
        <div
            ref="feed"
            class="hero-feed min-h-0 flex-1 [scrollbar-width:thin] overflow-y-auto rounded-xl [mask-image:linear-gradient(#000_calc(100%_-_2.5rem),transparent)] outline-offset-4 [--sf-badge-face:0.875rem] [--sf-disc:2.5rem] [--sf-gutter:2.5rem] focus-visible:outline-2 focus-visible:outline-[rgb(51_65_85)] motion-safe:scroll-smooth"
            :class="[ROWS, { 'px-4 pt-2 sm:pt-6 sm:pr-0 sm:pl-6': overlay }]"
            tabindex="0"
            role="region"
            aria-label="Activity, scrollable"
            @wheel.passive="browse"
            @touchmove.passive="browse"
            @keydown="browse"
            @click.capture="onFeedClick"
        >
            <!-- Room under the oldest row equal to the fade, so it scrolls clear of it; always a pixel taller than the window, so the kit's pill
                 reads the window's scroll. Over the photo from 640 the rows keep to the left column (--hero-feed-width) while the scroller spans the card. -->
            <div
                ref="list"
                class="relative min-h-[calc(100%+1px)] pb-10"
                :class="{
                    'sm:w-[calc(var(--hero-feed-width,60cqw)-24px)]': overlay,
                }"
            >
                <template v-if="typing">
                    <img
                        v-if="typing.icon"
                        data-typing-face
                        class="typing-face absolute top-[var(--y)] left-[var(--x)] z-40 size-[var(--s)] origin-top-left animate-typing-in rounded-full object-cover motion-reduce:animate-none"
                        :src="typing.icon"
                        alt=""
                        :style="{ '--x': `${typing.disc.x}px`, '--y': `${typing.disc.y}px`, '--s': `${typing.disc.s}px` }"
                    />
                    <span
                        data-typing-dots
                        class="typing-dots absolute top-[var(--y)] left-[var(--x)] z-40 inline-flex origin-left animate-typing-in gap-1 rounded-full bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)] px-3 py-2 motion-reduce:animate-none"
                        role="status"
                        :aria-label="`${typing.label} is adding an update`"
                        :style="{ '--x': `${typing.head.x}px`, '--y': `${typing.head.y}px` }"
                        ><i :class="DOT"></i
                        ><i :class="[DOT, '[animation-delay:0.15s]']"></i
                        ><i :class="[DOT, '[animation-delay:0.3s]']"></i
                    ></span>
                </template>
                <FeedStream
                    :items="items"
                    :interactive="false"
                    :collapsed="true"
                    rail="activity"
                />
            </div>
        </div>
        <!-- Over the photo, the controls run the card's full width along its foot on a frosted strip. -->
        <div
            class="flex items-center gap-1 text-(--muted-foreground)"
            :class="
                overlay
                    ? 'border-t border-[color-mix(in_oklab,var(--foreground)_10%,transparent)] bg-[color-mix(in_oklab,var(--background)_72%,transparent)] px-4 py-2 backdrop-blur-[0.875rem] backdrop-saturate-[1.6]'
                    : 'mt-2 border-t border-(--border) pt-2'
            "
            role="group"
            aria-label="Story playback"
        >
            <!-- The narrowest phones keep the scrubber usable: Restart and the count give up their room. -->
            <button
                type="button"
                :class="[BUTTON, 'max-[21.1875rem]:hidden']"
                aria-label="Restart"
                @click="go(1)"
            >
                <svg :class="ICON" viewBox="0 0 24 24">
                    <path d="M6 5v14M19 6l-9 6 9 6z" />
                </svg>
            </button>
            <button
                type="button"
                :class="BUTTON"
                aria-label="Previous"
                :disabled="k <= 1"
                @click="go(k - 1)"
            >
                <svg :class="ICON" viewBox="0 0 24 24">
                    <path d="M15 6l-6 6 6 6" />
                </svg>
            </button>
            <button
                type="button"
                :class="[
                    BUTTON,
                    'bg-[color-mix(in_oklab,var(--foreground)_12%,transparent)] text-(--foreground)',
                ]"
                :aria-label="playing ? 'Pause' : 'Play'"
                @click="toggle"
            >
                <svg v-if="playing" :class="ICON" viewBox="0 0 24 24">
                    <path d="M9 6v12M15 6v12" />
                </svg>
                <svg v-else :class="ICON" viewBox="0 0 24 24">
                    <path class="fill-current" d="M8 5l11 7-11 7z" />
                </svg>
            </button>
            <button
                type="button"
                :class="BUTTON"
                aria-label="Next"
                :disabled="k >= total"
                @click="go(k + 1)"
            >
                <svg :class="ICON" viewBox="0 0 24 24">
                    <path d="M9 6l6 6-6 6" />
                </svg>
            </button>
            <input
                class="mx-1.5 h-1 min-w-0 flex-1 accent-(--foreground) max-[21.1875rem]:min-w-10"
                type="range"
                min="1"
                :max="total"
                step="1"
                :value="k"
                aria-label="Step through the story"
                @input="go(Number(($event.target as HTMLInputElement).value))"
            />
            <button
                type="button"
                :class="[
                    BUTTON,
                    'w-auto min-w-[2.125rem] bg-[color-mix(in_oklab,var(--foreground)_8%,transparent)] px-1.5 font-[system-ui,sans-serif] text-xs leading-none font-semibold tabular-nums',
                ]"
                :aria-label="`Playback speed ${speed}×, change`"
                :data-speed="speed"
                @click="cycleSpeed"
            >
                {{ speed }}×
            </button>
            <span
                class="min-w-[2.125rem] text-right font-[system-ui,sans-serif] text-xs leading-none font-medium tabular-nums max-[21.1875rem]:hidden"
                >{{ k }}/{{ total }}</span
            >
        </div>
    </div>
</template>
