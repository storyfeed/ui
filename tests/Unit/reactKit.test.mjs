import assert from 'node:assert/strict';
import { after, test } from 'node:test';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';
import { Fragment, createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { headlineTextTests } from './headlineText.mjs';
process.env.TZ = 'UTC';
const server = await createServer({
    configFile: false,
    esbuild: { jsx: 'automatic' },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false },
    appType: 'custom',
    ssr: {
        external: [
            'react',
            'react/jsx-runtime',
            'react-dom/server',
            'lucide-react',
        ],
    },
});
after(() => server.close());
const kit = await server.ssrLoadModule('/resources/js/react/index.ts');
const bodies = await server.ssrLoadModule('/resources/js/react/body/index.tsx');
const shared = await server.ssrLoadModule('/resources/js/shared/body.ts');
const motion = await server.ssrLoadModule('/resources/js/shared/motion.ts');
const { formatTimestamp } = await server.ssrLoadModule(
    '/resources/js/shared/timestamp.ts',
);
const raw = (name, props, options = {}) =>
    renderToString(
        h(kit.FeedProvider, options, h(kit[name] ?? bodies[name], props)),
    );
headlineTextTests((props, headlineText, FEED_VIEWER) =>
    raw('FeedHeadline', props, { headlineText, FEED_VIEWER }), kit.inlineCode, h);
const render = (name, props, options) =>
    raw(name, props, options)
        .replace(
            / class="([^"]*)"/g,
            (_, c) =>
                ` class="${c
                    .split(/\s+/)
                    .filter((c) => /^sf-[\w-]+$/.test(c))
                    .join(' ')}"`,
        )
        .replace(/<!--.*?-->/g, '');
const text = (html) =>
    html
        .replace(/<[^>]*>/g, '')
        .replace(/\s+/g, ' ')
        .trim();
const entity = {
    type: 'user',
    id: '1',
    label: 'Ada Lovelace',
    url: '/ada',
    modal: false,
    media: { icon: { src: '/ada.svg', alt: 'Ada' } },
};
const person = (label) => ({
    ...entity,
    id: label,
    label,
    url: `/${label}`,
    media: null,
});
const activity = {
    kind: 'activity',
    id: 'child',
    verb: 'post',
    published_at: '2026-10-07T12:00:00Z',
    headline_template: ':actor posted',
    actor: { ...entity, media: null },
    glyph: 'file-up',
    object: null,
    target: null,
    context: null,
};
const group = {
    ...activity,
    kind: 'group',
    id: 'group',
    axis: 'repeat',
    count: 36,
    children: [activity],
    sample: { actors: [activity.actor] },
    distinct: { actors: 1 },
    children_truncated: true,
};
const photo = (src) => ({
    ...person(src),
    body: [{ $body: 'Storyfeed/Body/Image', image: 'preview' }],
    media: { preview: { src, width: 200, height: 100 } },
});

test('avatars prefer declared media initials and colour, with contrasting text', () => {
    const legacy = { initials: 'OLD', avatar_color: '#123456' };
    const faint = raw('EntityAvatar', {
        entity: { ...entity, media: { icon: null, initials: 'AC', color: '#e6f2f3' }, data: legacy },
    });
    assert.match(faint, /--sf-avatar-color:#e6f2f3/);
    assert.match(faint, /class="[^"]*\btext-black\b/);
    assert.match(faint, />AC</);
    assert.doesNotMatch(faint, /OLD|text-white/);
    assert.match(
        raw('EntityAvatar', { entity: { ...entity, media: { icon: null, initials: 'AC', color: '#1e3a40' } } }),
        /class="[^"]*\btext-white\b/,
    );
    const fallback = raw('EntityAvatar', {
        entity: { ...entity, media: { icon: null, initials: '', color: 'teal' }, data: legacy },
    });
    assert.match(fallback, /--sf-avatar-color:#123456/);
    assert.match(fallback, />OLD</);
});

test('avatars show icons, deterministic colours and one-letter badges; tombstones are muted', () => {
    assert.match(raw('EntityAvatar', { entity }), /src="\/ada.svg"/);
    assert.match(
        raw('EntityAvatar', { entity: { ...entity, media: null } }),
        /--sf-avatar-color:#6366f1/,
    );
    assert.match(
        raw('EntityAvatar', {
            entity: { ...entity, data: { avatar_color: '#FAF6EF' } },
        }),
        /--sf-avatar-color:#FAF6EF/,
    );
    assert.match(
        render('EntityAvatar', {
            entity: { ...entity, media: null },
            size: 'badge',
        }),
        />A<\/span>/,
    );
    const deleted = { ...entity, tombstone: { formerType: 'user' } };
    assert.doesNotMatch(
        raw('EntityAvatar', { entity: deleted }),
        /<img|background-color/,
    );
    assert.doesNotMatch(raw('EntityLink', { entity: deleted }), /<a/);
    assert.match(
        text(raw('EntityLink', { entity: { ...deleted, label: null } })),
        /a removed user/,
    );
    assert.match(
        text(raw('EntityLink', { entity: { ...deleted, label: null, tombstone: { formerType: 'App\\Modules\\Sales\\Models\\LineItem' } } })),
        /a removed line item/,
    );
});
test('headlines retain unknown tokens, lists, totals, closure grammar and fallback', () => {
    assert.match(
        text(
            raw('FeedHeadline', {
                template: ':actors :count :others :future',
                entities: {},
                sample: { actors: [person('Ada'), person('Grace')] },
                distinct: { actors: 4 },
                count: 7,
            }),
        ),
        /Ada, Grace and 2 more 7 2 others :future/,
    );
    assert.match(
        text(
            raw('FeedHeadline', {
                template: null,
                headline: 'Closure',
                entities: {},
                verb: null,
            }),
        ),
        /Closure/,
    );
    assert.match(
        text(
            raw('FeedHeadline', {
                template: null,
                entities: {},
                verb: null,
                aggregate: true,
                count: 5,
            }),
        ),
        /5 activities/,
    );
    assert.match(
        text(
            raw('FeedHeadline', {
                template: null,
                entities: {},
                verb: 'posted',
            }),
        ),
        /Someone posted/,
    );
});
for (const kind of ['activity', 'group']) {
    const node = {
        ...(kind === 'group' ? group : activity),
        instrument: person('Tool'),
    };
    test(`${kind} puts time after headline and renders ordered leftover roles`, () => {
        const html = render(kind === 'group' ? 'FeedGroup' : 'FeedItem', {
            item: {
                ...node,
                origin: person('Backlog'),
                result: person('Report'),
                context: person('Sprint'),
                location: person('Toronto'),
                generator: person('Importer'),
            },
        });
        assert.match(
            html,
            /class="sf-head">[\s\S]*?<\/div><div class="sf-meta"><time dateTime=/,
        );
        assert.match(html, /title="2026-10-07T12:00:00Z"/);
        assert.match(
            text(html),
            /via Tool · from Backlog · to Report · at Toronto · from Importer/,
        );
        assert.doesNotMatch(html.split('class="sf-meta"')[1], /Sprint/);
        assert.match(
            raw(kind === 'group' ? 'FeedGroup' : 'FeedItem', {
                item: node,
                time: () => 'October 2026',
            }),
            /October 2026/,
        );
    });
    test(`${kind} only consumes exact role tokens from the displayed grammar`, () => {
        const name = kind === 'group' ? 'FeedGroup' : 'FeedItem';
        const html = render(name, {
            item: {
                ...node,
                headline_template: ':actor posted via :instrument in :context',
                context: person('Sprint'),
            },
        });
        assert.doesNotMatch(html.split('class="sf-meta"')[1], /Tool|Sprint/);
        assert.match(
            render(name, {
                item: { ...node, headline_template: ':instrumental' },
            }),
            /sf-meta__role">via /,
        );
    });
}
test('plural meta roles preserve distinct remainder without repetition', () => {
    const item = {
        ...group,
        sample: {
            actors: [activity.actor],
            instruments: [person('Tool'), person('Other')],
        },
        distinct: { actors: 1, instruments: 4 },
    };
    assert.match(
        text(raw('FeedGroup', { item })),
        /via Tool, Other and 2 more/,
    );
    assert.doesNotMatch(
        render('FeedGroup', {
            item: { ...item, headline_template: ':instruments posted' },
        })
            .split('class="sf-meta"')[1]
            .split('<details')[0],
        /Tool|Other/,
    );
});
test('redundant activities use missing grammar to decide leftover roles', () => {
    assert.match(
        render('FeedItem', {
            item: {
                ...activity,
                instrument: person('Tool'),
                headline_template: ':instrument posted',
                redundant: true,
                missing_headline_template: ':actor posted',
            },
        }),
        /sf-meta__role">via /,
    );
});
test('calendar ladder covers midnight, year and older rungs', () => {
    const now = Date.parse('2026-10-07T00:01:00Z');
    assert.equal(
        formatTimestamp('2026-10-07T00:00:50Z', now, 'en-US'),
        'just now',
    );
    assert.match(
        formatTimestamp('2026-10-06T23:59:00Z', now, 'en-US'),
        /Yesterday/,
    );
    assert.match(formatTimestamp('2025-10-01T12:00:00Z', now, 'en-US'), /2025/);
});
test('SSR output has no clock or timezone dependence and starts no timers', () => {
    const original = Date.now;
    Date.now = () => {
        throw Error('SSR must not read the clock');
    };
    try {
        assert.match(raw('FeedStream', { items: [activity] }), /2026-10-07/);
    } finally {
        Date.now = original;
    }
});
test('Component registry forwards props, escapes text, rejects unknown and prototype names', () => {
    const options = {
        FEED_COMPONENTS: {
            'App/Message': ({ message }) => h('strong', null, message),
        },
    };
    assert.equal(
        raw(
            'ComponentBody',
            {
                payload: {
                    name: 'App/Message',
                    props: { message: '<Mapped>' },
                },
            },
            options,
        ),
        '<strong>&lt;Mapped&gt;</strong>',
    );
    for (const name of ['Unknown', 'toString', '__proto__'])
        assert.equal(raw('ComponentBody', { payload: { name } }, options), '');
});
test('registered body renderers draw app types, override core types and merge across providers', () => {
    const renderer = (Tag) => ({ payload, entityUrl }) =>
        h(Tag, { className: 'sf-app-body' }, `${payload.carrier ?? payload.content} ${entityUrl}`);
    const item = (body) => ({
        kind: 'activity', id: 'shipment', verb: 'ship', published_at: '2026-10-07T12:00:00Z', headline: 'Shipped',
        actor: null, object: { label: 'Order', url: '/orders/1', body: [body] },
    });
    const shipment = { $body: 'Acme/Shipment', $v: 1, carrier: 'UPS' };
    const draw = (body, options = {}) => raw('FeedItem', { item: item(body) }, options);
    const registered = { FEED_BODIES: { 'Acme/Shipment': renderer('em') } };

    assert.doesNotMatch(draw(shipment), /sf-app-body|sf-body-form/);
    assert.match(draw(shipment, registered), /<em class="sf-app-body">UPS \/orders\/1<\/em>/);
    const nested = renderToString(
        h(kit.FeedProvider, registered, h(kit.FeedProvider, { FEED_BODIES: { 'Acme/Invoice': renderer('b') } },
            h(kit.FeedItem, { item: item(shipment) }), h(kit.FeedItem, { item: item({ $body: 'Acme/Invoice', carrier: 'DHL' }) }))),
    );
    assert.match(nested, /<em class="sf-app-body">UPS/);
    assert.match(nested, /<b class="sf-app-body">DHL/);
    const prose = { $body: 'Storyfeed/Body/Prose', content: 'Words' };
    assert.match(draw(prose), /sf-prose/);
    const replaced = draw(prose, { FEED_BODIES: { 'Storyfeed/Body/Prose': renderer('i') } });
    assert.match(replaced, /<i class="sf-app-body">Words/);
    assert.doesNotMatch(replaced, /sf-prose/);
    for (const name of ['toString', '__proto__', 'Acme/Unknown'])
        assert.doesNotMatch(draw({ $body: name }, registered), /sf-body-form/);
});
test('a body with no renderer draws its escaped fallback line; a renderer wins', () => {
    const draw = (body, options = {}) =>
        render('FeedItem', { item: { kind: 'activity', id: 'f', published_at: '2026-10-07T12:00:00Z', headline: 'F', actor: null, object: { label: 'Order', body: [body] } } }, options);
    assert.match(draw({ $body: 'Acme/Invoice', $fallback: '<b>Invoice</b> due' }), /<div class="sf-body-form"><p class="sf-body-fallback">&lt;b&gt;Invoice&lt;\/b&gt; due<\/p><\/div>/);
    for (const fallback of [undefined, '', '   ', 42, { text: 'x' }])
        assert.doesNotMatch(draw({ $body: 'Acme/Invoice', $fallback: fallback }), /sf-body-form/);
    const registered = draw({ $body: 'Acme/Invoice', $fallback: 'Fallback' }, { FEED_BODIES: { 'Acme/Invoice': () => h('em', null, 'Drawn') } });
    assert.match(registered, /<em[^>]*>Drawn<\/em>/);
    assert.doesNotMatch(registered, /Fallback/);
    assert.doesNotMatch(draw({ $body: 'Storyfeed/Body/Prose', content: '', $fallback: 'Fallback' }), /Fallback/);
});
test('time ranges format day-first, collapse a shared month or day, and read open ends', async () => {
    const { formatRange } = await server.ssrLoadModule('/resources/js/shared/range.ts');
    const node = (starts_at, ends_at) => ({ kind: 'activity', starts_at, ends_at });
    for (const [start, end, expected] of [
        ['2026-09-30T12:00:00Z', '2026-10-09T12:00:00Z', '30 Sep – 9 Oct 2026'],
        ['2026-10-01T12:00:00Z', '2026-10-09T12:00:00Z', '1 – 9 Oct 2026'],
        ['2026-10-09T09:00:00Z', '2026-10-09T17:00:00Z', '9 Oct 2026'],
        ['2025-12-30T12:00:00Z', '2026-01-02T12:00:00Z', '30 Dec 2025 – 2 Jan 2026'],
        ['2026-10-09T12:00:00Z', null, 'from 9 Oct 2026'],
        [null, '2026-10-31T12:00:00Z', 'until 31 Oct 2026'],
        [null, null, null],
        ['not a date', '', null],
    ]) assert.equal(formatRange(node(start, end), true, 'en-US'), expected);
    assert.equal(formatRange({ kind: 'group', starts_at: '2026-10-09T12:00:00Z' }, true), null);
    const html = render('FeedItem', { item: { ...activity, starts_at: '2026-09-30T12:00:00Z', ends_at: '2026-10-09T12:00:00Z' } });
    assert.match(html, /<\/time> · <span class="sf-meta__range">30 Sep – 9 Oct 2026<\/span>/);
});
test('custom link component receives href, modal and attributes', () => {
    let received;
    raw(
        'EntityLink',
        {
            entity: {
                ...entity,
                modal: true,
                attributes: { 'data-owner': 'app' },
            },
        },
        {
            FEED_LINK: (props) => {
                received = props;
                return h('a', { href: props.href }, props.children);
            },
        },
    );
    assert.equal(received.href, '/ada');
    assert.equal(received.modal, true);
    assert.equal(received['data-owner'], 'app');
});
test('branch dividers by default, dots on request, before the named row', () => {
    const props = { items: [activity], dividers: { child: 'History' } };
    const branch = raw('FeedStream', props);
    assert.equal((branch.match(/sf-rail__branch/g) ?? []).length, 2);
    assert.doesNotMatch(branch, /sf-rail__node/);
    assert.ok(branch.indexOf('History') < branch.indexOf('Ada Lovelace'));
    const dot = raw('FeedStream', { ...props, dividerStyle: 'dot' });
    assert.equal((dot.match(/sf-rail__node/g) ?? []).length, 2);
    assert.doesNotMatch(dot, /sf-rail__branch/);
});
test('empty state, loading pager and unknown node kinds remain safe', () => {
    assert.match(raw('FeedStream', { items: [] }), /No activity yet/);
    const html = raw('FeedStream', {
        items: [{ ...activity, kind: 'future' }],
        nextCursor: 'cursor',
        loadingMore: true,
    });
    assert.match(html, /disabled="">Loading…/);
    assert.doesNotMatch(html, /Someone/);
});
test('all rail configurations preserve fallback and dense/crowd badge suppression', () => {
    for (const name of kit.RAIL_NAMES) {
        assert.deepEqual(
            kit.railFor(kit.rail(name), { actors: 0, glyph: false }),
            { disc: 'none', badge: 'none' },
        );
        // A stack keeps its verb badge; a face badge never stands for several actors.
        assert.equal(
            kit.railFor(kit.rail(name), { actors: 3, glyph: true }).badge,
            kit.rail(name).secondary === 'activity' ? 'activity' : 'none',
        );
    }
    assert.deepEqual(
        kit.railFor(kit.rail('actor'), { actors: 0, glyph: true }),
        { disc: 'activity', badge: 'none' },
    );
    assert.match(
        raw('FeedItem', {
            item: { ...activity, glyph_intent: 'app-defined' },
            rail: 'activity',
        }),
        /data-sf-intent="app-defined"/,
    );
    assert.doesNotMatch(
        raw('FeedItem', { item: activity, rail: 'activity', dense: true }),
        /sf-avatar--badge|sf-badge absolute/,
    );
    const html = raw('FeedGroup', {
        item: {
            ...group,
            sample: { actors: [person('A'), person('B'), person('C')] },
        },
        rail: 'actor',
    });
    // At most two faces, the first actor in front at the bottom-right, one letter each (ui#25).
    const pair = html.split('sf-avatars ')[1].split('sf-badge ')[0];
    assert.deepEqual([...pair.matchAll(/aria-label="([^"]+)"[^>]*sf-avatar--pair[^>]*>([^<]*)</g)].map((m) => [m[1], m[2]]), [['A', 'A'], ['B', 'B']]);
    assert.match(pair.split('sf-avatars__face')[1], /right-0 bottom-0 z-10/);
    assert.doesNotMatch(html, /padding-right/);
    // The front face keeps its verb badge, exactly once; a face badge never stands for the crowd.
    assert.equal((html.match(/sf-badge absolute/g) ?? []).length, 1);
    assert.doesNotMatch(html, /sf-avatar--badge/);
    assert.match(html, /@container\/pair/);
    // A pair's verb badge is smaller, in the same place (ui#25 (a)).
    assert.match(html, /\[&amp;:has\(&gt;\.sf-avatars\)&gt;\.sf-badge\]:\[--sf-badge-v:calc\(var\(--sf-badge,--spacing\(3\.5\)\)\*11\/14\)\] \[&amp;:has\(&gt;\.sf-avatars\)&gt;\.sf-badge\]:\[--sf-badge-anchor-v:--spacing\(2\.75\)\]/);
});
test('body discovery handles current/historical names, depth bounds and unknown tokens', () => {
    const form = { $body: 'Storyfeed/Body/File', name: 'old.pdf' };
    assert.equal(bodies.resolve([form]).length, 1);
    assert.equal(bodies.formsIn({ appKey: { nested: form } }).length, 1);
    assert.equal(
        shared.resolve([{ $body: 'toString' }, { $body: 'Unknown' }]).length,
        0,
    );
    assert.equal(
        shared.formsIn({ a: { b: { c: { d: { e: form } } } } }).length,
        0,
    );
    assert.equal(shared.imageOf({ media: { preview: {} } }), null);
});
test('group singular slots use explicit pins even when distinct=1', () => {
    for (const role of [
        'actor',
        'object',
        'target',
        'context',
        'instrument',
        'origin',
        'result',
        'location',
        'generator',
    ]) {
        const item = {
            ...group,
            actor: null,
            headline_template: `:${role}`,
            sample: { [`${role}s`]: [person('Exemplar')] },
            distinct: { [`${role}s`]: 1 },
        };
        assert.doesNotMatch(
            render('FeedGroup', { item })
                .split('class="sf-head"')[1]
                .split('class="sf-meta"')[0],
            /Exemplar/,
        );
        assert.match(
            text(
                raw('FeedGroup', {
                    item: { ...item, [role]: person('Pinned') },
                }),
            ),
            /Pinned/,
        );
    }
});
const stripMember = (n, object) => ({ ...activity, id: `member-${n}`, object });
const stripPhoto = (n) => ({ type: 'photo', id: String(n), label: `IMG_${n}.jpg`, url: `/photos/${n}`, body: [{ $body: 'Storyfeed/Body/Image', image: 'preview' }], media: { preview: { src: `/p${n}.jpg`, width: 192, height: 144 } } });
const stripAna = { type: 'person', id: 'ana', label: 'Ana Silva', url: '/people/ana', media: { icon: { src: '/ana.jpg' } } };
const stripBen = { type: 'person', id: 'ben', label: 'Ben Okafor', url: '/people/ben', media: { icon: null, initials: 'BO', color: '#438d98' } };
const stripGone = { type: 'person', id: 'cara', label: null, url: null, media: { icon: null, initials: '?', color: '#6b7280' }, tombstone: { formerType: 'person' } };
const stripDee = { type: 'person', id: 'dee', label: 'Dee Ford', url: '/people/dee', media: null };
/** A group's strip in order (a src, `name:<label>`, `tile:<initials>` or `+N`) and its links, or null when there is none. */
const stripTiles = (html) => {
    const section = html.replace(/<!--.*?-->/g, '').split('sf-media-strip ')[1]?.split(/(?<!data-)sf-toggle|(?<!data-)sf-children/)[0];
    if (section === undefined) return null;
    const tiles = [...section.matchAll(/<img[^>]+src="([^"]+)"|class="[^"]*sf-avatar--tile[^"]*"[^>]*>([^<]*)<|class="[^"]*sf-media-strip__name[^"]*"[^>]*><span[^>]*>([^<]*)<|sf-media-strip__more[^>]*>\+(\d+)</g)]
        .map((m) => m[1] ?? (m[2] !== undefined ? `tile:${m[2].trim()}` : m[3] !== undefined ? `name:${m[3].trim()}` : `+${m[4]}`));
    return { tiles, hrefs: [...section.matchAll(/href="([^"]+)"/g)].map((m) => m[1]) };
};
test('a name tile wraps between words, never with automatic hyphens', () => {
    // Ops at 390px: "Annual engage-ment, fir…" hid what told two same-titled documents apart.
    const doc = (id, url) => ({ type: 'document', id, label: `Annual engagement, ${id} quarter`, url, media: null });
    const html = raw('FeedGroup', { item: { ...group, count: 2, children: [doc('first', '/docs/1'), doc('second', null)].map((object, n) => stripMember(n, object)), children_truncated: false, sample: { actors: group.sample.actors } } });
    const tiles = [...html.matchAll(/class="(sf-media-strip__name [^"]*)"><span class="([^"]+)">/g)];
    assert.equal(tiles.length, 2);
    // Three lines, or four when the tile has room for them; a long word breaks only when it alone is too wide.
    for (const [, tile, label] of tiles) {
        assert.match(tile, /(^| )@container( |$)/);
        assert.match(label, /(^| )line-clamp-3( |$)/);
        assert.match(label, /(^| )@min-\[3\.9rem\]:line-clamp-4( |$)/);
        assert.match(label, /(^| )break-words( |$)/);
        assert.doesNotMatch(label, /hyphens/);
    }
});
test('a group strip previews what its members\' rows show: a picture they draw, else a name tile (ui#47)', () => {
    const draw = (objects, count = objects.length) => stripTiles(raw('FeedGroup', { item: { ...group, count, children: objects.map((object, n) => stripMember(n, object)), children_truncated: false, sample: { actors: group.sample.actors } } }));
    // A picture only from an Image body the row draws; a declared icon alone is a name tile. Past four tiles, three and "+N" from the count.
    assert.deepEqual(draw([stripPhoto(1), stripAna, stripBen, stripPhoto(2), stripPhoto(3), stripPhoto(4)]),
        { tiles: ['/p1.jpg', 'name:Ana Silva', 'name:Ben Okafor', '+3'], hrefs: ['/photos/1', '/people/ana', '/people/ben'] });
    assert.deepEqual((draw([stripPhoto(1), stripAna, stripBen, stripPhoto(2)])).tiles, ['/p1.jpg', 'name:Ana Silva', 'name:Ben Okafor', '/p2.jpg']);
    // Members the server didn't ship still count.
    assert.deepEqual((draw([stripPhoto(1), stripBen], 9)).tiles, ['/p1.jpg', 'name:Ben Okafor', '+7']);
    // Jasper: Erica's orders read "Order #2033 / #2032 / #2031", never three "O2" initials.
    const order = (n) => ({ type: 'order', id: String(n), label: `Order #${n}`, url: `/orders/${n}`, media: { icon: null, initials: 'O2', color: '#438d98' } });
    const orders = draw([order(2033), order(2032), order(2031)]);
    assert.deepEqual(orders, { tiles: ['name:Order #2033', 'name:Order #2032', 'name:Order #2031'], hrefs: ['/orders/2033', '/orders/2032', '/orders/2031'] });
    assert.doesNotMatch(raw('FeedGroup', { item: { ...group, count: 3, children: [order(2033), order(2032), order(2031)].map((object, n) => stripMember(n, object)), sample: { actors: group.sample.actors } } }).split(/(?<!data-)sf-children/)[0], /sf-avatar--tile/);
    // An Image body naming the icon slot is drawn by the row, so its icon is a picture tile.
    const iconed = (id) => ({ type: 'product', id, label: id, url: `/products/${id}`, body: [{ $body: 'Storyfeed/Body/Image', image: 'icon' }], media: { icon: { src: `/${id}.svg` } } });
    assert.deepEqual((draw([iconed('mug'), iconed('tote')])).tiles, ['/mug.svg', '/tote.svg']);
    // A deleted entity keeps its label, unlinked; one with no label has nothing to preview, so "+N" counts it.
    const removed = { ...stripGone, label: 'Cara Diaz' };
    assert.deepEqual(draw([stripBen, removed, stripDee]), { tiles: ['name:Ben Okafor', 'name:Cara Diaz', 'name:Dee Ford'], hrefs: ['/people/ben', '/people/dee'] });
    assert.deepEqual(draw([stripBen, stripGone, stripDee]), { tiles: ['name:Ben Okafor', 'name:Dee Ford', '+1'], hrefs: ['/people/ben', '/people/dee'] });
    // A member that features nothing has no tile, but is counted.
    assert.deepEqual((draw([stripBen, stripPhoto(1), null])).tiles, ['name:Ben Okafor', '/p1.jpg', '+1']);
    // Identical tiles, or nothing featured (never the actor), draw no strip.
    assert.equal(draw([stripBen, stripBen, stripBen]), null);
    assert.equal(draw([null, null]), null);
    // Several actors featuring one entity draw no strip: the headline names them and the rail shows them.
    const fair = { type: 'place', id: 'fair', label: 'Fun Fair', url: '/fair' };
    assert.equal(stripTiles(raw('FeedGroup', { item: { ...group, count: 3, children: [0, 1, 2].map((n) => ({ ...stripMember(n, fair), actor: { ...activity.actor, id: `a${n}` } })), sample: { actors: [stripAna, stripBen, stripDee], featured: [fair, fair, fair] }, distinct: { actors: 3, featured: 3 } } })), null);
    // Jasper (ui#27): "+N" opens the group like "Show all N"; a static group keeps a plain tile.
    const six = { ...group, count: 6, children: [stripPhoto(1), stripAna, stripBen, stripPhoto(2), stripPhoto(3), stripPhoto(4)].map((object, n) => stripMember(n, object)), children_truncated: false, sample: { actors: group.sample.actors } };
    const live = raw('FeedGroup', { item: six });
    const button = live.match(/<button[^>]*sf-media-strip__more[^>]*>|<button[^>]*aria-label="\+3, Show all 6"[^>]*>/)[0];
    assert.match(button, /aria-label="\+3, Show all 6"/, "the +N tile's name starts with its visible text (WCAG 2.5.3)");
    assert.match(button, /aria-expanded="false"/);
    const controls = button.match(/aria-controls="([^"]+)"/)[1];
    assert.ok(live.includes(`id="${controls}"`), 'the +N tile controls the members');
    assert.doesNotMatch(raw('FeedGroup', { item: six, interactive: false }), /<button[^>]*sf-media-strip__more/);
    // ui#126: "Show all N" only when expanding reveals something: shown at 3 members with 2 tiles, hidden at 2 with 2.
    const members = (objects) => ({ ...group, count: objects.length, children: objects.map((object, n) => stripMember(n, object)), children_truncated: false, sample: { actors: group.sample.actors } });
    const three = raw('FeedGroup', { item: members([stripPhoto(1), stripPhoto(2), null]) });
    assert.match(three, /Show all 3/);
    assert.match(three, /data-sf-toggle/);
    const two = raw('FeedGroup', { item: members([stripPhoto(1), stripPhoto(2)]) });
    assert.doesNotMatch(two, /Show all|data-sf-toggle|<details/);
    assert.match(two, /data-sf-children[^>]*hidden print:block/);
});
test('native details open unnamed groups, preserve truncated totals and independent child rails', () => {
    const html = raw('FeedGroup', {
        item: { ...group, headline_template: null },
        rail: 'actor',
        childRail: 'activity-only',
    });
    assert.match(html, /<details[^>]+open=""/);
    assert.match(
        text(html).replace(/<!--.*?-->/g, ''),
        /…and 35 more not shown/,
    );
    const child = html.split('sf-children mt-3')[1];
    assert.match(child, /sf-icon/);
    assert.doesNotMatch(child, /class="sf-avatar |sf-badge absolute/);
});
test('files retain names, decimal sizes and MIME labels without guessing extensions', () => {
    for (const [size, expected] of [
        [21_000_000, '21 MB'],
        [76_000, '76 KB'],
        [2_516_582, '2.5 MB'],
        [0, '0 bytes'],
    ])
        assert.ok(
            text(
                raw('FileAttachment', {
                    payload: {
                        name: 'report.csv',
                        size,
                        mediaType: 'text/csv',
                    },
                }),
            ).includes(`report.csv Spreadsheet (CSV) · ${expected}`),
        );
    assert.equal(
        text(raw('FileAttachment', { payload: { name: 'design.fig' } })),
        'design.fig',
    );
    assert.match(
        raw(
            'FileAttachment',
            { payload: { name: 'design.fig', mediaType: 'application/pdf' } },
            { FEED_FILE_LABELLER: () => '<Figma>' },
        ),
        /&lt;Figma&gt;/,
    );
    assert.match(
        raw(
            'FileAttachment',
            { payload: { mediaType: 'application/pdf' } },
            { FEED_FILE_LABELLER: () => null },
        ),
        /PDF/,
    );
});
test('rich prose shares sanitizer and verbatim escapes all source', () => {
    const content =
        '<script>alert(1)</script><a href="javascript:alert(1)">link</a><strong>safe</strong>';
    const html = raw('Prose', { payload: { content, mediaType: 'text/html' } });
    assert.doesNotMatch(html, /<script|javascript:/);
    assert.match(html, /<strong>safe<\/strong>/);
    assert.match(
        raw('Prose', { payload: { content, verbatim: true } }),
        /&lt;script&gt;/,
    );
});

const gfmSource = '| a | b |\n|:--|--:|\n| 1 | 2 |\n\n~~gone~~ ~one~ www.example.com\n\n- [x] done\n- [ ] todo';
const gfmExpected = [
    '<table> <thead> <tr> <th align="left">a</th> <th align="right">b</th> </tr> </thead> <tbody> <tr> <td align="left">1</td> <td align="right">2</td> </tr> </tbody> </table>',
    '<p><del>gone</del> <del>one</del> <a href="http://www.example.com">www.example.com</a></p>',
    '<ul> <li><input type="checkbox" disabled checked /> done</li> <li><input type="checkbox" disabled /> todo</li> </ul>',
];
const serverTasks = '<ul>\n<li><input checked="" disabled="" type="checkbox"> shipped</li>\n<li><input disabled="" type="checkbox"> next</li>\n</ul>\n<p><input type="checkbox"> <input type="text" value="x"> <input type="checkbox" checked></p>';
test('Prose Markdown renders GitHub-flavoured Markdown, identical to Blade', () => {
    const payload = { content: gfmSource, mediaType: 'text/markdown' };
    const html = (raw('Prose', { payload })).replace(/\s+/g, ' ');
    for (const expected of gfmExpected) assert.ok(html.includes(expected), expected);
});
test('server-rendered task lists keep only their disabled checkboxes', () => {
    const payload = { content: serverTasks, mediaType: 'text/html' };
    const html = (raw('Prose', { payload })).replace(/\s+/g, ' ');
    assert.ok(html.includes('<li><input type="checkbox" disabled checked /> shipped</li> <li><input type="checkbox" disabled /> next</li>'));
    assert.equal(html.match(/<input/g).length, 2);
});
test('rich prose and ItemList render inside Typography prose at the feed size', () => {
    for (const [name, payload] of [
        ['Prose', { content: '- One', mediaType: 'text/markdown' }],
        ['ItemList', { items: ['One'] }],
    ]) {
        const html = raw(name, { payload });
        assert.match(html, /class="[^"]*\bprose max-w-none text-\[length:var\(--text-sm\)\][^"]*"/);
        assert.doesNotMatch(html, /\bprose-(sm|base|lg|xl|2xl)\b/);
    }
});
test('only a slim Excerpt v2 without truncated is truncated; v1 and v3 without it are whole', () => {
    assert.match(raw('Excerpt', { payload: { $v: 2, text: 'Part' } }), /aria-hidden="true">…/);
    assert.doesNotMatch(raw('Excerpt', { payload: { $v: 2, text: 'Whole', truncated: false } }), /…/);
    assert.doesNotMatch(raw('Excerpt', { payload: { $v: 1, text: 'Hand-written' } }), /…/);
    assert.doesNotMatch(raw('Excerpt', { payload: { $v: 3, text: 'Whole' } }), /…/);
    assert.match(raw('Excerpt', { payload: { $v: 3, text: 'Part', truncated: true } }), /aria-hidden="true">…/);
    assert.doesNotMatch(raw('Excerpt', { payload: { text: 'Unversioned' } }), /…/);
});
test('Table draws inside prose with a tfoot, escaped cells that keep line breaks, links and an empty mark', () => {
    const payload = { $body: 'Storyfeed/Body/Table', title: 'Order <1042>', headers: ['Item', 'Price'],
        rows: [['Delivery to\n12 Harbour Street', '<b>$0</b>'], [{ label: 'Seats', href: '/seats' }, null], [{ label: 'Owned', href: null }], 'not a row'],
        footer: [['Total', 49.5]] };
    assert.match(raw('Table', { payload, entityUrl: '/orders/1' }), /class="sf-table__prose [^"]*\bprose [^"]*max-w-none text-\[length:var\(--text-sm\)\][^"]*\[&amp;_:is\(th,td\)\]:whitespace-pre-line/);
    const html = render('Table', { payload, entityUrl: '/orders/1' });
    for (const expected of [
        '<figcaption class="sf-table__title">Order &lt;1042&gt;</figcaption>',
        '<thead><tr><th>Item</th><th>Price</th></tr></thead>',
        '<tr><td>Delivery to\n12 Harbour Street</td><td>&lt;b&gt;$0&lt;/b&gt;</td></tr>',
        '<tr><td><a href="/seats" class="sf-entity">Seats</a></td><td><span class="sf-table__empty">—</span></td></tr>',
        '<tr><td><a href="/orders/1" class="sf-entity">Owned</a></td>',
        '<tfoot><tr><td>Total</td><td>49.5</td></tr></tfoot>',
    ]) assert.ok(html.includes(expected), expected);
    const slim = render('Table', { payload: { rows: [['a', 'b'], ['c']] } });
    assert.ok(slim.includes('<tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td><span class="sf-table__empty">—</span></td></tr></tbody>'), slim);
    assert.doesNotMatch(slim, /<thead|<tfoot|<figcaption/);
    assert.equal(render('Table', { payload: { headers: ['A'] } }), '');
});
test('Code draws escaped source inside prose with an optional title and highlighter language', () => {
    const payload = { $body: 'Storyfeed/Body/Code', title: 'Diff <1>', language: 'diff', source: "if (a < b && b > 0) {\n  <script>alert('x')</script>\n}\n" };
    const html = raw('Code', { payload });
    assert.match(html, /sf-code__prose prose/);
    assert.match(html, /<figcaption[^>]*>Diff &lt;1&gt;<\/figcaption>/);
    assert.ok(html.includes('<code class="language-diff">if (a &lt; b &amp;&amp; b &gt; 0) {\n  &lt;script&gt;alert(&#x27;x&#x27;)&lt;/script&gt;\n}\n</code></pre>'));
    const bare = raw('Code', { payload: { source: '0' } });
    assert.match(bare, /<code>0<\/code>/);
    assert.doesNotMatch(bare, /language-|<figcaption/);
    assert.match(raw('Code', { payload: { source: '', title: '', language: '' } }), /<code><\/code><\/pre>/);
    const quoted = raw('Code', { payload: { title: '0', language: 'x" onclick="bad', source: 'text' } });
    assert.match(quoted, />0<\/figcaption>/);
    assert.match(quoted, /language-x&quot; onclick=&quot;bad/);
    assert.doesNotMatch(quoted, / onclick="bad/);
    const feed = raw('FeedItem', { item: { ...activity, object: { ...entity, body: [{ ...payload, $fallback: 'Not the code' }] } } });
    assert.match(feed, /language-diff/);
    assert.doesNotMatch(feed, /Not the code/);
});
test('Callout frames escaped text, maps the five intents and draws unknown intents as note', () => {
    for (const intent of ['note', 'info', 'success', 'warning', 'danger', 'warm', '__proto__', '', null, undefined]) {
        const expected = ['info', 'success', 'warning', 'danger'].includes(intent) ? intent : 'note';
        const html = render('Callout', { payload: { title: 'Caution <1>', content: '<b>Backup</b> & ready.\nNext line.', intent } });
        assert.equal(html, `<aside data-sf-intent="${expected}" class="sf-callout"><p class="sf-callout__title">Caution &lt;1&gt;</p><p class="sf-callout__content">&lt;b&gt;Backup&lt;/b&gt; &amp; ready.\nNext line.</p></aside>`);
    }
    const bare = raw('Callout', { payload: { content: '0' } });
    assert.match(bare, /data-sf-intent="note"/);
    assert.match(bare, />0<\/p>/);
    assert.doesNotMatch(bare, /sf-callout__title/);
    const feed = raw('FeedItem', { item: { ...activity, data: { note: { $body: 'Storyfeed/Body/Callout', content: 'Ready', intent: 'success', $fallback: 'Not the note' } } } });
    assert.match(feed, /data-sf-intent="success"/);
    assert.doesNotMatch(feed, /Not the note/);
});
test('a call to action draws one button; modal reaches a host link, attributes are filtered, href-less goes to the entity', () => {
    const action = (href, extra = {}) => ({ label: 'See <it>', link: { href, modal: false, attributes: {}, ...extra } });
    const draw = (payload, options = {}) => render('CallToAction', { payload, entityUrl: '/roadmap' }, options);
    assert.equal(draw({ subject: 'The countdown', content: 'Five milestones.', action: action('/next', { modal: true, attributes: { target: '_blank', onclick: 'x' } }) }),
        '<div class="sf-cta"><p class="sf-cta__subject">The countdown</p><p class="sf-cta__content">Five milestones.</p><a target="_blank" href="/next" data-sf-cta-action="" class="sf-cta__action">See &lt;it&gt;<span aria-hidden="true">→</span></a></div>');
    assert.equal(draw({ action: action('/next') }), '<a href="/next" data-sf-cta-action="" class="sf-cta__action">See &lt;it&gt;<span aria-hidden="true">→</span></a>');
    assert.match(draw({ content: 'Mine', action: action(null) }), /href="\/roadmap"/);
    assert.equal(draw({ subject: 'Heading', action: { link: { href: '/x' } } }), '<div class="sf-cta"><p class="sf-cta__subject">Heading</p></div>');
    assert.equal(draw({ action: { label: 'No link' } }), '');
    const HostLink = ({ href, modal, children }) => h('a', { href, 'data-modal': String(modal ?? false) }, children);
    assert.match(draw({ action: action('/next', { modal: true }) }, { FEED_LINK: HostLink }), /data-modal="true"/);
    assert.match(draw({ action: action('/next') }, { FEED_LINK: HostLink }), /data-modal="false"/);
});
test('links read core 0.17\'s `link` and core 0.16\'s keys; modal reaches a host link only', async () => {
    const links = await server.ssrLoadModule('/resources/js/shared/link.ts');
    const fresh = { ...entity, url: undefined, modal: undefined, link: { href: '/orders/1', modal: true, attributes: { target: '_blank', onclick: 'x' } } };
    const legacy = { ...entity, url: '/orders/1', modal: true, attributes: { target: '_blank', onclick: 'x' } };
    const HostLink = ({ href, modal, children }) => h('a', { href, 'data-modal': String(modal) }, children);
    for (const shape of [fresh, legacy]) {
        const plain = raw('EntityLink', { entity: shape });
        assert.match(plain, /<a target="_blank" href="\/orders\/1"/);
        assert.doesNotMatch(plain, /modal|onclick/);
        assert.match(raw('EntityLink', { entity: shape }, { FEED_LINK: HostLink }), /data-modal="true"/);
        // An href-less body link is the entity's own and adds its attributes.
        const list = raw('ItemList', { payload: { items: [{ label: 'Own', href: null, modal: false, attributes: { rel: 'x' } }] }, entityLink: links.entityLink(shape) });
        assert.match(list, /href="\/orders\/1"/);
    }
});
test('flowing text is never capped; only code and verbatim blocks scroll at --sf-prose-max-h', () => {
    const cap = 'max-h-[var(--sf-prose-max-h,--spacing(96))]';
    assert.ok(raw('Prose', { payload: { content: 'code', verbatim: true } }).includes(`sf-verbatim m-0 ${cap} overflow-auto`));
    const rich = raw('Prose', { payload: { content: '**Rich**', mediaType: 'text/markdown' } });
    assert.ok(rich.includes(`[&amp;_pre]:${cap}`));
    assert.ok(!rich.includes(`sf-rich-text ${cap}`));
    assert.ok(!raw('Prose', { payload: { content: 'Plain' } }).includes(cap));
    const table = raw('Table', { payload: { rows: [['a']] } });
    assert.ok(!table.includes(cap) && table.includes('overflow-x-auto'));
});

test('a body\'s maximum height sets its wrapper: a length caps any body, none lifts the block cap too', () => {
    const draw = (body) => raw('FeedItem', { item: { kind: 'activity', id: 'm', published_at: '2026-10-07T12:00:00Z', headline: 'M', actor: null, object: { label: 'O', body: [body] } } }).match(/<div class="sf-body-form[^"]*"[^>]*>/)[0];
    const list = { $body: 'Storyfeed/Body/ItemList', items: ['One'] };
    const prose = { $body: 'Storyfeed/Body/Prose', content: 'Words' };
    assert.doesNotMatch(draw(list), /style=|max-h-\(--sf-body-max-h\)/);
    const capped = draw({ ...prose, $meta: { maxHeight: '10rem' } });
    assert.match(capped, /max-h-\(--sf-body-max-h\) overflow-y-auto/);
    assert.match(capped, /style="--sf-prose-max-h:none;--sf-body-max-h:10rem"/);
    assert.match(capped, /tabindex="0"/i);
    const none = draw({ ...prose, $meta: { maxHeight: 'none' } });
    assert.match(none, /style="--sf-prose-max-h:none"/);
    assert.doesNotMatch(none, /overflow-y-auto/);
    assert.match(draw({ ...list, $meta: { maxHeight: '8rem', other: 'x' } }), /--sf-body-max-h:8rem/);
    assert.doesNotMatch(draw({ ...list, $maxHeight: '6rem' }), /style=/);
    assert.doesNotMatch(draw({ ...prose, $meta: { other: 'x' } }), /style=/);
    for (const invalid of ['10rem;background:red', 'expression(alert(1))', 'NONE', '', 42])
        assert.doesNotMatch(draw({ ...prose, $meta: { maxHeight: invalid } }), /style=/);
});

test('ItemList states overflow conjunction and owning URL fallback', () => {
    assert.match(
        text(raw('ItemList', { payload: { items: ['First'], totalItems: 3 } })),
        /Firstand 2 more/,
    );
    assert.match(
        raw('ItemList', {
            payload: { items: [{ label: 'Owned' }] },
            entityUrl: '/owner',
        }),
        /href="\/owner"/,
    );
});
test('MediaObject draws an inline image as given; an empty src draws no img', () => {
    const draw = (payload) => raw('MediaObject', { payload });
    const html = draw({ subject: 'Storyfeed', image: { src: '/share.png', alt: 'The share card', width: 1200, height: 630 } });
    assert.match(html, /src="\/share\.png"/);
    assert.match(html, /alt="The share card"/);
    assert.match(html, /width="1200"/);
    assert.match(html, /height="630"/);
    assert.match(html, /--sf-picture-ratio:1\.9048/);
    assert.match(draw({ subject: 'Storyfeed', image: { src: '/share.png' } }), /alt=""/);
    for (const image of [{ src: '' }, { alt: 'Nothing to draw' }, { src: null }]) {
        const empty = draw({ subject: 'Storyfeed', image });
        assert.match(empty, /Storyfeed/);
        assert.doesNotMatch(empty, /<img|sf-media-object__image/);
    }
});

test('a card picture keeps its shape: clamped declared ratio, whole when undeclared, square icon', () => {
    const draw = (slot, image) => raw('MediaObject', { payload: { subject: 'Post', image: slot }, entityMedia: { [slot]: { src: '/p', ...image } } });
    const frame = (html) => html.match(/<div class="(sf-media-object__image[^"]*)"(?: style="([^"]*)")?/).slice(1);
    for (const [image, ratio] of [[{ width: 1200, height: 630 }, '1.9048'], [{ width: 800, height: 800 }, '1'], [{ width: 600, height: 1200 }, '1'], [{ width: 3000, height: 1000 }, '2']]) {
        const [classes, style] = frame(draw('preview', image));
        assert.match(classes, /\bh-16\b/);
        assert.equal(style, `--sf-picture-ratio:${ratio}`);
    }
    const free = draw('preview', {});
    assert.match(frame(free)[0], /\bw-24\b/);
    assert.match(free, /\[&amp;_img\]:object-contain!/);
    const icon = frame(draw('icon', { width: 1200, height: 630 }));
    assert.match(icon[0], /\bw-16\b/);
    assert.ok(!icon[1]);
});
test('MediaObject below follows prose; host placement applies to automatic bodies', () => {
    const props = {
        payload: { subject: 'Post', content: 'Words', image: 'preview' },
        entityMedia: photo('/photo').media,
    };
    const below = raw('MediaObject', { ...props, imagePlacement: 'below' });
    assert.ok(below.indexOf('Words') < below.indexOf('src="/photo"'));
    assert.doesNotMatch(below, /sf-media-object__image/);
    assert.match(raw('MediaObject', props), /sf-media-object__image/);
    const auto = raw(
        'FeedItem',
        {
            item: {
                ...activity,
                object: {
                    ...photo('/automatic'),
                    body: [
                        {
                            $body: 'Storyfeed/Body/MediaObject',
                            ...props.payload,
                        },
                    ],
                },
            },
        },
        { FEED_MEDIA_OBJECT_PLACEMENT: 'below' },
    );
    assert.doesNotMatch(auto, /sf-media-object__image/);
});
test('figure MediaObjects and file chips are opt-in; the default keeps the card and line', () => {
    const payload = { subject: 'Night market', content: 'Lanterns', footnote: 'Photo by Ada', image: 'preview', files: [{ href: '/f.tif', name: 'f.tif' }] };
    const file = { payload: { name: 'layout.pdf', mediaType: 'application/pdf' } };
    const card = raw('MediaObject', { payload, entityMedia: photo('/figure').media });
    assert.match(card, /class="sf-media-object mt-1\.5[^"]*rounded-lg[^"]* p-3 \[--text-sm:0\.875em\] \[--text-xs:0\.75em\]"/);
    assert.match(card, /line-clamp-3/);
    assert.match(raw('FileAttachment', file), /^<p class="sf-file m-0 text-sm text-muted-foreground \[--text-sm:0\.875em\] \[--text-xs:0\.75em\]">layout\.pdf/);
    const figure = raw('MediaObject', { payload, entityMedia: photo('/figure').media }, { FEED_MEDIA_OBJECT_PLACEMENT: 'figure' });
    const root = figure.match(/class="(sf-media-object [^"]*)"/)[1];
    assert.match(root, /\bmax-w-md\b/);
    assert.doesNotMatch(root, /(^| )(rounded|border|bg-|p-3)/);
    assert.doesNotMatch(figure, /line-clamp-3|sf-media-object__image/);
    assert.match(figure, /class="sf-media[^"]*mt-0! max-h-72 w-full! max-w-none! rounded-md! border border-border"[^>]*><img[^>]*src="\/figure"/);
    assert.match(figure, /sf-prose order-2 mt-1\.5[^"]*sf-media-object__content/);
    assert.match(figure, /sf-media-object__footnote order-3 mt-1/);
    assert.match(figure, /sf-media-object__attachments order-4 mt-1\.5/);
    assert.doesNotMatch(figure, /<svg/);
    for (const chip of [raw('FileAttachment', file, { FEED_FILE_APPEARANCE: 'chip' }), raw('FileAttachment', { ...file, appearance: 'chip' })])
        assert.match(chip, /^<p class="sf-file mx-0 -mt-0\.5 mb-0 inline-flex[^"]*border border-border bg-muted\/40[^"]*"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>layout\.pdf/);
});
test('body and annotation render props receive activities and groups', () => {
    for (const item of [activity, group]) {
        const html = raw('FeedStream', {
            items: [item],
            body: ({ node }) => h('b', null, `Body ${node.id}`),
            annotations: ({ node }) => h('i', null, `Note ${node.id}`),
        });
        assert.match(html, new RegExp(`Body ${item.id}`));
        assert.match(html, new RegExp(`Note ${item.id}`));
    }
});
for (const file of ['sample-payload', 'body-payload', 'cases']) {
    const data = JSON.parse(
        await readFile(`workbench/vue/${file}.json`, 'utf8'),
    );
    const cases =
        file === 'cases'
            ? data
            : [{ name: file, items: Array.isArray(data) ? data : data.items }];
    for (const example of cases)
        test(`SSR fixture: ${example.name}`, () => {
            assert.match(
                raw(
                    'FeedStream',
                    {
                        items: example.items,
                        rail: example.rail,
                        childRail: example.childRail,
                        grouped: example.grouped ?? false,
                    },
                    { FEED_NOW: 1 },
                ),
                /sf-feed/,
            );
        });
}

test('null time render prop omits empty metadata but preserves leftover roles', () => {
    for (const item of [activity, group]) {
        const name = item.kind === 'activity' ? 'FeedItem' : 'FeedGroup';
        const html = render(name, { item, time: () => null });
        assert.doesNotMatch(html.split('<details')[0], /sf-meta/);
        assert.match(
            render(name, {
                item: { ...item, instrument: person('Tool') },
                time: () => null,
            }),
            /sf-meta__role/,
        );
    }
});

test('time render props preserve zero and suppress whitespace/empty fragments', () => {
    assert.match(render('FeedItem', { item: activity, time: () => 0 }), /sf-meta">0/);
    assert.doesNotMatch(render('FeedItem', { item: activity, time: () => '   ' }), /sf-meta/);
});

test('an Image body naming the icon slot draws as the linked thumbnail through host link and media seams', () => {
    const object = { ...entity, url: '/dishes/7', media: { icon: { src: '/dal-icon.jpg', width: 64, height: 64 } }, attributes: { target: '_blank', 'data-route': 'dish', href: '/wrong', onClick: 'bad()', 'bad name': 'bad', nested: {} }, body: [{ $body: 'Storyfeed/Body/Image', image: 'icon', alt: 'Dal' }, { $body: 'Storyfeed/Body/KeyValue', items: [{ key: 'Status', value: 'Ready' }] }] };
    const item = { ...activity, object };
    const props = { items: [item], grouped: false };
    const html = raw('FeedStream', props, { FEED_LINK: props => h('a', { ...props, 'data-router': 'host' }) });
    const frame = html.split('sf-object-media')[1];
    assert.match(frame, /href="\/dishes\/7"/);
    assert.match(frame, /target="_blank"/);
    assert.match(frame, /data-route="dish"/);
    assert.match(frame, /data-router="host"/);
    assert.match(frame, /alt="Dal"/);
    assert.ok(frame.indexOf('dal-icon.jpg') < frame.indexOf('Status'), 'the other bodies sit beside the thumbnail');
    assert.doesNotMatch(frame, /\/wrong|onClick|bad name|nested|\bsf-image(?:\s|")/);
    let received;
    assert.match(raw('FeedStream', props, { FEED_MEDIA: props => { received = props; return h('button', { className: props.className }, 'Lightbox'); } }), /Lightbox/);
    assert.equal(received.href, '/dishes/7');
    assert.equal(received.image.src, '/dal-icon.jpg');
    assert.deepEqual(received.linkAttributes, { target: '_blank', 'data-route': 'dish' });
    assert.match(received.className, /size-10!/);
    const unlinked = raw('FeedItem', { item: { ...item, object: { ...object, url: null } } });
    assert.doesNotMatch(unlinked.split('sf-object-media')[1], /<a|target="_blank"/);
});

test('a row shows no picture its bodies did not ask for', () => {
    const icon = { src: '/dal-icon.jpg', width: 64, height: 64 };
    const object = { ...entity, url: '/dishes/7', media: { icon, preview: { src: '/dal.jpg' } }, body: [{ $body: 'Storyfeed/Body/KeyValue', items: [{ key: 'Status', value: 'Ready' }] }] };
    for (const node of [activity, group]) {
        const html = raw('FeedStream', { items: [{ ...node, object }], grouped: false });
        assert.doesNotMatch(html, /sf-object-media|<img/);
        if (node === activity) assert.match(html, /Status/);
    }
    const preview = raw('FeedItem', { item: { ...activity, object: { ...object, body: [{ $body: 'Storyfeed/Body/Image', image: 'preview' }] } } });
    assert.match(preview, /sf-image/);
    assert.doesNotMatch(preview, /sf-object-media/);
    const own = raw('FeedItem', { item: { ...activity, object: { ...object, body: [{ $body: 'Storyfeed/Body/Image', image: 'icon' }] } } }, { FEED_BODIES: { 'Storyfeed/Body/Image': () => h('p', null, 'App image') } });
    assert.match(own, /App image/);
    assert.doesNotMatch(own, /sf-object-media/);
});

test('feed retains static collapsed members for print and preserves native interactive print rules', () => {
    const html = raw('FeedStream', { items: [group], interactive: false, collapsed: true });
    assert.match(html, /class="(?=[^"]*sf-children)(?=[^"]*hidden print:block)/);
    assert.match(html.split(/(?<!data-)sf-children/)[1], /Ada Lovelace/);
    assert.doesNotMatch(html, /<details|<summary/);
    const open = raw('FeedStream', { items: [group], interactive: false });
    assert.doesNotMatch(open, /hidden print:block|<summary/);
    const interactive = raw('FeedStream', { items: [group], collapsed: true });
    assert.match(interactive, /<details/);
    assert.match(interactive, /print:\[&amp;::details-content\]:block/);
    assert.match(interactive.split(/(?<!data-)sf-children/)[1], /Ada Lovelace/);
});

test('groups render without retired fields and ignore unknown extra keys', () => {
    for (const headline of [{ headline_template: ':count updates' }, { headline_template: null, headline: 'Updates' }, { headline_template: null }]) {
        const item = { ...group, ...headline };
        for (const key of ['phrases', 'phrases_truncated', 'period']) assert.equal(Object.hasOwn(item, key), false);
        const html = raw('FeedStream', { items: [item], grouped: false });
        assert.match(html, /sf-head|sf-children/);
        assert.equal(raw('FeedStream', { items: [{
            ...item, phrases: [{ headline_template: 'Retired sentence', count: 36 }],
            phrases_truncated: true, period: 'day', future_field: { unknown: true },
        }], grouped: false }), html);
    }
});


test('MediaObject footnotes stand alone, resolve links and keep strings unlinked', () => {
    for (const [footnote, entityUrl, href] of [
        [{ label: 'See full discussion', href: '/discussion' }, '/current', '/discussion'],
        [{ label: 'See full discussion', href: null }, '/current', '/current'],
        [{ label: 'See full discussion', href: null }, null, null],
        ['See full discussion', '/current', null],
    ]) {
        const html = raw('MediaObject', { payload: { footnote }, entityUrl });
        assert.match(html, /<p class="sf-media-object__footnote mt-0.5 mb-0 text-xs leading-\[1.6\] text-muted-foreground \[--text-sm:0\.875em\] \[--text-xs:0\.75em\]">/);
        assert.match(html, /See full discussion/);
        assert.doesNotMatch(html, /<div|border-border|bg-muted|p-3/);
        if (href) assert.ok(html.includes(`href="${href}"`));
        else assert.doesNotMatch(html, /<a/);
    }
    assert.equal(raw('MediaObject', { payload: {} }), '');
    const html = raw('MediaObject', { payload: { content: 'Discussion summary', footnote: { label: 'Read more', href: '/discussion' } } });
    assert.ok(html.includes('<div class="sf-media-object mt-1.5 flex min-w-0 max-w-128 flex-wrap items-start gap-3 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] p-3 [--text-sm:0.875em] [--text-xs:0.75em]">'));
    assert.match(html, /sf-media-object__content[^>]*>Discussion summary/);
    assert.match(html, /sf-media-object__footnote[^>]*><a href="\/discussion"[^>]*>Read more<\/a><\/p>/);
});

test('a long headline wraps inside its column instead of running off a narrow feed', () => {
    const html = raw('FeedItem', { item: { ...activity, headline_template: null, headline: 'IMG_20260814_120000_HDR_PANORAMA_KITCHEN.jpg' } });
    assert.match(html, /class="sf-headline[^"]*\[overflow-wrap:anywhere\]/);
});

test("an Image body draws its own picture, else the slot it names, custom slots included", async () => {
    const media = { icon: { src: '/icon.svg' }, preview: { src: '/preview.jpg', width: 160, height: 100 }, slots: { sparkline: { src: 'data:image/svg+xml,%3Csvg%2F%3E', width: 120, height: 24 } } };
    const draw = (body, entityMedia = media) => raw('Image', { payload: { $body: 'Storyfeed/Body/Image', ...body }, entityMedia });
    // Its own picture, at its declared size, needing no entity; it wins over a slot.
    const own = { $v: 3, src: 'https://cdn.example.com/day-3.jpg', width: 1200, height: 800, alt: 'Cabinets installed', caption: 'Day 3' };
    const html = await draw(own, null);
    for (const part of ['src="https://cdn.example.com/day-3.jpg"', 'width="1200"', 'height="800"', 'alt="Cabinets installed"', 'Day 3']) assert.ok(html.includes(part), part);
    assert.doesNotMatch(await draw({ ...own, image: 'preview' }), /\/preview\.jpg/);
    // A slot: built in, or custom under media.slots.
    assert.match(await draw({ $v: 3, image: 'preview' }), /src="\/preview\.jpg"[^>]*width="160"|width="160"[^>]*src="\/preview\.jpg"/);
    const custom = await draw({ $v: 3, image: 'slots.sparkline' });
    for (const part of ['src="data:image/svg+xml,%3Csvg%2F%3E"', 'width="120"', 'height="24"']) assert.ok(custom.includes(part), part);
    // v1 and v2 rows naming nothing still show the preview; v3 names its slot always.
    assert.match(await draw({}), /\/preview\.jpg/);
    assert.match(await draw({ $v: 2 }), /\/preview\.jpg/);
    for (const body of [{ $v: 3 }, { $v: 3, image: 'slots.missing' }, { $v: 3, image: 'slots.bad name' }, { image: 'url' }]) assert.doesNotMatch(await draw(body), /<img/, JSON.stringify(body));
    // Before v3 a body stored no picture of its own: a stray src is not read.
    assert.doesNotMatch(await draw({ $v: 2, src: '/not-yet.jpg' }), /not-yet/);
});

test("an Image body naming a slot takes the slot's alt when it has none of its own", async () => {
    const media = { image: { src: '/card.png', alt: 'The share card' } };
    const draw = (body) => raw('Image', { payload: { $body: 'Storyfeed/Body/Image', $v: 3, image: 'image', ...body }, entityMedia: media });
    assert.match(await draw({}), /alt="The share card"/);
    assert.match(await draw({ alt: 'Its own' }), /alt="Its own"/);
    assert.match(await draw({ caption: 'Captioned' }), /alt="Captioned"/);
    assert.doesNotMatch(await draw({ caption: 'Captioned' }), /The share card/);
});

test("a stored or custom-slot Image stands for its entity in a group's strip", () => {
    const photo = (id, body, media = null) => ({ type: 'document', id, label: id, url: '/' + id, body: [{ $body: 'Storyfeed/Body/Image', $v: 3, ...body }], media });
    const objects = [photo('a', { src: '/own.jpg' }), photo('b', { image: 'slots.chart' }, { slots: { chart: { src: '/chart.svg' } } })];
    const item = { ...group, count: 2, children: objects.map((object, n) => ({ ...activity, id: `m${n}`, object })), sample: { actors: group.sample.actors } };
    const html = raw('FeedStream', { items: [item], grouped: false });
    assert.match(html, /src="\/own\.jpg"/);
    assert.match(html, /src="\/chart\.svg"/);
});

test('names a picture link from its entity label when the image has no alt, and rings every media link on hover', () => {
    const photo = (n, image = {}) => ({ ...stripPhoto(n), body: [{ $body: 'Storyfeed/Body/Image', image: 'preview', ...image }] });
    const strip = raw('FeedGroup', { item: { ...group, count: 3, children: [photo(1), photo(2, { alt: 'A sunset' }), stripBen].map((object, n) => stripMember(n, object)), children_truncated: false, sample: { actors: group.sample.actors } } }).replace(/<!--.*?-->/g, '').split(/(?<!data-)sf-children/)[0];
    const link = (href) => strip.match(new RegExp(`<a[^>]*href="${href}"[^>]*>.*?</a>`, 's'))?.[0] ?? '';
    // An image without alt text is named by its entity; one with alt text keeps it as the name.
    assert.match(link('/photos/1'), /alt=""[^>]*\/?><span class="sr-only">IMG_1\.jpg<\/span>/);
    assert.match(link('/photos/1'), /hover:ring-2/);
    assert.match(link('/photos/2'), /alt="A sunset"/);
    assert.doesNotMatch(link('/photos/2'), /sr-only/);
    assert.match(link('/photos/2'), /hover:ring-2/);
    assert.match(link('/people/ben'), /hover:ring-2/);
    // A row's beside-thumbnail links to its object, named the same way.
    const mug = { type: 'product', id: 'mug', label: 'Blue mug', url: '/products/mug', body: [{ $body: 'Storyfeed/Body/Image', image: 'icon' }], media: { icon: { src: '/mug.svg' } } };
    assert.match(raw('FeedItem', { item: { ...activity, object: mug } }).replace(/<!--.*?-->/g, ''), /<a[^>]*href="\/products\/mug"[^>]*hover:ring-2[^>]*><img[^>]+alt=""[^>]*\/?><span class="sr-only">Blue mug<\/span><\/a>/);
    // An unlinked picture is not a control: no name and no hover ring.
    assert.doesNotMatch(raw('FeedMedia', { image: { src: '/p1.jpg', alt: '' }, label: 'IMG_1.jpg' }), /sr-only|hover:ring/);
});

test('expanding a group hides its strip and keeps its rail faces in place (ui#47)', () => {
    const item = { ...group, count: 2, headline_template: null, children: [stripMember(1, stripPhoto(1)), stripMember(2, stripPhoto(2))], sample: { actors: [person('A'), person('B')] } };
    for (const interactive of [true, false]) {
        const html = raw('FeedGroup', { item, rail: 'actor', collapsed: false, interactive });
        const head = html.split(/(?<!data-)sf-children/)[0];
        assert.doesNotMatch(head, /sf-media-strip /);
        assert.equal((head.match(/sf-avatar--pair/g) ?? []).length, 2);
        assert.match(html, /src="\/p1\.jpg"/, 'the members still draw their pictures');
    }
    assert.match(raw('FeedGroup', { item, rail: 'actor', collapsed: true }), /sf-media-strip /);
});

/** A crowd group: `members` rows, each a different person, from a group of `total` actors. */
const crowd = (total, members = Math.min(total, 25)) => ({
    ...group, id: `crowd-${total}`, count: total, headline_template: ':actors checked in', verb: 'check-in',
    children: Array.from({ length: members }, (_, n) => ({ ...activity, id: `visit-${n}`, actor: { type: 'person', id: `p${n}`, label: `Person ${n}`, url: `/people/${n}`, media: null } })),
    children_truncated: total > members, sample: { actors: [] }, distinct: { actors: total },
});
/** A group's actor strip as face labels then `+N`, or null when there is none. */
const actorFaces = (html) => {
    const section = html.replace(/<!--.*?-->/g, '').split('sf-actor-strip ')[1]?.split('</div>')[0];
    if (!section) return null;
    return [...section.matchAll(/aria-label="([^"]+)"[^>]*class="sf-avatar |>\+(\d+)</g)].map((m) => m[1] ?? `+${m[2]}`);
};

test('a group with several actors draws every face, newest first, eight before "+N" (ui#48)', () => {
    const draw = (item, props = {}) => actorFaces(raw('FeedGroup', { item, ...props }));
    // Jasper: "always, 8 faces, 24px". 35 actors, 25 members shipped: eight faces and "+27" from the true count.
    assert.deepEqual(draw(crowd(35)), [...Array.from({ length: 8 }, (_, n) => `Person ${n}`), '+27']);
    // Eight actors or fewer: every one shows, no chip.
    assert.deepEqual(draw(crowd(5)), ['Person 0', 'Person 1', 'Person 2', 'Person 3', 'Person 4']);
    assert.deepEqual(draw(crowd(8)), Array.from({ length: 8 }, (_, n) => `Person ${n}`));
    // One actor draws no strip, however many members.
    assert.equal(draw({ ...crowd(4), children: crowd(4).children.map((child) => ({ ...child, actor: activity.actor })), distinct: { actors: 1 } }), null);
    // A repeat actor shows once, and an anonymous member adds no face.
    const repeat = crowd(3);
    repeat.children = [repeat.children[0], { ...repeat.children[1], actor: repeat.children[0].actor }, { ...repeat.children[2], actor: null }, ...crowd(3).children.slice(1)];
    assert.deepEqual(draw(repeat), ['Person 0', 'Person 1', 'Person 2']);
    // Faces are 24px avatars.
    assert.match(raw('FeedGroup', { item: crowd(5) }).split('sf-actor-strip ')[1], /sf-avatar--sm size-6/);
    // Each face sits above the one to its right, so its ring cuts into that face's edge, never its initials.
    const zs = [...(raw('FeedGroup', { item: crowd(35) })).split('sf-actor-strip ')[1].split('</div>')[0].matchAll(/class="(?=[^"]*sf-actor-strip__face)[^"]*\bz-(\d+)\b[^"]*"/g)].map((m) => Number(m[1]));
    assert.deepEqual(zs, [8, 7, 6, 5, 4, 3, 2, 1]);
    // "+N" opens the group like "Show all N"; a static group keeps a plain chip.
    const live = raw('FeedGroup', { item: crowd(35) });
    const button = live.match(/<button[^>]*sf-actor-strip__more[^>]*>/)[0];
    assert.match(button, /aria-label="\+27, Show all 35"/, "the +N chip's name starts with its visible text (WCAG 2.5.3)");
    assert.match(button, /aria-expanded="false"/);
    assert.ok(live.includes(`id="${button.match(/aria-controls="([^"]+)"/)[1]}"`), 'the +N chip controls the members');
    assert.doesNotMatch(raw('FeedGroup', { item: crowd(35), interactive: false, collapsed: true }), /<button[^>]*sf-actor-strip__more/);
});

test('expanding a group hides its actor strip, and every face is a member row\'s face (ui#48)', () => {
    const collapsed = raw('FeedGroup', { item: crowd(35), rail: 'actor' });
    const members = collapsed.split(/(?<!data-)sf-children/)[1];
    for (const face of actorFaces(collapsed).filter((face) => !face.startsWith('+'))) {
        assert.match(members, new RegExp(`aria-label="${face}"[^>]*class="sf-avatar `), `${face} is a member row's face`);
    }
    for (const interactive of [true, false]) {
        const head = raw('FeedGroup', { item: crowd(35), rail: 'actor', interactive, collapsed: false }).split(/(?<!data-)sf-children/)[0];
        assert.doesNotMatch(head, /sf-actor-strip/);
    }
});

test('FeedStream reads a whole page: core #95 JSON under data, the older items envelope, or a plain list', () => {
    const nodes = [activity, { ...activity, id: 'second' }];
    assert.deepEqual(kit.readPage({ data: nodes, next_cursor: 'next' }), { items: nodes, nextCursor: 'next' });
    assert.deepEqual(kit.readPage({ payload_version: 1, items: nodes, next_cursor: null, sync_token: null }), { items: nodes, nextCursor: null });
    assert.deepEqual(kit.readPage(nodes), { items: nodes, nextCursor: null });
    assert.deepEqual(kit.readPage(undefined), { items: [], nextCursor: null });
    const html = raw('FeedStream', { page: { data: nodes, next_cursor: 'next' } });
    assert.equal((html.match(/role="listitem"(?![^>]*sf-(?:divider|more|row))/g) ?? []).length, 2, 'both nodes from data');
    assert.match(html, /sf-more/, 'the next cursor offers more');
    assert.doesNotMatch(raw('FeedStream', { page: { items: nodes, next_cursor: null } }), /sf-more/, 'no cursor, no more');
    assert.match(raw('FeedStream', { page: { items: nodes, next_cursor: null } }), /Ada Lovelace/);
});

test('a group strip reads core #93\'s sample.featured, else each member\'s featured role', () => {
    const draw = (item) => stripTiles(raw('FeedGroup', { item }));
    const members = [stripPhoto(1), stripPhoto(2), stripPhoto(3), stripPhoto(4), stripPhoto(5)].map((object, n) => stripMember(n, object));
    // sample.featured wins over the members' objects, and distinct.featured counts the +N.
    assert.deepEqual((draw({ ...group, count: 9, children: members, sample: { actors: group.sample.actors, featured: [stripAna, stripBen, stripPhoto(7)] }, distinct: { actors: 1, featured: 7 } })).tiles, ['name:Ana Silva', 'name:Ben Okafor', '/p7.jpg', '+4']);
    // Without it, each member's featured role (storyfeed/storyfeed#76): its target here, nothing when null.
    const featuring = [{ ...stripMember(0, stripPhoto(1)), featured: 'target', target: stripBen }, { ...stripMember(1, stripPhoto(2)), featured: null }, stripMember(2, stripPhoto(3))];
    assert.deepEqual((draw({ ...group, count: 3, children: featuring, sample: { actors: group.sample.actors } })).tiles, ['name:Ben Okafor', '/p3.jpg', '+1']);
});

test('rail size variables set around a feed or a lone row reach the rail', () => {
    // A row or feed that redeclared --sf-gutter and friends would shadow anything set higher up; each reads them with its own default instead.
    for (const [name, props] of [['FeedStream', { items: [activity, group] }], ['FeedItem', { item: activity }], ['FeedGroup', { item: group }]]) {
        const html = raw(name, props);
        const root = html.match(/class="([^"]*)"/)[1];
        for (const [variable, size] of [['gutter', 8], ['gap', 3], ['disc', 8], ['badge', 3.5], ['badge-face', 4.5]]) {
            assert.ok(root.includes(`[--sf-${variable}-v:var(--sf-${variable},--spacing(${size}))]`), `${name}: --sf-${variable} falls back to ${size} steps`);
        }
        assert.doesNotMatch(html, /\[--sf-(gutter|gap|disc|badge|badge-face):/, `${name}: no element redeclares a public size variable`);
    }
});

test('initials and icons size from their own circle, and a badge grows outward from its corner', () => {
    const attr = text => text.replaceAll('&', '&amp;').replaceAll('>', '&gt;');
    const actor = raw('FeedItem', { item: activity, rail: 'actor' });
    const disc = raw('FeedItem', { item: activity, rail: 'activity' });
    // ui#41: each glyph is a fraction of the circle it sits in, matching the default sizes exactly (3/8 of a 2rem disc is text-xs).
    for (const [html, classes] of [
        [actor, ['sf-avatar--md size-[var(--sf-disc,--spacing(8))] text-[length:calc(var(--sf-disc,--spacing(8))*3/8)] leading-(--text-xs--line-height)', '[&_svg]:size-[calc(var(--sf-badge-v)*5/7)]', 'sf-badge absolute z-30 [--sf-badge-anchor-v:--spacing(3.5)] ']],
        [disc, ['[&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)]', 'text-[length:calc(var(--sf-badge-v)/2)]', '[--sf-badge-v:var(--sf-badge-face-v)] [--sf-badge-anchor-v:--spacing(4.5)] absolute ']],
    ]) {
        for (const name of classes) assert.ok(html.includes(attr(name)), name);
        // A badge's centre stays where its default size puts it, so a larger badge grows outward instead of over the face.
        assert.ok(html.includes(attr('top-[calc(var(--sf-disc-v)+--spacing(0.5)-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] left-[calc(50%+var(--sf-disc-v)/2-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)]')));
        for (const fixed of ['[&_svg]:size-3.5', '[&_svg]:size-2.5', 'text-[length:--spacing(2.25)]']) assert.ok(!html.includes(attr(fixed)), fixed);
    }
});

test('a dateless entry draws no time, no tooltip and no day of its own (storyfeed/storyfeed#127)', () => {
    const dateless = { ...activity, id: 'dateless', published_at: null };
    for (const [name, props] of [['FeedItem', { item: dateless }], ['FeedGroup', { item: { ...group, published_at: null } }]]) {
        const html = raw(name, props);
        assert.match(html, /Ada Lovelace/, name);
        assert.doesNotMatch(html, /<time|sf-time|Invalid Date|NaN|1970/, name);
    }
    // An app's own time renderer still decides, as Blade's does.
    assert.match(raw('FeedItem', { item: dateless, time: ({ node }) => `custom:${node.published_at}` }), /custom:null/);
    const at = (id, published_at) => ({ ...activity, id, published_at });
    const days = (items) => raw('FeedStream', { items }).match(/sf-day /g)?.length ?? 0;
    // Like feed.blade.php: a dateless entry neither starts a day nor ends one, so the next dated entry on that day draws no second heading.
    assert.equal(days([at('a', '2026-10-07T12:00:00Z'), at('b', null), at('c', '2026-10-07T10:00:00Z'), at('d', '2026-10-05T10:00:00Z')]), 2);
    assert.equal(days([at('b', null), at('a', '2026-10-07T12:00:00Z')]), 1);
    assert.equal(days([at('b', null)]), 0);
});

test('a null verb is left out of the fallback headline (storyfeed/storyfeed#127)', () => {
    const entities = { actor: null, object: { ...person('Order #1001'), type: 'order' } };
    const headline = (verb) => text(render('FeedHeadline', { template: null, headline: null, entities, verb }));
    assert.equal(headline(null), 'Someone Order #1001');
    assert.equal(headline('shipped'), 'Someone shipped Order #1001');
    const item = { ...activity, verb: null, headline_template: null, headline: null, actor: null, object: entities.object };
    assert.doesNotMatch(raw('FeedItem', { item }), /null/);
    assert.match(raw('FeedItem', { item: { ...item, headline: 'Imported from the archive' } }), /Imported from the archive/);
});

test('a row draws its featured role\'s body: the object by default, none when featured is null', () => {
    const talk = { type: 'event', id: 'talk', label: 'GPUG talk', url: '/talks/gpug', body: [{ $body: 'Storyfeed/Body/Excerpt', text: 'Live at the talk' }, { $body: 'Storyfeed/Body/Image', image: 'icon' }], media: { icon: { src: '/talk.svg' } } };
    const item = { ...activity, object: { ...activity.object, body: [{ $body: 'Storyfeed/Body/Excerpt', text: 'The package itself' }] }, location: talk };
    const draw = (node) => raw('FeedItem', { item: node });
    // Before core sent the field, and with it naming the object, the object's body.
    for (const node of [item, { ...item, featured: 'object' }]) {
        const html = draw(node);
        assert.match(html, /The package itself/);
        assert.doesNotMatch(html, /Live at the talk/);
    }
    // A featured location draws its body, and its icon thumbnail links to it.
    const located = draw({ ...item, featured: 'location' });
    assert.match(located, /Live at the talk/);
    assert.doesNotMatch(located, /The package itself/);
    assert.match(located, /<a href="\/talks\/gpug" class="sf-media[^>]*>(?:<!--[^]*?-->)?<img[^>]*src="\/talk\.svg"/);
    // null draws no entity body; a featured role the payload left empty draws none either, and the row stays.
    for (const node of [{ ...item, featured: null }, { ...item, featured: 'target', target: null }]) {
        const html = draw(node);
        assert.doesNotMatch(html, /The package itself|Live at the talk/);
        assert.match(html, /sf-row/);
    }
});

test('a strip tile shows the picture its member\'s row draws, whichever role that member features', () => {
    const located = { ...stripMember(0, stripBen), featured: 'location', location: stripPhoto(1) };
    const members = [located, stripMember(1, stripPhoto(2)), { ...stripMember(2, stripPhoto(3)), featured: 'actor', actor: stripBen }];
    const { tiles } = stripTiles(raw('FeedGroup', { item: { ...group, count: 3, children: members, sample: { actors: group.sample.actors } } }));
    assert.deepEqual(tiles, ['/p1.jpg', '/p2.jpg', 'name:Ben Okafor']);
    for (const [member, src] of [[located, '/p1.jpg'], [members[1], '/p2.jpg']]) {
        assert.match(raw('FeedItem', { item: member }), new RegExp(`src="${src}"`), `the row draws ${src}`);
    }
    assert.doesNotMatch(raw('FeedItem', { item: members[2] }), /<img/, 'a name tile\'s row draws no picture');
});

test('an anonymous actor draws as an actor, muted and never italic; an unlabelled entity stays a placeholder', () => {
    const someone = raw('EntityLink', { entity: null, fallback: 'Someone' });
    assert.match(someone, /class="[^"]*sf-entity--anonymous[^"]*"/);
    assert.match(someone, /class="[^"]*font-semibold[^"]*text-muted-foreground[^"]*">Someone/);
    assert.doesNotMatch(someone, /italic/);
    assert.match(raw('EntityLink', { entity: { type: 'order', id: '9', label: null } }), /sf-entity--unknown italic/);
});

test('the page viewer reads as You, at any position and in lists (ui#75)', () => {
    const ada = { type: 'user', id: '1', label: 'Ada Lovelace', url: '/ada' };
    const ravi = { type: 'user', id: '2', label: 'Ravi', url: '/ravi' };
    const object = { type: 'order', id: '7', label: 'Order #7', url: '/orders/7' };
    const headline = (props, viewer) =>
        raw('FeedHeadline', props, viewer === undefined ? {} : { FEED_VIEWER: viewer }).replace(/<!-- -->/g, '').replace(/ class="[^"]*"/g, '');
    const placed = { template: ':actor placed :object', entities: { actor: ada, object }, verb: 'place' };

    assert.match(headline(placed, 'user:1'), /<span data-sf-headline(?:="")?><span data-sf-subject(?:="")?>You<\/span> placed <a[^>]*>Order #7<\/a><\/span>/);
    assert.match(headline(placed, { type: 'user', id: 1 }), /<span data-sf-headline(?:="")?><span data-sf-subject(?:="")?>You<\/span> placed/);
    assert.match(headline({ template: ':object was assigned to :target', entities: { object, target: ada }, verb: 'assign' }, 'user:1'), /was assigned to <span data-sf-subject(?:="")?>you<\/span><\/span>/);
    assert.match(headline({ template: ':actors joined :object', entities: { object }, sample: { actors: [ada, ravi] }, distinct: { actors: 4 }, verb: 'join', aggregate: true }, 'user:1'), /<span data-sf-headline(?:="")?><span data-sf-subject(?:="")?>You<\/span>, <a[^>]*>Ravi<\/a> and <span data-sf-part="more">2<\/span> more joined/);
    assert.match(headline(placed, 'user:2'), /Ada Lovelace<\/a> placed/);
    assert.equal(headline(placed), headline(placed, null));
});

test('Image sizes override the inherited feed choice, including explicit full', async () => {
    const lengths = { thumbnail: ['6rem', '6rem'], inline: ['16rem', '12rem'], card: ['24rem', '18rem'], feature: ['36rem', '27rem'], full: ['100%', 'var(--sf-image-max-h,none)'] };
    for (const size of ['thumbnail', 'inline', 'card', 'feature', 'full']) {
        const [width, height] = lengths[size];
        const payload = { $body: 'Storyfeed/Body/Image', $v: 3, src: '/fair.jpg', $meta: { size } };
        const html = raw('Image', { payload });
        assert.ok(html.includes(`[--sf-image-width:var(--sf-image-size-${size},${width})]`));
        assert.ok(html.includes(`[--sf-image-height:var(--sf-image-size-${size}-height,${height})]`));
        assert.doesNotMatch(html, /style=/);
    }
    const payload = { $body: 'Storyfeed/Body/Image', $v: 3, src: '/fair.jpg' };
    assert.doesNotMatch(raw('Image', { payload }), /\[--sf-image-width:|style=/);
    const item = { kind: 'activity', id: '1', published_at: null, headline_template: null, headline: 'Updated Maple Fair', object: { type: 'project', id: '1', label: 'Maple Fair', body: [payload] } };
    assert.ok((raw('FeedStream', { items: [item], imageSize: 'card', grouped: false })).includes('--sf-image-size-card,24rem)'));
    payload.$meta = { size: 'full' };
    const both = raw('FeedStream', { items: [item], imageSize: 'card', grouped: false });
    assert.ok(both.includes('--sf-image-size-card,24rem)') && both.includes('--sf-image-size-full,100%)'));
    payload.$meta = { size: 'bad);color:red' };
    assert.doesNotMatch(raw('Image', { payload }), /\[--sf-image-width:|style=|color:red/);
});

test('custom Image renderers reuse FeedMedia sizing and retain their links (ui#88)', () => {
    const LinkedImage = ({ payload, entityMedia, entityUrl }) => h(kit.FeedMedia, { image: shared.pictureOf(payload, entityMedia), payload, href: entityUrl });
    for (const size of [undefined, 'thumbnail', 'inline', 'card', 'feature', 'full', 'unknown']) {
        const payload = { $body: 'Storyfeed/Body/Image', $v: 3, src: '/fair.jpg', width: 800, height: 1200, $meta: { size } };
        const item = { kind: 'activity', id: '1', published_at: null, headline: 'Maple Fair', object: { type: 'project', id: '1', url: '/project', body: [payload] } };
        const html = raw('FeedStream', { items: [item], imageSize: 'card', grouped: false }, { FEED_BODIES: { 'Storyfeed/Body/Image': LinkedImage } });
        assert.match(html, /<a[^>]*href="\/project"[^>]*class="sf-media/);
        assert.ok(html.includes('--sf-image-size-card,24rem)'));
        if (size && size !== 'unknown') assert.ok(html.includes(`--sf-image-size-${size},`), size);
        assert.ok(html.includes('max-h-[min(var(--sf-image-height,var(--sf-image-max-h,none)),var(--sf-image-max-h,var(--sf-image-height,none)))]'));
        assert.doesNotMatch(html, /aspect-ratio|bg-muted|payload=/);
    }
});


test('image avatars use neutral ring utilities and bind only their colour variable', async () => {
    const html = raw('EntityAvatar', { entity });
    for (const utility of ['has-[&gt;img:not([hidden])]:bg-transparent', 'has-[&gt;img:not([hidden])]:border', 'has-[&gt;img:not([hidden])]:border-border', 'bg-(--sf-avatar-color)', 'ring-2 ring-background']) assert.ok(html.includes(utility), utility);
    assert.match(html, /--sf-avatar-color:/);
    assert.doesNotMatch(html, /background-color/);
});


test('KeyValue disclosure keeps evidence collapsed, escaped and available', () => {
    const payload = { $body: 'Storyfeed/Body/KeyValue', disclosure: 'Request <evidence>', items: [{ key: 'Address', value: '192.0.2.4' }] };
    const html = renderToString(h(bodies.KeyValue, { payload }));
    assert.match(html, /<details[ >]/);
    assert.match(html, /<summary[^>]*>Request &lt;evidence&gt;<\/summary>/);
    assert.match(html, /192\.0\.2\.4/);
    assert.doesNotMatch(html, /<details[^>]*\sopen[=> ]/);
    const { disclosure, ...plainPayload } = payload;
    const plain = renderToString(h(bodies.KeyValue, { payload: plainPayload }));
    assert.match(plain, /<figure[ >]/);
    assert.doesNotMatch(plain, /<details|<summary/);
    for (const label of ['', ' \t\n', null, false, 42, [], { label: 'Evidence' }]) {
        plainPayload.disclosure = label;
        assert.equal(renderToString(h(bodies.KeyValue, { payload: plainPayload })), plain);
    }
    assert.equal(renderToString(h(bodies.KeyValue, { payload: { ...payload, items: [] } })), '');
});

test('a group carries the morph names, which wait for data-sf-morph (ui#30)', () => {
    const { MORPH_CLASSES } = motion;
    const item = {
        kind: 'group', id: 'g30', verb: 'post', headline: 'Updates', count: 2, published_at: null,
        children: [1, 2].map((n) => ({ kind: 'activity', id: `a${n}`, verb: 'post', headline: 'Member', published_at: null })),
        sample: { actors: [] }, distinct: {},
    };
    const row = raw('FeedGroup', { item }).match(/^<div[^>]*class="([^"]*)"/)[1].replaceAll('&#x27;', "'").replaceAll('&amp;', '&').split(' ');
    for (const name of MORPH_CLASSES.split(' ')) assert.ok(row.includes(name), `the row carries ${name}`);
});

test('a stream draws its first page still (ui#30)', () => {
    const activity = { kind: 'activity', id: 'a1', verb: 'post', headline: 'Posted', published_at: null };
    const html = raw('FeedStream', { items: [activity, { ...activity, id: 'a2' }] });
    // Nothing waits on a first render, so there's no "N new" pill.
    assert.doesNotMatch(html, /sf-new/);
    assert.match(html, /role="listitem"/);
    for (const classes of Object.values(motion.ARRIVAL_CLASSES)) assert.ok(!html.includes(classes.split(' ').at(-1)));
});

test('marker replaces the disc and badge on activities, groups and members; the default stays', () => {
    const marker = ({ node, isLast }) => h('i', { className: 'step' }, `${node.id}:${isLast}`);
    const item = raw('FeedItem', { item: activity, isLast: true, rail: 'actor', marker });
    assert.match(item, new RegExp(`${activity.id}:true`));
    assert.doesNotMatch(item, /sf-rail__disc|class="sf-badge/);
    const stream = raw('FeedStream', { items: [activity, group], interactive: false, marker });
    assert.doesNotMatch(stream, /sf-rail__disc/);
    assert.equal(stream.match(/class="step"/g).length, 2 + group.children.length);
    assert.match(raw('FeedStream', { items: [activity] }), /sf-rail__disc/);
    // A marker that is itself aria-hidden survives a last collapsed group's rule hiding the line.
    assert.match(raw('FeedGroup', { item: group, isLast: true }), /\[aria-hidden\]:last-child\]:hidden/);
});

test('headline replaces the head row, and an empty one with no time leaves just the body', () => {
    const custom = raw('FeedStream', { items: [activity, group], interactive: false, headline: ({ node }) => `custom ${node.id}` });
    assert.match(custom, new RegExp(`custom ${activity.id}`));
    assert.match(custom, new RegExp(`custom ${group.id}`));
    const dateless = { ...activity, published_at: null };
    for (const empty of [null, undefined, false, '  ', [], h(Fragment)]) {
        const html = raw('FeedItem', { item: dateless, headline: () => empty, body: () => h('p', null, 'only the body') });
        assert.doesNotMatch(html, /sf-head|sf-meta|sf-time/);
        assert.match(html, /only the body/);
    }
});

test('an all-dateless stream draws no day heading, on the server and in hydration', () => {
    const html = raw('FeedStream', { items: ['a', 'b', 'c'].map((id) => ({ ...activity, id, published_at: null })) });
    assert.doesNotMatch(html, /sf-day|sf-divider|<time|Invalid Date|NaN/);
    assert.equal(html.match(/role="listitem"/g).length, 3);
    assert.equal(html.match(/sf-rail__line/g).length, 2);
});

test('an Image body draws its picture through a host media seam with its sizing classes', () => {
    const payload = { $v: 3, src: '/dal.jpg', alt: 'Dal', width: 800, height: 600, caption: 'Fresh dal', $meta: { size: 'thumbnail' } };
    let received;
    const html = raw('Image', { payload }, { FEED_MEDIA: props => { received = props; return h('button', { className: props.className }, 'Lightbox'); } });
    assert.match(html, /<figure[^>]*sf-image[^>]*><button[^>]*>Lightbox<\/button>/);
    assert.doesNotMatch(html, /<img/);
    assert.match(html, /Fresh dal/);
    assert.equal(received.image.src, '/dal.jpg');
    assert.equal(received.href, null);
    assert.deepEqual(received.linkAttributes, {});
    assert.match(received.className, /--sf-image-width:var\(--sf-image-size-thumbnail/);
    assert.match(received.className, /max-h-\[min\(var\(--sf-image-height,var\(--sf-image-max-h,none\)\),var\(--sf-image-max-h,var\(--sf-image-height,none\)\)\)\]/);
});

test('an Image body without a media seam keeps its own picture markup', () => {
    const html = raw('Image', { payload: { $v: 3, src: '/dal.jpg', alt: 'Dal', width: 800, height: 600, caption: 'Fresh dal', $meta: { size: 'thumbnail' } } });
    assert.equal(html, '<figure class="sf-image m-0 [--text-sm:0.875em] [--text-xs:0.75em] [--sf-image-width:var(--sf-image-size-thumbnail,6rem)] [--sf-image-height:var(--sf-image-size-thumbnail-height,6rem)]"><img class="block w-auto h-auto object-contain max-w-[min(100%,var(--sf-image-width,100%))] max-h-[min(var(--sf-image-height,var(--sf-image-max-h,none)),var(--sf-image-max-h,var(--sf-image-height,none)))] rounded-lg" src="/dal.jpg" alt="Dal" width="800" height="600" loading="lazy"/><figcaption class="mt-2 text-xs leading-[1.6] text-muted-foreground">Fresh dal</figcaption></figure>');
});

// A host that clips its feed (a slide, a carousel) loads pictures eagerly: a lazy one out of view never loads.
test('FEED_IMAGE_LOADING makes Image bodies eager in rows and group members; lazy by default', () => {
    const object = { ...entity, type: 'project', id: '7', label: 'Maple Fair', media: null, body: [{ $body: 'Storyfeed/Body/Image', $v: 3, src: '/fair.jpg', alt: 'Fair' }] };
    const row = { ...activity, id: 'load-row', object };
    const items = [row, { kind: 'group', id: 'load-group', verb: null, published_at: null, headline_template: null, headline: 'Updates', count: 1, expanded: true, sample: {}, distinct: {}, children: [{ ...row, id: 'load-member' }] }];
    const draw = (options) => renderToString(h(kit.FeedProvider, options, h(kit.FeedStream, { items, grouped: false })));
    const lazy = draw({});
    assert.equal(lazy.match(/<img[^>]*src="\/fair\.jpg"[^>]*loading="lazy"/g)?.length, 2, 'a row and a group member load lazily by default');
    const eager = draw({ FEED_IMAGE_LOADING: 'eager' });
    assert.equal(eager.match(/<img[^>]*src="\/fair\.jpg"[^>]*loading="eager"/g)?.length, 2, 'both load eagerly when the host asks');
    assert.doesNotMatch(eager, /loading="lazy"/);
});

test('FEED_HEADING_LEVEL draws row headlines as headings: groups at the level, their members one below', async () => {
    const member = (id) => ({ ...activity, id, headline_template: null, headline: `Member ${id}` });
    const items = [
        { kind: 'group', id: 'g', verb: null, published_at: null, headline_template: null, headline: 'Launch week', count: 2, expanded: true, sample: {}, distinct: {}, children: [member('a'), member('b')] },
        { ...activity, id: 'c', headline_template: null, headline: 'Standalone entry' },
    ];
    const heads = (html) => [...html.matchAll(/<(\w+) class="(sf-head[^"]*)"[^>]*>.*?(Launch week|Member \w|Standalone entry)/gs)].map((m) => `${m[1]}:${m[3]}`);
    const draw = async (level) => renderToString(h(kit.FeedProvider, level === null ? {} : { FEED_HEADING_LEVEL: level }, h(kit.FeedStream, { items, grouped: false })));
    const level3 = await draw(3);
    assert.deepEqual(heads(level3), ['h3:Launch week', 'h4:Member a', 'h4:Member b', 'h3:Standalone entry']);
    assert.match(level3, /<h3 class="sf-head m-0 flex items-baseline gap-3 \[font:inherit\]">/);
    // Members never go past h6.
    assert.deepEqual(heads(await draw(6)), ['h6:Launch week', 'h6:Member a', 'h6:Member b', 'h6:Standalone entry']);
    // Off by default, and out of range is off too: the head row stays a div.
    const plain = ['div:Launch week', 'div:Member a', 'div:Member b', 'div:Standalone entry'];
    assert.deepEqual(heads(await draw(null)), plain);
    assert.deepEqual(heads(await draw(7)), plain);
});

const posted = {
    ...activity,
    id: 'seam-post',
    object: { ...entity, type: 'post', id: '9', label: 'Post', media: null, body: [{ $body: 'Storyfeed/Body/MediaObject', subject: 'Post subject', content: 'Post words' }, { $body: 'Storyfeed/Body/Prose', content: 'Kept prose' }] },
};
const postedGroup = { ...group, id: 'seam-group', children: [posted], children_truncated: false, count: 1 };

test('the host seams are CSS variables that default to the values the kit drew before', () => {
    const html = raw('FeedStream', { items: [postedGroup, { ...posted, id: 'seam-2' }, { ...posted, id: 'seam-3' }], nextCursor: 'next' });
    assert.match(html, /sf-body min-w-0 flex-1 pt-\[var\(--sf-body-pt,max\(0px,calc\(\(var\(--sf-disc-v\)-1lh\)\/2\)\)\)\] \[line-height:var\(--sf-body-leading\)\] \[color:var\(--sf-body-color\)\]/);
    assert.match(html, /sf-body--spaced pb-\[var\(--sf-row-gap,--spacing\(5\)\)\]/);
    assert.match(html, /sf-rail__line mt-\[var\(--sf-rail-line-offset,--spacing\(1\)\)\] w-\[var\(--sf-rail-line-width,1px\)\]/);
    assert.doesNotMatch(html, /sf-rail__line[^"]* (mt-1|w-px) /);
    assert.doesNotMatch(html, /sf-body[^"]* pb-5/);
    const members = raw('FeedGroup', { item: { ...postedGroup, children: [posted, { ...posted, id: 'seam-4' }], count: 2 }, isLast: true, collapsed: false });
    assert.match(members, /sf-body--spaced pb-\[var\(--sf-row-gap,--spacing\(5\)\)\] +sf-body--dense/);
    assert.match(members, /\[&amp;:has\(&gt;\.sf-disclosure\[open\]\)\]:pb-\[var\(--sf-row-gap,--spacing\(5\)\)\]/);
});

test('mediaObjects={false} drops MediaObject bodies from rows, groups and expanded members', () => {
    const items = [postedGroup, { ...posted, id: 'seam-2' }];
    const shown = raw('FeedStream', { items, collapsed: false });
    assert.equal(shown.match(/class="sf-media-object /g).length, 2);
    const hidden = raw('FeedStream', { items, collapsed: false, mediaObjects: false });
    assert.doesNotMatch(hidden, /sf-media-object|Post subject|Post words/);
    assert.equal(hidden.match(/Kept prose/g).length, 2);
    assert.doesNotMatch(raw('FeedGroup', { item: postedGroup, collapsed: false, mediaObjects: false }), /sf-media-object/);
});

test('stable hooks: data-sf-feed on the feed root and data-sf-cta-action on the CTA action', () => {
    assert.match(raw('FeedStream', { items: [] }), /^<div[^>]*\sdata-sf-feed=""/);
    const action = { label: 'Go', link: { href: '/go', modal: false, attributes: {} } };
    assert.match(raw('CallToAction', { payload: { subject: 'S', action }, entityUrl: '/e' }), /<a[^>]*\sdata-sf-cta-action=""[^>]*class="sf-cta__action/);
    assert.match(raw('CallToAction', { payload: { action }, entityUrl: '/e' }), /<a[^>]*\sdata-sf-cta-action=""/);
});

/** The stable hooks (README "Stable hooks"): each marks exactly the elements it names, and the dividers and load-more row stay unmarked. */
const assertStableHooks = (html) => {
    const tags = (html.match(/<[a-zA-Z](?:[^>"]|"[^"]*")*>/g) ?? []).map((tag) => ({ tag, classes: (tag.match(/ class="([^"]*)"/)?.[1] ?? '').split(/\s+/) }));
    const is = (...names) => ({ classes }) => names.some((name) => classes.includes(name));
    const marked = (hook) => tags.filter(({ tag }) => new RegExp(`\\s${hook}(?=[\\s>=/])`).test(tag));
    const rows = tags.filter(({ classes }) => classes.includes('sf-row') && !classes.includes('sf-divider')).length - 1;
    const expected = {
        'data-sf-row': [is('sf-row'), rows],
        'data-sf-rail': [is('sf-rail'), rows],
        'data-sf-body': [is('sf-body')],
        'data-sf-headline': [is('sf-headline')],
        'data-sf-toggle': [({ tag, classes }) => classes.includes('sf-toggle') || (tag.startsWith('<button') && is('sf-actor-strip__more', 'sf-media-strip__more')({ classes }))],
        'data-sf-children': [is('sf-children')],
        'data-sf-strip': [is('sf-actor-strip', 'sf-media-strip')],
        'data-sf-subject': [is('sf-entity')],
        'data-sf-day': [is('sf-day')],
        'data-sf-avatar': [is('sf-avatar')],
    };
    for (const [hook, [element, count = tags.filter(element).length]] of Object.entries(expected)) {
        const found = marked(hook);
        assert.ok(found.length > 0, `${hook} is drawn`);
        assert.equal(found.length, count, `${hook} marks every element it names`);
        for (const { tag, classes } of found) {
            assert.ok(element({ tag, classes }), `${hook} marks only its element: ${tag.slice(0, 80)}`);
            assert.ok(!classes.includes('sf-divider') && !classes.includes('sf-more'), `${hook} stays off dividers and load-more`);
        }
    }
};

test('stable hooks: rows, rails, bodies, headlines, subjects, toggles, members, strips, days and avatars', () => {
    const items = [{ ...crowd(35), published_at: '2026-09-25T12:00:00Z' }, { ...activity, id: 'older', published_at: '2026-09-20T12:00:00Z' }];
    assertStableHooks(raw('FeedStream', { items, nextCursor: 'next' }));
});

test('stable hooks: data-sf-rail-line on every rail line, and data-sf-media-object-link on a MediaObject subject link', () => {
    const items = [{ ...crowd(35), published_at: '2026-09-25T12:00:00Z' }, { ...activity, id: 'older', published_at: '2026-09-20T12:00:00Z' }, { ...activity, id: 'oldest', published_at: '2026-09-19T12:00:00Z' }];
    for (const html of [raw('FeedStream', { items, nextCursor: 'next' }), raw('FeedStream', { items, dividerStyle: 'dot' }), raw('FeedGroup', { item: crowd(35), collapsed: false })]) {
        const lines = html.match(/<div[^>]*class="sf-rail__line[^>]*>/g) ?? [];
        assert.ok(lines.length > 0);
        assert.equal((html.match(/\sdata-sf-rail-line=""/g) ?? []).length, lines.length);
        for (const line of lines) assert.match(line, /\sdata-sf-rail-line=""/);
    }
    const link = (href) => ({ href, modal: false, attributes: {} });
    const media = raw('MediaObject', { payload: { subject: { label: 'Launch notes', link: link('/posts/1') }, content: 'Prose', footnote: { label: 'More', link: link('/more') } }, entityUrl: '/e' });
    assert.equal((media.match(/\sdata-sf-media-object-link=""/g) ?? []).length, 1);
    assert.match(media, /<p class="sf-media-object__subject[^>]*><a[^>]*\sdata-sf-media-object-link=""[^>]*>Launch notes<\/a>/);
    assert.doesNotMatch(raw('MediaObject', { payload: { subject: 'Unlinked' }, entityUrl: '/e' }), /data-sf-media-object-link/);
});
test('a bound token renders its literal value as plain text, in both readings', () => {
    const node = {
        ...activity,
        headline_template: ':actor sent :object to :recipient',
        bindings: { recipient: 'Pat [x] :object <b>' },
        object: person('Invoice'),
    };
    for (const item of [node, { ...node, headline_template: ':actor posted', redundant: true, missing_headline_template: ':actor sent :object to :recipient' }]) {
        const headline = raw('FeedItem', { item }).match(/<span[^>]*data-sf-headline[^>]*>[\s\S]*?<\/span>(?=\s*<)/)[0].replace(/<!--[^>]*-->/g, "");
        assert.match(headline, / to Pat \[x\] :object &lt;b&gt;/);
        assert.doesNotMatch(headline, /<b>|:recipient/);
        assert.equal((headline.match(/<a /g) ?? []).length, 2);
    }
    const { bindings: _, ...unbound } = node;
    assert.match(raw('FeedItem', { item: unbound }).replace(/<!--[^>]*-->/g, ''), / to :recipient<\/span>/);
    assert.match(raw('FeedGroup', { item: { ...group, headline_template: ':count sent to :recipient', bindings: { recipient: 'Pat <b>' } } }).replace(/<!--[^>]*-->/g, ''), /sent to Pat &lt;b&gt;/);
});

// storyfeed/storyfeed#242: core 0.26 pages carry a `media` map; entities name their entry by `media_ref`.
const mapped = { link: { href: '/from-map', modal: false, attributes: {} }, media: { icon: { src: '/map.svg', alt: 'Ada', mediaType: null, width: null, height: null }, image: null, preview: null, url: null } };
const refNode = (actor, id = 'mapped') => ({ ...activity, id, actor: { type: 'user', id: '1', label: 'Ada Lovelace', media_ref: 'm1', ...actor } });
const inlineOn = refNode({ url: '/from-map', modal: false, ...mapped });
const inlineOff = refNode({});

test('a page with inline_media on or off reads link and media from its media map', () => {
    for (const node of [inlineOn, inlineOff]) {
        const html = raw('FeedStream', { page: { data: [node], next_cursor: null, media: { m1: mapped } } });
        assert.match(html, /href="\/from-map"/);
        assert.match(html, /src="\/map\.svg"/);
    }
    // No map (missing, empty object or PHP's `[]`): the inline copies draw.
    for (const media of [undefined, [], {}]) {
        const html = raw('FeedStream', { page: { data: [refNode({ url: '/ada', modal: false, link: { href: '/ada' }, media: { icon: { src: '/ada.svg', alt: 'Ada' } } })], next_cursor: null, media } });
        assert.match(html, /href="\/ada"/);
        assert.match(html, /src="\/ada\.svg"/);
    }
    // A ref missing from the map falls back to the inline copy.
    const stray = refNode({ media_ref: 'm9', url: '/ada', link: { href: '/ada' }, media: { icon: { src: '/ada.svg', alt: 'Ada' } } });
    assert.match(raw('FeedStream', { page: { data: [stray], next_cursor: null, media: { m1: mapped } } }), /src="\/ada\.svg"/);
    // A group's children and samples resolve too.
    const groupOff = { ...group, children: [inlineOff], sample: { actors: [inlineOff.actor] } };
    const page = kit.readPage({ data: [groupOff], next_cursor: null, media: { m1: mapped } });
    assert.equal(page.items[0].children[0].actor.link.href, '/from-map');
    assert.equal(page.items[0].sample.actors[0].media.icon.src, '/map.svg');
});

test('appendPage merges each loaded page\'s media map for load-more', () => {
    const first = { data: [inlineOff], next_cursor: 'c2', media: { m1: mapped } };
    const second = { data: [refNode({ media_ref: 'm2' }, 'older')], next_cursor: null, sync_token: 's', media: { m2: { ...mapped, link: { href: '/second' } } } };
    const merged = kit.appendPage(first, second);
    assert.deepEqual(Object.keys(merged.media), ['m1', 'm2']);
    assert.equal(merged.next_cursor, null);
    assert.equal(merged.sync_token, 's');
    const html = raw('FeedStream', { page: merged });
    assert.match(html, /href="\/from-map"/);
    assert.match(html, /href="\/second"/);
    assert.deepEqual(kit.appendPage(first, { data: [], next_cursor: null, media: [] }).media, { m1: mapped });
});

// storyfeed/storyfeed#249: core 0.27 pages carry an `entities` map; entities name their entry by `entity_ref`.
const ada = { type: 'user', id: '1', label: 'Ada Lovelace', entity_ref: 'e1', media_ref: 'm1', url: '/ada', modal: false, link: { href: '/ada' }, media: { icon: { src: '/ada.svg', alt: 'Ada' } } };
const stub = { type: 'user', id: '1', entity_ref: 'e1' };
const entityNode = (actor, id = 'entity') => ({ ...activity, id, actor });

test('a page with inline_entities on or off reads each entity from its entities map', () => {
    for (const actor of [ada, stub]) {
        const html = raw('FeedStream', { page: { data: [entityNode(actor)], next_cursor: null, entities: { e1: ada }, media: [] } });
        assert.match(html, /Ada Lovelace/);
        assert.match(html, /href="\/ada"/);
        assert.match(html, /src="\/ada\.svg"/);
    }
    // No map (missing, empty object or PHP's `[]`): the inline copy draws.
    for (const entities of [undefined, [], {}]) {
        assert.match(raw('FeedStream', { page: { data: [entityNode(ada)], next_cursor: null, entities } }), /href="\/ada"/);
    }
    // A ref missing from the map falls back to the inline copy.
    assert.match(raw('FeedStream', { page: { data: [entityNode({ ...ada, entity_ref: 'e9' })], next_cursor: null, entities: { e1: { ...ada, label: 'Wrong' } } } }), /Ada Lovelace/);
    // The map entry then reads its link and media by media_ref.
    const bare = { type: 'user', id: '1', label: 'Ada Lovelace', entity_ref: 'e1', media_ref: 'm1' };
    const viaMedia = kit.readPage({ data: [entityNode(stub)], next_cursor: null, entities: { e1: bare }, media: { m1: mapped } });
    assert.equal(viaMedia.items[0].actor.link.href, '/from-map');
    // Every depth: pinned roles, samples, featured and children of a group.
    const groupStubs = { ...group, actor: stub, object: stub, children: [entityNode(stub, 'child')], sample: { actors: [stub], featured: [stub] } };
    const page = kit.readPage({ data: [groupStubs], next_cursor: null, entities: { e1: ada }, media: [] });
    const item = page.items[0];
    for (const entity of [item.actor, item.object, item.children[0].actor, item.sample.actors[0], item.sample.featured[0]]) {
        assert.equal(entity.label, 'Ada Lovelace');
        assert.equal(entity.media.icon.src, '/ada.svg');
    }
});

test('appendPage merges each loaded page\'s entities map for load-more', () => {
    const grace = { ...ada, id: '2', entity_ref: 'e2', label: 'Grace Hopper', link: { href: '/grace' } };
    const first = { data: [entityNode(stub)], next_cursor: 'c2', entities: { e1: ada } };
    const second = { data: [entityNode({ type: 'user', id: '2', entity_ref: 'e2' }, 'older')], next_cursor: null, entities: { e2: grace } };
    const merged = kit.appendPage(first, second);
    assert.deepEqual(Object.keys(merged.entities), ['e1', 'e2']);
    const html = raw('FeedStream', { page: merged });
    assert.match(html, /href="\/ada"/);
    assert.match(html, /href="\/grace"/);
    assert.deepEqual(kit.appendPage(first, { data: [], next_cursor: null, entities: [] }).entities, { e1: ada });
});

test('resolvePage gives :items apps resolved nodes, and appendPage takes them (ui#123)', () => {
    const off = { data: [entityNode(stub)], next_cursor: 'c2', entities: { e1: { ...ada, link: undefined, media: undefined } }, media: { m1: { link: { href: '/ada' }, media: ada.media } } };
    const items = kit.resolvePage(off);
    assert.equal(items[0].actor.label, 'Ada Lovelace');
    assert.equal(items[0].actor.link.href, '/ada');
    const html = ((props) => raw('FeedStream', props))({ items });
    assert.match(html, /href="\/ada"/);
    assert.match(html, /src="\/ada\.svg"/);
    assert.deepEqual(kit.resolvePage([entityNode(ada)]), [entityNode(ada)]);
    const grace = { ...ada, id: '2', entity_ref: 'e2', label: 'Grace Hopper', link: { href: '/grace' } };
    const more = kit.appendPage(items, { data: [entityNode({ type: 'user', id: '2', entity_ref: 'e2' }, 'older')], next_cursor: null, entities: { e2: grace } });
    assert.deepEqual(kit.resolvePage(more).map((node) => node.actor.label), ['Ada Lovelace', 'Grace Hopper']);
});

test('ports the Vue kit: intent colours, new icons, rail token, entity weight, inline facts and the excerpt well', () => {
    const success = raw('FeedIcon', { icon: 'briefcase', intent: 'success' });
    assert.match(success, /data-sf-intent="success"/);
    assert.match(success, /data-\[sf-intent=success\]:bg-emerald-100/);
    for (const icon of ['briefcase', 'camera', 'circle-dot-dashed', 'hammer', 'calendar-clock', 'send', 'inbox']) {
        assert.match(raw('FeedIcon', { icon }), new RegExp(`lucide-${icon}`), icon);
    }
    assert.match(raw('FeedStream', { items: [activity], nextCursor: 'next' }), /bg-\[var\(--sf-rail,var\(--border\)\)\]/);
    assert.doesNotMatch(raw('FeedStream', { items: [activity], nextCursor: 'next' }), /bg-border"/);
    assert.match(raw('EntityLink', { entity: { type: 'user', id: '1', label: 'Ada' } }), /class="sf-entity font-semibold/);
    const inline = renderToString(h(bodies.KeyValue, { payload: { $meta: { layout: 'inline', clamp: ['Job'], strong: 'Job' }, items: [{ key: 'Invoice', value: 'Invoice INV-0042' }, { key: 'Job', value: '#441' }] } }));
    assert.match(inline, /sf-facts--inline/);
    assert.equal(inline.match(/Invoice/g).length, 2, 'the key reads once, inside the value');
    assert.doesNotMatch(inline, /Invoice: /);
    assert.match(inline, /data-sf-key="Job" class="[^"]*min-w-0 shrink truncate font-semibold text-foreground"><span class="sr-only">Job<!-- -->: <\/span>#441/);
    assert.match(inline, /data-sf-key="Invoice" class="[^"]*flex-none whitespace-nowrap font-medium text-foreground"/);
    const excerpt = renderToString(h(bodies.Excerpt, { payload: { text: 'Hi', from: 'a/long/path.md' } }));
    assert.match(excerpt, /sf-excerpt-block m-0 min-w-0 max-w-144 rounded-lg/);
    assert.match(excerpt, /sf-excerpt__from mt-1\.5 truncate[^>]*>a\/long\/path.md/);
});

test('a row\'s own rail lead wins over the feed\'s rail and keeps its badge choice', () => {
    const row = (lead) => ({ kind: 'activity', id: 'c', verb: 'comment', published_at: null, headline_template: ':actor commented', glyph: 'activity', actor: entity, object: null, target: null, context: null, ...(lead ? { rail: lead } : {}) });
    const disc = (html) => html.slice(html.indexOf('sf-rail__disc'), html.indexOf('sf-rail__disc') + 600);
    assert.match(disc(renderToString(h(kit.FeedItem, { item: row(null), rail: 'activity' }))), /^sf-rail__disc[^>]*>\s*<span[^>]*sf-icon/);
    const faceLed = renderToString(h(kit.FeedItem, { item: row('actor'), rail: 'activity' }));
    assert.match(disc(faceLed), /^sf-rail__disc[^>]*>\s*<[^>]*sf-avatar /);
    assert.match(faceLed, /"sf-icon-slot sf-badge /);
});

test('FEED_ICONS adds app icons by token over the kit map', () => {
    const Truck = () => h('svg', { 'data-app-icon': 'truck' });
    const draw = (icons) => renderToString(h(kit.FeedProvider, { FEED_ICONS: icons }, h(kit.FeedIcon, { icon: 'truck' })));
    assert.match(draw({ truck: Truck }), /data-app-icon="truck"/);
    assert.doesNotMatch(draw({}), /data-app-icon/);
});

test('an inline fact with no value shows its placeholder, never "null"', () => {
    const html = renderToString(h(kit.FeedItem, { item: { kind: 'activity', id: 'p', verb: 'seat', published_at: null, headline: 'Seated', actor: null, object: { type: 'party', id: '1', label: 'Party', body: [{ $body: 'Storyfeed/Body/KeyValue', $v: 2, $meta: { layout: 'inline' }, items: [{ key: 'Table', value: null, placeholder: 'not seated' }, { key: 'Party', value: '4' }] }] }, featured: 'object', target: null, context: null } }));
    assert.match(html, /not seated/);
    assert.doesNotMatch(html, />null</);
});
