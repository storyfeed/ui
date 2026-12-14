import { useFeedOptions } from './context';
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
} from 'lucide-react';
import type { ComponentType } from 'react';
const ICONS: Record<string, ComponentType<any>> = {
    activity: Activity,
    archive: Archive,
    'building-2': Building2,
    'circle-check': CircleCheck,
    briefcase: Briefcase,
    camera: Camera,
    'circle-dot-dashed': CircleDotDashed,
    hammer: Hammer,
    'calendar-clock': CalendarClock,
    send: Send,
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

export default function FeedIcon({
    icon,
    intent,
    variant = 'disc',
}: {
    icon: string | null;
    intent?: string | null;
    variant?: 'disc' | 'badge';
}) {
    const icons = { ...ICONS, ...useFeedOptions().FEED_ICONS };
    const Icon = Object.hasOwn(icons, icon ?? '') ? icons[icon!] : Activity;
    return (
        <span
            className={`sf-icon-slot ${variant === 'badge' ? 'sf-badge absolute z-30 [--sf-badge-anchor-v:--spacing(3.5)] top-[calc(var(--sf-disc-v)+--spacing(0.5)-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] left-[calc(50%+var(--sf-disc-v)/2-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] flex size-(--sf-badge-v) items-center justify-center rounded-full bg-background text-muted-foreground ring-[length:--spacing(0.375)] ring-background [&_svg]:size-[calc(var(--sf-badge-v)*5/7)]' : 'sf-icon flex size-[var(--sf-disc,--spacing(8))] shrink-0 items-center justify-center rounded-full border border-border bg-background text-muted-foreground [&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)] data-[sf-intent]:[&_svg]:stroke-[2.25] data-[sf-intent=info]:border-sky-600/40 data-[sf-intent=info]:bg-sky-100 data-[sf-intent=info]:text-sky-700 dark:data-[sf-intent=info]:bg-sky-950 dark:data-[sf-intent=info]:text-sky-300 data-[sf-intent=success]:border-emerald-600/40 data-[sf-intent=success]:bg-emerald-100 data-[sf-intent=success]:text-emerald-700 dark:data-[sf-intent=success]:bg-emerald-950 dark:data-[sf-intent=success]:text-emerald-300 data-[sf-intent=warning]:border-amber-600/40 data-[sf-intent=warning]:bg-amber-100 data-[sf-intent=warning]:text-amber-700 dark:data-[sf-intent=warning]:bg-amber-950 dark:data-[sf-intent=warning]:text-amber-300 data-[sf-intent=danger]:border-red-600/40 data-[sf-intent=danger]:bg-red-100 data-[sf-intent=danger]:text-red-700 dark:data-[sf-intent=danger]:bg-red-950 dark:data-[sf-intent=danger]:text-red-300 data-[sf-intent=neutral]:border-foreground/15 data-[sf-intent=neutral]:text-foreground'}`}
            data-sf-intent={variant === 'disc' && intent ? intent : undefined}
            aria-hidden="true"
        >
            <Icon />
        </span>
    );
}
