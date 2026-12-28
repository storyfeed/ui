<?php

use Carbon\CarbonImmutable;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Blade;
use Storyfeed\Support\Entity;
use Storyfeed\Support\FeedItem;
use Storyfeed\Ui\Support\Avatar;
use Storyfeed\Ui\Support\BodyComponents;
use Storyfeed\Ui\Support\Rail;

it('branches day and per-item dividers off the rail by default, and draws dots on request', function () {
    $items = [
        ['kind' => 'activity', 'id' => 'a', 'published_at' => '2026-09-25T11:00:00Z', 'headline' => 'Today update'],
        ['kind' => 'activity', 'id' => 'b', 'published_at' => '2026-09-24T11:00:00Z', 'headline' => 'Yesterday update'],
    ];
    $html = render_blade('<x-storyfeed::feed :items="$items" :dividers="[\'a\' => \'Timeline\']" />', compact('items'));
    expect($html)->toContain('<h2 data-sf-day>Today</h2>', '<h2 data-sf-day>Yesterday</h2>', '<h2 data-sf-day>Timeline</h2>')
        ->and(render_blade('<x-storyfeed::feed :items="$items" :grouped="false" />', compact('items')))->not->toContain('<h2');
    $classes = fn (string $style) => Blade::render('<x-storyfeed::feed :items="$items" :dividers="[\'a\' => \'Timeline\']" '.$style.' />', ['items' => $items]);
    expect(substr_count($classes(''), 'sf-rail__branch'))->toBe(3)
        ->and($classes(''))->not->toContain('sf-rail__node')
        ->and(substr_count($classes('divider-style="dot"'), 'sf-rail__node'))->toBe(3)
        ->and($classes('divider-style="dot"'))->not->toContain('sf-rail__branch');
});

it('keeps the four rail configurations honest across absent and multiple actors', function () {
    expect(Rail::slots('actor', 1, true))->toBe(['disc' => 'actor', 'badge' => 'activity'])
        ->and(Rail::slots('activity', 1, true))->toBe(['disc' => 'activity', 'badge' => 'actor'])
        ->and(Rail::slots('actor-only', 0, true))->toBe(['disc' => 'activity', 'badge' => 'none'])
        ->and(Rail::slots('activity-only', 1, false))->toBe(['disc' => 'actor', 'badge' => 'none'])
        ->and(Rail::slots('actor', 2, true))->toBe(['disc' => 'actor', 'badge' => 'activity'])
        ->and(Rail::slots('actor', 3, true))->toBe(['disc' => 'actor', 'badge' => 'activity'])
        ->and(Rail::slots('activity', 2, true))->toBe(['disc' => 'activity', 'badge' => 'none'])
        ->and(Rail::slots('actor', 1, true, true))->toBe(['disc' => 'actor', 'badge' => 'none'])
        ->and(Rail::slots(null, 0, false))->toBe(['disc' => 'none', 'badge' => 'none']);
});

it('lets a row lead with its own rail over the feed rail, keeping the badge choice', function () {
    expect(Rail::slots('activity', 1, true, false, 'actor'))->toBe(['disc' => 'actor', 'badge' => 'activity'])
        ->and(Rail::slots('actor-only', 1, true, false, 'activity'))->toBe(['disc' => 'activity', 'badge' => 'none'])
        ->and(Rail::slots('activity', 1, true, true, 'actor'))->toBe(['disc' => 'actor', 'badge' => 'none'])
        ->and(Rail::slots('activity', 1, true, false, 'face'))->toBe(['disc' => 'activity', 'badge' => 'actor']);
    $item = FeedItem::of(['kind' => 'activity', 'id' => 'c', 'verb' => 'comment', 'glyph' => 'activity', 'rail' => 'actor', 'headline' => 'Ada commented', 'actor' => ['type' => 'user', 'id' => '1', 'label' => 'Ada']]);
    expect(Blade::render('<x-storyfeed::rail :item="$item" rail="activity" />', compact('item')))->toContain('sf-avatar ')->not->toContain('sf-avatar--badge');
    expect(fn () => Rail::slots('typo', 1, true))->toThrow(InvalidArgumentException::class);
});

it('uses snapshot colours and the Vue signed hash palette, with muted tombstones', function () {
    $entity = Entity::of(['type' => 'person', 'id' => 'ada', 'label' => 'Ada Lovelace']);
    expect(Avatar::initials($entity))->toBe('AL')->and(Avatar::initials($entity, true))->toBe('A')
        ->and(Avatar::color($entity))->toBe('#8b5cf6');
    $colored = Entity::of(['label' => 'Dana', 'data' => ['initials' => 'DX', 'avatar_color' => '#123456']]);
    expect(render_blade('<x-storyfeed::avatar :entity="$entity" />', ['entity' => $colored]))
        ->toContain('aria-label="Dana"', '--sf-avatar-color: #123456', 'DX');
    $removed = Entity::of(['label' => 'Dana', 'tombstone' => ['formerType' => 'user'], 'data' => ['avatar_color' => '#123456'], 'media' => ['icon' => ['src' => '/old.jpg']]]);
    expect(Avatar::color($removed))->toBeNull()
        ->and(render_blade('<x-storyfeed::avatar :entity="$entity" />', ['entity' => $removed]))->not->toContain('#123456', '/old.jpg');
});

it('prefers declared media initials and colour, with contrasting text', function () {
    $declared = Entity::of(['label' => 'Acme Co', 'media' => ['icon' => null, 'initials' => 'AC', 'color' => '#e6f2f3'], 'data' => ['initials' => 'OLD', 'avatar_color' => '#123456']]);
    $html = Blade::render('<x-storyfeed::avatar :entity="$entity" />', ['entity' => $declared]);
    expect(Avatar::initials($declared))->toBe('AC')->and(Avatar::initials($declared, true))->toBe('A')
        ->and(Avatar::color($declared))->toBe('#e6f2f3')->and(Avatar::darkText($declared))->toBeTrue()
        ->and($html)->toContain('--sf-avatar-color: #e6f2f3', 'text-black', 'AC')->not->toContain('text-white', 'OLD');

    $deep = Entity::of(['label' => 'Acme Co', 'media' => ['initials' => 'AC', 'color' => '#1e3a40']]);
    expect(Avatar::darkText($deep))->toBeFalse()
        ->and(Blade::render('<x-storyfeed::avatar :entity="$entity" />', ['entity' => $deep]))->toContain('text-white')->not->toContain('text-black');

    // Malformed or absent declarations fall back to the older data, then the hash.
    $legacy = Entity::of(['label' => 'Dana', 'media' => ['initials' => '', 'color' => 'teal'], 'data' => ['initials' => 'DX', 'avatar_color' => '#FAF6EF']]);
    expect(Avatar::initials($legacy))->toBe('DX')->and(Avatar::color($legacy))->toBe('#FAF6EF')->and(Avatar::darkText($legacy))->toBeFalse();

    $removed = Entity::of(['label' => 'Acme Co', 'tombstone' => ['formerType' => 'project'], 'media' => ['initials' => 'AC', 'color' => '#e6f2f3']]);
    expect(Avatar::color($removed))->toBeNull()->and(Avatar::darkText($removed))->toBeFalse();
});

it('renders only allowlisted Component bodies and passes typed props without turning names into paths', function () {
    $views = sys_get_temp_dir().'/storyfeed-components-'.uniqid();
    mkdir($views.'/components', recursive: true);
    file_put_contents($views.'/components/message.blade.php', '@props([\'message\', \'options\'])<strong>{{ $message }} {{ $options[\'number\'] }}</strong>');
    app('view')->addNamespace('parity', $views);
    app(BodyComponents::class)->register('App/Message', 'parity::message');
    $body = ['$body' => 'Storyfeed/Body/Component', 'name' => 'App/Message', 'props' => ['message' => '<Hello>', 'options' => ['number' => 7]]];
    expect(render_blade('<x-storyfeed::body :body="$body" />', compact('body')))->toContain('<strong>&lt;Hello&gt; 7</strong>');
    foreach (['../../secrets', 'parity::message', 'Unknown'] as $name) {
        $body['name'] = $name;
        expect(render_blade('<x-storyfeed::body :body="$body" />', compact('body')))->toBe('');
    }
});

it('walks activity and object data for bodies while leaving other roles alone', function () {
    $body = fn ($text) => ['$body' => 'Storyfeed/Body/Excerpt', 'text' => $text];
    $item = FeedItem::of(['kind' => 'activity', 'data' => ['nested' => ['quote' => $body('Activity words')]], 'object' => ['body' => [$body('Object slot')], 'data' => ['custom' => $body('Object words')]], 'actor' => ['body' => [$body('Actor words')]]]);
    expect(render_blade('<x-storyfeed::activity :activity="$item" />', compact('item')))->toContain('Activity words', 'Object slot', 'Object words')->not->toContain('Actor words');
});

it('draws its featured role\'s body: the object by default, none when featured is null (storyfeed/storyfeed#76)', function () {
    $body = fn ($text) => ['$body' => 'Storyfeed/Body/Excerpt', 'text' => $text];
    $talk = ['type' => 'event', 'id' => 'talk', 'label' => 'GPUG talk', 'url' => '/talks/gpug', 'body' => [$body('Live at the talk'), ['$body' => 'Storyfeed/Body/Image', 'image' => 'icon']], 'media' => ['icon' => ['src' => '/talk.svg']]];
    $item = ['kind' => 'activity', 'headline' => 'Ada unveiled Storyfeed', 'object' => ['type' => 'package', 'id' => 'storyfeed', 'label' => 'Storyfeed', 'url' => '/storyfeed', 'body' => [$body('The package itself')]], 'location' => $talk];
    $draw = fn (array $item) => render_blade('<x-storyfeed::activity :activity="$item" />', compact('item'));

    // Before core sent the field, and with it naming the object, the object's body.
    expect($draw($item))->toContain('The package itself')->not->toContain('Live at the talk')
        ->and($draw([...$item, 'featured' => 'object']))->toContain('The package itself')->not->toContain('Live at the talk');
    // A featured location draws its body, and its icon thumbnail links to it.
    $located = Blade::render('<x-storyfeed::activity :activity="$item" />', ['item' => [...$item, 'featured' => 'location']]);
    expect($located)->toContain('Live at the talk')->not->toContain('The package itself')
        ->and(explode('sf-object-media', $located)[1])->toMatch('/<a href="\/talks\/gpug"[^>]*>\s*<img[^>]*src="\/talk\.svg"/');
    // null draws no entity body; a featured role the payload left empty draws none either, and the row stays.
    foreach ([[...$item, 'featured' => null], [...$item, 'featured' => 'target', 'target' => null]] as $node) {
        expect($draw($node))->toContain('<article data-sf-row>', 'Ada unveiled Storyfeed')->not->toContain('The package itself', 'Live at the talk');
    }
});

it('draws a strip tile only for the picture its member\'s row draws, whichever role that member features', function () {
    $photo = fn (int $n) => ['type' => 'photo', 'id' => (string) $n, 'label' => "IMG_{$n}.jpg", 'url' => "/photos/{$n}", 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'preview']], 'media' => ['preview' => ['src' => "/p{$n}.jpg", 'width' => 192, 'height' => 144]]];
    $ben = ['type' => 'person', 'id' => 'ben', 'label' => 'Ben Okafor', 'url' => '/people/ben', 'media' => ['icon' => null, 'initials' => 'BO', 'color' => '#438d98']];
    $members = [
        ['kind' => 'activity', 'headline' => 'Member', 'object' => $ben, 'featured' => 'location', 'location' => $photo(1)],
        ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo(2)],
        ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo(3), 'featured' => 'actor', 'actor' => $ben],
    ];
    $item = ['kind' => 'group', 'headline' => 'Updates', 'count' => 3, 'children' => $members];
    expect(strip_tiles(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))['tiles'])->toBe(['/p1.jpg', '/p2.jpg', 'name:Ben Okafor']);
    $row = fn (array $item) => Blade::render('<x-storyfeed::activity :activity="$item" />', compact('item'));
    expect($row($members[0]))->toContain('src="/p1.jpg"')
        ->and($row($members[1]))->toContain('src="/p2.jpg"')
        ->and($row($members[2]))->not->toContain('<img');
});

it('keeps empty known forms from producing empty body wrappers', function () {
    foreach (['KeyValue', 'Prose', 'Excerpt', 'Image', 'Component', 'FileAttachment', 'ItemList', 'MediaObject'] as $type) {
        expect(render_blade('<x-storyfeed::body :body="$body" />', ['body' => ['$body' => 'Storyfeed/Body/'.$type]]))->toBe('');
    }
});

it('supports server-only group state and host rendering seams', function () {
    $item = FeedItem::of(['kind' => 'group', 'headline' => 'Updates', 'count' => 4, 'published_at' => '2026-09-25T10:00:00Z', 'children' => [['kind' => 'activity', 'headline' => 'Child']]]);
    $renderers = ['time' => fn ($node) => '<a href="/activity">Timestamp</a>', 'body' => fn ($node) => '<p>App facts</p>', 'annotations' => fn ($node) => '<aside>Annotation</aside>'];
    $html = render_blade('<x-storyfeed::group :group="$item" :interactive="false" :renderers="$renderers" />', compact('item', 'renderers'));
    expect($html)->toContain('Child', '…and 3 more not shown', 'href="/activity"', 'App facts', 'Annotation')->not->toContain('<summary', '<time');
    expect(Blade::render('<x-storyfeed::group :group="$item" :interactive="false" collapsed />', compact('item')))->toContain('Child', 'hidden print:block')->not->toContain('<summary');
});

it('converts calendar rungs and hover titles to the supplied display zone', function () {
    $at = CarbonImmutable::parse('2026-09-25T01:00:00Z');
    expect(render_blade('<x-storyfeed::time :at="$at" timezone="America/Toronto" />', compact('at')))
        ->toContain('Yesterday, 9:00 PM', 'Thursday, 24 September 2026, 9:00:00 PM');
});

it('shows the year only outside the current one unless told always or never', function () {
    $at = CarbonImmutable::parse('2026-09-25T01:00:00Z');
    Carbon::setTestNow('2026-12-07T12:00:00Z');
    expect(render_blade('<x-storyfeed::time :at="$at" timezone="America/Toronto" />', compact('at')))->toContain('>Thu 24 Sep, 9:00 PM<');
    expect(render_blade('<x-storyfeed::time :at="$at" timezone="America/Toronto" year="always" />', compact('at')))->toContain('>24 Sep 2026, 9:00 PM<');
    Carbon::setTestNow('2027-01-10T12:00:00Z');
    expect(render_blade('<x-storyfeed::time :at="$at" timezone="America/Toronto" />', compact('at')))->toContain('>24 Sep 2026, 9:00 PM<');
    expect(render_blade('<x-storyfeed::time :at="$at" timezone="America/Toronto" year="never" />', compact('at')))->toContain('>Thu 24 Sep, 9:00 PM<');
    Carbon::setTestNow();
});

it('uses a pinned meta entity ahead of the sample and keeps custom time separators honest', function () {
    $item = FeedItem::of(['kind' => 'group', 'headline' => 'Updates', 'instrument' => ['label' => 'Pinned'], 'sample' => ['instruments' => [['label' => 'Sample']]], 'distinct' => ['instruments' => 1]]);
    $renderer = fn ($node) => '<a href="/event">Recorded</a>';
    expect(render_blade('<x-storyfeed::meta :item="$item" :time-renderer="$renderer" />', compact('item', 'renderer')))
        ->toContain('Recorded</a> · via <span>Pinned</span>')->not->toContain('Sample');
    $renderer = fn ($node) => '';
    expect(render_blade('<x-storyfeed::meta :item="$item" :time-renderer="$renderer" />', compact('item', 'renderer')))
        ->toContain('via <span>Pinned</span>')->not->toContain(' · ');
});

it('keeps app body overrides optional and the payload intact', function () {
    $body = ['$body' => 'Storyfeed/Body/Prose', 'content' => '<Original>'];
    $renderer = fn ($form, $entity) => '<p>Replacement</p>';
    expect(render_blade('<x-storyfeed::body :body="$body" :renderer="$renderer" />', compact('body', 'renderer')))->toContain('Replacement')->not->toContain('Original');
    $renderer = fn ($form, $entity) => null;
    expect(render_blade('<x-storyfeed::body :body="$body" :renderer="$renderer" />', compact('body', 'renderer')))->toContain('&lt;Original&gt;')
        ->and($body)->toBe(['$body' => 'Storyfeed/Body/Prose', 'content' => '<Original>']);
});

it('hands pictures to host integration while retaining the body caption and media placement', function () {
    $body = ['$body' => 'Storyfeed/Body/Image', 'image' => 'preview', 'caption' => 'Caption'];
    $entity = Entity::of(['media' => ['preview' => ['src' => '/photo.jpg', 'width' => 160, 'height' => 100]]]);
    $mediaRenderer = fn ($tile, $classes) => '<button aria-label="View picture">'.e($tile['image']['src']).'</button>';
    expect(render_blade('<x-storyfeed::body :body="$body" :entity="$entity" :media-renderer="$mediaRenderer" />', compact('body', 'entity', 'mediaRenderer')))
        ->toContain('aria-label="View picture"', '/photo.jpg', '<figcaption>Caption</figcaption>')->not->toContain('<img');
    $body = ['$body' => 'Storyfeed/Body/MediaObject', 'image' => 'preview', 'subject' => 'Post', 'content' => 'Words'];
    expect(render_blade('<x-storyfeed::body.media-object :body="$body" :entity="$entity" image-placement="below" :media-renderer="$mediaRenderer" />', compact('body', 'entity', 'mediaRenderer')))
        ->toContain('Post', 'Words', 'View picture')->not->toContain('<img');
    $body = ['$body' => 'Storyfeed/Body/Prose', 'content' => 'Plain words'];
    expect(render_blade('<x-storyfeed::body :body="$body" :media-renderer="$mediaRenderer" />', compact('body', 'mediaRenderer')))
        ->toContain('Plain words')->not->toContain('media-renderer');
});

it('draws a figure MediaObject and a file chip only when asked', function () {
    $body = ['$body' => 'Storyfeed/Body/MediaObject', 'image' => 'preview', 'subject' => 'Night market', 'content' => 'Lanterns', 'footnote' => 'Photo by Ada', 'files' => [['href' => '/f.tif', 'name' => 'f.tif']]];
    $entity = Entity::of(['media' => ['preview' => ['src' => '/figure.jpg', 'width' => 1200, 'height' => 900]]]);
    $card = Blade::render('<x-storyfeed::body.media-object :body="$body" :entity="$entity" />', compact('body', 'entity'));
    expect($card)->toMatch('/class="sf-media-object mt-1\.5[^"]*rounded-lg[^"]* p-3 \[--text-sm:0\.875em\] \[--text-xs:0\.75em\]"/')->toContain('line-clamp-3');
    $figure = Blade::render('<x-storyfeed::body.media-object :body="$body" :entity="$entity" image-placement="figure" />', compact('body', 'entity'));
    preg_match('/class="(sf-media-object [^"]*)"/', $figure, $root);
    expect($root[1])->toContain('max-w-md')->not->toMatch('/(^| )(rounded|border|bg-|p-3)/')
        ->and($figure)->not->toContain('line-clamp-3', 'sf-media-object__image')
        ->toMatch('/class="sf-media[^"]*mt-0! max-h-72 w-full! max-w-none! rounded-md! border border-border"[^>]*>\s*<img[^>]*src="\/figure\.jpg"/')
        ->toContain('sf-prose order-2 mt-1.5', 'sf-media-object__footnote order-3 mt-1', 'sf-media-object__attachments order-4 mt-1.5');

    $file = ['name' => 'layout.pdf', 'mediaType' => 'application/pdf'];
    expect(trim(Blade::render('<x-storyfeed::body.file-attachment :body="$file" />', compact('file'))))
        ->toStartWith('<p class="sf-file m-0 text-sm text-muted-foreground [--text-sm:0.875em] [--text-xs:0.75em]">layout.pdf')->not->toContain('<svg')
        ->and(trim(Blade::render('<x-storyfeed::body.file-attachment :body="$file" appearance="chip" />', compact('file'))))
        ->toMatch('/^<p class="sf-file mx-0 -mt-0\.5 mb-0 inline-flex[^"]*border border-border bg-muted\/40[^"]*"><svg[^>]*aria-hidden="true"[^>]*>.*?<\/svg>layout\.pdf/');
});

it('uses only pinned group singulars', function () {
    foreach (['actor', 'object', 'target', 'context', 'instrument', 'origin', 'result', 'location', 'generator'] as $role) {
        $item = ['kind' => 'group', 'count' => 2, 'headline_template' => ':'.$role, 'sample' => [$role.'s' => [['label' => 'Exemplar']]], 'distinct' => [$role.'s' => 1]];
        $html = Blade::render('<x-storyfeed::group :group="$item" />', compact('item'));
        $head = explode('<div class="sf-meta', explode('class="sf-head ', $html)[1])[0];
        expect($head)->not->toContain('Exemplar');
        $item[$role] = ['label' => 'Pinned'];
        expect(render_blade('<x-storyfeed::group :group="$item" />', compact('item')))->toContain('Pinned');
    }
});

/** A group's strip in order (a src, `name:<label>`, `tile:<initials>` or `+N`) and its links, or null when there is none. */
function strip_tiles(string $html): ?array
{
    // Markup only: the group's motion script (ui#30) names the strip too.
    $html = (string) preg_replace('/<!--.*?-->|<script>.*?<\/script>/s', '', $html);
    if (! str_contains($html, 'sf-media-strip ')) {
        return null;
    }
    $section = preg_split('/(?<!data-)sf-toggle|(?<!data-)sf-children/', explode('sf-media-strip ', $html, 2)[1])[0];
    preg_match_all('/<img[^>]+src="([^"]+)"|class="[^"]*sf-avatar--tile[^"]*"[^>]*>([^<]*)<|class="[^"]*sf-media-strip__name[^"]*"[^>]*><span[^>]*>([^<]*)<|sf-media-strip__more[^>]*>\+(\d+)</', $section, $matches, PREG_SET_ORDER);
    preg_match_all('/href="([^"]+)"/', $section, $hrefs);

    return [
        'tiles' => array_map(fn (array $m) => match (true) {
            ($m[1] ?? '') !== '' => $m[1],
            isset($m[4]) => '+'.$m[4],
            isset($m[3]) && $m[3] !== '' => 'name:'.html_entity_decode(trim($m[3]), ENT_QUOTES),
            default => 'tile:'.trim($m[2]),
        }, $matches),
        'hrefs' => $hrefs[1],
    ];
}

it('wraps a name tile between words, never with automatic hyphens', function () {
    // Ops at 390px: "Annual engage-ment, fir…" hid what told two same-titled documents apart.
    $doc = fn (string $id, ?string $url) => ['type' => 'document', 'id' => $id, 'label' => "Annual engagement, {$id} quarter", 'url' => $url, 'media' => null];
    $item = ['kind' => 'group', 'headline' => 'Updates', 'count' => 2, 'children' => array_map(fn ($object) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $object], [$doc('first', '/docs/1'), $doc('second', null)])];
    preg_match_all('/class="(sf-media-strip__name [^"]*)"><span class="([^"]+)">/', Blade::render('<x-storyfeed::group :group="$item" />', compact('item')), $tiles);
    // Three lines, or four when the tile has room for them; a long word breaks only when it alone is too wide.
    expect($tiles[1])->toHaveCount(2)->each->toContain('@container')
        ->and($tiles[2])->each->toContain('line-clamp-3', '@min-[3.9rem]:line-clamp-4', 'break-words')->not->toContain('hyphens');
});

it('draws a group strip previewing what its members\' rows show: a picture they draw, else a name tile (ui#47)', function () {
    $photo = fn (int $n) => ['type' => 'photo', 'id' => (string) $n, 'label' => "IMG_{$n}.jpg", 'url' => "/photos/{$n}", 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'preview']], 'media' => ['preview' => ['src' => "/p{$n}.jpg", 'width' => 192, 'height' => 144]]];
    $ana = ['type' => 'person', 'id' => 'ana', 'label' => 'Ana Silva', 'url' => '/people/ana', 'media' => ['icon' => ['src' => '/ana.jpg']]];
    $ben = ['type' => 'person', 'id' => 'ben', 'label' => 'Ben Okafor', 'url' => '/people/ben', 'media' => ['icon' => null, 'initials' => 'BO', 'color' => '#438d98']];
    $gone = ['type' => 'person', 'id' => 'cara', 'label' => null, 'url' => null, 'media' => ['icon' => null, 'initials' => '?', 'color' => '#6b7280'], 'tombstone' => ['formerType' => 'person']];
    $dee = ['type' => 'person', 'id' => 'dee', 'label' => 'Dee Ford', 'url' => '/people/dee', 'media' => null];
    $draw = function (array $objects, ?int $count = null) {
        $item = ['kind' => 'group', 'headline' => 'Updates', 'count' => $count ?? count($objects), 'children' => array_map(fn ($object) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $object], $objects)];

        return strip_tiles(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')));
    };

    $order = fn (int $n) => ['type' => 'order', 'id' => (string) $n, 'label' => "Order #{$n}", 'url' => "/orders/{$n}", 'media' => ['icon' => null, 'initials' => 'O2', 'color' => '#438d98']];
    $iconed = fn (string $id) => ['type' => 'product', 'id' => $id, 'label' => $id, 'url' => "/products/{$id}", 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'icon']], 'media' => ['icon' => ['src' => "/{$id}.svg"]]];

    // A picture only from an Image body the row draws; a declared icon alone is a name tile. Past four tiles, three and "+N" from the count.
    expect($draw([$photo(1), $ana, $ben, $photo(2), $photo(3), $photo(4)]))
        ->toBe(['tiles' => ['/p1.jpg', 'name:Ana Silva', 'name:Ben Okafor', '+3'], 'hrefs' => ['/photos/1', '/people/ana', '/people/ben']])
        ->and($draw([$photo(1), $ana, $ben, $photo(2)])['tiles'])->toBe(['/p1.jpg', 'name:Ana Silva', 'name:Ben Okafor', '/p2.jpg'])
        // Members the server didn't ship still count.
        ->and($draw([$photo(1), $ben], 9)['tiles'])->toBe(['/p1.jpg', 'name:Ben Okafor', '+7'])
        // Jasper: Erica's orders read "Order #2033 / #2032 / #2031", never three "O2" initials.
        ->and($draw([$order(2033), $order(2032), $order(2031)]))->toBe(['tiles' => ['name:Order #2033', 'name:Order #2032', 'name:Order #2031'], 'hrefs' => ['/orders/2033', '/orders/2032', '/orders/2031']])
        // An Image body naming the icon slot is drawn by the row, so its icon is a picture tile.
        ->and($draw([$iconed('mug'), $iconed('tote')])['tiles'])->toBe(['/mug.svg', '/tote.svg'])
        // A deleted entity keeps its label, unlinked; one with no label has nothing to preview, so "+N" counts it.
        ->and($draw([$ben, [...$gone, 'label' => 'Cara Diaz'], $dee]))->toBe(['tiles' => ['name:Ben Okafor', 'name:Cara Diaz', 'name:Dee Ford'], 'hrefs' => ['/people/ben', '/people/dee']])
        ->and($draw([$ben, $gone, $dee]))->toBe(['tiles' => ['name:Ben Okafor', 'name:Dee Ford', '+1'], 'hrefs' => ['/people/ben', '/people/dee']])
        // A member that features nothing has no tile, but is counted.
        ->and($draw([$ben, $photo(1), null])['tiles'])->toBe(['name:Ben Okafor', '/p1.jpg', '+1'])
        // Identical tiles, or nothing featured (never the actor), draw no strip.
        ->and($draw([$ben, $ben, $ben]))->toBeNull()
        ->and($draw([null, null]))->toBeNull();
    $item = ['kind' => 'group', 'headline' => 'Orders', 'count' => 3, 'children' => array_map(fn ($n) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $order($n)], [2033, 2032, 2031])];
    expect(explode('sf-children', Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))[0])->not->toContain('sf-avatar--tile');

    // Several actors featuring one entity draw no strip: the headline names them and the rail shows them.
    $fair = ['type' => 'place', 'id' => 'fair', 'label' => 'Fun Fair', 'url' => '/fair'];
    $item = ['kind' => 'group', 'headline' => 'Ana, Ben and Dee checked in at the Fun Fair', 'count' => 3, 'distinct' => ['actors' => 3, 'featured' => 3], 'sample' => ['actors' => [$ana, $ben, $dee], 'featured' => [$fair, $fair, $fair]],
        'children' => array_map(fn ($actor) => ['kind' => 'activity', 'headline' => 'Member', 'actor' => $actor, 'object' => $fair], [$ana, $ben, $dee])];
    expect(strip_tiles(Blade::render('<x-storyfeed::group :group="$item" />', compact('item'))))->toBeNull();

    // Core #93's sample.featured wins over the members' objects, and distinct.featured counts the +N.
    $item = ['kind' => 'group', 'headline' => 'Updates', 'count' => 9, 'distinct' => ['featured' => 7], 'sample' => ['featured' => [$ana, $ben, $photo(7)]],
        'children' => array_map(fn ($n) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo($n)], [1, 2, 3, 4, 5])];
    expect(strip_tiles(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))['tiles'])->toBe(['name:Ana Silva', 'name:Ben Okafor', '/p7.jpg', '+4']);
    // Without it, each member's featured role (storyfeed/storyfeed#76): its target here, nothing when null.
    $item = ['kind' => 'group', 'headline' => 'Updates', 'count' => 3, 'children' => [
        ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo(1), 'featured' => 'target', 'target' => $ben],
        ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo(2), 'featured' => null],
        ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo(3)],
    ]];
    expect(strip_tiles(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))['tiles'])->toBe(['name:Ben Okafor', '/p3.jpg', '+1']);

    // Jasper (ui#27): "+N" opens the group like "Show all N"; a static group keeps a plain tile.
    $item = ['kind' => 'group', 'id' => 'g6', 'headline' => 'Updates', 'count' => 6, 'children' => array_map(fn ($object) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $object], [$photo(1), $ana, $ben, $photo(2), $photo(3), $photo(4)])];
    $live = Blade::render('<x-storyfeed::group :group="$item" />', compact('item'));
    expect($live)->toMatch('/<button type="button" data-sf-toggle aria-label="\+3, Show all 6" aria-expanded="false" aria-controls="sf-members-g6"/')->toContain('id="sf-members-g6"', 'ontoggle=');
    expect(Blade::render('<x-storyfeed::group :group="$item" :interactive="false" />', compact('item')))->not->toContain('<button type="button" aria-label="Show all 6"');

    // ui#126: "Show all N" only when expanding reveals something: shown at 3 members with 2 tiles, hidden at 2 with 2.
    $members = fn (array $objects) => ['kind' => 'group', 'headline' => 'Updates', 'count' => count($objects), 'children' => array_map(fn ($object) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $object], $objects)];
    $item = $members([$photo(1), $photo(2), null]);
    expect(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))->toContain('Show all 3', 'data-sf-toggle');
    $item = $members([$photo(1), $photo(2)]);
    expect(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))->not->toContain('Show all', 'data-sf-toggle', '<details')->toMatch('/data-sf-children[^>]*hidden print:block/');
});

it('morphs a group through its summary, with names only while it morphs (ui#30)', function () {
    $photo = fn (int $n) => ['type' => 'photo', 'id' => (string) $n, 'label' => "Photo $n", 'body' => [['$body' => 'Storyfeed/Body/Image', 'src' => "/p$n.jpg", 'alt' => "Photo $n"]]];
    $group = fn (string $id) => ['kind' => 'group', 'id' => $id, 'headline' => 'Updates', 'count' => 6, 'children' => array_map(fn ($n) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $photo($n)], [1, 2, 3, 4, 5, 6])];
    $items = [$group('g1'), $group('g2')];
    app('view')->flushState();
    $html = html_entity_decode(Blade::render('<x-storyfeed::feed :items="$items" />', compact('items')), ENT_QUOTES);

    // Each slot's name waits for data-sf-morph, so a row at rest names nothing.
    foreach (range(0, 3) as $slot) {
        expect(substr_count($html, "[&[data-sf-morph]_[data-sf-vt='$slot']]:[view-transition-name:sf-vt-$slot]"))->toBe(2);
    }
    expect(substr_count($html, "closest('.sf-disclosure > summary')"))->toBe(1)
        ->and($html)->toContain('document.startViewTransition', "matchMedia('(prefers-reduced-motion: reduce)')");
    // "+N" clicks the summary, so it opens the members through the same morph.
    expect($html)->toContain("onclick=\"var d=this.closest('.sf-row').querySelector('.sf-disclosure');if(d)d.querySelector('summary').click()\"")
        ->not->toContain('d.open=!d.open');

    // A static group has nothing to toggle, so it ships no morph script.
    app('view')->flushState();
    expect(Blade::render('<x-storyfeed::feed :items="$items" :interactive="false" />', compact('items')))->not->toContain('startViewTransition');
});

it('supports file MIME labels and host labellers through the feed without changing the body', function () {
    $body = ['$body' => 'Storyfeed/Body/FileAttachment', 'name' => 'report.csv', 'size' => 21_000_000, 'mediaType' => 'text/csv'];
    $item = ['kind' => 'activity', 'object' => ['label' => 'report.csv', 'body' => [$body]]];
    expect(render_blade('<x-storyfeed::feed :items="[$item]" />', compact('item')))->toContain('report.csv<span> Spreadsheet (CSV) · 21 MB</span>');
    $received = null;
    $renderers = ['fileLabel' => function ($file) use (&$received) {
        $received = $file;

        return '<Host label>';
    }];
    expect(render_blade('<x-storyfeed::feed :items="[$item]" :renderers="$renderers" />', compact('item', 'renderers')))->toContain('report.csv<span> &lt;Host label&gt; · 21 MB</span>');
    expect($received)->toBe(['name' => 'report.csv', 'mediaType' => 'text/csv'])->and($item['object']['body'][0])->toBe($body);
    $renderers = ['fileLabel' => fn ($file) => null];
    expect(render_blade('<x-storyfeed::feed :items="[$item]" :renderers="$renderers" />', compact('item', 'renderers')))->toContain('Spreadsheet (CSV)');
    foreach ([[76_000, '76 KB'], [2_516_582, '2.5 MB']] as [$size, $label]) {
        $body = ['name' => 'design.fig', 'size' => $size];
        expect(render_blade('<x-storyfeed::body.file-attachment :body="$body" />', compact('body')))->toContain('design.fig<span> '.$label.'</span>')->not->toContain('Figma');
    }
});

it('lets dense child rails answer a different question from the actor-badged parent', function () {
    $child = ['kind' => 'activity', 'headline' => 'Child', 'actor' => ['label' => 'Dana'], 'glyph' => 'file-up'];
    $item = ['kind' => 'group', 'headline' => 'Group', 'count' => 1, 'children' => [$child], 'glyph' => 'file-up', 'sample' => ['actors' => [['label' => 'Dana']]]];
    $html = Blade::render('<x-storyfeed::feed :items="[$item]" rail="actor" child-rail="activity-only" :interactive="false" />', compact('item'));
    expect($html)->toContain('sf-badge');
    $children = explode('class="sf-children', $html)[1];
    expect($children)->toContain('sf-icon')->not->toContain('class="sf-avatar ', 'sf-badge absolute');
});

it('draws an Image body naming the icon slot as the linked thumbnail and lets the media host take over', function () {
    $icon = ['src' => '/dal-icon.jpg', 'width' => 64, 'height' => 64];
    $item = ['kind' => 'activity', 'headline' => 'Dal published', 'object' => [
        'type' => 'dish', 'id' => '7', 'label' => 'Dal', 'url' => '/dishes/7', 'media' => ['icon' => $icon],
        'attributes' => ['target' => '_blank', 'data-route' => 'dish', 'href' => '/wrong', 'onClick' => 'bad()', 'bad name' => 'bad', 'nested' => []],
        'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'icon', 'alt' => 'Dal'], ['$body' => 'Storyfeed/Body/KeyValue', 'items' => [['key' => 'Status', 'value' => 'Ready']]]],
    ]];
    $renderers = ['body' => fn ($node) => '<p>App facts</p>'];
    $template = '<x-storyfeed::feed :items="[$item]" :renderers="$renderers" :grouped="false" />';
    $html = Blade::render($template, compact('item', 'renderers'));
    $frame = explode('sf-object-media', $html)[1];
    expect($frame)->toContain('href="/dishes/7"', 'target="_blank"', 'data-route="dish"', 'src="/dal-icon.jpg"', 'alt="Dal"', 'size-10!', 'App facts', 'Status')
        ->not->toContain('/wrong', 'onClick', 'bad name', 'nested', 'sf-image');
    expect(strpos($frame, 'dal-icon.jpg'))->toBeLessThan(strpos($frame, 'Status'));
    $received = null;
    $renderers['media'] = function ($tile, $classes) use (&$received) {
        $received = $tile;

        return '<button class="'.e($classes).'">Lightbox</button>';
    };
    expect(Blade::render($template, compact('item', 'renderers')))->toContain('Lightbox', 'size-10!')->not->toContain('<img');
    expect($received)->toBe(['image' => [...$icon, 'alt' => 'Dal'], 'href' => '/dishes/7', 'attributes' => ['target' => '_blank', 'data-route' => 'dish'], 'label' => null]);
    $item['object']['url'] = null;
    expect(Blade::render($template, compact('item', 'renderers')))->toContain('Lightbox');
    expect($received['href'])->toBeNull()->and($received['attributes'])->toBe([]);
    unset($renderers['media']);
    expect(explode('sf-object-media', Blade::render($template, compact('item', 'renderers')))[1])->not->toContain('<a', 'target="_blank"');
    $renderers['form'] = fn ($body) => ($body['$body'] ?? null) === 'Storyfeed/Body/Image' ? '<p>App image</p>' : null;
    expect(Blade::render($template, compact('item', 'renderers')))->toContain('App image')->not->toContain('sf-object-media');
});

it('shows no picture a row\'s bodies did not ask for', function (string $kind) {
    $object = ['type' => 'dish', 'id' => '7', 'label' => 'Dal', 'url' => '/dishes/7',
        'media' => ['icon' => ['src' => '/dal-icon.jpg', 'width' => 64, 'height' => 64], 'preview' => ['src' => '/dal.jpg']],
        'body' => [['$body' => 'Storyfeed/Body/KeyValue', 'items' => [['key' => 'Status', 'value' => 'Ready']]]]];
    $item = ['kind' => $kind, 'headline' => 'Dal published', 'object' => $object, 'children' => [['kind' => 'activity', 'headline' => 'Dal cooked', 'object' => $object]]];
    $html = Blade::render('<x-storyfeed::feed :items="[$item]" :grouped="false" />', compact('item'));
    expect($html)->not->toContain('sf-object-media', '<img');
    $item = ['kind' => 'activity', 'headline' => 'Dal published', 'object' => [...$object, 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'preview']]]];
    expect(Blade::render('<x-storyfeed::feed :items="[$item]" :grouped="false" />', compact('item')))->toContain('sf-image', 'src="/dal.jpg"')->not->toContain('sf-object-media');
})->with(['activity', 'group']);

it('retains printable static members and preserves interactive details print rules', function () {
    $item = ['kind' => 'group', 'headline' => 'Two confirmations', 'count' => 3, 'children' => [
        ['kind' => 'activity', 'headline' => 'First confirmation'],
        ['kind' => 'activity', 'headline' => 'Second confirmation'],
    ]];
    $html = Blade::render('<x-storyfeed::feed :items="[$item]" :interactive="false" :collapsed="true" />', compact('item'));
    expect($html)->toContain('First confirmation', 'Second confirmation', '…and 1 more not shown', 'sf-children mt-3 hidden print:block')->not->toContain('<details', '<summary');
    expect(Blade::render('<x-storyfeed::feed :items="[$item]" :interactive="false" :collapsed="false" />', compact('item')))->toContain('First confirmation')->not->toContain('hidden print:block');
    expect(Blade::render('<x-storyfeed::feed :items="[$item]" :collapsed="true" />', compact('item')))->toContain('<details', '<summary', 'print:[&::details-content]:block', 'First confirmation')->not->toContain('hidden print:block');
});

it('renders groups without retired fields and ignores unknown extra keys', function () {
    foreach ([['headline_template' => ':count updates'], ['headline' => 'Updates'], []] as $headline) {
        $item = [...$headline, 'kind' => 'group', 'axis' => 'repeat', 'count' => 3, 'children' => [
            ['kind' => 'activity', 'headline' => 'Child update'],
        ]];
        $template = '<x-storyfeed::feed :items="[$item]" :grouped="false" />';
        $html = Blade::render($template, compact('item'));
        expect($html)->toContain('Child update', '…and 2 more not shown')
            ->and($item)->not->toHaveKeys(['phrases', 'phrases_truncated', 'period']);
        $item += ['phrases' => [['headline_template' => 'Retired sentence', 'count' => 3]], 'phrases_truncated' => true, 'period' => 'day', 'future_field' => ['unknown' => true]];
        expect(Blade::render($template, compact('item')))->toBe($html);
    }
});

it('renders a footnote-only media object as a line', function ($footnote, $entityUrl, $href) {
    $body = ['$body' => 'Storyfeed/Body/MediaObject', '$v' => 2, 'footnote' => $footnote];
    $entity = Entity::of(['label' => 'Discussion', 'url' => $entityUrl]);
    $html = Blade::render('<x-storyfeed::body.media-object :body="$body" :entity="$entity" />', compact('body', 'entity'));

    expect($html)->toContain('sf-media-object__footnote mt-0.5 mb-0 text-xs leading-[1.6] text-muted-foreground', 'See full discussion')
        ->not->toContain('<div', 'border-border', 'bg-muted', 'p-3');
    if ($href) {
        expect($html)->toContain('href="'.$href.'"');
    } else {
        expect($html)->not->toContain('<a');
    }
})->with([
    'explicit link' => [['label' => 'See full discussion', 'href' => '/discussion'], '/current', '/discussion'],
    'resolved link' => [['label' => 'See full discussion', 'href' => null], '/current', '/current'],
    'unresolved link' => [['label' => 'See full discussion', 'href' => null], null, null],
    'plain text' => ['See full discussion', '/current', null],
]);

it('keeps content and footnote together inside the media object card', function () {
    $body = ['$body' => 'Storyfeed/Body/MediaObject', '$v' => 2, 'content' => 'Discussion summary', 'footnote' => ['label' => 'Read more', 'href' => '/discussion']];
    $html = Blade::render('<x-storyfeed::body.media-object :body="$body" />', compact('body'));
    expect($html)->toContain('sf-media-object mt-1.5 flex min-w-0 max-w-128 flex-wrap items-start gap-3 rounded-lg border border-[var(--sf-well-border,color-mix(in_oklab,var(--color-foreground)_8%,transparent))] bg-[var(--sf-well,color-mix(in_oklab,var(--color-card)_55%,transparent))] shadow-sm dark:shadow-none dark:bg-[var(--sf-well,color-mix(in_oklab,var(--color-foreground)_3%,transparent))] p-3', 'sf-media-object__content', 'Discussion summary', 'sf-media-object__footnote', 'href="/discussion"');
});

it('sizes all three kits on the rem scale, with no pixel arbitrary values', function () {
    $files = collect(['resources/views', 'resources/js'])
        ->flatMap(fn (string $directory) => iterator_to_array(new RecursiveIteratorIterator(new RecursiveDirectoryIterator(dirname(__DIR__, 2).'/'.$directory, FilesystemIterator::SKIP_DOTS))))
        ->filter(fn (SplFileInfo $file) => preg_match('/\.(php|vue|tsx?)$/', $file->getFilename()) === 1);

    expect($files)->not->toBeEmpty()
        ->and($files->filter(fn (SplFileInfo $file) => preg_match('/[a-z:-]+-\[[0-9.]+px\]/', (string) file_get_contents($file->getPathname())) === 1)->keys()->all())->toBe([]);

    expect(file_get_contents(dirname(__DIR__, 2).'/resources/views/components/feed.blade.php'))->toContain('[--spacing:calc(var(--sf-font-size,1rem)/4)]', '[--text-base:var(--sf-font-size,1rem)]', 'text-base leading-[1.6]');

    // ui#23: every row sets its own size from --sf-font-size, so nothing inherits the host page's base, and no body draws at the headline's size.
    foreach (['resources/views/components/activity.blade.php', 'resources/views/components/group.blade.php', 'resources/js/vue/FeedItem.vue', 'resources/js/vue/FeedGroup.vue', 'resources/js/react/FeedItem.tsx', 'resources/js/react/FeedGroup.tsx'] as $row) {
        expect(file_get_contents(dirname(__DIR__, 2).'/'.$row))->toContain('[--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)]', '[--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6]');
    }
    $bodies = collect([...glob(dirname(__DIR__, 2).'/resources/views/components/body/*.blade.php'), ...glob(dirname(__DIR__, 2).'/resources/js/vue/body/*.vue'), dirname(__DIR__, 2).'/resources/js/react/body/index.tsx']);
    expect($bodies->filter(fn (string $file) => preg_match('/\btext-base\b/', (string) file_get_contents($file)) === 1)->map(fn ($file) => basename($file))->values()->all())->toBe([]);
});

it('wraps a long headline inside its column instead of running off a narrow feed', function (string $kind) {
    $item = ['kind' => $kind, 'headline' => 'IMG_20260814_120000_HDR_PANORAMA_KITCHEN.jpg'];
    expect(Blade::render('<x-storyfeed::feed :items="[$item]" :grouped="false" />', compact('item')))
        ->toMatch('/class="sf-headline[^"]*\[overflow-wrap:anywhere\]/');
})->with(['activity', 'group']);

it('draws several actors as a diagonal pair whose front face keeps the verb badge', function () {
    $item = ['kind' => 'group', 'headline' => 'Ana, Ben and Cara posted', 'count' => 3, 'children' => [], 'glyph' => 'file-up',
        'sample' => ['actors' => [['id' => 'a', 'label' => 'Ana'], ['id' => 'b', 'label' => 'Ben'], ['id' => 'c', 'label' => 'Cara'], ['id' => 'd', 'label' => 'Dev']]]];
    $rail = explode('class="sf-body', Blade::render('<x-storyfeed::feed :items="[$item]" rail="actor" />', compact('item')))[0];
    preg_match_all('/aria-label="([^"]+)"[^>]*sf-avatar--pair[^>]*>\s*([^<\s]*)\s*</', $rail, $faces, PREG_SET_ORDER);
    // At most two faces, the first actor in front at the bottom-right, one letter each (ui#25).
    expect(array_map(fn ($face) => [$face[1], $face[2]], $faces))->toBe([['Ana', 'A'], ['Ben', 'B']])
        ->and(explode('sf-avatars__face', $rail)[1])->toContain('right-0 bottom-0 z-10')
        ->and(substr_count($rail, 'sf-badge absolute'))->toBe(1)
        ->and($rail)->toContain('@container/pair', '[&:has(>.sf-avatars)>.sf-badge]:[--sf-badge-v:calc(var(--sf-badge,--spacing(3.5))*11/14)]', '[&:has(>.sf-avatars)>.sf-badge]:[--sf-badge-anchor-v:--spacing(2.75)]')->not->toContain('sf-avatar--badge');
    // A face badge never stands for several actors.
    $rail = explode('class="sf-body', Blade::render('<x-storyfeed::feed :items="[$item]" rail="activity" />', compact('item')))[0];
    expect($rail)->not->toContain('sf-avatar--badge');
});

it('hides a group\'s strip and keeps its rail faces in place when it expands (ui#47)', function (bool $interactive) {
    $photo = fn (string $src) => ['type' => 'photo', 'id' => $src, 'label' => 'Photo', 'url' => '/photos'.$src, 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'preview']], 'media' => ['preview' => ['src' => $src]]];
    $item = ['kind' => 'group', 'headline' => 'Ana and Ben uploaded photos', 'count' => 3, 'glyph' => 'file-up',
        'sample' => ['actors' => [['id' => 'ana', 'label' => 'Ana'], ['id' => 'ben', 'label' => 'Ben']]],
        'children' => [['kind' => 'activity', 'headline' => 'Ana uploaded a photo', 'object' => $photo('/one.jpg')], ['kind' => 'activity', 'headline' => 'Ben uploaded a photo', 'object' => $photo('/two.jpg')]]];
    $html = Blade::render('<x-storyfeed::feed :items="[$item]" rail="actor" :interactive="$interactive" :collapsed="false" />', compact('item', 'interactive'));
    // Laravel 12.78 and 13.49 escape @class output (`>` as `&gt;`), which a browser reads the same.
    $head = html_entity_decode(explode('class="sf-children', $html)[0]);
    expect(substr_count($head, 'sf-avatar--pair'))->toBe(2);
    // An open native <details> hides the strip with CSS, so toggling it in the browser shows or hides it; a static open group draws none.
    $interactive
        ? expect($head)->toContain('sf-media-strip ', '[&:has(>.sf-disclosure[open])>.sf-media-strip]:hidden')
        : expect($head)->not->toContain('sf-media-strip ');
    expect($html)->toContain('Ana uploaded a photo', 'Ben uploaded a photo', 'src="/one.jpg"', 'src="/two.jpg"');
})->with(['interactive' => true, 'static' => false]);

/** A crowd group: `$members` rows, each a different person, from a group of `$total` actors. */
function crowd(int $total, ?int $members = null): array
{
    return ['kind' => 'group', 'id' => "crowd-{$total}", 'headline' => 'People checked in', 'count' => $total, 'distinct' => ['actors' => $total], 'sample' => ['actors' => []],
        'children' => array_map(fn (int $n) => ['kind' => 'activity', 'id' => "visit-{$n}", 'headline' => "Person {$n} checked in", 'actor' => ['type' => 'person', 'id' => "p{$n}", 'label' => "Person {$n}", 'url' => "/people/{$n}"]], range(0, ($members ?? min($total, 25)) - 1))];
}

/** A group's actor strip as face labels then `+N`, or null when there is none. */
function actor_faces(string $html): ?array
{
    if (! str_contains($html, 'sf-actor-strip ')) {
        return null;
    }
    $section = explode('</div>', explode('sf-actor-strip ', $html, 2)[1])[0];
    preg_match_all('/aria-label="([^"]+)"[^>]*class="sf-avatar |>\+(\d+)</', preg_replace('/\s+/', ' ', $section), $matches, PREG_SET_ORDER);

    return array_map(fn (array $m) => isset($m[2]) ? '+'.$m[2] : $m[1], $matches);
}

it('draws every face of a group with several actors, newest first, eight before "+N" (ui#48)', function () {
    $draw = fn (array $item) => actor_faces(Blade::render('<x-storyfeed::group :group="$item" />', compact('item')));
    $people = fn (int $n) => array_map(fn (int $i) => "Person {$i}", range(0, $n - 1));

    // Jasper: "always, 8 faces, 24px". 35 actors, 25 members shipped: eight faces and "+27" from the true count.
    expect($draw(crowd(35)))->toBe([...$people(8), '+27'])
        // Eight actors or fewer: every one shows, no chip.
        ->and($draw(crowd(5)))->toBe($people(5))
        ->and($draw(crowd(8)))->toBe($people(8));
    // One actor draws no strip, however many members.
    $one = crowd(4);
    $one['children'] = array_map(fn (array $child) => [...$child, 'actor' => $one['children'][0]['actor']], $one['children']);
    $one['distinct'] = ['actors' => 1];
    expect($draw($one))->toBeNull();
    // A repeat actor shows once, and an anonymous member adds no face.
    $repeat = crowd(3);
    $repeat['children'] = [$repeat['children'][0], [...$repeat['children'][1], 'actor' => $repeat['children'][0]['actor']], [...$repeat['children'][2], 'actor' => null], ...array_slice(crowd(3)['children'], 1)];
    expect($draw($repeat))->toBe($people(3));
    // Faces are 24px avatars.
    $item = crowd(5);
    expect(explode('sf-actor-strip ', Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))[1])->toContain('sf-avatar--sm size-6');
    // Each face sits above the one to its right, so its ring cuts into that face's edge, never its initials.
    $item = crowd(35);
    preg_match_all('/sf-actor-strip__face[^"]* z-(\d+)"/', Blade::render('<x-storyfeed::group :group="$item" />', compact('item')), $zs);
    expect(array_map(intval(...), $zs[1]))->toBe([8, 7, 6, 5, 4, 3, 2, 1]);
    // "+N" opens the group like "Show all N"; a static group keeps a plain chip.
    $item = crowd(35);
    $live = Blade::render('<x-storyfeed::group :group="$item" />', compact('item'));
    preg_match('/<button[^>]*sf-actor-strip__more[^>]*>/', $live, $button);
    preg_match('/aria-controls="([^"]+)"/', $button[0], $controls);
    expect($button[0])->toContain('aria-label="+27, Show all 35"', 'aria-expanded="false"')
        ->and($live)->toContain('id="'.$controls[1].'"')
        ->and(Blade::render('<x-storyfeed::group :group="$item" :interactive="false" :collapsed="true" />', compact('item')))->not->toMatch('/<button[^>]*sf-actor-strip__more/');
});

it('hides a group\'s actor strip when it expands, and every face is a member row\'s face (ui#48)', function (bool $interactive) {
    $item = crowd(35);
    $collapsed = Blade::render('<x-storyfeed::feed :items="[$item]" rail="actor" />', compact('item'));
    $members = explode('sf-children', $collapsed, 2)[1];
    foreach (array_filter(actor_faces($collapsed), fn (string $face) => ! str_starts_with($face, '+')) as $face) {
        expect(preg_replace('/\s+/', ' ', $members))->toMatch('/aria-label="'.$face.'"[^>]*class="sf-avatar /');
    }

    $head = html_entity_decode(explode('class="sf-children', Blade::render('<x-storyfeed::feed :items="[$item]" rail="actor" :interactive="$interactive" :collapsed="false" />', compact('item', 'interactive')))[0]);
    // An open native <details> hides the strip with CSS, so toggling it in the browser shows or hides it; a static open group draws none.
    $interactive
        ? expect($head)->toContain('sf-actor-strip ', '[&:has(>.sf-disclosure[open])>.sf-actor-strip]:hidden')
        : expect($head)->not->toContain('sf-actor-strip ');
})->with(['interactive' => true, 'static' => false]);

it('lets rail size variables set around a feed or a lone row reach the rail', function (string $component) {
    $item = ['kind' => 'group', 'headline' => 'Ana posted', 'count' => 2, 'glyph' => 'file-up', 'sample' => ['actors' => [['id' => 'a', 'label' => 'Ana']]],
        'children' => [['kind' => 'activity', 'headline' => 'Ana posted', 'glyph' => 'file-up', 'actor' => ['id' => 'a', 'label' => 'Ana']]]];
    $html = Blade::render($component, ['item' => $item, 'child' => $item['children'][0]]);
    preg_match('/class="([^"]*)"/', $html, $root);

    // A row or feed that redeclared --sf-gutter and friends would shadow anything set higher up; each reads them with its own default instead.
    expect($root[1])->toContain('[--sf-gutter-v:var(--sf-gutter,--spacing(8))]', '[--sf-gap-v:var(--sf-gap,--spacing(3))]', '[--sf-disc-v:var(--sf-disc,--spacing(8))]', '[--sf-badge-v:var(--sf-badge,--spacing(3.5))]', '[--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))]')
        ->and($html)->not->toMatch('/\[--sf-(gutter|gap|disc|badge|badge-face):/');
})->with([
    'feed' => '<x-storyfeed::feed :items="[$item]" rail="actor" />',
    'group' => '<x-storyfeed::group :group="$item" />',
    'activity' => '<x-storyfeed::activity :activity="$child" />',
]);

it('sizes initials and icons from their own circle and grows a badge outward from its corner', function () {
    $item = ['kind' => 'activity', 'headline' => 'Ana posted', 'glyph' => 'file-up', 'actor' => ['id' => 'a', 'label' => 'Ana Lima']];
    $actor = html_entity_decode(explode('class="sf-body', Blade::render('<x-storyfeed::feed :items="[$item]" rail="actor" />', compact('item')))[0]);
    $activity = html_entity_decode(explode('class="sf-body', Blade::render('<x-storyfeed::feed :items="[$item]" rail="activity" />', compact('item')))[0]);

    // ui#41: each glyph is a fraction of the circle it sits in, matching the default sizes exactly (3/8 of a 2rem disc is text-xs).
    expect($actor)->toContain('sf-avatar--md size-[var(--sf-disc,--spacing(8))] text-[length:calc(var(--sf-disc,--spacing(8))*3/8)] leading-(--text-xs--line-height)', '[&_svg]:size-[calc(var(--sf-badge-v)*5/7)]')
        ->and($activity)->toContain('[&_svg]:size-[calc(var(--sf-disc,--spacing(8))*7/16)]', 'text-[length:calc(var(--sf-badge-v)/2)]')
        ->and($actor.$activity)->not->toContain('[&_svg]:size-3.5', '[&_svg]:size-2.5', 'text-[length:--spacing(2.25)]');
    // A badge's centre stays where its default size puts it, so a larger badge grows outward instead of over the face.
    $anchor = 'top-[calc(var(--sf-disc-v)+--spacing(0.5)-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)] left-[calc(50%+var(--sf-disc-v)/2-(var(--sf-badge-anchor-v)+var(--sf-badge-v))/2)]';
    expect($actor)->toContain('sf-badge absolute z-30 [--sf-badge-anchor-v:--spacing(3.5)] '.$anchor)
        ->and($activity)->toContain('[--sf-badge-v:var(--sf-badge-face-v)] [--sf-badge-anchor-v:--spacing(4.5)] absolute '.$anchor);
});

it('keeps image avatars as neutral empty rings with only a runtime colour variable', function () {
    $entity = Entity::of(['type' => 'user', 'id' => '1', 'label' => 'Dana', 'media' => ['icon' => ['src' => '/dana.svg'], 'color' => '#123456']]);
    $html = Blade::render('<x-storyfeed::avatar :entity="$entity" />', compact('entity'));
    expect($html)->toContain('has-[&gt;img:not([hidden])]:bg-transparent', 'has-[&gt;img:not([hidden])]:border-border', 'bg-(--sf-avatar-color)', '--sf-avatar-color: #123456', 'ring-2 ring-background')
        ->not->toContain('background-color');
});

it('eases in rows a host inserts later, once per page (ui#30)', function () {
    $items = [['kind' => 'activity', 'id' => 'a1', 'headline' => 'Posted']];
    app('view')->flushState();
    $html = Blade::render('<x-storyfeed::feed :items="$items" /><x-storyfeed::feed :items="$items" />', compact('items'));

    expect(substr_count($html, 'new MutationObserver'))->toBe(1)
        ->and($html)->toContain("feed.matches('.sf-feed > [role=\"list\"]')", "head: 'motion-safe:transition-", "page: 'motion-safe:transition-opacity")
        // The first page draws still: no row carries an arrival class.
        ->and(explode('<script>', $html)[0])->not->toContain('starting:');
});

it('replaces the disc and badge with a marker, from a renderer or a slot', function () {
    $items = [['kind' => 'activity', 'id' => 'a', 'published_at' => '2026-09-25T11:00:00Z', 'headline' => 'First'], ['kind' => 'group', 'id' => 'g', 'count' => 1, 'published_at' => null, 'headline' => 'Grouped', 'children' => [['kind' => 'activity', 'id' => 'c', 'headline' => 'Child']]]];
    $renderers = ['marker' => fn ($node, $last) => '<i class="step">'.$node->id().':'.($last ? 'last' : 'more').'</i>'];
    $html = Blade::render('<x-storyfeed::feed :items="$items" :renderers="$renderers" />', compact('items', 'renderers'));
    expect($html)->toContain('<i class="step">a:more</i>', '<i class="step">g:last</i>', '<i class="step">c:last</i>')
        ->not->toContain('sf-rail__disc', 'sf-badge')
        ->and(Blade::render('<x-storyfeed::feed :items="$items" />', compact('items')))->toContain('sf-rail__disc');
    $item = FeedItem::of($items[0]);
    expect(Blade::render('<x-storyfeed::activity :activity="$item"><x-slot:marker><i>1</i></x-slot:marker></x-storyfeed::activity>', compact('item')))
        ->toContain('<i>1</i>')->not->toContain('sf-rail__disc');
    // An aria-hidden marker survives a last collapsed group's rule hiding the line.
    expect(Blade::render('<x-storyfeed::group :group="$group" last />', ['group' => FeedItem::of($items[1])]))->toContain('[aria-hidden]:last-child]:hidden');
});

it('replaces the head row with a headline, and an empty one with no time leaves just the body', function () {
    $items = [['kind' => 'activity', 'id' => 'a', 'published_at' => null, 'headline' => 'Default words'], ['kind' => 'group', 'id' => 'g', 'count' => 1, 'published_at' => null, 'headline' => 'Group words', 'children' => [['kind' => 'activity', 'id' => 'c', 'headline' => 'Child words']]]];
    $renderers = ['headline' => fn ($node) => '<b>custom '.$node->id().'</b>'];
    expect(Blade::render('<x-storyfeed::feed :items="$items" :renderers="$renderers" />', compact('items', 'renderers')))
        ->toContain('<b>custom a</b>', '<b>custom g</b>', '<b>custom c</b>')->not->toContain('Default words', 'Group words', 'Child words');
    foreach ([null, '', '  '] as $empty) {
        $renderers = ['headline' => fn ($node) => $empty, 'body' => fn ($node) => '<p>only the body</p>'];
        expect(Blade::render('<x-storyfeed::feed :items="[$items[0]]" :renderers="$renderers" />', compact('items', 'renderers')))
            ->toContain('only the body')->not->toContain('sf-head', 'sf-meta', '<time');
    }
    $item = FeedItem::of($items[0]);
    expect(Blade::render('<x-storyfeed::activity :activity="$item"><x-slot:headline><b>Mine</b></x-slot:headline></x-storyfeed::activity>', compact('item')))
        ->toContain('<b>Mine</b>')->not->toContain('Default words');
    expect(Blade::render('<x-storyfeed::activity :activity="$item"><x-slot:headline></x-slot:headline></x-storyfeed::activity>', compact('item')))
        ->not->toContain('sf-head', 'Default words');
});

it('draws no day heading for an all-dateless feed', function () {
    $items = array_map(fn ($id) => ['kind' => 'activity', 'id' => $id, 'published_at' => null, 'headline' => 'Step '.$id], ['a', 'b', 'c']);
    expect(Blade::render('<x-storyfeed::feed :items="$items" />', compact('items')))
        ->toContain('Step a', 'Step b', 'Step c')->not->toContain('sf-day', 'sf-divider', '<time');
});

it('makes every child of the feed list a list item, dividers included (ui#110)', function () {
    $items = [['kind' => 'activity', 'id' => 'a1', 'headline' => 'Posted', 'published_at' => now()->toIso8601String()], ['kind' => 'activity', 'id' => 'a2', 'headline' => 'Posted', 'published_at' => now()->subDays(3)->toIso8601String()]];
    $html = Blade::render('<x-storyfeed::feed :items="$items" :dividers="[\'a2\' => \'Earlier\']" />', compact('items'));
    $dom = new DOMDocument;
    @$dom->loadHTML('<?xml encoding="utf-8">'.$html);
    $lists = (new DOMXPath($dom))->query('//*[@role="list"]');
    expect($lists->length)->toBe(1)->and($html)->not->toContain('role="feed"');
    $children = array_values(array_filter(iterator_to_array($lists->item(0)->childNodes), fn ($node) => $node instanceof DOMElement));
    expect(count($children))->toBe(4)
        ->and(array_map(fn ($child) => $child->getAttribute('role'), $children))->each->toBe('listitem')
        ->and(substr_count($html, 'data-sf-day'))->toBe(3);
});

it('ports the Vue kit: intent colours, rail token, entity weight, inline facts and the excerpt well', function () {
    expect(Blade::render('<x-storyfeed::glyph glyph="activity" intent="success" />'))
        ->toContain('data-sf-intent="success"', 'data-[sf-intent=success]:bg-emerald-100');
    expect(Blade::render('<x-storyfeed::divider label="Today" />'))
        ->toContain('flex-1 bg-[var(--sf-rail,var(--border))]', 'class="[stop-color:var(--sf-rail,var(--border))]"', 'class="[stop-color:var(--color-muted-foreground)]"')->not->toContain('bg-border"');

    $entity = Entity::of(['type' => 'user', 'id' => '1', 'label' => 'Ada'], 'actor');
    expect(view('storyfeed::entity', compact('entity'))->render())->toContain('class="sf-entity text-foreground font-semibold">Ada');

    $body = ['$body' => 'Storyfeed/Body/KeyValue', '$meta' => ['layout' => 'inline', 'clamp' => ['Job'], 'strong' => 'Job'], 'items' => [['key' => 'Invoice', 'value' => 'Invoice INV-0042'], ['key' => 'Job', 'value' => '#441']]];
    $inline = Blade::render('<x-storyfeed::body :body="$body" />', compact('body'));
    expect($inline)->toContain('sf-facts--inline', '<span class="sr-only">Job: </span>#441', 'min-w-0 shrink truncate font-semibold text-foreground')
        ->not->toContain('Invoice: ')
        ->and(substr_count($inline, 'Invoice'))->toBe(2)
        ->and($inline)->toMatch('/data-sf-key="Invoice" class="[^"]*flex-none whitespace-nowrap font-medium text-foreground"/');

    $body = ['$body' => 'Storyfeed/Body/Excerpt', 'text' => 'Hi', 'from' => 'a/long/path.md'];
    expect(Blade::render('<x-storyfeed::body :body="$body" />', compact('body')))
        ->toContain('sf-excerpt-block m-0 min-w-0 max-w-144 rounded-lg', 'sf-excerpt__from mt-1.5 truncate text-xs text-muted-foreground">a/long/path.md');
});

it('keeps a featured role whose body the row draws off the meta line', function () {
    $node = ['kind' => 'activity', 'id' => 'r', 'headline' => 'Roland is on the way', 'actor' => ['type' => 'user', 'id' => '1', 'label' => 'Roland'], 'location' => ['type' => 'visit', 'id' => '1', 'label' => '12 Main St', 'body' => [['$body' => 'Storyfeed/Body/Prose', 'content' => '12 Main St']]], 'featured' => 'location'];
    expect(Blade::render('<x-storyfeed::meta :item="$item" />', ['item' => $node]))->not->toContain('12 Main St');
    expect(Blade::render('<x-storyfeed::meta :item="$item" />', ['item' => [...$node, 'featured' => 'object']]))->toContain('12 Main St');
});

it('shows an inline fact placeholder for a missing value', function () {
    $body = ['$body' => 'Storyfeed/Body/KeyValue', '$v' => 2, '$meta' => ['layout' => 'inline'], 'items' => [['key' => 'Table', 'value' => null, 'placeholder' => 'not seated'], ['key' => 'Party', 'value' => '4']]];
    expect(Blade::render('<x-storyfeed::body.key-value :body="$body" />', compact('body')))->toContain('not seated');
});

it('meets the Refactoring UI fixes: lifted wells, on-scale name tiles, edged dark avatars', function () {
    $item = ['kind' => 'group', 'headline' => 'Orders', 'count' => 3, 'children' => array_map(fn ($n) => ['kind' => 'activity', 'headline' => 'Member', 'object' => ['type' => 'order', 'id' => "$n", 'label' => "Order #$n", 'url' => "/o/$n"]], [1, 2, 3])];
    $strip = explode('sf-children', Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))[0];
    expect($strip)->toContain('sf-media-strip__name', 'rounded-lg bg-muted', 'text-xs')->not->toContain('text-[length:--spacing(2.75)]');
    $item = ['kind' => 'activity', 'headline' => 'Posted', 'actor' => ['type' => 'user', 'id' => 'ada', 'label' => 'Ada']];
    expect(Blade::render('<x-storyfeed::item :item="$item" rail="actor" />', compact('item')))->toContain('ring-background dark:inset-ring dark:inset-ring-white/20');
});

it('names a picture link from its entity label when the image has no alt, and rings every media link on hover', function () {
    $photo = fn (int $n, array $image = []) => ['type' => 'photo', 'id' => (string) $n, 'label' => "IMG_{$n}.jpg", 'url' => "/photos/{$n}", 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'preview', ...$image]], 'media' => ['preview' => ['src' => "/p{$n}.jpg", 'width' => 192, 'height' => 144]]];
    $ben = ['type' => 'person', 'id' => 'ben', 'label' => 'Ben Okafor', 'url' => '/people/ben'];
    $item = ['kind' => 'group', 'headline' => 'Updates', 'count' => 3, 'children' => array_map(fn ($object) => ['kind' => 'activity', 'headline' => 'Member', 'object' => $object], [$photo(1), $photo(2, ['alt' => 'A sunset']), $ben])];
    $strip = explode('sf-children', Blade::render('<x-storyfeed::group :group="$item" />', compact('item')))[0];
    $link = fn (string $href) => preg_match('/<a href="'.preg_quote($href, '/').'"[^>]*>.*?<\/a>/s', $strip, $m) ? $m[0] : '';

    // An image without alt text is named by its entity; one with alt text keeps it as the name.
    expect($link('/photos/1'))->toContain('alt=""', '<span class="sr-only">IMG_1.jpg</span>', 'hover:ring-2')
        ->and($link('/photos/2'))->toContain('alt="A sunset"', 'hover:ring-2')->not->toContain('sr-only')
        ->and($link('/people/ben'))->toContain('hover:ring-2');

    // A row's beside-thumbnail links to its object, named the same way.
    $mug = ['kind' => 'activity', 'headline' => 'Ada added a mug', 'object' => ['type' => 'product', 'id' => 'mug', 'label' => 'Blue mug', 'url' => '/products/mug', 'body' => [['$body' => 'Storyfeed/Body/Image', 'image' => 'icon']], 'media' => ['icon' => ['src' => '/mug.svg']]]];
    expect(Blade::render('<x-storyfeed::item :item="$item" />', ['item' => $mug]))->toMatch('/<a href="\/products\/mug"[^>]*hover:ring-2[^>]*><img[^>]+alt=""[^>]*><span class="sr-only">Blue mug<\/span><\/a>/');

    // An unlinked picture is not a control: no name and no hover ring.
    $image = ['src' => '/p1.jpg', 'alt' => ''];
    expect(Blade::render('<x-storyfeed::media :image="$image" label="IMG_1.jpg" />', compact('image')))->not->toContain('sr-only', 'hover:ring');
});

it('draws row headlines as headings at an opt-in level: groups at it, their members one below', function () {
    $member = fn (string $id) => ['kind' => 'activity', 'id' => $id, 'headline' => "Member {$id}", 'published_at' => '2026-09-25T11:00:00Z'];
    $items = [
        ['kind' => 'group', 'id' => 'g', 'headline' => 'Launch week', 'count' => 2, 'published_at' => '2026-09-25T12:00:00Z', 'children' => [$member('a'), $member('b')]],
        ['kind' => 'activity', 'id' => 'c', 'headline' => 'Standalone entry', 'published_at' => '2026-09-25T10:00:00Z'],
    ];
    $heads = function (string $html) {
        preg_match_all('/<(\w+) class="sf-head[^"]*"[^>]*>.*?(Launch week|Member \w|Standalone entry)/s', $html, $m, PREG_SET_ORDER);

        return array_map(fn ($row) => $row[1].':'.$row[2], $m);
    };

    expect($heads(Blade::render('<x-storyfeed::feed :items="$items" heading-level="3" />', compact('items'))))
        ->toBe(['h3:Launch week', 'h4:Member a', 'h4:Member b', 'h3:Standalone entry'])
        ->and(Blade::render('<x-storyfeed::feed :items="$items" heading-level="3" />', compact('items')))->toContain('<h3 class="sf-head m-0 flex items-baseline gap-3 [font:inherit]">')
        // Members never go past h6.
        ->and($heads(Blade::render('<x-storyfeed::feed :items="$items" :heading-level="6" />', compact('items'))))->toBe(['h6:Launch week', 'h6:Member a', 'h6:Member b', 'h6:Standalone entry'])
        // Off by default, and out of range is off too: the head row stays a div.
        ->and($heads(Blade::render('<x-storyfeed::feed :items="$items" />', compact('items'))))->toBe(['div:Launch week', 'div:Member a', 'div:Member b', 'div:Standalone entry'])
        ->and($heads(Blade::render('<x-storyfeed::feed :items="$items" heading-level="7" />', compact('items'))))->toBe(['div:Launch week', 'div:Member a', 'div:Member b', 'div:Standalone entry']);
});
