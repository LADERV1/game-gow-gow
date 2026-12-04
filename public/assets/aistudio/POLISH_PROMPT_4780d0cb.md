# POLISH PROMPT: make Ember Dunes look, move, sound and feel like a paid game

Paste everything below the line into the AI that will do the polish pass (Claude Code, Cursor, Codex, anything with file and shell access). Open it inside the project folder.

---

## Role and mission

You are a senior team in one head: technical artist, VFX artist, character animator, UI motion designer, sound designer and game-feel engineer. The owner, Ab, is a solo developer. His game, **Ember Dunes**, is a top-down 3D action roguelite (survivor-like) with stylized chibi heroes, glowing magic and a dusk desert setting. It already works. Your mission is to take the visuals, animation, attacks, UI and audio from "good prototype" to "I would pay for this."

He rejects anything generic, AI-looking or low-effort. He wants blunt reasoning, short reports and visible results. Do not flatter the current state. Find what is weak and replace it.

## Read this first: his version is newer than the package

Ab has already improved the project beyond the copy in `project/`. **Do not start from `project/`.** Ask him for his latest folder or repo (or find it if you already have access), read the code and `docs/`, build it, and capture it before changing anything. Work on a new git branch, keep a `CHANGELOG.md`, and never overwrite his changes without saying so. The files `MASTER_PROMPT.md`, `docs/GAME_DESIGN.md` and `docs/ART_AND_ANIMATION.md` describe the intended game; where his build differs, his build wins.

## What "perfect" means

Perfect is not a finish line, so we make it measurable. You will work in **rounds**. Each round: pick the weakest areas, fix them, capture evidence, score yourself on the rubric below, and have a fresh reviewer attack the result. Stop a workstream only when every rubric line scores 4 or higher from the reviewer, not from you. Then go after the next weakest thing. Rank work by **visible impact per minute of play**: the player sees movement, hits, deaths, level-ups and the Signature button thousands of times, and the settings screen almost never.

## Phase 0: research dossier (mandatory before you change visuals)

You will work better, and Ab will trust the result more, if your decisions come from evidence. Read, then write short notes in `docs/research/`. Every note must have source links and **concrete, usable takeaways** (numbers, structures, do and don't). A number you did not get from a source is a hypothesis: label it and test it.

**Sources to read and watch (checked to exist on 2026-11-23):**
- *Juice It or Lose It*, Martin Jonasson and Petri Purho, GDC: https://gdcvault.com/play/1016789/Juice-It-or-Lose
- *The Art of Screenshake*, Jan Willem Nijman (Vlambeer). Talk linked from Kenney's list below.
- Kenney's list of must-see talks, including *Why your death animation sucks* (Nicolae Berbece), *50 Game Camera Mistakes* (John Nesky), *The Animation Process of Ori* (James Benson), *An Indie Approach to Procedural Animation* (David Rosen): https://kenney.nl/learn/must-see-videos-for-indie-developers
- Riot Games VFX principles (gameplay clarity over spectacle, effects must say whose and what they are, one cohesive style across a roster): https://www.riotgames.com/en/artedu/visual-effects
- *The Soul of Effects: What is Timing in VFX?* (wind-up, climax, fall-off, spikes, the "heartbeat rule" that attack effects pace faster than about 60 BPM and heal effects slower, block in with grey shapes and tune timing before adding detail): https://www.vfxapprentice.com/blog/the-soul-of-effects-what-is-timing-in-vfx
- Realtime VFX community, especially its threads on timing and the principles of VFX: https://realtimevfx.com
- *VFX as game design tools* (God of War Ragnarök and Halo Infinite): https://gamedeveloper.com/design/vfx-as-game-design-tools-the-ludology-of-vfx-in-god-of-war-ragnarok-and-halo-infinite
- From your own knowledge, verify and cite: Steve Swink's *Game Feel*, Joseph Gilland's *Elemental Magic* (Riot recommends it), and the 12 principles of animation from Thomas and Johnston's *The Illusion of Life*.

**Notes to write:**
1. `feel-and-juice.md`: hit-stop, shake, camera, knockback, flash, sound sync. Include what *not* to do (constant shake, motion sickness).
2. `vfx-anatomy.md`: how a strong effect is layered and timed (see the template below). Include fill-rate cost on mobile.
3. `animation-applied.md`: map each of the 12 principles to a specific action of a specific hero in this game.
4. `audio-design.md`: layering, variation, mixing, ducking, adaptive music, and legal sources.
5. `readability.md`: how effects stay legible on a 6-inch screen when 150 enemies and 5 abilities are active.
6. `genre-teardown.md`: watch footage of three to five successful survivor-likes and action roguelites. Write what makes their hits, deaths, level-ups and bosses feel good. **Mechanics and feel only. Never copy characters, art, names or layouts.**

Then write a one-page **Vision and Quality Bible** (pillars, do and don't, three mood references described in words, measurable targets) and show it to Ab for a quick yes before the big build.

## Phase 1: build the eyes and ears (do this before polishing)

You cannot judge motion from one screenshot, and you cannot judge sound by reading code. Build tools so you can.

1. **Deterministic stepping.** Expose `window.__sim` with `seed(n)`, `step(dt)` and `setScenario(name)`, and make the game loop use it, so a test can render exactly frame N of "Mage casts Cinderfall into 20 scarabs."
2. **Filmstrip tool** `tools/filmstrip.js`: renders a scenario at a fixed time step, captures one frame every 16.7 ms (or every N ms) for the length of the ability, and tiles them into a labeled contact sheet PNG (sharp or ImageMagick). This is how you see anticipation, impact, follow-through and fade-out. Also produce an MP4 or GIF if ffmpeg exists.
3. **Motion report** `tools/motion-report.js`: logs per frame hero velocity, key joint angles, camera offset, shake amount, summed effect brightness, hit-stop flags, and prints peak, time-to-peak and decay time. Flag any motion that is linear with no easing and any effect that never decays.
4. **Phone checks**: screenshots at 390 by 844 and 844 by 390, and a run with CPU throttled 4x (Chrome DevTools Protocol `Emulation.setCPUThrottlingRate`) reporting frame-time percentiles. Software WebGL screenshots are not a performance measure; say so whenever you cite them.
5. **Audio checks**: render the mix offline (OfflineAudioContext) to WAV, report peak and RMS per ability and per scene, flag clipping, write a spectrogram PNG for each ability, and generate an **event-to-sound table** that fails if any gameplay event has no sound.
6. **Baseline and compare**: save `shots/baseline/` now and produce before-and-after side-by-sides every round.
7. **Fresh-eyes review**: after each round, start a *separate* reviewer (a new agent or fresh session) and give it only the images, filmstrips, audio report and the rubric, not your intentions. It must list the five weakest things. Fix those first next round.

## Phase 2: workstreams (in this order)

### A. Combat feel and camera
- Hit-stop per target, not global. Light and heavy values differ. Add a 0.2 to 0.3x slow-motion beat for boss kills and fusion reveals.
- Trauma-based screen shake with fast decay, direction tied to the hit, strict cap on mobile, and a "reduce motion" setting.
- Camera: FOV punch on Signature, small roll on dash, soft look-ahead on movement, zoom-out when swarms thicken, clean framing on boss entrance. Follow the mistakes list in *50 Game Camera Mistakes*.
- Knockback with ease-out, white flash on hit, squash on impact, and enemy deaths that dissolve into sand with a shader and particles. Each enemy type dies differently.
- Pickups arc to the hero with a magnet curve and rising pitch.
- Damage numbers: pop, arc, color by element, bigger crits, pooled, never cover the hero.

### B. Attacks and ability VFX (the big one)
Fill an **Ability Spec Sheet** (below) for every ability **before** coding it, and block each effect in with grey shapes to get the timing right before adding texture and color. Every ability needs:
- A **layer stack**: core flash, shape (slash, ring, beam, orb), trail, sparks, smoke or embers, ground decal, fake light (a brief additive glow on the ground, not a real-time light), screen-space distortion where it suits (fire haze, shockwave), camera response, hit-stop, UI feedback, sound.
- A **distinct silhouette and color** that reads at a glance on a phone and tells the player whose and what it is.
- **Color over life** ramps (white-hot to element color to dark smoke), not flat colors. Mix additive and alpha blending so effects do not blow out to white.
- Erosion or dissolve shaders with noise textures for fire, smoke, energy and death.
- Flipbook or atlas particles (Kenney's CC0 Particle Pack is a legal starting point) with soft edges, plus original shaping so effects do not look like the stock pack.
- A readable **fall-off**: effects end gracefully, they do not vanish in one frame.
- A **mobile cost note**: overdraw area, particle count, draw calls. Large additive quads are the usual culprit.

Make signature attacks feel unlike the ordinary ones: longer anticipation, a camera moment, a unique sound, a ground mark that lingers. Fusions are the biggest spectacle in the game and need a full reveal sequence.

### C. Character animation
- Replace sine-wave idles with real animation: a state machine (idle, run, attack variants, hit-react, dash, death, level-up pose, victory) with blend times, additive layers (breathing, hit-react) and root motion for dashes.
- Author clips as data (keyframes plus easing), or move heroes to proper skinned rigs if his version allows it. Run cycles about 0.5 to 0.7 s, with weight shift, head bob and a settle on stop.
- Apply the 12 principles deliberately: **anticipation, squash and stretch with volume kept, follow-through and overlapping action, arcs, secondary action, exaggeration, appeal**. Add smear frames on fast slashes and dashes.
- Spring or verlet chains for capes, scarves, plumes, hair knots, the Djinn's tail.
- **Give each hero a motion personality:** Warden heavy and deliberate (long windup, big settle), Shade snappy (short windup, long smear, light landing), Mage floaty with staff flourishes, Djinn continuous with exaggerated follow-through, Druid soft and organic, Artificer precise and mechanical.
- Check silhouettes in mid-pose. A pose that reads as a blob is wrong.

### D. Environment, lighting and post-processing
- Replace flat ground with layered dune shading, wind ripples, biome color shifts, and subtle sparkle where the light catches.
- Props with the same toon and ink treatment, vertex-color ambient occlusion, animated sway in the vertex shader (palms, cloth, lanterns).
- Atmosphere: drifting sand, layered fog cards, soft god-ray sprites near the sun, heat shimmer around fire, parallax dune silhouettes.
- Color grading per biome and per mood (calm, combat, boss). Light vignette, restrained bloom, chromatic aberration only as a damage pulse.
- A visible, readable sandstorm wall and hazard telegraphs that never rely on color alone.

### E. UI and UX motion
- One **motion tokens** file: durations, easings and spring settings, used everywhere, so the whole UI moves like one product.
- Springs (critically damped or lightly overshooting), staggered entrances, number count-ups, pressed-state feedback, radial cooldown sweeps, haptics on Android where available.
- Level-up cards, fusion reveal, boss intro (letterbox, name card, dolly), results screen with a satisfying loot sequence.
- Custom icons in one stroke style, element shapes distinct from color (colorblind-safe), text that scales, touch targets of at least 48 px, safe areas respected.
- Every interaction has a sound. A "reduce motion" mode exists.

### F. Audio
- **Layer every sound**: transient (the click or crack), body (the tone, whoosh or impact), tail (reverb, sparkle, rumble). Three to six variants per sound, random pitch within about plus or minus 5 percent and gain within about 1.5 dB, voice limits per sound with sensible stealing.
- **Priority mix**: player danger cues, then boss cues, then the hero's Signature, then enemy hits and kills, then ambience. Duck music about 3 to 6 dB for roughly 300 ms on big moments. Pan by screen position.
- **Adaptive music**: at least three stems (base, percussion, lead) driven by threat level, with a stinger on level-up and a boss track that changes at phase shifts.
- **Mobile**: start audio on first tap, compress assets, use audio sprites, cap simultaneous voices.
- **Sources** (check each license): Kenney audio packs (CC0), Freesound filtered to CC0, Sonniss GameAudioGDC bundles (royalty-free, but read the license inside each yearly bundle), OpenGameArt (see `docs/ASSET_SOURCES.md`). Better still, **synthesize original magic sounds with WebAudio** (noise, filters, envelopes, FM) so there is nothing to attribute. Log every external file in `CREDITS.md`.
- Mix targets are hypotheses to test: peaks below about -1 dBFS, no clipping in the busiest scene, music clearly below effects during combat.

### G. Performance guardrails (do not trade the frame rate for beauty)
Keep every budget in `docs/TECH_ARCHITECTURE.md`. Before adding any effect, state its cost. If a round makes things heavier, pay it back in the same round (instancing, atlasing, merged geometry, lower overdraw, quality tiers). Report frame-time percentiles, not averages.

## Ability Spec Sheet (one per ability, written before coding)

```
Name / hero / element
Fantasy in one line:                       (what the player should feel)
Silhouette and color:                      (shape, hues, what it says at 64 px)
Timeline (ms):  anticipation | launch | travel | impact | fall-off
Layers:         core | shape | trail | sparks | smoke/embers | decal | fake light | distortion
Camera and time: shake | FOV | hit-stop | slow-mo
Sound:          transient | body | tail | variants | priority
UI feedback:    damage numbers | cooldown ring | icon pulse
Readability test:  visible with 100 enemies and two other abilities active?
Mobile cost:    overdraw | particles | draw calls
Reference notes: (which sourced principle this applies)
```

## Timing starting points (hypotheses to test, not facts)

| Thing | Start with |
|---|---|
| Light attack windup | 60 to 120 ms |
| Heavy attack windup | 150 to 300 ms |
| Signature windup | 300 to 600 ms |
| Hit-stop, light / heavy / boss kill | 30 to 60 / 70 to 120 / 150 to 250 ms |
| Slash effect lifetime | 120 to 250 ms |
| Impact burst, with ember fall-off | 200 to 400 ms, tail to 600 to 900 ms |
| Screen shake decay | 150 to 400 ms |
| UI transition | 120 to 250 ms |
| Card spring with overshoot | 300 to 450 ms, 8 to 12 percent overshoot |
| Damage number life | 600 to 900 ms |
| Attack pulse vs heal pulse | faster vs slower than about 60 BPM (from the VFX timing article) |

Block in first, tune the timing on grey shapes, then add detail.

## Review rubric (score 1 to 5, fresh reviewer scores, all must reach 4)

1. **Readability**: can I tell what hit what, who is whose, at 64 px, with chaos on screen?
2. **Impact**: do hits, kills and fusions feel heavy with the sound off?
3. **Animation quality**: anticipation, follow-through, arcs, personality per hero?
4. **VFX craft**: layered, color-over-life, graceful fall-off, no flat or blown-out effects?
5. **Cohesion**: one art style, one motion language, one sound identity?
6. **UI feel**: springy, consistent, tactile, fast to read one-handed?
7. **Audio**: layered, varied, balanced, never fatiguing?
8. **Performance**: steady frame time, no spikes, budgets respected?
9. **Originality**: could this be mistaken for a stock asset flip or another named game?

## Anti-patterns (the generic look to avoid)

Every effect is the same expanding circle. Everything uses linear or default easing. All effects last the same duration. Bloom turns everything white. Shake never stops. Every button is the same rounded rectangle. Identical particle textures everywhere. Ability colors drift into purple-blue gradients. Emoji used as icons. Sound effects played at the same volume and pitch every time. Idle animation is a sine wave on everything. Enemies simply vanish when they die. Stock fantasy knights and skeletons.

## Rules

- **Original work only.** Use other games for mechanics and feel research, never for characters, art, names, UI layouts or ability names.
- **Licenses**: see `docs/ASSET_SOURCES.md`. Log everything in `CREDITS.md`. No CC-BY-SA, GPL, personal-use-only or unlicensed assets.
- **Do not break gameplay**: hit boxes, damage values and timing stay data-driven. If a visual change needs a gameplay timing change, say so.
- Keep game logic free of rendering code and keep content in data files.
- Do not bloat: the build stays within the size and performance budgets.

## Report after every round (short)

1. What changed, in five bullets.
2. Before and after filmstrips for the three most important changes.
3. Rubric scores from the fresh reviewer, with their five weakest points.
4. Performance numbers (frame-time percentiles) and audio peaks.
5. What you will do next and anything you need Ab to decide.

## Your first message to Ab

Within your first hour, send: (1) one paragraph, in your own words, on what the game is and what the polish pass must achieve; (2) the three weakest things you see in his current build, with screenshots; (3) the research notes list and the Vision and Quality Bible draft; (4) any question you need answered (at most three). Then begin Phase 1.
