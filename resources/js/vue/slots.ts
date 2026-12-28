import { Comment, Fragment, Text, h } from 'vue';
import type { FunctionalComponent, VNode } from 'vue';

/** Nothing but comments, whitespace and empty fragments: what an empty slot renders. */
function rendersNothing(nodes: VNode[]): boolean {
    return nodes.every((node) => {
        if (node.type === Comment) {return true;}

        if (node.type === Text) {return !String(node.children ?? '').trim();}

        if (node.type === Fragment) {return !Array.isArray(node.children) || rendersNothing(node.children as VNode[]);}

        return false;
    });
}

/** An opted-in heading level, 1 to 6, else null: anything else leaves headlines plain. */
export const headingLevel = (level: unknown): number | null => (Number.isInteger(level) && (level as number) >= 1 && (level as number) <= 6 ? (level as number) : null);

/**
 * The head row around a headline. An empty slot draws no row at all. At an
 * opted-in `level` (1 to 6, from `FEED_HEADING_LEVEL`) it is that heading, so
 * screen-reader users can jump between rows; it looks the same either way.
 */
export const FeedHeadRow: FunctionalComponent<{ level?: number | null }> = (props, { slots }) => {
    const content = slots.default?.() ?? [];
    const level = headingLevel(props.level);

    return rendersNothing(content) ? null : h(level ? `h${level}` : 'div', { class: level ? 'sf-head m-0 flex items-baseline gap-3 [font:inherit]' : 'sf-head flex items-baseline gap-3' }, content);
};

FeedHeadRow.props = ['level'];
