# English (en-US) Voice Pack Directory

Place the 42 English voice clips inside this folder using the exact naming convention:

`<profile>_<event>.mp3`

## Events (3 per profile)
- `summon`
- `attack`
- `death`

## Required Profiles (14 total; 12 localized + 2 language-neutral)
### Humanoid & Mecha Archetypes (localize)
1. `knight`
2. `valkyrie`
3. `mage_m`
4. `mage_f`
5. `assassin_f`
6. `ranger_m`
7. `shadow_lord`
8. `titan_celestial`
9. `mon_mecha`

### Creatures / Monsters
10. `mon_shadow` (localize whisper)
11. `mon_arcane` (localize chant)
12. `mon_celestial` (localize radiant call)
13. `mon_draconic` (language-neutral — shared from parent folder unless overridden)
14. `mon_feral` (language-neutral — shared from parent folder unless overridden)

## Activation
After adding the `.mp3` files here, add `"en-US"` to `this.voiceInstalledLocales` in `src/audio.js`.
Until then, the engine safely falls back to the base `pt-BR` clips with zero 404 requests.
