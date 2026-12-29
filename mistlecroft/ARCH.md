# Mistlecroft: technical contract (lead-owned)

Read this together with BRIEF.md and RULES.md. It is binding for every builder.

## Product shape
- A static web app (one `index.html` plus `vendor/supabase.js`) deployed on Vercel. Every player opens the same link on their own phone (portrait first; landscape must not break), types a name, and creates or joins a room with a 4-letter code.
- Multiplayer state lives in Supabase as an **append-only action log**, replayed by every phone through the same **deterministic rules engine**. There is no game server and no host phone holding the truth.
- The supabase-js v2 UMD build is vendored at `mistlecroft/vendor/supabase.js` (global `supabase`). Project: `https://dczcuklexllvrnoniecw.supabase.co`. Publishable key: `sb_publishable_kekfXNNv1D5tga_C1L8uCA_L_s2WvRj` (public by design).

## Backend (already deployed; lead-owned)
- `rooms(id uuid, code char4, created_at, seed bigint)`; `actions(room_id, seq int, player_id text, kind text, payload jsonb, entropy bigint, created_at timestamptz)`, primary key `(room_id, seq)`.
- RPC `create_room()` → `[{id, code, seed}]`.
- RPC `append_action(p_room, p_player, p_kind, p_payload)` → `[{seq, entropy, created_at}]`. The server assigns the next seq atomically and adds fresh 53-bit randomness (`entropy`). This is the ONLY way to write.
- Reads: `select * from actions where room_id = ? order by seq`. Realtime: postgres_changes INSERT on `public.actions` filtered `room_id=eq.<id>`.
- This container can reach the Supabase project (allowlisted). Develop against the **Local backend** (below) and run live tests with tools/e2e.js --live.

## Module layout (concatenated in filename order into one classic script, like Karoo Nights)
```
src/shell.html      UI builder: markup + CSS (no <script>)
src/00_core.js      lead: helpers, namespaces with safe stubs
src/10_engine.js    ENGINE builder: rules + content + bots; pure, no DOM, also runs in Node
src/20_net.js       NET builder: backends, sync, presence, referee, reconnect
src/30_art.js       UI builder: design system, procedural art, dice, cards, effects
src/40_screens.js   pre-game screens: splash, name, create/join, lobby, how-to (done)
src/41_table.js     SCREENS builder: in-game frame, HUD, shared step components, arrival, corridor, reference challenge
src/42_challenges.js SCREENS builder: the other ten challenges
src/43_finale.js    FINALE builder: Long Bell, Reckoning, Chronicle
src/42_challenges.css, src/43_finale.css   styles for those two files; the build adds src/*.css to the shell's <style>
src/50_audio.js     UI builder: synthesized SFX + music
src/99_main.js      lead: boot
tools/build.js      lead: node tools/build.js [--out file]
tools/sim.js        ENGINE builder: headless Monte Carlo balance simulator (Node)
tools/e2e.js        NET builder: multi-player headless browser test on the Local backend
```
`10_engine.js` must also work under Node: wrap it so that `if (typeof module !== 'undefined') module.exports = Engine;` and keep it free of DOM, timers, Math.random and Date.now.

The per-phase shape of `Engine.view()` and its `choices` is fixed in **VIEW.md**.

## Engine API (pure and deterministic)
```
Engine.CONTENT                      // all content tables (challenges, spells, potions, creatures, villains, modifiers, ambitions, houses...) for the UI
Engine.lobby()                      → empty pre-game state (phase 'lobby')
Engine.apply(state, action)         → NEW state (never mutate the input). Invalid actions are ignored: return the same state plus state.lastError for that player.
   action = {seq, player, kind, payload, entropy, at}     // `at` = server time in ms; `entropy` = server randomness
Engine.view(state, playerId)        → what that player may see (others' secrets redacted) + a list of `choices` the UI can offer right now
Engine.legal(state, playerId)       → legal action templates [{kind, payload-schema or enumerated payloads}]
Engine.deadline(state)              → ms (server time) when the current step times out, or null
Engine.timeout(state, now)          → the system action that resolves an expired step, or null
Engine.bot(state, playerId, policy) → an action for a bot / absent player (deterministic given state); policies include at least 'default'
Engine.log(state)                   → human-readable events since the start (for the UI feed and the Chronicle)
```
- All randomness comes from a PRNG seeded per action from `action.entropy` (and the room seed for setup). Shuffles, dice and draws must be reproducible on every phone.
- Lobby actions: `join {name, avatar}`, `leave`, `rename`, `start {options}` (first joiner is host; host may start with 2–6 players), `kick {player}` (host only), `rematch`.
- System actions are posted by the referee phone with kind `timeout` or `bot` (payload says for whom); the engine validates them against its own deadline/state.
- Dice results are part of the state so every phone animates the same roll.

## Net API
```
Net.init({backend:'supabase'|'local'})
Net.createRoom(name) → code        Net.joinRoom(code, name)       Net.leave()
Net.send(kind, payload)            // optimistic UI is not required; latency is low
Net.state                          // latest engine state (replayed)
Net.me                             // this phone's player id (persisted per room in localStorage, so a refresh rejoins as the same player)
Net.on('state'|'presence'|'error', cb)
Net.online                         // set of player ids currently connected (presence)
```
- Reconnect: on load with `?room=CODE` (or a remembered room), fetch the whole log, replay, subscribe. Survive refresh, sleep, network drops, tab switching.
- Referee: the lowest-seated **online** player's phone posts `timeout` when `Engine.deadline` passes and plays `bot` actions for players offline for more than ~20 s (marked as "ghost" in the UI). Exactly one referee at a time; duplicates must be harmless (the engine ignores stale or duplicate system actions).
- Local backend for development and testing: the same interface implemented with `BroadcastChannel` plus `localStorage` (all tabs of one browser are one "server": it assigns seq, random entropy and `at = Date.now()`). Selected with `?local=1`. The e2e test runs 4 pages in one browser context.

## UI requirements
- Phone-first portrait, 360–430 px wide, works up to tablets and desktop. No full-screen dependency. Safe-area insets. Big touch targets.
- Every phone shows the same moment at the same time (reveals, dice, scores). Your own secrets only on your phone.
- Join flow: open link → name (remembered) → Create or Join (code) → lobby (avatars, ready, host starts) → the game. Also share via WhatsApp: `https://wa.me/?text=` with the room link.
- Visual bar: premium, cinematic, original. Not pixel art: rich illustrated look built in code (SVG/canvas/CSS), with candle-and-lantern light, layered depth, gold-foil detail, tactile cards, real-feeling dice. Google Fonts are allowed (the game needs internet anyway), with fallbacks.
- Audio: synthesized in code (Web Audio): spell casts, card flips, dice, chimes, an evening soundtrack. Mute toggle.
- Performance: smooth on a mid-range Android phone; prefer CSS transforms and canvas; avoid heavy filters.
