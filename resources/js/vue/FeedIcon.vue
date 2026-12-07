<script setup lang="ts">
import {
    Activity,
    Briefcase,
    Camera,
    CircleDotDashed,
    Hammer,
    CalendarClock,
    Send,
    Inbox,
    Archive,
    Building2,
    CircleCheck,
    File,
    FileCheck,
    FilePen,
    FileUp,
    Folder,
    MessageCircle,
    SquareCheck,
    UserPlus,
    ShoppingBag,
    ChefHat,
    Utensils,
    Bike,
    Receipt,
    CreditCard,
    Image,
    Tablet,
    Tag,
    CircleX,
    Eye,
    GitMerge,
    Ticket,
    IceCreamCone,
    Radio,
    Star,
    Newspaper,
    Gamepad2,
    FerrisWheel,
    Film,
} from 'lucide-vue-next';
import { computed, inject } from 'vue';
import { FEED_ICONS } from './keys';
import type { Component } from 'vue';

const props = withDefaults(
    defineProps<{
        icon: string | null;
        /**
         * The payload's `glyph_intent` — the app's own word for what this
         * glyph means. Passed through verbatim to `data-sf-intent` and never
         * interpreted here; see below.
         */
        intent?: string | null;
        /** `badge` is the small corner variant; `disc` is the 2rem rail disc. */
        variant?: 'disc' | 'badge';
    }>(),
    { intent: null, variant: 'disc' },
);

/**
 * The payload delivers a resolved icon TOKEN — `file-up`, `message-circle` —
 * and mapping tokens to an icon set is the renderer's one styling decision.
 * The package ships no icons and has no opinion about which set you use;
 * swap this map for Heroicons, Bootstrap Icons or inline SVG and nothing
 * else in the kit changes.
 *
 * Unknown tokens fall back rather than throwing, so a payload that gains a
 * new token never breaks a renderer that has not been updated.
 */
const ICONS: Record<string, Component> = {
    activity: Activity,
    archive: Archive,
    'building-2': Building2,
    'circle-check': CircleCheck,
    'briefcase': Briefcase,
    'camera': Camera,
    'circle-dot-dashed': CircleDotDashed,
    'hammer': Hammer,
    'calendar-clock': CalendarClock,
    'send': Send,
    inbox: Inbox,
    file: File,
    'file-check': FileCheck,
    'file-pen': FilePen,
    'file-up': FileUp,
    folder: Folder,
    'message-circle': MessageCircle,
    'square-check': SquareCheck,
    'user-plus': UserPlus,
    'shopping-bag': ShoppingBag,
    'chef-hat': ChefHat,
    utensils: Utensils,
    bike: Bike,
    receipt: Receipt,
    'credit-card': CreditCard,
    image: Image,
    tablet: Tablet,
    tag: Tag,
    'circle-x': CircleX,
    'git-merge': GitMerge,
    ticket: Ticket,
    eye: Eye,
    'ice-cream-cone': IceCreamCone,
    radio: Radio,
    star: Star,
    newspaper: Newspaper,
    'gamepad-2': Gamepad2,
    'ferris-wheel': FerrisWheel,
    film: Film,
};

const appIcons = inject(FEED_ICONS, {});
const component = computed<Component>(
    () => {
        const icons = { ...ICONS, ...appIcons };

        return Object.hasOwn(icons, props.icon ?? '') ? icons[props.icon!] : Activity;
    },
);

/**
 * `data-sf-intent` carries the app's word onto the element and stops there.
 * This kit knows no intent vocabulary and must not learn one — it is the app's
 * string exactly as the token is, and it is inert until a stylesheet claims it.
 * An app that wants intent colours supplies its own token utilities.
 *
 * Only the disc carries it. A 0.875rem badge is a silhouette, and colouring one
 * says less than it costs; the plugin makes the same call in `node.blade.php`.
 */
const intent = computed(() =>
    props.variant === 'disc' && props.intent ? props.intent : undefined,
);
</script>

<template>
    <span
        class="sf-icon-slot"
        :class="variant === 'badge' ? 'sf-badge absolute z-30 [--sf-badge-anchor-v:--spacing(3.5)] top-[calc(var(--sf-disc-v)+--spacing(0.5)-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] left-[calc(50%+var(--sf-disc-v)/2-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] flex size-(--sf-badge-v) items-center justify-center rounded-full bg-background text-muted-foreground ring-[length:--spacing(0.375)] ring-background [&_svg]:size-[calc(var(--sf-badge-v)*5/7)]' : 'sf-icon flex size-[var(--sf-disc,--spacing(8))] shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground [&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)] data-[sf-intent]:[&_svg]:stroke-[2.25] data-[sf-intent=info]:border-sky-600/40 data-[sf-intent=info]:bg-sky-100 data-[sf-intent=info]:text-sky-700 dark:data-[sf-intent=info]:bg-sky-950 dark:data-[sf-intent=info]:text-sky-300 data-[sf-intent=success]:border-emerald-600/40 data-[sf-intent=success]:bg-emerald-100 data-[sf-intent=success]:text-emerald-700 dark:data-[sf-intent=success]:bg-emerald-950 dark:data-[sf-intent=success]:text-emerald-300 data-[sf-intent=warning]:border-amber-600/40 data-[sf-intent=warning]:bg-amber-100 data-[sf-intent=warning]:text-amber-700 dark:data-[sf-intent=warning]:bg-amber-950 dark:data-[sf-intent=warning]:text-amber-300 data-[sf-intent=danger]:border-red-600/40 data-[sf-intent=danger]:bg-red-100 data-[sf-intent=danger]:text-red-700 dark:data-[sf-intent=danger]:bg-red-950 dark:data-[sf-intent=danger]:text-red-300 data-[sf-intent=neutral]:border-foreground/15 data-[sf-intent=neutral]:text-foreground'"
        :data-sf-intent="intent"
        aria-hidden="true"
    >
        <component :is="component" />
    </span>
</template>
