@props(['group', 'last' => false, 'rail' => null, 'childRail' => null, 'interactive' => true, 'collapsed' => null, 'mediaObjects' => true, 'timezone' => null, 'year' => 'auto', 'renderers' => [], 'removed' => null, 'mediaTiles' => null, 'mediaOverflow' => 0, 'headingLevel' => null])
@php
    // Opt-in headings (1 to 6): the head row is that heading, so screen-reader users can jump between rows. Members sit one level below.
    $headingLevel = filter_var($headingLevel, FILTER_VALIDATE_INT, ['options' => ['min_range' => 1, 'max_range' => 6]]) ?: null;
    $headTag = $headingLevel ? 'h'.$headingLevel : 'div';
    $group = \Storyfeed\Support\FeedItem::of($group);
    $removed ??= isset($renderers['removed']) ? $renderers['removed']($group) : null;
    // An app's own marker and headline: a slot on this row, else the feed's renderer. Null keeps the kit's.
    $marker = isset($marker) ? (string) $marker : (isset($renderers['marker']) ? (string) $renderers['marker']($group, $last) : null);
    $head = isset($headline) ? (string) $headline : (isset($renderers['headline']) ? (string) $renderers['headline']($group) : null);
    $reading = \Storyfeed\Ui\Support\GroupHeadline::of($group);
    $children = $group->children();
    $hidden = max(0, $group->count() - $children->count());
    $tiles = $mediaTiles ?? (isset($renderers['mediaTiles']) ? $renderers['mediaTiles']($group) : null);
    $mediaOverflow = isset($renderers['mediaOverflow']) ? $renderers['mediaOverflow']($group) : $mediaOverflow;
    // One tile per member activity: the picture its row draws, else its featured entity's name (ui#47).
    if ($tiles === null) {
        $strip = \Storyfeed\Ui\Support\Strip::of($group);
        $tiles = $strip['tiles'] ?? [];
        $mediaOverflow = isset($renderers['mediaOverflow']) ? $mediaOverflow : ($strip['overflow'] ?? 0);
    }
    // Every actor's face, newest first, up to eight, then "+N" (ui#48).
    $actors = \Storyfeed\Ui\Support\ActorStrip::of($group);
    $open = ($group->get('expanded') ?? false) || ($collapsed === null ? (! $interactive || $reading->isFallback()) : ! $collapsed);
    // The "+N" tile opens and closes the members like the toggle does (ui#27).
    // Stable across renders: the group's id, else what it shows.
    $membersId = 'sf-members-'.($group->id() ?? substr(md5((string) json_encode([$group->get('headline'), $group->get('headline_template'), $group->count(), $children->map(fn ($child) => [$child->id(), $child->get('headline')])->all()])), 0, 12));
    // Nothing to reveal when the strip already shows every member (ui#126).
    $togglable = $interactive && $children->isNotEmpty() && ! (count($tiles) >= $group->count() && ! $mediaOverflow);
    $toggle = $togglable ? ['expanded' => $open, 'controls' => $membersId, 'label' => __('Show all :count', ['count' => $group->count()])] : null;
@endphp
<article data-sf-row {{ $attributes->class(["[&[data-sf-morph]_[data-sf-vt='0']]:[view-transition-name:sf-vt-0] [&[data-sf-morph]_[data-sf-vt='1']]:[view-transition-name:sf-vt-1] [&[data-sf-morph]_[data-sf-vt='2']]:[view-transition-name:sf-vt-2] [&[data-sf-morph]_[data-sf-vt='3']]:[view-transition-name:sf-vt-3] sf-row relative flex items-start gap-(--sf-gap-v) [--spacing:calc(var(--sf-font-size,1rem)/4)] [--text-xs:calc(var(--sf-font-size,1rem)*0.75)] [--text-sm:calc(var(--sf-font-size,1rem)*0.875)] [--text-base:var(--sf-font-size,1rem)] [--sf-gutter-v:var(--sf-gutter,--spacing(8))] [--sf-gap-v:var(--sf-gap,--spacing(3))] [--sf-disc-v:var(--sf-disc,--spacing(8))] [--sf-badge-v:var(--sf-badge,--spacing(3.5))] [--sf-badge-face-v:var(--sf-badge-face,--spacing(4.5))] text-base leading-[1.6]", '[&:not(:has(>.sf-body>.sf-disclosure[open]))>.sf-rail>[aria-hidden]:last-child]:hidden' => $last && $interactive]) }}>
    <x-storyfeed::rail :item="$group" :rail="$rail" :last="$last && ! $interactive && ! $open" :renderers="$renderers" :marker="$marker" />
    <div data-sf-body @class(['sf-body min-w-0 flex-1 pt-[var(--sf-body-pt,max(0px,calc((var(--sf-disc-v)-1lh)/2)))] [line-height:var(--sf-body-leading)] [color:var(--sf-body-color)] [&:has(>.sf-disclosure[open])>.sf-media-strip]:hidden [&:has(>.sf-disclosure[open])>.sf-actor-strip]:hidden', 'sf-body--spaced pb-[var(--sf-row-gap,--spacing(5))]' => ! $last || (! $interactive && $open), '[&:has(>.sf-disclosure[open])]:pb-[var(--sf-row-gap,--spacing(5))]' => $last])>
@if ($head === null || trim($head) !== '')
        <{{ $headTag }} class="{{ $headTag === 'div' ? 'sf-head flex items-baseline gap-3' : 'sf-head m-0 flex items-baseline gap-3 [font:inherit]' }}">@if ($head === null)<x-storyfeed::headline :headline="$reading" />@else{!! $head !!}@endif</{{ $headTag }}>
@endif
        <x-storyfeed::meta :item="$group" :headline="$reading" :timezone="$timezone" :year="$year" :time-renderer="$renderers['time'] ?? null">{{ $time ?? '' }}</x-storyfeed::meta>
@if ($removed)<p class="sf-removed mt-1 text-sm text-muted-foreground">{{ $removed }}</p>
@endif
@if (isset($renderers['body'])){!! $renderers['body']($group) !!}
@endif
        {{ $slot }}
@if (isset($renderers['annotations'])){!! $renderers['annotations']($group) !!}
@endif
        {{ $annotations ?? '' }}
        {{-- The strips preview the members, so expanding hides them; the head row stays put (ui#47, ui#48). --}}
        <x-storyfeed::actor-strip :faces="! $togglable && $open ? [] : ($actors['faces'] ?? [])" :overflow="$actors['overflow'] ?? 0" :toggle="$toggle" />
        <x-storyfeed::media-strip :tiles="! $togglable && $open ? [] : $tiles" :overflow="$mediaOverflow" :renderer="$renderers['media'] ?? null" :toggle="$toggle" />
        @if ($children->isNotEmpty())
            @if ($togglable)
                <details class="group/disclosure sf-disclosure print:[&::details-content]:block print:[&::details-content]:[content-visibility:visible]" @if ($open) open @endif ontoggle="var o=this.open;this.closest('.sf-row').querySelectorAll('.sf-media-strip__more[aria-expanded],.sf-actor-strip__more[aria-expanded]').forEach(function(b){b.setAttribute('aria-expanded',o)})">
                    <summary data-sf-toggle class="sf-toggle mt-1 inline-flex min-h-6 items-center cursor-pointer list-none rounded-sm border-0 bg-transparent p-0 text-sm leading-[1.6] font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden print:hidden">
                        <span class="group-open/disclosure:hidden">{{ __('Show all :count', ['count' => $group->count()]) }}</span><span class="hidden group-open/disclosure:inline">{{ __('Show less') }}</span>
                    </summary>
            @endif
                <div id="{{ $membersId }}" data-sf-children @class(['sf-children mt-3', 'hidden print:block' => ! $togglable && ! $open])>
                    @foreach ($children as $child)
                        <x-storyfeed::activity :activity="$child" dense :media-objects="$mediaObjects" :rail="$childRail ?? $rail" :last="$loop->last && $hidden === 0" :timezone="$timezone" :year="$year" :renderers="$renderers" :heading-level="$headingLevel ? min($headingLevel + 1, 6) : null" />
                    @endforeach
                    @if ($hidden > 0)
                        <p class="sf-overflow pl-[calc(var(--sf-gutter-v)+var(--sf-gap-v))] text-sm leading-[1.6] text-muted-foreground">{{ __('…and :count more not shown', ['count' => $hidden]) }}</p>
                    @endif
                </div>
            @if ($togglable)
                </details>
            @endif
        @endif
    </div>
@if ($toggle)
@once
    {{-- The strip's tiles fly into the member rows and back (ui#30): the steps of resources/js/shared/motion.ts. --}}
    <script>
        document.addEventListener('click', function (event) {
            var summary = event.target instanceof Element ? event.target.closest('.sf-disclosure > summary') : null;
            var row = summary && summary.closest('.sf-row');
            if (!row || event.defaultPrevented || !document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            event.preventDefault();
            var sides = { strip: ':scope > .sf-body > .sf-media-strip img', members: ':scope > .sf-body .sf-children img:not(.sf-avatar img)' };
            var pictures = function (side) { return [].slice.call(row.querySelectorAll(sides[side])).filter(function (img) { return img.checkVisibility(); }).map(function (img) { return img.closest('.sf-media') || img; }); };
            var srcOf = function (picture) { var img = picture.matches('img') ? picture : picture.querySelector('img'); return img ? img.getAttribute('src') : null; };
            var unmark = function () { row.querySelectorAll('[data-sf-vt]').forEach(function (element) { element.removeAttribute('data-sf-vt'); }); };
            var from = pictures('strip').length ? 'strip' : 'members', slots = Object.create(null), count = 0;
            unmark();
            pictures(from).forEach(function (picture) { var src = srcOf(picture); if (src !== null && !(src in slots) && count < 4) { slots[src] = count++; picture.setAttribute('data-sf-vt', slots[src]); } });
            row.setAttribute('data-sf-morph', '');
            var transition = document.startViewTransition(function () {
                var landed = Object.create(null);
                unmark();
                summary.parentElement.open = !summary.parentElement.open;
                pictures(from === 'strip' ? 'members' : 'strip').forEach(function (picture) { var src = srcOf(picture); if (src !== null && src in slots && !landed[src]) { landed[src] = true; picture.setAttribute('data-sf-vt', slots[src]); } });
            });
            var settle = function () { if (row.sfMorph !== transition) return; row.sfMorph = null; unmark(); row.removeAttribute('data-sf-morph'); };
            row.sfMorph = transition;
            transition.ready.then(function () { document.getAnimations().forEach(function (animation) { var effect = animation.effect; if (!effect || !effect.pseudoElement) return; if (/\(root\)$/.test(effect.pseudoElement)) animation.finish(); else if (effect.pseudoElement.indexOf('::view-transition') === 0) effect.updateTiming({ duration: 200, easing: 'ease-out' }); }); }, function () {});
            transition.finished.then(settle, settle);
        });
    </script>
@endonce
@endif
</article>
