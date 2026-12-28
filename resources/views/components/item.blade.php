@props(['item', 'last' => false, 'rail' => null, 'childRail' => null, 'interactive' => true, 'collapsed' => null, 'mediaObjects' => true, 'timezone' => null, 'year' => 'auto', 'renderers' => [], 'headingLevel' => null])
@php($item = \Storyfeed\Support\FeedItem::of($item))
@if ($item->isGroup())
    <x-storyfeed::group :group="$item" :last="$last" :rail="$rail" :child-rail="$childRail" :interactive="$interactive" :collapsed="$collapsed" :media-objects="$mediaObjects" :timezone="$timezone" :year="$year" :renderers="$renderers" :heading-level="$headingLevel" {{ $attributes }}>{{ $slot }}</x-storyfeed::group>
@elseif ($item->isActivity())
    <x-storyfeed::activity :activity="$item" :last="$last" :media-objects="$mediaObjects" :rail="$rail" :timezone="$timezone" :year="$year" :renderers="$renderers" :heading-level="$headingLevel" {{ $attributes }}>{{ $slot }}</x-storyfeed::activity>
@endif
