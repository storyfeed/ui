import { createContext, useContext } from 'react';
import type { ComponentType, ElementType, ReactNode } from 'react';
import type { FileLabeller } from '../shared/fileLabels';
import type { FeedViewer } from '../shared/viewer';
import type { BodyProps } from './body';

/** Vue injection seams, supplied together through one React context. */
export interface FeedOptions {
    FEED_LINK?: ElementType;
    /** Draws headline text only, never entities, lists, counts or viewer labels. */
    headlineText?: (text: string) => ReactNode;
    /** Complete media override with image, href, linkAttributes and className. */
    FEED_MEDIA?: ElementType;
    FEED_IMAGE_SIZE?: import('../shared/body').ImageSize;
    FEED_NOW?: number;
    /** Date display: a fixed IANA time zone for every viewer (viewer-local when unset), and when to show the year ('auto' default: only when not the current year). */
    FEED_DATES?: import('../shared/dateParts').FeedDateOptions;
    FEED_COMPONENTS?: Readonly<Record<string, ComponentType<any>>>;
    /** App icons by glyph token, merged over the kit's map. Nested providers merge. */
    FEED_ICONS?: Readonly<Record<string, ComponentType<any>>>;
    /**
     * Renderers for app body types, keyed by the exact body type. Each gets the
     * built-in bodies' props; a core type here replaces the kit's renderer.
     * Nested providers merge their maps.
     */
    FEED_BODIES?: Readonly<Record<string, ComponentType<BodyProps>>>;
    FEED_FILE_LABELLER?: FileLabeller;
    /** `figure` drops the card for a full-width picture under the subject. */
    FEED_MEDIA_OBJECT_PLACEMENT?: 'beside' | 'below' | 'figure';
    /** How FileAttachment bodies draw: a muted line (`text`, default) or a bordered `chip` with a file icon. */
    FEED_FILE_APPEARANCE?: 'text' | 'chip';
    /** How Image bodies load their picture: `lazy` (default) or `eager`, for a host that clips its feed (a slide, a carousel). */
    FEED_IMAGE_LOADING?: 'lazy' | 'eager';
    /**
     * Opt-in heading level (1 to 6) for row headlines: a group's headline is
     * that heading, and the rows inside a group one level below. Unset,
     * headlines stay plain text.
     */
    FEED_HEADING_LEVEL?: number | null;
    /** Who is reading the feed (ui#75): headlines name that entity "You". */
    FEED_VIEWER?: FeedViewer | null;
}
export const FeedContext = createContext<FeedOptions>({});
export function FeedProvider({
    children,
    ...options
}: FeedOptions & { children?: ReactNode }) {
    const parent = useContext(FeedContext);
    return (
        <FeedContext.Provider
            value={{
                ...parent,
                ...options,
                FEED_BODIES: { ...parent.FEED_BODIES, ...options.FEED_BODIES },
                FEED_ICONS: { ...parent.FEED_ICONS, ...options.FEED_ICONS },
            }}
        >
            {children}
        </FeedContext.Provider>
    );
}
export const useFeedOptions = () => useContext(FeedContext);
