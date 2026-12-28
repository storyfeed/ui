import { imageClasses } from '../shared/body';
import { linkAttributes as filterAttributes } from '../shared/linkAttributes';
import { useFeedOptions } from './context';
export default function FeedMedia({
    image,
    payload,
    href,
    className = '',
    linkAttributes,
    label,
}: {
    image: Record<string, any>;
    payload?: Record<string, any>;
    href?: string | null;
    className?: string;
    linkAttributes?: Record<string, unknown>;
    /** The entity's label, which names a link whose picture has no alt text. */
    label?: string | null;
}) {
    const { FEED_LINK: Link = 'a', FEED_MEDIA: Media } = useFeedOptions();
    const attributes = href ? filterAttributes(linkAttributes) : {};
    // Feed limits inherit through CSS; a custom Image renderer passes its body to override them.
    const classes = `sf-media mt-2 block w-fit max-w-[min(100%,var(--sf-image-width,22rem))] overflow-hidden rounded-lg [&>img]:block [&>img]:w-auto [&>img]:h-auto [&>img]:object-contain [&>img]:max-w-full [&>img]:max-h-[min(var(--sf-image-height,var(--sf-image-max-h,none)),var(--sf-image-max-h,var(--sf-image-height,none)))] ${imageClasses(payload ?? {}) ?? ''}${href ? ' transition-shadow hover:ring-2 hover:ring-foreground/20' : ''} ${className}`;
    // A link whose picture has no alt text reads its entity's label instead, so it never announces just "link".
    const name = href && !String(image.alt ?? '').trim() && label?.trim() ? label : null;
    if (Media)
        return (
            <Media
                image={image}
                href={href}
                linkAttributes={attributes}
                label={name}
                className={classes}
            />
        );
    const Tag = href ? Link : 'div';
    return (
        <Tag
            {...attributes}
            href={href || undefined}
            className={classes}
        >
            <img
                src={image.src}
                alt={image.alt ?? ''}
                width={image.width ?? undefined}
                height={image.height ?? undefined}
                loading="eager"
            />
            {name && <span className="sr-only">{name}</span>}
        </Tag>
    );
}
