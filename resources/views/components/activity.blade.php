@aware(['imageSize' => 'full', 'imageLoading' => 'lazy'])
@props(['activity', 'last' => false, 'dense' => false, 'mediaObjects' => true, 'rail' => null, 'timezone' => null, 'year' => 'auto', 'renderers' => [], 'removed' => null, 'headingLevel' => null])
@php
    // Opt-in headings (1 to 6): the head row is that heading, so screen-reader users can jump between rows.
    $headingLevel = filter_var($headingLevel, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 6]]) ?: null;
    $headTag = $headingLevel ? 'h'.$headingLevel : 'div';
    $activity = \Storyfeed\Support\FeedItem::of($activity);
    $removed ??= isset($renderers['removed']) ? $renderers['removed']($activity) : null;
    // An app's own marker and headline: a slot on this row, else the feed's renderer. Null keeps the kit's.
    $marker = isset($marker) ? (string) $marker : (isset($renderers['marker']) ? (string) $renderers['marker']($activity, $last) : null);
    $head = isset($headline) ? (string) $headline : (isset($renderers['headline']) ? (string) $renderers['headline']($activity) : null);
    $reading = $activity->isRedundant() ? ($activity->missingHeadline() ?? $activity->headline()) : $activity->headline();
    // The row draws its featured role's body (storyfeed/storyfeed#76): the object by default, none when `featured` is null.
    $object = \Storyfeed\Ui\Support\Strip::featured($activity);
    $forms = \Storyfeed\Ui\Support\Bodies::in($activity->get('data'));
    $bodies = $object?->bodies() ?? collect();
    $bodies = $bodies->merge(\Storyfeed\Ui\Support\Bodies::in($object?->get('data')))->values();
    // `:media-objects="false"` drops MediaObject bodies: no `.sf-media-object` markup at all.
    if (! $mediaObjects) {
        $isMediaObject = fn ($body) => is_array($body) && ($body['$body'] ?? null) === 'Storyfeed/Body/MediaObject';
        $forms = collect($forms)->reject($isMediaObject)->values();
        $bodies = $bodies->reject($isMediaObject)->values();
    }
    // A row shows a picture only when a body asks: an Image naming the icon slot
    // draws as the small thumbnail beside the other bodies, unless the app's
    // form renderer draws that body itself.
    $icon = null;
    foreach ($bodies as $index => $body) {
        if (($icon = \Storyfeed\Ui\Support\Bodies::icon($body, $object, $imageSize)) !== null && (! isset($renderers['form']) || $renderers['form']($body, $object) === null)) {
            $bodies = $bodies->forget($index);
            break;
        }
        $icon = null;
    }
@endphp
<article data-sf-row {{ $attributes->class('sf-row relative flex items-start gap-(--sf-gap-v) [--spacing:calc(var(--sf-font-size,1rem)/4)] [--text-xs:calc(var(--sf-font-size,1rem)*0.75)] [--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)] [--sf-gutter-v:var(--sf-gutter,--spacing(8))] [--sf-gap-v:var(--sf-gap,--spacing(3))] [--sf-disc-v:var(--sf-disc,--spacing(8))] [--sf-badge-v:var(--sf-badge,--spacing(3.5))] [--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6]') }}>
    <x-storyfeed::rail :item="$activity" :rail="$rail" :dense="$dense" :last="$last" :renderers="$renderers" :marker="$marker" />
    <div data-sf-body @class(['sf-body min-w-0 flex-1 pt-[var(--sf-body-pt,max(0px,calc((var(--sf-disc-v)-1lh)/2)))] [line-height:var(--sf-body-leading)] [color:var(--sf-body-color)]', 'sf-body--spaced pb-[var(--sf-row-gap,--spacing(5))]' => ! $last, 'sf-body--dense' => $dense])>
@if ($head === null || trim($head) !== '')
        <{{ $headTag }} class="{{ $headTag === 'div' ? 'sf-head flex items-baseline gap-3' : 'sf-head m-0 flex items-baseline gap-3 [font:inherit]' }}">@if ($head === null)<x-storyfeed::headline :headline="$reading" />@else{!! $head !!}@endif</{{ $headTag }}>
@endif
        <x-storyfeed::meta :item="$activity" :headline="$reading" :timezone="$timezone" :year="$year" :time-renderer="$renderers['time'] ?? null">{{ $time ?? '' }}</x-storyfeed::meta>
@if ($removed)<p class="sf-removed mt-1 text-sm text-muted-foreground">{{ $removed }}</p>
@endif
@if ($icon)<div class="sf-object-media mt-2 flex items-start gap-3"><x-storyfeed::media :image="$icon" :href="\Storyfeed\Ui\Support\Links::entity($object)['href'] ?? null" :link-attributes="\Storyfeed\Ui\Support\Links::entity($object)['attributes'] ?? []" :label="$object?->label()" :renderer="$renderers['media'] ?? null" class="mt-0! size-10! shrink-0 rounded-md! [&_img]:size-full! [&_img]:max-w-none! [&_img]:max-h-none! [&_img]:object-cover!" /><div class="min-w-0 flex-1">
@endif
@if (isset($renderers['body'])){!! $renderers['body']($activity) !!}
@endif
        {{ $slot }}
@foreach ($forms as $body)<x-storyfeed::body :body="$body" :renderer="$renderers['form'] ?? null" :media-renderer="$renderers['media'] ?? null" :file-labeller="$renderers['fileLabel'] ?? null" :image-loading="$imageLoading" />
@endforeach
@foreach ($bodies as $body)<x-storyfeed::body :body="$body" :entity="$object" :renderer="$renderers['form'] ?? null" :media-renderer="$renderers['media'] ?? null" :file-labeller="$renderers['fileLabel'] ?? null" :image-loading="$imageLoading" />
@endforeach
@if ($icon)</div></div>
@endif
@if (isset($renderers['annotations'])){!! $renderers['annotations']($activity) !!}
@endif
        {{ $annotations ?? '' }}
    </div>
</article>
