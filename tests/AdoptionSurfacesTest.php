<?php

// Apps' adoption audit reads this to credit the kit's Markdown libraries to storyfeed/ui.
it('declares every npm library the kits use for Markdown and sanitising', function () {
    $manifest = json_decode(file_get_contents(__DIR__.'/../resources/adoption/surfaces.json'), true, flags: JSON_THROW_ON_ERROR);
    $package = json_decode(file_get_contents(__DIR__.'/../package.json'), true);
    $declared = $manifest['features']['core']['npm'];

    expect($manifest['format'])->toBe(1)->and($manifest['package']['composer'])->toBe('storyfeed/ui');
    foreach (array_keys($package['devDependencies']) as $dep) {
        if (str_starts_with($dep, 'micromark') || in_array($dep, ['sanitize-html', '@tailwindcss/typography'], true)) {
            expect(collect($declared)->contains(fn ($p) => fnmatch($p, $dep)))->toBeTrue("{$dep} is declared");
        }
    }
});
