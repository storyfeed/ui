{{--
    A group's actor strip: its actors' faces, newest first, as one compact
    overlapping row of 24px avatars, then a "+N" chip for the actors not shown
    (ui#48). Each face sits above the one to its right, its ring cutting into
    that face's edge, never its initials. Each is a member row's face once the group
    is expanded.

    Build the faces with `ActorStrip::of()`.
--}}
@props(['faces' => [], 'overflow' => 0, 'toggle' => null])
@if ($faces)
    <div data-sf-strip {{ $attributes->class('sf-actor-strip isolate mt-2 flex flex-wrap items-center gap-y-1 pl-0.25') }}>
@foreach ($faces as $face)
        <span class="sf-actor-strip__face relative -ml-0.25 flex shrink-0 {{ ['z-8', 'z-7', 'z-6', 'z-5', 'z-4', 'z-3', 'z-2', 'z-1'][$loop->index] ?? 'z-0' }}"><x-storyfeed::avatar :entity="$face" size="sm" /></span>
@endforeach
@if ($overflow && $toggle)<button type="button" data-sf-toggle aria-label="+{{ $overflow }}, {{ $toggle['label'] }}" aria-expanded="{{ $toggle['expanded'] ? 'true' : 'false' }}" aria-controls="{{ $toggle['controls'] }}" class="sf-actor-strip__more -ml-0.25 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-muted px-1.5 py-0 text-xs font-semibold text-muted-foreground ring-2 ring-background dark:inset-ring dark:inset-ring-white/20 select-none cursor-pointer border-0 font-[inherit] hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring" onclick="var d=this.closest('.sf-row').querySelector('.sf-disclosure');if(d)d.querySelector('summary').click()">+{{ $overflow }}</button>
@elseif ($overflow)<span role="img" aria-label="{{ __(':count more', ['count' => $overflow]) }}" class="sf-actor-strip__more -ml-0.25 flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-muted px-1.5 text-xs font-semibold text-muted-foreground ring-2 ring-background dark:inset-ring dark:inset-ring-white/20 select-none">+{{ $overflow }}</span>
@endif
    </div>
@endif
