/* =====================================================================
   MISTLECROFT — rules engine (ENGINE builder). Pure, deterministic, no DOM.
   Runs in the browser (fills the global Engine from 00_core.js) and in Node
   (module.exports). See ARCH.md for the API and RULES.md for the rules.

   API
     Engine.CONTENT                 content tables for the UI (names, texts, colours)
     Engine.K                       the tunable constants table (every number lives here)
     Engine.lobby(room?)            empty pre-game state
     Engine.apply(state, action)    new state; invalid → same state + lastError
     Engine.view(state, pid)        redacted state for one phone + `choices`
     Engine.legal(state, pid)       action templates
     Engine.deadline(state)         server ms when the open step times out (or null)
     Engine.timeout(state, now)     system action resolving an expired step (or null)
     Engine.bot(state, pid, policy) an action for a bot / ghost (or null when nothing to do)
     Engine.log(state, pid?)        human-readable events (redacted for pid while the game runs)

   Actions: {seq, player, kind, payload, entropy, at}
     lobby:   join{name,avatar} leave rename{name,avatar?} avatar{avatar} ready{on} start{options} kick{player} rematch{same?} tap
     host:    pause{on} pace{pace}
     game:    lock{step, ...}  (every secret choice: house, draft, challenge choice, peek, react, doors, loot, shush, hunger, finale commit, Tug nudges)
              ready{step}      (briefing, term reveal, talk, workshop done)
              tweak{step, rerolls, casts, hush, sparks}
              whisper{emoji}   (the Beast's Test travels inside the lock: choice.test)
              workshop ops: brew gild feed cast discard, or ws{ops:[...], ready}
     system:  timeout{step} · bot{for, action:{kind,payload}}
   ===================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------ CONSTANTS (all tunables) */
  const K = {
    // dice & resources (RULES v2.0 §2, §15)
    SURGE_CHAIN_MAX: 2, SURGE_UNLIMITED: 12, SPARK_CAP: 5, SATCHEL_CAP: 6, BOOK_CAP: 4, POTION_CAP: 3,
    PASSAGE_USES: 2, AMBITION_GLOW: 6, BOUNTY: 1, DEFIANCE_SPARKS: 1, CONSOLE_SPARK: 1, CONSOLE_INGS: 1, HEX_CAP: 1, HEX_REFUND: 1,
    START_SPARKS: 1, START_INGS: 2, START_DRAFT: 3, START_KEEP: 2, AMB_DEAL: 2, HOUSE_OFFER: 2, CREST_USES: 1,
    AWARDS: { 2: [6, 2], 3: [7, 4, 1], 4: [7, 5, 3, 1], 5: [7, 5, 4, 2, 1], 6: [7, 6, 4, 3, 2, 1] },
    // corridor (§5)
    DOORS_EXTRA: { 2: 1, 3: 2, 4: 2, 5: 3, 6: 3 }, SHELF: { 2: 3, 3: 3, 4: 3, 5: 4, 6: 4 }, GREENHOUSE: { 2: 4, 3: 4, 4: 4, 5: 5, 6: 5 },
    LIB_LONE_TAKE: 2, STUDY_LONE_GILD: 1, STUDY_LONE_SPARKS: 1, STUDY_SHARED_SPARKS: 1, WELL_LONE: 3, WELL_LONE_GLOW: 1, WELL_SHARED: 1, TROPHY_LONE: 4, TROPHY_SHARED: 1,
    MENAG_LONE_BOND: 3, MENAG_SHARED_BOND: 1, BELL_LONE_DUSK: 2, BELL_LONE_GLOW: 2, BELL_SHARED_DUSK: 1, BELL_SHARED_GLOW: 1,
    LIB_SHARED_MISS_SPARK: 1, GREEN_SHARED_MISS_SPARK: 1,
    PASS_STACKS_SEE: 4, PASS_CELLAR_CHOSEN: 2, PASS_CELLAR_RANDOM: 1, PASS_CLASSROOM_GILD: 1, PASS_CLASSROOM_SPARKS: 1, PASS_BALCONY_SPARKS: 2, PASS_BALCONY_GLOW: 1,
    PASS_NOOK_BOND: 3, PASS_TROPHY: 3, PASS_LOFT_DUSK: 2, PASS_LOFT_GLOW: 1,
    FEED_BOND: 1, FAV_BOND: 2, GILD_COST: 3, GILD_COST_CHEAP: 2, SHUSH_WHISPERS: 3,
    // timers (ms, before the pace multiplier)
    T_RITE: 30000, T_DRAFT: 60000, T_TERM: 30000, T_BRIEF: 25000, T_CHOOSE: 30000, T_TWEAK: 12000, T_REACT: 8000, T_TALK: 45000, T_SHOW: 10000,
    T_DOORS: 30000, T_LOOT: 25000, T_WORKSHOP: 45000, T_SHUSH: 15000, T_HUNGER: 12000, T_FIN_CHOOSE: 40000, T_FIN_TWEAK: 12000,
    REVEAL_DELAY: 600, A_RITE: 3000, A_REVEAL: 3000, A_ROLL: 6000, A_SCORE: 4000, A_DOORS: 4000, A_OMEN: 3000, A_STRIKE: 5000, A_TERM: 4000,
    PACE: { relaxed: 1.5, normal: 1, brisk: 0.75 },
    LENGTH: { short: 3, standard: 5, long: 7 }, LENGTH_MAX: 7,
    // challenges (§6)
    DUEL_VOLLEYS: 3, DUEL_T: 30000, DUEL_HIT: 3, DUEL_PARRY: 3,
    SPIRE_LAPS: 3, SPIRE_T: 30000, SPIRE_GLIDE: 2, SPIRE_GLIDE_BONUS: 2, SPIRE_DIVE: 3, SPIRE_DIVE_ONE: -3, SPIRE_SLIP: 1, SPIRE_FASTEST_SPARK: 1,
    PANTRY_T: 15000, SNORE_WAKE: 12, PANTRY_MAX_ROUNDS: 8, PANTRY_HUSH_COST: 1, PANTRY_STAY_DEFAULT_MAX: 6,
    WAGER_DICE: 3, WAGER_T: 25000, WAGER_SCORES: [10, 6, 3],
    MARKET_T: 50000, MARKET_BUDGET: 10, MARKET_LOTS_MIN: 2, MARKET_LOTS_MAX: 4, MARKET_GLOW_DIV: 2,
    MIRRORS_T: 25000, MIRRORS_ROUNDS: 3, MIRRORS_MIN: 3, MIRRORS_MAX: 5, MIRROR3_SPARK_FROM: 5,
    BEAST_T: 30000, BEAST_ROUNDS: 3, BEAST_SCORES: [9, 7, 5], BEAST_BOND: 2, BEAST_TESTS: 1, BEAST_TWO_FROM: 5,
    TUG_T: 25000, TUG_NUDGE_ROUNDS: 2, TUG_EXTRA_NUDGES: 2, TUG_CENTRE_PER: 7, TUG_RANGE: 6, TUG_MAX: 10, TUG_PER_STEP: 2,
    CAULDRON_T: 20000, CAULDRON_ROUNDS: 4, CAULDRON_TARGET: 20, CAULDRON_START: 6, CAULDRON_ADD_MAX: 1, CAULDRON_PERFECT_SPARKS: 1, CAULDRON_STIR_DEFAULT_MAX: 14,
    WARD_T: 25000, WARD_WAVES: 2, WARD_LIGHT: 6, WARD_MAX: 4, WARD_BASE: { 2: 4, 3: 3, 4: 2, 5: 0, 6: -2 }, WARD_HOLD: 4, WARD_CRAVEN: 1, WARD_VALIANT: 2, WARD_SPARK_LIGHT: 2, WARD_DEFAULT: 2,
    RUNE_T: 20000, RUNE_ROUNDS: 4, RUNE_LOSER_SPARK: 1,
    RUNE_PATTERNS: { pair: 3, twoPair: 7, run3: 6, three: 9, run4: 12, four: 15 },
    // creature (§9): thresholds on the TOTAL Bond of all players
    GROWTH: { 2: [3, 6, 10], 3: [3, 7, 12], 4: [4, 9, 15], 5: [5, 11, 18], 6: [6, 13, 21] }, KEEPER_PRIDE: [0, 1, 2, 3],
    // dusk & finale (§10)
    DUSK_START: 0, DUSK_PER_CHALLENGE: 2, DUSK_MAX: 15, HEART_PER_DIE: 6.5, VILLAIN_HEART: { gloam: 0, choir: .5, warden: -.5, moth: -1, crown: -.5 }, RESOLVE_BASE: 4, GOLD_RESOLVE_MAX: 3,
    UNDERDOG_STEP: 6, UNDERDOG_MAX: 2, LAST_LIGHT: 4, SHARD: 2, VALOR_DIV: 8, UNSPENT_WIN: 1, UNSPENT_LOSE: 1, TOLLS: 3,
    // villains & modifiers (§10.3, §11)
    WARDEN_PASSAGES: 3, WARDEN_CROWD: 3, CROWN_DUSK: 1, CROWN_ASH: 1, GLOAM_DUSK: 1, MOTH_MIN: 2,
    LONGNIGHT_TOLLS: 4, LONGNIGHT_RESOLVE: 1, LONGNIGHT_HEART: .5, HARVEST_GREEN: 6, HARVEST_SATCHEL: 8,
    EXAM_GILD_SPARKS: 1, THINWALL_USES: 3, THINWALL_OFFER: 2, RIVAL_BOUNTY: 2, RIVAL_DEFIANCE: 2, HATCH_LOWER: 2, HATCH_FAV_BOND: 3,
    // ambitions (§12): the numbers for a Full term of 7 challenges; AMB_LENGTH holds what differs in shorter terms (by number of challenges)
    AMB: { alchemist: 3, spellwright: 3, beastfriend: 9, champion: 3, steady: 5, shadowMiss: 3, gambler: 1, lightbringer: 1, collector: 5, daredevil: 4, bountyhunter: 3, nightowl: 33, dawnbringer: 3, dawnflareMax: 1 },
    AMB_LENGTH: {
      1: { alchemist: 1, spellwright: 1, beastfriend: 3, champion: 1, steady: 1, collector: 3, daredevil: 1, bountyhunter: 1, shadowMiss: 0, dawnbringer: 2 },
      2: { alchemist: 1, spellwright: 1, beastfriend: 4, champion: 1, steady: 2, collector: 4, daredevil: 2, bountyhunter: 1, shadowMiss: 0, dawnbringer: 2 },
      3: { alchemist: 1, spellwright: 1, beastfriend: 5, champion: 1, steady: 2, collector: 4, daredevil: 2, bountyhunter: 1, shadowMiss: 0, dawnbringer: 2 },
      4: { alchemist: 2, spellwright: 2, beastfriend: 6, champion: 2, steady: 3, daredevil: 3, bountyhunter: 2, shadowMiss: 1, dawnbringer: 2 },
      5: { alchemist: 2, spellwright: 2, beastfriend: 7, champion: 2, steady: 4, daredevil: 3, bountyhunter: 2, shadowMiss: 1, dawnbringer: 2 },
      6: { alchemist: 2, spellwright: 2, beastfriend: 8, champion: 2, steady: 4, bountyhunter: 2, shadowMiss: 1, dawnbringer: 2 }
    },
    // creature numbers
    TOAD_FULLMOON: 14, TOAD_SURGE_PLUS: 2, LARK_FINALE: 3, LARK_HEX_PLUS: 2, TOAD_RESOLVE: 0, TOAD_YOUNG_BONUS: 1, BRAMBLE_GROWN_HEX: 2, MOSS_ALONE_SPARK: 1,
    // the deck
    DECK_COPIES: { common: 2, uncommon: 1, rare: 1 },
    LOG_MAX: 4000
  };

  /* ------------------------------------------------------------------ CONTENT (RULES v2.0) */
  const ING = ['dewcap', 'moonmoss', 'frostfern', 'starsalt', 'emberroot', 'stormseed'];
  const CONTENT = {
    ingredients: {
      dewcap: { name: 'Dewcap', heat: 1, color: '#9fd8e8', text: 'A pale mushroom that drinks the morning mist.' },
      moonmoss: { name: 'Moonmoss', heat: 2, color: '#b9c7ff', text: 'Silver moss that only grows where moonlight pools.' },
      frostfern: { name: 'Frostfern', heat: 3, color: '#8fe3c4', text: 'A fern with leaves that crackle like thin ice.' },
      starsalt: { name: 'Starsalt', heat: 4, color: '#ffe38a', text: 'Glittering crystals swept from the observatory roof.' },
      emberroot: { name: 'Emberroot', heat: 5, color: '#ff8a5c', text: 'A gnarled root that stays warm for a week.' },
      stormseed: { name: 'Stormseed', heat: 6, color: '#b48cff', text: 'A seed that hums before thunder.' }
    },
    houses: {
      emberwick: { name: 'Emberwick', colour: 'copper and cream', hex: '#b8683a', hex2: '#f2e6cf', crest: 'fox', power: 'kindle', powerName: 'Kindle', text: 'Once per game, in a Tweak window: set one of your Wand dice to 6 (it Surges).' },
      fernhollow: { name: 'Fernhollow', colour: 'sage and plum', hex: '#8fa67e', hex2: '#6b3a5e', crest: 'hare', power: 'rootcraft', powerName: 'Rootcraft', text: 'Once per game, in a Workshop: brew any recipe using any 2 ingredients.' },
      tidewell: { name: 'Tidewell', colour: 'teal and pearl', hex: '#2a8c8c', hex2: '#ece8e1', crest: 'heron', power: 'undertow', powerName: 'Undertow', text: 'Once per game: declare it with your lock; after the Reveal you get 8 s to change your target, mirror or rune. Not in the Long Bell.' },
      stormcrest: { name: 'Stormcrest', colour: 'indigo and silver', hex: '#3b3f8f', hex2: '#c9ced8', crest: 'moth', power: 'tailwind', powerName: 'Tailwind', text: 'Once per game, with a Corridor door choice: also take the shared reward of one other door on display.' }
    },
    spells: {
      flitterbang: { name: 'Flitterbang', rarity: 'common', timing: 'Q', fx: 'reroll', base: { n: 2 }, gold: { n: 99 }, text: 'Reroll up to 2 of your dice from one roll.', goldText: 'Reroll any number.' },
      brightspur: { name: 'Brightspur', rarity: 'common', timing: 'Q', fx: 'bonus', base: { n: 2 }, gold: { n: 4 }, text: '+2 to one of your roll totals.', goldText: '+4.' },
      tanglevine: { name: 'Tanglevine', rarity: 'common', timing: 'Q', fx: 'hex', hex: true, base: { n: 3 }, gold: { n: 5, noSurge: true }, text: '−3 to one rival\'s roll total (minimum 0).', goldText: '−5, and their dice cannot Surge this roll.' },
      glimmerward: { name: 'Glimmerward', rarity: 'common', timing: 'P', fx: 'glimmer', base: { spark: 1 }, gold: { spark: 1, rebound: true }, text: 'Hexes aimed at you this challenge fail; gain 1 Spark per failed hex.', goldText: 'Each failed hex also rebounds onto its caster.' },
      sparkwell: { name: 'Sparkwell', rarity: 'common', timing: 'C', fx: 'sparks', base: { n: 1 }, gold: { n: 2 }, text: 'Gain 1 Spark.', goldText: 'Gain 2 Sparks.' },
      greenthumb: { name: 'Greenthumb', rarity: 'common', timing: 'C', fx: 'ings', base: { n: 0, rand: 1 }, gold: { n: 1, rand: 1 }, text: 'Gain 1 random ingredient.', goldText: 'Gain 1 ingredient of your choice and 1 random.' },
      hearthbond: { name: 'Hearthbond', rarity: 'common', timing: 'C', fx: 'bond', base: { bond: 1 }, gold: { bond: 2 }, text: '+1 Bond.', goldText: '+2 Bond.' },
      lowlight: { name: 'Lowlight', rarity: 'common', timing: 'P', fx: 'lowlight', base: { glow: 3, sparks: 0 }, gold: { glow: 4, sparks: 1 }, text: 'If you place in the bottom half, gain 3 Glow.', goldText: '4 Glow and 1 Spark.' },
      steadfast: { name: 'Steadfast', rarity: 'common', timing: 'Q', fx: 'steadfast', base: { faces: [1], to: 4 }, gold: { faces: [1, 2], to: 5 }, text: 'In one roll your 1s count as 4 (Dive 1s too; in the finale Eclipses count 4 and do not halve).', goldText: '1s and 2s count as 5.' },
      dawnflare: { name: 'Dawnflare', rarity: 'common', timing: 'C', fx: 'dawn', base: { dusk: 1, sparks: 1 }, gold: { dusk: 2, sparks: 1 }, text: 'Dusk −1 and gain 1 Spark.', goldText: 'Dusk −2 and gain 1 Spark.' },
      kindlewink: { name: 'Kindlewink', rarity: 'uncommon', timing: 'P', fx: 'watch', base: { n: 1 }, gold: { n: 2 }, text: 'Watch one rival in the Second Look: see their locked choice and change yours.', goldText: 'Watch two rivals.' },
      starlure: { name: 'Starlure', rarity: 'uncommon', timing: 'P', fx: 'starlure', base: { glow: 3, sparks: 1 }, gold: { glow: 5, sparks: 2 }, text: 'If you place 1st (ties included), gain 3 Glow; otherwise gain 1 Spark.', goldText: '5 Glow, or otherwise 2 Sparks.' },
      shroud: { name: 'Shroud', rarity: 'uncommon', timing: 'P', fx: 'shroud', base: { sparks: 0 }, gold: { sparks: 1 }, text: 'Rival choices aimed at you miss (Duel attacks, Tug nudges on your dice), and their hexes on you fail.', goldText: 'Also gain 1 Spark.' },
      starfall: { name: 'Starfall', rarity: 'uncommon', timing: 'Q', fx: 'starfall', base: { n: 1 }, gold: { n: 2 }, text: 'Roll 1 extra die of the same type and add it to one of your roll totals (it can Surge).', goldText: '2 extra dice.' },
      moonlatch: { name: 'Moonlatch', rarity: 'rare', timing: 'Q', fx: 'set', base: { n: 1 }, gold: { n: 2 }, text: 'Set one of your dice to any face (a Wand 6 or a Moon 12 Surges).', goldText: 'Set two dice.' },
      thunderclap: { name: 'Thunderclap', rarity: 'rare', timing: 'Q', fx: 'hexAll', hex: true, base: { n: 1 }, gold: { n: 2 }, text: 'Every rival gets −1 to their roll total (or score) this round. Each target counts towards the hex cap.', goldText: '−2.' }
    },
    potions: {
      steadyhand: { name: 'Steadyhand Draught', recipe: ['dewcap', 'frostfern'], timing: 'Q', fx: 'reroll', p: { n: 99 }, text: 'Reroll any number of your dice from one roll.', finale: 'The same, with Moon dice.' },
      brightflask: { name: 'Brightflask', recipe: ['starsalt', 'emberroot'], timing: 'Q', fx: 'bonus', p: { n: 4 }, text: '+4 to one roll total.', finale: '+4 toll damage.' },
      glowdrop: { name: 'Glowdrop', recipe: ['starsalt', 'starsalt', 'dewcap'], timing: 'CH', fx: 'glow', p: { n: 2 }, text: 'Drink in any Choose step (never in a Workshop): gain 2 Glow.', finale: 'The same.' },
      owlsight: { name: 'Owlsight Draught', recipe: ['moonmoss', 'frostfern', 'starsalt'], timing: 'P', fx: 'watch', p: { n: 99 }, text: 'Watch every rival in the Second Look.', finale: 'In a toll\'s Second Look, see one rival\'s commitment.' },
      mirrorshade: { name: 'Mirrorshade', recipe: ['moonmoss', 'moonmoss', 'stormseed'], timing: 'P', fx: 'mirrorshade', p: {}, text: 'Name a rival. If you place below them, you take the Glow of their placement instead of yours.', finale: '—' },
      hushwater: { name: 'Hushwater', recipe: ['frostfern', 'stormseed'], timing: 'P', fx: 'hush', hex: true, p: {}, text: 'Name a rival: they cannot cast QUICK spells this challenge and are Shushed until the end of the next challenge.', finale: 'They cannot cast QUICK spells this toll.' },
      thornwater: { name: 'Thornwater', recipe: ['stormseed', 'stormseed'], timing: 'Q', fx: 'hex', hex: true, p: { n: 4 }, text: '−4 to one rival\'s roll total.', finale: '−4 to one rival\'s toll damage.' }
    },
    creatures: {
      bramblewump: { name: 'Bramblewump', fav: 'emberroot', text: 'A sulky, thorn-furred beast that sneezes sparks.', young: 'QUICK, once per challenge: reroll one of your dice.', grown: 'QUICK, once per challenge: one rival −2 to a roll total (a hex).', mighty: 'Gain 1 Spark at each challenge\'s start. Finale: your first Eclipse in each toll is rerolled free.' },
      lanterntoad: { name: 'Lanterntoad', fav: 'starsalt', text: 'A pudding-round toad with a glowing throat.', young: 'QUICK, once per challenge: +1 to one roll total.', grown: 'Gain 1 Glow at each Workshop\'s start.', mighty: 'Each of your Surges adds +2. Finale: your Full Moons count 14.' },
      puddlewisp: { name: 'Puddlewisp', fav: 'dewcap', text: 'A giggling fountain spirit.', young: 'Gain 1 random ingredient at each Workshop\'s start.', grown: 'At a shared door you pick first, ignoring Priority order.', mighty: 'When brewing, one ingredient of a recipe may be any type. Finale: once, after a roll, reroll all your Moon dice free.' },
      thunderlark: { name: 'Stormlark', fav: 'stormseed', text: 'A storm-feathered songbird.', young: 'Gain 1 Spark the first time you Surge in each challenge.', grown: 'QUICK, once per challenge: a free Starfall (base side).', mighty: 'Your hexes are 2 stronger. Finale: +3 damage in each toll you commit 1 or more dice.' },
      mosshorn: { name: 'Mosshorn', fav: 'moonmoss', text: 'A tiny stag with a garden on its antlers.', young: 'Gain 1 Spark whenever you are alone at a door or take a Passage.', grown: 'Gilding costs you 2 ingredients of any types.', mighty: 'PREPARED, once per challenge: a free Shroud (base side). Finale: your Eclipses count 0 but never halve your toll.' },
      quillsquid: { name: 'Quillsquid', fav: 'frostfern', text: 'A pocket squid that writes in glowing ink.', young: 'At each Workshop\'s start, learn which spells one random rival holds.', grown: 'PREPARED, once per challenge: a free Kindlewink (base side).', mighty: 'You may cast 1 extra spell per challenge. Finale: each of your QUICK spells may be cast twice.' }
    },
    villains: {
      gloam: { name: 'The Gloam', color: '#3b2f6b', sigil: 'eye', instrument: 'bowed glass', text: 'A living dusk that seeped out of the Old Bell Tower and hunts the brightest flame.', evening: 'Darkened Door', eveningText: 'Each Corridor, one random non-Library door is Darkened: its visitors each take the full lone reward, a lone visitor takes it twice, and if anyone comes, Dusk +1.', finale: 'The Hunt', finaleText: 'Each toll, whoever commits the most dice is Hunted: their Eclipses are 1 and 2.' },
      choir: { name: 'The Hollow Choir', color: '#6b7380', sigil: 'mouth', instrument: 'wordless voices', text: 'Grey ghosts in choir robes who sing the voices out of the living.', evening: 'Stolen Voices', eveningText: 'After each challenge, the last-placed player Shushes one rival until the end of the next challenge.', finale: 'Requiem', finaleText: 'After the first toll, whoever dealt the most damage in the previous toll cannot cast spells.' },
      warden: { name: 'The Rust Warden', color: '#8a5a32', sigil: 'key', instrument: 'clock ticks and chains', text: 'An empty suit of armour that walks the bridges with a ring of a thousand keys.', evening: 'Lockdown', eveningText: 'One fewer extra door each Corridor (never fewer than one); everyone has 3 Passage uses; 3 or more at one door: Dusk +1.', finale: 'Iron Plate', finaleText: 'Moon dice showing 2–4 deal 0. The Heart is a little smaller.' },
      moth: { name: 'The Moth Queen', color: '#9c8a5a', sigil: 'moth', instrument: 'rustling strings', text: 'A moth the size of a chapel, made of dust and moonlight, who drinks bottled magic.', evening: 'Hunger', eveningText: 'At the end of each Workshop, everyone holding 2 or more potions loses one of their choice; Dusk +1 per potion eaten.', finale: 'Swarm', finaleText: 'At each toll\'s reveal, unless everyone committed the same, whoever committed the fewest dice loses 1 saved die.' },
      crown: { name: 'The Ashen Crown', color: '#7a2b1f', sigil: 'crown', instrument: 'low brass', text: 'A crown of cinders that grants wishes and keeps the change.', evening: 'Bargains', eveningText: 'Every Corridor has a Crown Door: take the lone reward of any other door, gain 1 Ash, and Dusk +1.', finale: 'Coronation', finaleText: 'Each Ash you hold adds one Eclipse face for you (up to 3).' }
    },
    modifiers: {
      harvest: { name: 'Harvest Moon', text: 'The Greenhouse shows 6 ingredients, and your satchel holds 8.' },
      exam: { name: 'Exam Week', text: 'Gilding costs 2 ingredients of any types, and every gild also gives 1 Spark.' },
      comet: { name: 'Comet Season', text: 'Wand-die Surges have no chain limit, and each Wand bonus die adds +1.' },
      longnight: { name: 'The Long Night', text: 'The finale has 4 tolls, everyone gets +1 Resolve, and the Heart is a little larger.' },
      open: { name: 'Open Corridors', text: 'Every Corridor shows one extra door.' },
      founders: { name: 'Founders\' Day', text: 'House crest powers can be used twice.' },
      thinwalls: { name: 'Thin Walls', text: 'Everyone has 3 Passage uses, and each Corridor shows you 2 Passages to choose from.' },
      wild: { name: 'Wild Magic', text: 'You may cast up to 2 spells per challenge.' },
      rivalry: { name: 'Rivalry Term', text: 'The Bounty is +2, and Defiance gives 2 Sparks.' },
      hatchling: { name: 'Restless Hatchling', text: 'Every stage threshold is 2 lower, and the favourite gives +3 Bond.' }
    },
    ambitions: {
      alchemist: { name: 'Alchemist', text: 'Brew 3 potions over the game.' },
      spellwright: { name: 'Spellwright', text: 'End with 3 or more gold spells.' },
      beastfriend: { name: 'Beastfriend', text: 'End with 9 or more Bond.' },
      champion: { name: 'Champion', text: 'Place 1st (ties count) in 3 or more challenges.' },
      steady: { name: 'Steady Hand', text: 'Place in the top half in 5 or more challenges.' },
      comeback: { name: 'Comeback', text: 'Place last in a challenge and 1st in a later one.' },
      shadow: { name: 'Shadow-walker', text: 'Be alone at your door or take a Passage in 4 of the 7 Corridors.' },
      gambler: { name: 'Gambler', text: 'Place 1st (ties count) in a challenge in which you spent a Spark.' },
      lightbringer: { name: 'Lightbringer', text: 'Deal the most damage (ties count) in a toll of the finale.' },
      collector: { name: 'Collector', text: 'End any Workshop holding 5 different ingredient types.' },
      daredevil: { name: 'Daredevil', text: 'Surge 4 or more times (Wand Surges, bonus dice included, and finale Full Moons count).' },
      bountyhunter: { name: 'Bounty Hunter', text: 'Claim 3 or more Bounties.' },
      nightowl: { name: 'Night Owl', text: 'Deal 33 or more damage in a single toll.' },
      dawnbringer: { name: 'Dawnbringer', text: 'Lower Dusk by 3 or more yourself (Dawnflare counts at most 1).' }
    },
    doors: {
      library: { name: 'Library', lone: 'The shelf: take 2 of the spells shown.', shared: 'In Priority order, each takes 1; anyone left without gains 1 Spark.' },
      greenhouse: { name: 'Greenhouse', lone: 'All the ingredients shown.', shared: 'In Priority order, each takes 1; anyone left without gains 1 Spark.' },
      study: { name: 'Study Hall', lone: 'Gild 1 of your spells and gain 1 Spark.', shared: '1 Spark each.' },
      well: { name: 'Spark Well', lone: '3 Sparks and 1 Glow.', shared: '1 Spark each.' },
      trophy: { name: 'Trophy Hall', lone: '4 Glow.', shared: '1 Glow each.' },
      menagerie: { name: 'Menagerie', lone: '+3 Bond.', shared: '+1 Bond each.' },
      apothecary: { name: 'Apothecary', lone: 'The potion shown plus 1 random ingredient.', shared: 'Roll-off for the potion; the others gain 1 random ingredient.' },
      bellrope: { name: 'Bell Rope', lone: 'Dusk −2 and 2 Glow.', shared: 'Dusk −1 in total and 1 Glow each.' },
      crown: { name: 'Crown Door', lone: 'The lone reward of any other door on display, drawn fresh. +1 Ash, Dusk +1.', shared: 'The same for each visitor.' }
    },
    passages: {
      stacks: { name: 'Whispering Stacks', text: 'Look at 4 spells from the deck and keep 1.' },
      cellar: { name: 'Root Cellar', text: '2 ingredients of your choice and 1 random.' },
      classroom: { name: 'Forgotten Classroom', text: 'Gild 1 of your spells and gain 1 Spark.' },
      balcony: { name: 'Moonlit Balcony', text: '2 Sparks and 1 Glow.' },
      lab: { name: 'Abandoned Lab', text: '1 random potion.' },
      nook: { name: 'Feeding Nook', text: '+3 Bond.' },
      crawl: { name: 'Trophy Crawlspace', text: '3 Glow.' },
      loft: { name: 'Bell Loft', text: 'Dusk −2 and 1 Glow.' }
    },
    lots: {
      tome: { name: 'Gilded Tome', text: 'Look at 3 spells, take 1 on its gold side.' },
      crate: { name: 'Potion Crate', text: '2 random potions.' },
      jar: { name: 'Spark Jar', text: '3 Sparks.' },
      herbs: { name: 'Herb Bundle', text: '3 ingredients of your choice.' },
      tutor: { name: 'Tutor\'s Hour', text: 'Gild up to 2 of your spells.' },
      treats: { name: 'Creature Treats', text: '+4 Bond.' },
      oil: { name: 'Lantern Oil', text: '4 Glow.' },
      key: { name: 'Night Key', text: '+1 Passage use and 1 Spark.' },
      sealed: { name: 'Sealed Crate', text: 'Roll 2 Wand dice: 2–5 two ingredients, 6–8 a potion, 9–11 a gold spell, 12 six Glow.' }
    },
    LOT_N: { tomeSee: 3, crate: 2, jar: 3, herbs: 3, tutorGild: 2, treatsBond: 4, oil: 4, keyUses: 1, keySparks: 1, sealedGlow: 6 },
    challenges: {
      duel: { name: 'Duel of Lanterns', family: 'bluff', mins: 2.5, pitch: 'Everyone rolls two dice in the open, then secretly splits them into a Strike and a Guard and picks a rival to aim at. Strike higher than your target\'s Guard for a Hit, or they score a Parry; your one Guard must hold against everyone aiming at you.', dflt: 'Higher die as Strike, aimed at the rival whose higher die is lowest.' },
      spire: { name: 'Spire Race', family: 'luck', mins: 2.5, pitch: 'Race brooms for three laps, secretly choosing to Glide (+2), Dive or Slipstream. Diving rolls more dice but every 1 drags you back; Slipstreaming rides the fastest flyer\'s wake.', dflt: 'Glide.' },
      pantry: { name: 'Pantry Raid', family: 'luck', mins: 2.5, pitch: 'Grab a shelf of treats each round while the cook-golem\'s snores build. Each round, secretly Stay or Slip out with your bag; anyone inside when it wakes drops everything.', dflt: 'Stay if Snore ≤ 6, otherwise Slip.' },
      wager: { name: 'Gargoyle\'s Wager', family: 'bluff', mins: 2.5, pitch: 'Everyone rolls three dice in secret and shows the table one of them; then the bluffing begins. Each player secretly guesses how many Stars (fives and sixes) are showing across every hand.', dflt: 'Your Stars plus the shown Stars plus ⅔ per rival.' },
      market: { name: 'Midnight Market', family: 'tactics', mins: 2, pitch: 'Secretly split 10 Moonbeams between the Lots. The highest bid on each Lot wins it, and every two Moonbeams you keep become a Glow.', dflt: 'No bids.' },
      mirrors: { name: 'Hall of Mirrors', family: 'tactics', mins: 2.5, pitch: 'Each mirror rolls more dice the deeper you go; everyone secretly steps up to one. Alone, you score your roll; share a mirror and only the best roller there scores.', dflt: 'A random mirror.' },
      beast: { name: 'The Sulking Beast', family: 'tactics', mins: 2.5, pitch: 'The creature craves one of the six ingredients. Each round, lock in a guess for big points or Sniff for more private clues, but every round you wait is worth less.', dflt: 'Sniff; in round 3, a random ingredient you have not ruled out.' },
      tug: { name: 'Stargazer\'s Tug', family: 'bluff', mins: 2.5, pitch: 'Secretly pick a target number for the star count, then everyone rolls two dice into the shared sky. Over two rounds of nudges, pull the sky towards your number; every nudge tells the table where you are pulling.', dflt: 'Target = the centre, no nudges.' },
      cauldron: { name: 'Cauldron Contest', family: 'luck', mins: 2.5, pitch: 'Stir towards a Perfect 20 without boiling over: each round Stir for a die, Add an ingredient for its exact heat (once), or Settle. The highest brew at or under 20 wins.', dflt: 'Stir if heat ≤ 14, otherwise Settle.' },
      warding: { name: 'The Warding', family: 'tactics', mins: 2, pitch: 'The villain batters the wards twice; everyone secretly pours Light into the barrier. If it holds, everyone who helped scores and the Dusk recedes; if it breaks, whoever gave the least is branded a coward.', dflt: 'Commit 2 each wave.' },
      rune: { name: 'Rune Weaving', family: 'tactics', mins: 2.5, pitch: 'Runes tumble onto the loom and everyone secretly claims one; two claims mean a roll-off. Weave four runes into pairs, sets and runs.', dflt: 'The highest rune that looks uncontested.' }
    },
    families: { bluff: 'Bluff & Read', luck: 'Push Your Luck', tactics: 'Tactics' },
    whispers: ['👍', '👎', '😂', '😱', '🤫', '🔥', '❤️', '🤔', '👀', '🙏', '😈', '✨'],
    forfeits: ['Speak only in questions until your next roll.', 'Compliment the player to your left in rhyme.', 'Narrate your next choice like a sports commentator.', 'Do your best wise-old-wizard voice until the next reveal.', 'Hum the school song (make one up) for five seconds.', 'Strike a heroic pose and hold it through the next reveal.', 'Thank the dice out loud, very politely.', 'Give the player to your right a grand new title.', 'Describe your lantern\'s glow in exactly three words.', 'Pretend your wand is a spoon for the next round.', 'Bow to the Bell Tower (any direction will do).', 'Announce your next lock-in with a dramatic “So be it!”.'],
    startOptions: [
      { id: 'length', label: 'Term length', choices: [{ v: 'short', l: 'Quick', s: '3 challenges · ~20 min' }, { v: 'standard', l: 'Medium', s: '5 challenges · ~30 min' }, { v: 'long', l: 'Full', s: '7 challenges · ~40 min' }], def: 'long' },
      { id: 'pace', label: 'Choice timers', choices: [{ v: 'relaxed', l: 'Relaxed', s: '+50%' }, { v: 'normal', l: 'Normal' }, { v: 'brisk', l: 'Brisk', s: '−25%' }], def: 'normal' },
      { id: 'forfeits', label: 'Fizzle forfeits', choices: [{ v: false, l: 'Off' }, { v: true, l: 'On', s: 'silly dares' }], def: false }
    ],
    policies: ['default', 'balanced', 'random', 'greedy', 'cautious', 'hoarder', 'aggressor', 'ambition', 'engine', 'expert']
  };
  CONTENT.ingredientOrder = ING;
  CONTENT.K = K;

  /* ------------------------------------------------------------------ utilities */
  class RuleError extends Error {}
  const bad = msg => { throw new RuleError(msg); };
  function mix32(h) { h |= 0; h ^= h >>> 16; h = Math.imul(h, 0x7feb352d); h ^= h >>> 15; h = Math.imul(h, 0x846ca68b); h ^= h >>> 16; return h >>> 0; }
  function hashStr(s) { s = String(s); let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function makeRng(a, b, c, d) {
    let s0 = mix32((a >>> 0) ^ 0x9e3779b9), s1 = mix32((b >>> 0) ^ 0x85ebca6b), s2 = mix32((c >>> 0) ^ 0xc2b2ae35), s3 = mix32((d >>> 0) ^ 0x27d4eb2f);
    const next = () => { const t0 = (s0 + s1) | 0; s0 = s1 ^ (s1 >>> 9); s1 = (s2 + (s2 << 3)) | 0; s2 = (s2 << 21) | (s2 >>> 11); s3 = (s3 + 1) | 0; const t = (t0 + s3) | 0; s2 = (s2 + t) | 0; return (t >>> 0) / 4294967296; };
    for (let i = 0; i < 12; i++) next();
    const R = {
      next, int: n => Math.floor(next() * n), d: s => 1 + Math.floor(next() * s),
      pick: arr => arr[Math.floor(next() * arr.length)],
      shuffle(arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; },
      chance: p => next() < p
    };
    return R;
  }
  function splitNum(x) { x = Math.abs(Math.floor(Number(x) || 0)); return [x % 4294967296 >>> 0, Math.floor(x / 4294967296) >>> 0]; }
  function rngFor(entropy, seq, salt) { const [lo, hi] = splitNum(entropy); return makeRng(lo, hi, (seq | 0) ^ 0x51ed27, salt == null ? 0x2545f491 : salt); }
  function clone(o) {
    if (o === null || typeof o !== 'object') return o;
    if (Array.isArray(o)) { const a = new Array(o.length); for (let i = 0; i < o.length; i++) a[i] = clone(o[i]); return a; }
    const r = {}; for (const key in o) r[key] = clone(o[key]); return r;
  }
  function cloneState(s) { const r = {}; for (const key in s) r[key] = key === 'log' ? s.log.slice() : clone(s[key]); return r; }
  const sum = a => { let t = 0; for (const x of a) t += x; return t; };
  const isInt = v => typeof v === 'number' && Number.isInteger(v);
  const clampN = (v, a, b) => v < a ? a : v > b ? b : v;
  const has = (o, key) => Object.prototype.hasOwnProperty.call(o, key);
  const countOf = (arr, v) => { let c = 0; for (const x of arr) if (x === v) c++; return c; };
  const removeOne = (arr, v) => { const i = arr.indexOf(v); if (i >= 0) arr.splice(i, 1); return i >= 0; };

  /* per-game constants (host overrides via options.k, the simulator via Engine.K) */
  const KCACHE = {};
  function deepMerge(base, over) {
    const r = Array.isArray(base) ? base.slice() : Object.assign({}, base);
    for (const key in over) {
      if (!has(base, key)) continue;
      const b = base[key], v = over[key];
      if (b && typeof b === 'object' && !Array.isArray(b) && v && typeof v === 'object' && !Array.isArray(v)) r[key] = deepMerge(b, v);
      else if (typeof b === typeof v || (Array.isArray(b) && Array.isArray(v))) r[key] = v;
    }
    return r;
  }
  function kOf(g) { if (!g || !g.kkey) return K; return KCACHE[g.kkey] || (KCACHE[g.kkey] = deepMerge(K, JSON.parse(g.kkey))); }

  /* ------------------------------------------------------------------ events (the log) */
  function ev(S, t, data, vis) {
    const e = Object.assign({ i: S.log.length, seq: S.seq, at: S.at, t }, data || {});
    if (vis) e.vis = vis;
    if (S.g) { e.ci = S.g.ci; }
    S.log.push(e);
    return e;
  }

  /* ------------------------------------------------------------------ lobby */
  function defaultOptions() { return { length: 'long', pace: 'normal', forfeits: false }; }
  function lobby(room) {
    room = room || {};
    return { v: 1, phase: 'lobby', room: { code: room.code || null, seed: Number(room.seed) || 0, id: room.room || room.id || null }, seq: 0, at: 0, players: [], host: null, options: defaultOptions(), taps: {}, step: null, stepN: 0, g: null, log: [], lastError: null, games: 0, paused: null, winner: null };
  }
  const cleanName = n => { n = String(n == null ? '' : n).replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 24); return n || 'Student'; };
  const cleanAvatar = a => a == null ? null : String(a).replace(/[^\w+\-:.]/g, '').slice(0, 40) || null;
  const seatOf = (S, pid) => S.players.findIndex(p => p.id === pid);
  function nextHost(S) { const p = S.players.find(x => !x.gone && !x.kicked); S.host = p ? p.id : (S.players[0] ? S.players[0].id : null); }

  function lobbyAction(S, a, R) {
    const pid = a.player, p = a.payload || {}, me = S.players.find(x => x.id === pid);
    switch (a.kind) {
      case 'join': {
        if (me) { me.name = p.name != null ? cleanName(p.name) : me.name; if (p.avatar != null) me.avatar = cleanAvatar(p.avatar); if (me.gone) { me.gone = false; ev(S, 'rejoin', { p: pid }); } return; }
        if (S.phase !== 'lobby') bad('The game is already under way.');
        if (S.players.length >= 6) bad('The room is full (6 players).');
        S.players.push({ id: pid, name: cleanName(p.name), avatar: cleanAvatar(p.avatar), ready: false });
        if (!S.host) S.host = pid;
        ev(S, 'join', { p: pid });
        return;
      }
      case 'leave': {
        if (!me) return;
        if (S.phase === 'lobby' || S.phase === 'over') { S.players.splice(seatOf(S, pid), 1); if (S.host === pid) nextHost(S); }
        else { me.gone = true; if (S.host === pid) nextHost(S); }
        ev(S, 'leave', { p: pid });
        return;
      }
      case 'rename': case 'avatar': {
        if (!me) bad('You are not in this room.');
        if (p.name != null) me.name = cleanName(p.name);
        if (p.avatar != null) me.avatar = cleanAvatar(p.avatar);
        return;
      }
      case 'kick': {
        if (S.host !== pid) bad('Only the host can do that.');
        const t = S.players.find(x => x.id === p.player);
        if (!t || t.id === pid) bad('Nobody to remove.');
        if (S.phase === 'lobby' || S.phase === 'over') S.players.splice(seatOf(S, t.id), 1);
        else t.gone = true;
        ev(S, 'kick', { p: t.id, by: pid });
        return;
      }
      case 'start': {
        if (S.phase !== 'lobby') bad('The game has already started.');
        if (S.host !== pid) bad('Only the host can start the game.');
        if (S.players.length < 2) bad('At least 2 players are needed.');
        startGame(S, a, R);
        return;
      }
      case 'rematch': {
        if (S.phase !== 'over') bad('The game is not over yet.');
        if (!me) bad('You are not in this room.');
        const keepSeed = p.same || p.replay ? S.g && S.g.seed : null;
        S.players = S.players.filter(x => !x.gone && !x.kicked).map(x => ({ id: x.id, name: x.name, avatar: x.avatar, ready: false }));
        if (!S.players.some(x => x.id === S.host)) nextHost(S);
        S.options = Object.assign({}, S.options, { replaySeed: keepSeed != null ? keepSeed : undefined });
        if (S.options.replaySeed == null) delete S.options.replaySeed;
        S.phase = 'lobby'; S.step = null; S.g = null; S.winner = null; S.paused = null; S.taps = {};
        ev(S, 'rematch', { p: pid, same: keepSeed != null });
        return;
      }
      case 'tap': { if (!me) return; S.taps[pid] = (S.taps[pid] || 0) + 1; return; }
      case 'pause': {
        if (S.host !== pid) bad('Only the host can pause.');
        if (!S.g || S.phase === 'over') bad('Nothing to pause.');
        const on = p.on == null ? !S.paused : !!p.on;
        if (on && !S.paused) { S.paused = { at: S.at }; ev(S, 'pause', { p: pid, on: true }); }
        else if (!on && S.paused) {
          const d = Math.max(0, S.at - S.paused.at); S.paused = null;
          if (S.step) { S.step.opensAt += d; if (S.step.deadline != null) S.step.deadline += d; }
          ev(S, 'pause', { p: pid, on: false });
        }
        return;
      }
      case 'pace': {
        if (S.host !== pid) bad('Only the host can change the pace.');
        if (!has(K.PACE, p.pace)) bad('Unknown pace.');
        S.options = Object.assign({}, S.options, { pace: p.pace });
        ev(S, 'pace', { p: pid, pace: p.pace });
        return;
      }
    }
  }

  function normaliseOptions(o, S) {
    o = o && typeof o === 'object' ? o : {};
    const r = defaultOptions();
    if (has(K.LENGTH, o.length)) r.length = o.length;
    if (has(K.PACE, o.pace)) r.pace = o.pace;
    r.forfeits = !!o.forfeits;
    const c = o.challenges != null ? Math.floor(Number(o.challenges)) : null;
    if (c != null && c >= 1 && c <= K.LENGTH_MAX) r.challenges = c;
    if (o.k && typeof o.k === 'object') r.k = o.k;
    if (o.villain && has(CONTENT.villains, o.villain)) r.villain = o.villain;
    if (o.creature && has(CONTENT.creatures, o.creature)) r.creature = o.creature;
    if (o.modifier && (o.modifier === 'none' || has(CONTENT.modifiers, o.modifier))) r.modifier = o.modifier;
    if (Array.isArray(o.timetable) && o.timetable.length && o.timetable.length <= K.LENGTH_MAX && o.timetable.every(x => has(CONTENT.challenges, x))) r.timetable = o.timetable.slice();
    if (Array.isArray(o.houses)) r.houses = o.houses.slice(0, 6).map(x => has(CONTENT.houses, x) ? x : null);
    const rs = o.replaySeed != null ? o.replaySeed : (S && S.options && S.options.replaySeed);
    if (rs != null && isFinite(Number(rs))) r.replaySeed = Math.floor(Number(rs));
    return r;
  }

  /* ------------------------------------------------------------------ setup */
  const CH_IDS = Object.keys(CONTENT.challenges);
  const FAMILY = id => CONTENT.challenges[id].family;
  function makeTimetable(R, n) {
    const fams = Object.keys(CONTENT.families);
    const maxPer = Math.ceil(n / 3), minPer = n >= 3 ? 1 : 0;
    for (let tries = 0; tries < 200; tries++) {
      const pool = R.shuffle(CH_IDS), pick = [], cnt = {};
      for (const id of pool) { if (pick.length >= n) break; const f = FAMILY(id); if ((cnt[f] || 0) >= maxPer) continue; cnt[f] = (cnt[f] || 0) + 1; pick.push(id); }
      if (pick.length === n && fams.every(f => (cnt[f] || 0) >= minPer)) return pick;
    }
    return R.shuffle(CH_IDS).slice(0, n);
  }
  function buildDeck(k) {
    const d = [];
    for (const id in CONTENT.spells) { const c = k.DECK_COPIES[CONTENT.spells[id].rarity] || 1; for (let i = 0; i < c; i++) d.push(id); }
    return d;
  }
  const uid = (g, pre) => pre + (++g.uidN);
  function newPlayer(k) {
    return {
      glow: 0, sparks: k.START_SPARKS, bond: 0, ings: [], pots: [], book: [], passes: k.PASSAGE_USES, house: null, crest: 0, amb: null,
      houseOffer: [], draftOffer: [], ambOffer: [], ash: 0, shushUntil: -1, whispers: 0, gloamUntil: -1, intel: {}, missed: 0,
      glowBy: {}, st: { firsts: 0, tops: 0, lastAt: [], firstAt: [], places: [], surges: 0, bounties: 0, brewed: 0, gilded: 0, alone: 0, shared: 0, duskDown: 0, flareDown: 0, gambler: 0, collector: false, finDmg: 0, tollTop: 0, bestToll: 0, fizzles: 0, hexes: 0, biggest: 0, chain: 0, ch: [] }
    };
  }

  function startGame(S, a, R0) {
    const opts = normaliseOptions(a.payload && a.payload.options, S);
    S.options = opts;
    const pids = S.players.map(p => p.id), N = pids.length;
    const seed = opts.replaySeed != null ? opts.replaySeed : (((Number(S.room.seed) || 0) * 31 + (Number(a.entropy) || 0)) % 9007199254740991);
    const [lo, hi] = splitNum(seed);
    const RS = makeRng(lo, hi, N, 0x5e7);
    const g = {
      seed, N, order: pids, lead: 0, kkey: opts.k ? JSON.stringify(opts.k) : null, uidN: 0,
      villain: null, creature: null, modifier: null, timetable: [], nch: 5, ci: -1,
      dusk: 0, cstage: 0, keeper: null, deck: [], brightest: [], P: {}, ch: null, cor: null, fin: null,
      snaps: {}, firstBrew: {}, diary: [], result: null, ncor: 0, loot: {}
    };
    S.g = g; g.now = S.at; g.seq = S.seq;
    const k = kOf(g);
    g.nch = opts.challenges || k.LENGTH[opts.length] || k.LENGTH.long;
    g.villain = opts.villain || RS.pick(Object.keys(CONTENT.villains).filter(v => !(N === 2 && v === 'choir')));
    g.creature = opts.creature || RS.pick(Object.keys(CONTENT.creatures));
    g.modifier = opts.modifier === 'none' ? null : (opts.modifier || RS.pick(Object.keys(CONTENT.modifiers)));
    g.timetable = opts.timetable ? opts.timetable.slice(0, k.LENGTH_MAX) : makeTimetable(RS, g.nch);
    g.nch = g.timetable.length;
    g.dusk = k.DUSK_START;
    g.deck = RS.shuffle(buildDeck(k));
    const houses = Object.keys(CONTENT.houses), ambs = Object.keys(CONTENT.ambitions).filter(a => !(a === 'shadow' && g.villain === 'gloam'));   // the Darkened Door draws a crowd
    for (const pid of pids) {
      const P = newPlayer(k);
      if (g.villain === 'warden') P.passes = k.WARDEN_PASSAGES;
      if (g.modifier === 'thinwalls') P.passes = Math.max(P.passes, k.THINWALL_USES);
      P.houseOffer = RS.shuffle(houses).slice(0, k.HOUSE_OFFER);
      P.ambOffer = RS.shuffle(ambs).slice(0, k.AMB_DEAL);
      for (let i = 0; i < k.START_INGS; i++) P.ings.push(RS.pick(ING));
      g.P[pid] = P;
    }
    for (const pid of pids) {  // starting draft: commons and uncommons only
      const P = g.P[pid];
      for (let i = 0; i < k.START_DRAFT; i++) {
        const j = g.deck.findIndex(id => CONTENT.spells[id].rarity !== 'rare');
        if (j < 0) break;
        P.draftOffer.push({ uid: uid(g, 's'), id: g.deck.splice(j, 1)[0], gold: false, shown: false });
      }
    }
    if (opts.houses) opts.houses.forEach((h, i) => { if (h && pids[i]) { const P = g.P[pids[i]]; if (!P.houseOffer.includes(h)) P.houseOffer[0] = h; } });
    S.phase = 'rite'; S.winner = null; S.games = (S.games || 0) + 1; S.paused = null;
    S.players.forEach(p => { p.ready = false; });
    ev(S, 'start', { n: N, villain: g.villain, creature: g.creature, modifier: g.modifier, timetable: g.timetable.slice(), seed: g.seed, options: { length: opts.length, pace: opts.pace, forfeits: opts.forfeits } });
    openStep(S, 'rite', pids, k.T_RITE, 0);
  }

  /* ------------------------------------------------------------------ steps */
  function paceMult(S) { const k = kOf(S.g); return k.PACE[S.options && S.options.pace] || 1; }
  function openStep(S, type, who, timer, lead, extra) {
    S.stepN = (S.stepN || 0) + 1;
    const opensAt = (S.at || 0) + (lead || 0);
    const st = { id: S.stepN, type, who: who.slice(), done: {}, sub: {}, opensAt, deadline: timer == null ? null : opensAt + Math.round(timer * paceMult(S)) };
    if (extra) Object.assign(st, extra);
    S.step = st;
    return st;
  }
  const pending = (S, pid) => !!(S.step && S.step.who.includes(pid) && !S.step.done[pid]);
  const allDone = S => S.step.who.every(p => S.step.done[p]);

  /* ------------------------------------------------------------------ resources */
  function addGlow(g, pid, n, src) {
    const P = g.P[pid], before = P.glow;
    P.glow = Math.max(0, P.glow + n);
    const d = P.glow - before;
    if (d) {
      P.glowBy[src] = (P.glowBy[src] || 0) + d;
      const gl = g.glowLog || (g.glowLog = []);
      gl.push({ p: pid, d, src, glow: P.glow, seq: g.seq || 0, at: g.now || 0 });
      if (gl.length > 80) gl.splice(0, gl.length - 80);
    }
    return d;
  }
  function overcap(g, pid) { return !!((g.ch && g.ch.pp[pid] && g.ch.pp[pid].overcap) || (g.fin && g.fin.overcap && g.fin.overcap[pid])); }
  function addSparks(g, pid, n) {
    const P = g.P[pid], k = kOf(g);
    if (n < 0) { const d = Math.min(P.sparks, -n); P.sparks -= d; return -d; }
    const cap = overcap(g, pid) ? 99 : k.SPARK_CAP;
    if (P.sparks >= cap) return 0;
    const d = Math.min(n, cap - P.sparks); P.sparks += d; return d;
  }
  function clampSparks(g, pid) { const P = g.P[pid], k = kOf(g); if (P.sparks > k.SPARK_CAP) P.sparks = k.SPARK_CAP; }
  function addIngs(g, pid, list) { const P = g.P[pid]; for (const x of list) if (ING.includes(x)) P.ings.push(x); }
  function randIngs(R, n) { const r = []; for (let i = 0; i < n; i++) r.push(R.pick(ING)); return r; }
  function addPotion(g, pid, id) { const p = { uid: uid(g, 'p'), id }; g.P[pid].pots.push(p); return p; }
  const randPotion = R => R.pick(Object.keys(CONTENT.potions));
  function drawSpell(g, R, preferRare) { if (!g.deck.length) return null; const i = R.int(g.deck.length); return g.deck.splice(i, 1)[0]; }
  function returnSpell(g, R, id) { g.deck.splice(R.int(g.deck.length + 1), 0, id); }
  function addSpell(g, pid, id, gold) { const s = { uid: uid(g, 's'), id, gold: !!gold, shown: false }; g.P[pid].book.push(s); return s; }
  function satchelCap(g) { const k = kOf(g); return g.modifier === 'harvest' ? k.HARVEST_SATCHEL : k.SATCHEL_CAP; }
  const potionCap = g => kOf(g).POTION_CAP;
  const bookCap = g => kOf(g).BOOK_CAP;

  /* ------------------------------------------------------------------ creature, Dusk, Brightest, Priority */
  function thresholds(g) { const k = kOf(g); const t = (k.GROWTH[g.N] || k.GROWTH[4]).slice(); return g.modifier === 'hatchling' ? t.map(x => Math.max(1, x - k.HATCH_LOWER)) : t; }
  function evalCreature(S, g) {
    const t = thresholds(g), total = totalBond(g); let st = 0;
    while (st < 3 && total >= t[st]) st++;
    if (st > g.cstage) { for (let s = g.cstage + 1; s <= st; s++) { ev(S, 'creature', { stage: s, bond: total }); g.diary.push({ stage: s, ci: g.ci, t: g.t }); } g.cstage = st; }
    let best = -1, who = [];
    for (const pid of g.order) { const b = g.P[pid].bond; if (b > best) { best = b; who = [pid]; } else if (b === best) who.push(pid); }
    if (best > 0 && who.length === 1 && g.keeper !== who[0]) { const was = g.keeper; g.keeper = who[0]; ev(S, 'keeper', { p: g.keeper, was }); g.diary.push({ keeper: g.keeper, ci: g.ci }); }
  }
  function addBond(S, g, pid, n) { if (!n) return; g.P[pid].bond = Math.max(0, g.P[pid].bond + n); evalCreature(S, g); }
  function totalBond(g) { let t = 0; for (const p of g.order) t += g.P[p].bond; return t; }
  const keeperAt = (g, pid, stage) => g.keeper === pid && g.cstage >= stage;
  function changeDusk(S, g, d, pid, why) {
    const k = kOf(g), before = g.dusk;
    g.dusk = clampN(g.dusk + d, 0, k.DUSK_MAX);
    const real = g.dusk - before;
    if (pid && real < 0) { if (why === 'dawnflare') g.P[pid].st.flareDown += -real; else g.P[pid].st.duskDown += -real; }
    if (real && g.fin && !g.fin.over) { g.fin.heart += real * g.N; g.fin.heartMax += real * g.N; }
    if (real || why) ev(S, 'dusk', { d: real, dusk: g.dusk, p: why === 'loft' ? null : pid || null, why: why === 'loft' ? 'passage' : why || null });
    return real;
  }
  function brightestOf(g) {
    let mx = -1, mn = 1e9;
    for (const p of g.order) { const v = g.P[p].glow; if (v > mx) mx = v; if (v < mn) mn = v; }
    if (mx === mn) return [];
    return g.order.filter(p => g.P[p].glow === mx);
  }
  function priority(g) {
    const N = g.order.length;
    return g.order.map((pid, i) => ({ pid, glow: g.P[pid].glow, s: (i - g.lead + N) % N })).sort((a, b) => a.glow - b.glow || a.s - b.s).map(x => x.pid);
  }
  const rivals = (g, pid) => g.order.filter(p => p !== pid);
  const shushed = (g, pid) => g.P[pid].shushUntil >= g.t;
  const gloamed = (g, pid) => false;   // Gloamward was cut in v2.0; the hooks stay harmless
  function shush(S, g, pid, untilT, by) {
    if (gloamed(g, pid)) { ev(S, 'shush-blocked', { p: pid, by }); return false; }
    const P = g.P[pid];
    if (untilT > P.shushUntil) { P.shushUntil = untilT; P.whispers = 0; }
    ev(S, 'shush', { p: pid, by: by || null, until: untilT });
    return true;
  }
  function nameOf(S, pid) { const p = S.players.find(x => x.id === pid); return p ? p.name : '?'; }

  /* ------------------------------------------------------------------ effects: spells, potions, creature, crest */
  const CREATURE_POWERS = {
    bramblewump: [{ power: 'creroll', stage: 1, timing: 'Q', fx: 'reroll', n: 1, name: 'Bramblewump: reroll' }, { power: 'chex', stage: 2, timing: 'Q', fx: 'hex', hex: true, nK: 'BRAMBLE_GROWN_HEX', name: 'Bramblewump: snarl' }],
    lanterntoad: [{ power: 'cbonus', stage: 1, timing: 'Q', fx: 'bonus', nK: 'TOAD_YOUNG_BONUS', name: 'Lanterntoad: glow' }],
    thunderlark: [{ power: 'cstarfall', stage: 2, timing: 'Q', fx: 'starfall', n: 1, name: 'Stormlark: Starfall' }],
    mosshorn: [{ power: 'cshroud', stage: 3, timing: 'P', fx: 'shroud', sparks: 0, name: 'Mosshorn: Shroud' }],
    quillsquid: [{ power: 'cwink', stage: 2, timing: 'P', fx: 'watch', n: 1, name: 'Quillsquid: Kindlewink' }],
    puddlewisp: []
  };
  function spellFx(id, gold) { const s = CONTENT.spells[id]; return Object.assign({ fx: s.fx, hex: !!s.hex, gold: !!gold, id, kind: 'spell', timing: s.timing }, gold ? s.gold : s.base); }
  function potionFx(id) { const p = CONTENT.potions[id]; return Object.assign({ fx: p.fx, hex: !!p.hex, id, kind: 'potion', timing: p.timing }, p.p); }
  function creaturePower(g, pid, power) {
    const list = CREATURE_POWERS[g.creature] || [];
    const c = list.find(x => x.power === power);
    if (!c || !keeperAt(g, pid, c.stage)) return null;
    const e = Object.assign({ kind: 'creature', id: power }, c);
    if (c.nK) e.n = kOf(g)[c.nK];
    return e;
  }
  function hexPlus(g, pid) { return keeperAt(g, pid, 3) && g.creature === 'thunderlark' ? kOf(g).LARK_HEX_PLUS : 0; }
  /* resolve a cast object to an effect (no validation of params here) */
  function effectOf(g, pid, c) {
    if (!c || typeof c !== 'object') return null;
    const P = g.P[pid];
    if (c.src === 'spell') { const s = P.book.find(x => x.uid === c.uid); if (!s) return null; const e = spellFx(s.id, s.gold); e.uid = s.uid; return e; }
    if (c.src === 'potion') { const p = P.pots.find(x => x.uid === c.uid); if (!p) return null; const e = potionFx(p.id); e.uid = p.uid; return e; }
    if (c.src === 'creature') return creaturePower(g, pid, c.power);
    if (c.src === 'crest') { if (P.house !== 'emberwick' || P.crest < 1) return null; return { kind: 'crest', id: 'kindle', fx: 'kindle', timing: 'Q' }; }
    return null;
  }

  /* ------------------------------------------------------------------ dice */
  function newRoll(R, n, sides, opts) {
    const dice = []; for (let i = 0; i < n; i++) dice.push(R.d(sides));
    return { dice, sides, nat: dice.slice(), extra: [], chains: [], noSurge: !!(opts && opts.noSurge), sf: null, bonus: 0, hex: 0, surges: 0, bplus: 0 };
  }
  const faceVal = (roll, f) => roll.sf && roll.sf.faces.includes(f) ? roll.sf.to : f;
  /* Surges: every final max face adds a bonus die; chains up to SURGE_CHAIN_MAX (unlimited with Comet Season / Emberheart) */
  function surgeRoll(g, pid, roll, R) {
    roll.chains = []; roll.surges = 0; roll.bplus = 0;
    if (roll.noSurge || roll.blockSurge) return 0;
    const k = kOf(g), ch = g.ch;
    const ember = false;
    const comet = g.modifier === 'comet' && roll.sides === 6;
    const toad = pid && keeperAt(g, pid, 3) && g.creature === 'lanterntoad' ? k.TOAD_SURGE_PLUS : 0;
    const maxChain = ember || comet ? k.SURGE_UNLIMITED : k.SURGE_CHAIN_MAX;
    roll.bplus = (comet ? 1 : 0) + toad;
    for (const v of roll.dice.concat(roll.extra)) {
      if (v !== roll.sides) continue;
      const chain = []; let face = v;
      while (face === roll.sides && chain.length < maxChain) { face = R.d(roll.sides); chain.push(face); }
      roll.chains.push(chain); roll.surges += chain.length;
    }
    return roll.surges;
  }
  function rollSum(roll, map) {
    const fv = map || (f => faceVal(roll, f));
    let t = 0;
    for (const f of roll.dice) t += fv(f);
    for (const f of roll.extra) t += fv(f);
    for (const c of roll.chains) for (const f of c) t += fv(f) + roll.bplus;
    return t;
  }
  /* bookkeeping after a personal Wand roll resolves: Daredevil, Thunderlark, fizzles, Chronicle records */
  function afterRoll(S, g, pid, roll, R, label) {
    const P = g.P[pid], k = kOf(g);
    if (roll.surges) {
      P.st.surges += roll.surges;
      const longest = Math.max(0, ...roll.chains.map(c => c.length)); if (longest > P.st.chain) P.st.chain = longest;
      ev(S, 'surge', { p: pid, n: roll.surges, chains: roll.chains.map(c => c.slice()), label: label || null });
      const ch = g.ch;
      if (ch && keeperAt(g, pid, 1) && g.creature === 'thunderlark' && !ch.pp[pid].larkSpark) { ch.pp[pid].larkSpark = true; addSparks(g, pid, 1); ev(S, 'creature-power', { p: pid, power: 'larksong', sparks: 1 }); }
    }
    if (roll.sides === 6) {
      const ones = roll.dice.concat(roll.extra).filter(f => f === 1).length;
      if (ones) { P.st.fizzles += ones; const e = { p: pid, n: ones, label: label || null }; if (S.options && S.options.forfeits) e.forfeit = R.pick(CONTENT.forfeits); ev(S, 'fizzle', e); }
    }
  }

  /* ------------------------------------------------------------------ challenge framework */
  const WAIT = 'wait';
  const wardBase = g => { const b = kOf(g).WARD_BASE; return typeof b === 'object' ? (b[g.N] || 0) : b; };
  const CH = {};                    // challenge modules (below)
  const PRIVATE_DICE = { wager: true };   // challenges whose personal dice stay secret until the Reveal
  /* animation timeline: each resolving action records when (server time) its reveal / roll / score / doors / strike
     should play on every phone, starting REVEAL_DELAY after the action so all phones animate together */
  function addLead(g, ms, kind) {
    if (kind) {
      if (g.tlSeq !== g.seq) { g.tl = []; g.tlSeq = g.seq; }
      g.tl.push({ t: kind, at: (g.now || 0) + K.REVEAL_DELAY + (g.lead_ms || 0), ms, seq: g.seq });
    }
    g.lead_ms = (g.lead_ms || 0) + ms;
  }
  function takeLead(g) { const l = g.lead_ms || 0; g.lead_ms = 0; return l ? l + K.REVEAL_DELAY : 0; }
  function timerOf(g, key) { return kOf(g)[key]; }

  function beginChallenge(S, R, ci) {
    const g = S.g, k = kOf(g);
    g.ci = ci; g.t = 2 * ci; S.phase = 'challenge';
    g.brightest = brightestOf(g);
    const id = g.timetable[ci];
    const pp = {};
    for (const pid of g.order) pp[pid] = { cast: 0, limit: 1 + (g.modifier === 'wild' ? 1 : 0) + (keeperAt(g, pid, 3) && g.creature === 'quillsquid' ? 1 : 0), used: {}, glim: 0, adj: 0, badj: 0, overcap: false, noQuick: false, mirror: null, lowlight: null, starlure: null, larkSpark: false, spent: 0 };
    g.ch = { id, idx: ci, round: 0, si: 0, over: false, brightest: g.brightest.slice(), pp, rd: null, data: {}, history: [], hexed: {} };
    if (g.creature === 'bramblewump' && g.keeper && keeperAt(g, g.keeper, 3)) { addSparks(g, g.keeper, 1); ev(S, 'creature-power', { p: g.keeper, power: 'bramble-mighty', sparks: 1 }); }
    ev(S, 'challenge', { id, n: ci + 1, of: g.nch, brightest: g.brightest.slice(), lead: g.order[g.lead] });
    openStep(S, 'brief', g.order, k.T_BRIEF, takeLead(g));
  }
  function newRd(n) { return { n, ch: {}, casts: {}, alt: {}, under: {}, turn: {}, shroud: {}, rolls: {}, shared: {}, ro: {}, tw: {}, revealed: false, info: {} }; }
  function startChallengePlay(S, R) {
    const g = S.g, ch = g.ch, C = CH[ch.id];
    C.init(S, g, ch, R);
    ch.round = 1; ch.si = 0; ch.rd = newRd(1);
    if (!C.roundInit(S, g, ch, R)) ch.over = true;
    chAdvance(S, R);
  }
  function chAdvance(S, R) {
    const g = S.g;
    for (let guard = 0; guard < 400; guard++) {
      const ch = g.ch; if (!ch) return;
      if (ch.over) return finishChallenge(S, R);
      const C = CH[ch.id], stages = C.stages(g, ch);
      if (ch.si >= stages.length) {
        ch.history.push(ch.rd);
        if (ch.history.length > 8) ch.history.shift();
        ch.round++; ch.si = 0; ch.rd = newRd(ch.round);
        if (!C.roundInit(S, g, ch, R)) ch.over = true;
        continue;
      }
      const name = stages[ch.si++];
      const fn = (C.stage && C.stage[name]) || STAGE[name];
      if (!fn) throw new Error('unknown stage ' + name);
      if (fn(S, g, ch, R, C) === WAIT) return;
    }
    throw new Error('challenge stage loop');
  }

  /* generic stages */
  const STAGE = {
    choose(S, g, ch, R, C) {
      const who = C.choosers(g, ch);
      if (!who.length) return;
      openStep(S, 'choose', who, C.timer ? kOf(g)[C.timer] : kOf(g).T_CHOOSE, takeLead(g), { sub2: C.chooseKind ? C.chooseKind(g, ch) : null });
      return WAIT;
    },
    peek(S, g, ch, R) {
      const rd = ch.rd, watchers = [], info = {};
      for (const pid of g.order) {
        const t = watchTargets(g, pid, rd.casts[pid] || []);
        if (!t.length) continue;
        watchers.push(pid); info[pid] = {};
        for (const x of t) info[pid][x] = CH[ch.id].peekInfo ? CH[ch.id].peekInfo(g, ch, x) : { choice: rd.ch[x], alt: rd.alt[x] || null };
      }
      if (!watchers.length) return;
      rd.info = info;
      for (const w of watchers) ev(S, 'peek', { p: w, saw: Object.keys(info[w]) }, [w]);
      openStep(S, 'peek', watchers, kOf(g).T_REACT, 0, { info });
      return WAIT;
    },
    reveal(S, g, ch, R, C) {
      releaseHeld(S, g, ch);
      for (const pid of priority(g)) if (ch.rd.under[pid]) { g.P[pid].crest--; ev(S, 'crest', { p: pid, power: 'undertow' }); }
      processPrepared(S, g, ch, R);
      ch.rd.revealed = true;
      const show = {};
      for (const pid of Object.keys(ch.rd.ch)) show[pid] = C.publicChoice ? C.publicChoice(g, ch, pid, ch.rd.ch[pid]) : ch.rd.ch[pid];
      ev(S, 'reveal', { id: ch.id, round: ch.round, choices: show, casts: castsPublic(g, ch.rd.revealedCasts || {}), under: Object.keys(ch.rd.under) });
      if (C.onReveal) C.onReveal(S, g, ch, R);
      ch.rd.revealAt = (g.now || 0) + K.REVEAL_DELAY + (g.lead_ms || 0);
      addLead(g, kOf(g).A_REVEAL, 'reveal');
    },
    react(S, g, ch, R) {
      const who = g.order.filter(p => ch.rd.under[p]);
      if (!who.length) return;
      openStep(S, 'react', who, kOf(g).T_REACT, takeLead(g));
      return WAIT;
    },
    roll(S, g, ch, R, C) { if (C.roll(S, g, ch, R) !== false) addLead(g, kOf(g).A_ROLL, 'roll'); },
    tweak(S, g, ch, R, C) {
      if (C.skipTweak && C.skipTweak(g, ch)) return;
      const who = C.tweakers ? C.tweakers(g, ch) : g.order.slice();
      if (!who.length) return;
      if (!who.some(p => canTweak(S, g, ch, p))) { ch.rd.tw = {}; ev(S, 'tweak-skip', { round: ch.round }); return; }
      openStep(S, 'tweak', who, kOf(g).T_TWEAK, takeLead(g));
      return WAIT;
    },
    resolve(S, g, ch, R, C) {
      resolveTweaks(S, g, ch, R, C);
      C.resolve(S, g, ch, R);
      addLead(g, kOf(g).A_SCORE, 'score');
    },
    talk(S, g, ch, R) { openStep(S, 'talk', g.order, kOf(g).T_TALK, takeLead(g)); return WAIT; }
  };

  /* RULES §4: the Tweak window is skipped when nobody could use it: no Spark with something to spend it on, no potion
     (any potion, so that a skipped window never tells the table which potions you hold), no uncast QUICK spell or power */
  function canTweak(S, g, ch, pid) {
    const P = g.P[pid], pp = ch.pp[pid], C = CH[ch.id];
    if (P.sparks > 0 && (ownRefs(g, ch, pid).some(r => r.spark) || (C.canHush && C.canHush(g, ch, pid)) || (C.sparkLight && C.sparkLight(g, ch, pid)))) return true;
    if (P.pots.length) return true;
    if (pp.cast < pp.limit && !pp.noQuick && P.book.some(s => CONTENT.spells[s.id].timing === 'Q')) return true;
    if ((CREATURE_POWERS[g.creature] || []).some(c => c.timing === 'Q' && keeperAt(g, pid, c.stage) && !pp.used[c.power])) return true;
    if (P.house === 'emberwick' && P.crest > 0) return true;
    return false;
  }
  function watchTargets(g, pid, casts) {
    const out = [];
    for (const c of casts) {
      const e = effectOf(g, pid, c); if (!e || e.fx !== 'watch') continue;
      const t = e.n >= 99 ? rivals(g, pid) : (c.targets || []);
      for (const x of t) if (!out.includes(x) && x !== pid) out.push(x);
    }
    return out;
  }
  function castsPublic(g, rc) {
    const out = {};
    for (const pid in rc) out[pid] = rc[pid].map(c => ({ src: c.src, id: c.id, gold: !!c.gold, target: c.target || null, targets: c.targets || null }));
    return out;
  }

  /* ---- validation of attachments at a Choose step (PREPARED, plus QUICK where a challenge casts in its Choose step) */
  function spellUsable(g, pid, ctxLimit, already, e) { return already < ctxLimit; }
  function validateCasts(S, g, pid, casts, ctx) {
    // ctx: {when:'P'|'Q'|'FP'|'FQ', limitLeft, noSpells, noQuick, allowFx(e)->bool, params(e,c)->normalised, usedPowers, finaleUsed}
    if (casts == null) return [];
    if (!Array.isArray(casts)) bad('Casts must be a list.');
    if (casts.length > 8) bad('Too many casts.');
    const out = [], seen = {};
    let spells = 0, extra = 0;
    for (const c0 of casts) {
      if (!c0 || typeof c0 !== 'object') bad('Bad cast.');
      const c = { src: c0.src };
      if (c.src === 'spell' || c.src === 'potion') c.uid = String(c0.uid);
      else if (c.src === 'creature') c.power = String(c0.power);
      else if (c.src !== 'crest') bad('Unknown cast source.');
      const key = c.src + ':' + (c.uid || c.power || 'crest');
      if (seen[key]) bad('You listed the same thing twice.');
      seen[key] = 1;
      const e = effectOf(g, pid, c);
      if (!e) bad(c.src === 'creature' ? 'Only the Keeper can use that power.' : c.src === 'crest' ? 'Your crest power is not available.' : 'You do not have that.');
      const tm = e.timing, w = ctx.when;
      const ok = w === 'P' ? (tm === 'P' || (e.kind === 'potion' && tm === 'CH')) || (ctx.quickToo && tm === 'Q')
        : w === 'Q' ? tm === 'Q'
          : w === 'FP' ? (e.kind === 'potion' && (tm === 'P' || tm === 'CH'))
            : w === 'FQ' ? tm === 'Q' : false;
      if (!ok) bad((CONTENT[e.kind === 'potion' ? 'potions' : 'spells'][e.id] || { name: e.name || 'That' }).name + ' cannot be used now.');
      if (e.kind === 'spell') {
        if (ctx.noSpells) bad('You cannot cast spells now.');
        if (tm === 'Q' && ctx.noQuick) bad('You cannot cast QUICK spells now.');
        spells++;
        if (ctx.finaleUsed && (ctx.finaleUsed[e.uid] || 0) >= ctx.finaleTimes) bad('You have already cast ' + CONTENT.spells[e.id].name + ' in the finale.');
      }
      if (e.kind === 'creature' && ctx.usedPowers && ctx.usedPowers[e.id]) bad('That creature power is used up this challenge.');
      if (ctx.allowFx && !ctx.allowFx(e)) bad((e.kind === 'spell' ? CONTENT.spells[e.id].name : e.kind === 'potion' ? CONTENT.potions[e.id].name : 'That power') + ' has no use here.');
      out.push(Object.assign(c, ctx.params ? ctx.params(e, c0) : {}));
    }
    if (ctx.limitLeft != null && spells > ctx.limitLeft + extra) bad(ctx.limitLeft + extra <= 0 ? 'You have already cast your spell this challenge.' : 'Too many spells: you may cast ' + (ctx.limitLeft + extra) + '.');
    return out;
  }
  function rivalParam(g, pid, v, msg) { if (typeof v !== 'string' || v === pid || !g.P[v]) bad(msg || 'Choose a rival.'); return v; }
  /* params for PREPARED effects at a challenge Choose step */
  function prepParams(S, g, ch, pid, C) {
    return (e, c0) => {
      const r = {};
      if (e.fx === 'watch' && e.n < 99) {
        const t = Array.isArray(c0.targets) ? c0.targets : (c0.target ? [c0.target] : []);
        if (!t.length || t.length > e.n) bad('Choose ' + (e.n > 1 ? 'up to ' + e.n + ' rivals' : 'a rival') + ' to watch.');
        r.targets = Array.from(new Set(t.map(x => rivalParam(g, pid, x))));
      }
      if (e.fx === 'mirrorshade' || e.fx === 'hush') r.target = rivalParam(g, pid, c0.target);
      if (C && C.castParams) Object.assign(r, C.castParams(g, ch, pid, e, c0) || {});
      return r;
    };
  }
  function allowPrepared(g, ch, C) { return e => !(C.allowP && !C.allowP(g, ch, e)); }

  /* ---- PREPARED effects resolve at the Reveal, in Priority order (protections first, then hexes) */
  function spendCast(S, g, pid, e, c, ctx) {
    const P = g.P[pid];
    if (e.kind === 'spell') { const s = P.book.find(x => x.uid === e.uid); if (s && !s.shown) { if (ctx && ctx.held) ctx.held.show.push([pid, s.uid]); else s.shown = true; } if (ctx && ctx.pp) ctx.pp.cast++; }
    else if (e.kind === 'potion') { const i = P.pots.findIndex(x => x.uid === e.uid); if (i >= 0) P.pots.splice(i, 1); }
    else if (e.kind === 'creature') { if (ctx && ctx.pp) ctx.pp.used[e.id] = true; }
    else if (e.kind === 'crest') { P.crest--; if (ctx && ctx.held) ctx.held.crest[pid] = (ctx.held.crest[pid] || 0) + 1; }
  }
  function castEvent(S, g, pid, e, c, extra, vis) {
    const d = Object.assign({ p: pid, kind: e.kind, id: e.id, gold: !!e.gold, fx: e.fx, target: c.target || null, targets: c.targets || null }, extra || {});
    return ev(S, 'cast', d, vis);
  }
  function processPrepared(S, g, ch, R) {
    const rd = ch.rd, order = priority(g), hexes = [];
    rd.revealedCasts = {};
    const resolved = [];
    for (const pid of order) {
      const casts = rd.casts[pid] || [];
      for (const c of casts) {
        const e = effectOf(g, pid, c); if (!e) continue;
        spendCast(S, g, pid, e, c, { pp: ch.pp[pid] });
        (rd.revealedCasts[pid] = rd.revealedCasts[pid] || []).push({ src: c.src, id: e.id, gold: e.gold, target: c.target, targets: c.targets });
        resolved.push({ pid, e, c });
      }
    }
    for (const { pid, e, c } of resolved) {  // protections and self effects first
      const pp = ch.pp[pid];
      switch (e.fx) {
        case 'glimmer': pp.glim = e.rebound ? 2 : 1; break;
        case 'shroud': rd.shroud[pid] = true; if (e.sparks) addSparks(g, pid, e.sparks); break;
        case 'lowlight': pp.lowlight = { glow: e.glow, sparks: e.sparks }; break;
        case 'starlure': pp.starlure = { glow: e.glow, sparks: e.sparks }; break;
        case 'glow': addGlow(g, pid, e.n, 'potions'); break;
        case 'mirrorshade': pp.mirror = c.target; break;
        case 'hush': hexes.push({ pid, e, c }); break;
      }
      castEvent(S, g, pid, e, c, { when: 'reveal' });
    }
    for (const { pid, e, c } of hexes) applyHexP(S, g, ch, pid, c.target, e);
    rd.peff = resolved;
  }
  /* the Wager's private QUICK effects become public at the Reveal */
  function releaseHeld(S, g, ch) {
    const h = ch.rd.held; if (!h) return;
    for (const [pid, uid0] of h.show) { const s = g.P[pid].book.find(x => x.uid === uid0); if (s) s.shown = true; }
    for (const [, d] of h.casts) ev(S, 'cast', d);
    ch.rd.held = null;
  }
  function guarded(g, ch, target) { return !!((ch.pp[target] && ch.pp[target].glim) || (ch.rd && ch.rd.shroud[target])); }
  /* RULES §4 hex cap: a protected target makes the hex fail (cap unused; gold Glimmerward rebounds it); otherwise the
     first hex on a player per challenge (per toll in the finale) lands, later ones fizzle and refund the caster 1 Spark */
  function landHex(S, g, cap, caster, target, label, protFn) {
    const prot = protFn ? protFn(target) : 0;
    if (prot) {
      if (prot === 1 || prot === 2) addSparks(g, target, 1);
      ev(S, 'hex-fail', { p: caster, target, label, rebound: prot === 2 });
      if (prot !== 2) return null;
      const back = protFn(caster);                       // a rebound is a hex on its caster: their own protection stops it, and so does the cap
      if (back) { if (back !== 3) addSparks(g, caster, 1); ev(S, 'hex-fail', { p: target, target: caster, label, rebound: false }); return null; }
      if (cap[caster]) return null;
      cap[caster] = true; return caster;
    }
    if (cap[target]) { addSparks(g, caster, kOf(g).HEX_REFUND); ev(S, 'hex-fizzle', { p: caster, target, label }); return null; }
    cap[target] = true; return target;
  }
  const protOf = (g, ch, t) => (ch.pp[t] && ch.pp[t].glim) || (ch.rd && ch.rd.shroud[t] ? 3 : 0);
  function applyHexP(S, g, ch, caster, target, e) {
    const victim = landHex(S, g, ch.hexed, caster, target, e.id, q => protOf(g, ch, q));
    if (!victim) return;
    ch.pp[victim].noQuick = true;
    shush(S, g, victim, 2 * (g.ci + 1), caster);
    g.P[caster].st.hexes++;
    ev(S, 'hex', { p: caster, target: victim, n: 0, id: e.id });
  }

  /* ---- dice references (own dice the Tweak window can touch) */
  function refGet(g, ch, pid, ref) {
    const t = ref[0], rd = ch.rd;
    if (t === 'd') { const r = rd.rolls[pid]; return r ? r.dice[+ref.slice(1)] : undefined; }
    if (t === 'o') { const ro = rd.ro[ref.slice(2)]; return ro && ro.dice[pid]; }
    if (t === 'u') { const u = ch.data.runes && ch.data.runes[pid]; return u ? u[+ref.slice(1)] : undefined; }
    if (t === 's') return rd.shared[ref.slice(2)];
    return undefined;
  }
  function refSet(g, ch, pid, ref, v) {
    const t = ref[0], rd = ch.rd;
    if (t === 'd') rd.rolls[pid].dice[+ref.slice(1)] = v;
    else if (t === 'o') rd.ro[ref.slice(2)].dice[pid] = v;
    else if (t === 'u') ch.data.runes[pid][+ref.slice(1)] = v;
    else if (t === 's') rd.shared[ref.slice(2)] = v;
  }
  function ownRefs(g, ch, pid) {  // [{ref, v, sides, spark:bool}]
    const C = CH[ch.id];
    if (C.refs) return C.refs(g, ch, pid);
    const r = ch.rd.rolls[pid];
    return r ? r.dice.map((v, i) => ({ ref: 'd' + i, v, sides: r.sides, spark: true })) : [];
  }
  function sidesOf(g, ch, pid, ref) { const x = ownRefs(g, ch, pid).find(o => o.ref === ref); return x ? x.sides : 6; }

  /* ---- Tweak payload validation */
  function validateTweak(S, g, ch, pid, p) {
    const C = CH[ch.id], P = g.P[pid], pp = ch.pp[pid];
    const refs = ownRefs(g, ch, pid), refSet_ = {};
    for (const r of refs) refSet_[r.ref] = r;
    const rerolls = Array.isArray(p.rerolls) ? Array.from(new Set(p.rerolls.map(String))) : [];
    for (const r of rerolls) if (!refSet_[r] || !refSet_[r].spark) bad('You can only reroll your own dice with Sparks.');
    let cost = rerolls.length;
    const out = { rerolls, casts: [] };
    if (p.hush) { if (!(C.canHush && C.canHush(g, ch, pid))) bad('You cannot Hush now.'); out.hush = true; cost += kOf(g).PANTRY_HUSH_COST; }
    if (p.sparks) { if (!(C.sparkLight && C.sparkLight(g, ch, pid))) bad('Sparks cannot be spent that way now.'); const n = Math.floor(Number(p.sparks)); if (!(n >= 0)) bad('Bad Spark count.'); out.sparks = n; cost += n; }
    if (cost > P.sparks) bad('Not enough Sparks.');
    out.casts = validateCasts(S, g, pid, p.casts, {
      when: 'Q', limitLeft: pp.limit - pp.cast, noQuick: pp.noQuick, usedPowers: pp.used,
      allowFx: e => qAllowed(g, ch, pid, e, refs),
      params: (e, c0) => quickParams(g, ch, pid, e, c0, refs)
    });
    return out;
  }
  function qAllowed(g, ch, pid, e, refs) {
    const C = CH[ch.id];
    if (C.allowQ) { const r = C.allowQ(g, ch, pid, e, refs); if (r != null) return r; }
    const own = refs.length > 0;
    switch (e.fx) {
      case 'reroll': case 'set': case 'steadfast': return own;
      case 'kindle': return refs.some(r => r.sides === 6);
      case 'starfall': return !!ch.rd.rolls[pid];
      case 'bonus': case 'hex': case 'hexAll': return true;
      default: return false;
    }
  }
  function quickParams(g, ch, pid, e, c0, refs) {
    const C = CH[ch.id], r = {}, byRef = {};
    for (const x of refs) byRef[x.ref] = x;
    const sharedOk = C.sharedRefs ? C.sharedRefs(g, ch, pid) : [];
    switch (e.fx) {
      case 'reroll': {
        const list = Array.isArray(c0.refs) ? Array.from(new Set(c0.refs.map(String))) : [];
        const max = C.rerollMax ? C.rerollMax(g, ch, e) : e.n;
        if (!list.length || list.length > max) bad('Choose up to ' + max + ' dice to reroll.');
        for (const x of list) if (!byRef[x] && !(C.rerollShared && sharedOk.includes(x))) bad('You can only reroll your own dice.');
        r.refs = list; break;
      }
      case 'set': case 'kindle': {
        const list = e.fx === 'kindle' ? [{ ref: c0.ref || (c0.sets && c0.sets[0] && c0.sets[0].ref), face: 6 }] : (Array.isArray(c0.sets) ? c0.sets : []);
        const max = e.fx === 'kindle' ? 1 : e.n;
        if (!list.length || list.length > max) bad('Choose up to ' + max + ' dice to set.');
        const seen = {};
        r.sets = list.map(s => {
          const ref = String(s && s.ref), face = Math.floor(Number(s && s.face));
          const own = byRef[ref], sh = sharedOk.includes(ref) && (!C.setShared || C.setShared(ref));
          if ((!own && !sh) || seen[ref]) bad('You can only set your own dice.');
          if (e.fx === 'kindle' && own && own.sides !== 6) bad('Kindle sets a Wand die.');
          const sides = own ? own.sides : 6;
          if (!(face >= 1 && face <= sides)) bad('Choose a face from 1 to ' + sides + '.');
          seen[ref] = 1; return { ref, face };
        });
        break;
      }
      case 'hex': r.target = rivalParam(g, pid, c0.target); if (C.hexParams) Object.assign(r, C.hexParams(g, ch, pid, e, c0, r.target)); break;
      case 'bonus': if (C.bonusParams) Object.assign(r, C.bonusParams(g, ch, pid, e, c0)); break;
      case 'hexAll': case 'starfall': case 'steadfast': break;
    }
    return r;
  }

  /* ---- the Score-step order: rerolls, sets, swaps, Surges, bonuses, hexes (Priority order), then the challenge */
  function rerollRef(g, ch, pid, ref, R) {
    const v = refGet(g, ch, pid, ref); if (v == null) return;
    const sides = ref[0] === 'd' && ch.rd.rolls[pid] ? ch.rd.rolls[pid].sides : 6;
    refSet(g, ch, pid, ref, R.d(sides));
  }
  function resolveTweaks(S, g, ch, R, C) {
    const rd = ch.rd, order = priority(g), effs = [];
    const held = PRIVATE_DICE[ch.id] && !rd.revealed ? (rd.held = rd.held || { show: [], crest: {}, casts: [] }) : null;
    for (const pid of order) {
      const t = rd.tw[pid]; if (!t) continue;
      const k = kOf(g);
      const cost = t.rerolls.length + (t.hush ? k.PANTRY_HUSH_COST : 0) + (t.sparks || 0);
      if (cost) { addSparks(g, pid, -cost); ch.pp[pid].spent += cost; }
      if (t.rerolls.length) ev(S, 'spark-reroll', Object.assign({ p: pid, n: t.rerolls.length }, held ? {} : { refs: t.rerolls.slice() }));
      for (const c of t.casts) {
        const e = effectOf(g, pid, c); if (!e) continue;
        const own = held && !e.hex;   // private dice: your own QUICK effects stay secret until the Reveal
        spendCast(S, g, pid, e, c, { pp: ch.pp[pid], held: own ? held : null });
        effs.push({ pid, e, c });
        castEvent(S, g, pid, e, c, { when: 'tweak' }, own ? [pid] : null);
        if (own) held.casts.push([pid, { p: pid, kind: e.kind, id: e.id, gold: !!e.gold, fx: e.fx, target: null, targets: null, when: 'tweak', late: true }]);
      }
    }
    // 1. rerolls: Sparks first, then spells, potions and creature powers (a die at most once per source)
    for (const pid of order) { const t = rd.tw[pid]; if (t) for (const ref of t.rerolls) if (ref[0] !== 's') rerollRef(g, ch, pid, ref, R); }
    if (C.sparkPhase) C.sparkPhase(S, g, ch, R);
    for (const x of effs) if (x.e.fx === 'reroll') {
      if (C.rerollShared && x.c.refs.some(r => r[0] === 's')) C.rerollShared(S, g, ch, x.pid, x.c.refs.filter(r => r[0] === 's'), R);
      for (const ref of x.c.refs) if (ref[0] !== 's') rerollRef(g, ch, x.pid, ref, R);
    }
    // 2. set faces (Moonlatch, Kindle)
    for (const x of effs) if (x.e.fx === 'set' || x.e.fx === 'kindle') for (const s of x.c.sets) refSet(g, ch, x.pid, s.ref, s.face);
    // 3. Starfall, Steadfast, Tanglevine-gold surge block, then Surges
    for (const x of effs) if (x.e.fx === 'starfall') { if (C.starfall) C.starfall(S, g, ch, x.pid, x.e.n, R); else { const r = rd.rolls[x.pid]; if (r) for (let i = 0; i < x.e.n; i++) r.extra.push(R.d(r.sides)); } }
    for (const x of effs) if (x.e.fx === 'steadfast') { if (C.steadfast) C.steadfast(S, g, ch, x.pid, x.e); else { const r = rd.rolls[x.pid]; if (r) r.sf = { faces: x.e.faces, to: x.e.to }; } }
    const landed = [];   // hexes are decided now (Priority order, protections, hex cap) and applied at step 5
    for (const x of effs) {
      if (x.e.fx !== 'hex' && x.e.fx !== 'hexAll') continue;
      const targets = x.e.fx === 'hexAll' ? rivals(g, x.pid).filter(t => !C.hexable || C.hexable(g, ch, t)) : [x.c.target];
      for (const t of targets) { const v = landHex(S, g, ch.hexed, x.pid, t, x.e.id, q => protOf(g, ch, q)); if (v) landed.push({ x, victim: v }); }
    }
    for (const l of landed) if (l.x.e.noSurge && rd.rolls[l.victim]) rd.rolls[l.victim].blockSurge = true;
    if (C.surges) C.surges(S, g, ch, R);
    else for (const pid of order) { const r = rd.rolls[pid]; if (r) { surgeRoll(g, pid, r, R); afterRoll(S, g, pid, r, R, ch.id); } }
    // 4. bonuses to your own totals
    for (const x of effs) if (x.e.fx === 'bonus') bonusTo(S, g, ch, x.pid, x.e.n, x.c, C);
    // 5. hexes in Priority order of the casters
    for (const { x, victim } of landed) {
      const n = x.e.n + hexPlus(g, x.pid);
      hexTo(S, g, ch, x.pid, victim, n, x.c, C);
      g.P[x.pid].st.hexes++;
      ev(S, 'hex', { p: x.pid, target: victim, n, id: x.e.id });
    }
    if (C.afterTweaks) C.afterTweaks(S, g, ch, R, effs);
  }
  function bonusTo(S, g, ch, pid, n, c, C) {
    if (C.bonus) return C.bonus(S, g, ch, pid, n, c);
    const r = ch.rd.rolls[pid];
    if (r) r.bonus += n; else ch.pp[pid].adj += n;
  }
  function hexTo(S, g, ch, caster, t, n, c, C) {
    if (C.hex) return C.hex(S, g, ch, caster, t, n, c);
    const r = ch.rd.rolls[t];
    if (r) r.hex += n; else ch.pp[t].adj -= n;
  }
  const rollTotal = r => Math.max(0, rollSum(r) + r.bonus - r.hex);

  /* ---- Standard Awards */
  function cmpTb(a, b) { a = a || []; b = b || []; for (let i = 0; i < Math.max(a.length, b.length); i++) { const x = a[i] || 0, y = b[i] || 0; if (x !== y) return x - y; } return 0; }
  function placeAll(g, score, tb) {
    const k = kOf(g), aw = k.AWARDS[g.N] || k.AWARDS[4];
    const ids = g.order.slice().sort((a, b) => (score[b] - score[a]) || cmpTb(tb[b], tb[a]));
    const out = {}; let i = 0;
    while (i < ids.length) {
      let j = i + 1;
      while (j < ids.length && score[ids[j]] === score[ids[i]] && cmpTb(tb[ids[j]], tb[ids[i]]) === 0) j++;
      let s = 0; for (let q = i; q < j; q++) s += aw[q] || 0;
      const award = Math.floor(s / (j - i) + 0.5);   // RULES v2: nearest, halves up
      for (let q = i; q < j; q++) out[ids[q]] = { pos: i + 1, end: j, award, score: score[ids[q]] };
      i = j;
    }
    return out;
  }
  function finishChallenge(S, R) {
    const g = S.g, ch = g.ch, k = kOf(g), C = CH[ch.id], N = g.N;
    if (ch.rd && ch.rd.n && !ch.history.includes(ch.rd)) ch.history.push(ch.rd);
    const res = C.final(S, g, ch, R);
    const score = {}, tb = res.tb || {};
    for (const pid of g.order) score[pid] = Math.max(0, (res.score[pid] || 0) + (C.ownAdj ? 0 : ch.pp[pid].adj));
    const pl = placeAll(g, score, tb), half = Math.ceil(N / 2), rows = [];
    const allTie = g.order.every(p => pl[p].pos === 1 && pl[p].end === N);
    const bounty = g.modifier === 'rivalry' ? k.RIVAL_BOUNTY : k.BOUNTY, defiance = g.modifier === 'rivalry' ? k.RIVAL_DEFIANCE : k.DEFIANCE_SPARKS;
    for (const pid of g.order) {
      const P = g.P[pid], me = pl[pid], pp = ch.pp[pid], row = { p: pid, score: score[pid], pos: me.pos, end: me.end, award: me.award, glow: 0 };
      let award = me.award;
      if (C.glowOf) { award = C.glowOf(g, ch, pid, score[pid]); row.award = award; }
      else if (pp.mirror && pl[pp.mirror] && pl[pp.mirror].pos < me.pos) { award = pl[pp.mirror].award; row.mirror = pp.mirror; }
      row.glow += addGlow(g, pid, award, C.glowOf ? 'market' : 'awards');
      const top = me.pos <= half;
      if (!top && !allTie) { row.spark = addSparks(g, pid, k.CONSOLE_SPARK); }
      if (me.end === N && !allTie) { row.ings = k.CONSOLE_INGS; task(g, pid, { t: 'ings', n: k.CONSOLE_INGS, src: 'consolation' }); }
      if (me.pos === 1 && pp.spent >= ambK(g).gambler) P.st.gambler++;
      if (ch.brightest.some(b => pl[b].pos > me.pos)) { row.bounty = addGlow(g, pid, bounty, 'bounty'); P.st.bounties++; }
      if (ch.brightest.includes(pid) && me.pos === 1) row.defiance = addSparks(g, pid, defiance);
      if (pp.lowlight && !top && !C.glowOf) { row.lowlight = addGlow(g, pid, pp.lowlight.glow, 'spells'); if (pp.lowlight.sparks) addSparks(g, pid, pp.lowlight.sparks); }
      if (pp.starlure && !C.glowOf) { if (me.pos === 1) row.starlure = addGlow(g, pid, pp.starlure.glow, 'spells'); else addSparks(g, pid, pp.starlure.sparks); }
      if (me.pos === 1) { P.st.firsts++; P.st.firstAt.push(ch.idx); }
      if (top) P.st.tops++;
      if (me.end === N) P.st.lastAt.push(ch.idx);
      P.st.places.push(me.pos);
      P.st.ch.push({ id: ch.id, pos: me.pos, score: score[pid], glow: row.glow + (row.bounty || 0) + (row.lowlight || 0) + (row.starlure || 0) });
      rows.push(row);
    }
    for (const pid of g.order) { ch.pp[pid].overcap = false; clampSparks(g, pid); }
    const sorted = g.order.slice().sort((a, b) => pl[a].pos - pl[b].pos);
    ev(S, 'awards', { id: ch.id, n: ch.idx + 1, rows, extra: res.extra || null, margin: sorted.length > 1 ? score[sorted[0]] - score[sorted[1]] : 0 });
    (g.results = g.results || []).push({ id: ch.id, score, pos: Object.fromEntries(g.order.map(p => [p, pl[p].pos])) });
    g.ch = null; g.t = 2 * ch.idx + 1;
    const snapAt = Math.ceil(g.nch / 2) - 1;
    if (ch.idx === 0) g.snaps.c1 = standings(g);
    if (ch.idx === snapAt) g.snaps.half = standings(g);
    addLead(g, k.A_SCORE, 'awards');
    if (g.villain === 'choir') {
      const lastPos = Math.max(...g.order.map(p => pl[p].pos));
      const lasts = priority(g).filter(p => pl[p].pos === lastPos);
      const chooser = lasts[0];
      const opts = rivals(g, chooser).filter(p => !gloamed(g, p));
      if (chooser && opts.length) { openStep(S, 'shush', [chooser], k.T_SHUSH, takeLead(g), { options: opts }); return; }
    }
    afterChallenge(S, R);
  }
  function standings(g) { return g.order.map(p => ({ p, glow: g.P[p].glow })).sort((a, b) => b.glow - a.glow); }
  function afterChallenge(S, R) {
    const g = S.g, k = kOf(g);
    changeDusk(S, g, k.DUSK_PER_CHALLENGE, null, 'nightfall');
    beginCorridor(S, R);
  }

  /* ------------------------------------------------------------------ the 11 challenges (RULES v2.0 §6) */
  const STD = ['choose', 'peek', 'reveal', 'react', 'roll', 'tweak', 'resolve'];
  STAGE.apply = (S, g, ch, R, C) => { resolveTweaks(S, g, ch, R, C); };
  STAGE.score = (S, g, ch, R, C) => { C.resolve(S, g, ch, R); addLead(g, kOf(g).A_SCORE, 'score'); };
  STAGE.show = (S, g, ch, R) => { openStep(S, 'show', g.order, kOf(g).T_SHOW, takeLead(g)); return WAIT; };
  const zeroMap = g => { const o = {}; for (const p of g.order) o[p] = 0; return o; };
  const rollsPublic = rd => { const o = {}; for (const p in rd.rolls) { const r = rd.rolls[p]; o[p] = { dice: r.dice.slice(), extra: r.extra.slice(), chains: r.chains.map(c => c.slice()), bonus: r.bonus, hex: r.hex, sf: r.sf ? 1 : 0 }; } return o; };
  const intIn = (v, a, b, msg) => { const n = Math.floor(Number(v)); if (!(n >= a && n <= b) || String(v).trim() === '') bad(msg); return n; };
  const roundHalfUp = x => Math.floor(x + 0.5);

  /* 6.1 Duel of Lanterns: public dice, secret target and Strike/Guard split */
  function duelVals(ch, p) { const r = ch.rd.rolls[p], m = ch.rd.mod[p] || [0, 0]; return r.dice.map((f, i) => Math.max(0, faceVal(r, f) + m[i])); }
  CH.duel = {
    timer: 'DUEL_T', undertow: 'target',
    init(S, g, ch) { ch.data = { score: zeroMap(g), hits: zeroMap(g), parries: zeroMap(g) }; },
    roundInit: (S, g, ch) => ch.round <= kOf(g).DUEL_VOLLEYS,
    stages: () => ['roll', 'tweak', 'apply', 'choose', 'peek', 'reveal', 'react', 'score'],
    choosers: g => g.order.slice(),
    roll(S, g, ch, R) {
      ch.rd.mod = {};
      for (const p of g.order) { ch.rd.rolls[p] = newRoll(R, 2, 6, { noSurge: true }); ch.rd.mod[p] = [0, 0]; }
      ev(S, 'roll', { id: 'duel', round: ch.round, rolls: rollsPublic(ch.rd) });
    },
    allowQ(g, ch, pid, e) { if (e.fx === 'starfall') return false; return null; },
    bonusParams(g, ch, pid, e, c0) { return { ref: c0.ref === 'd1' ? 'd1' : 'd0' }; },
    hexParams(g, ch, pid, e, c0) { return { ref: c0.ref === 'd1' ? 'd1' : 'd0' }; },
    bonus(S, g, ch, pid, n, c) { const i = c && c.ref === 'd1' ? 1 : 0; ch.rd.mod[pid][i] += n; },
    hex(S, g, ch, caster, t, n, c) { const i = c && c.ref === 'd1' ? 1 : 0; const v = duelVals(ch, t)[i]; ch.rd.mod[t][i] -= Math.min(n, v); },
    afterTweaks(S, g, ch) { ev(S, 'duel-dice', { round: ch.round, vals: Object.fromEntries(g.order.map(p => [p, duelVals(ch, p)])) }); },
    validate(g, ch, pid, c) {
      const target = g.N === 2 ? rivals(g, pid)[0] : rivalParam(g, pid, c.target, 'Choose a rival to aim at.');
      return { target, strike: c.strike === 1 || c.strike === '1' ? 1 : 0 };
    },
    dflt(g, ch, pid) {
      const v = duelVals(ch, pid), N = g.N, i0 = g.order.indexOf(pid);
      let best = null, bv = 1e9;
      for (let s = 1; s < N; s++) { const q = g.order[(i0 + s) % N]; const hi = Math.max(...duelVals(ch, q)); if (hi < bv) { bv = hi; best = q; } }
      return { target: best, strike: v[1] > v[0] ? 1 : 0 };
    },
    peekInfo: (g, ch, x) => ({ choice: ch.rd.ch[x] }),
    resolve(S, g, ch) {
      const rd = ch.rd, d = ch.data, k = kOf(g), out = [];
      for (const a of g.order) {
        const A = rd.ch[a], b = A.target, B = rd.ch[b];
        if (rd.shroud[b]) { out.push({ a, b, res: 'miss' }); continue; }
        const strike = duelVals(ch, a)[A.strike], guard = duelVals(ch, b)[1 - B.strike];
        if (strike > guard) { d.score[a] += k.DUEL_HIT; d.hits[a]++; out.push({ a, b, res: 'hit', strike, guard }); }
        else { d.score[b] += k.DUEL_PARRY; d.parries[b]++; out.push({ a, b, res: 'parry', strike, guard }); }
      }
      ev(S, 'duel', { round: ch.round, attacks: out, choices: Object.fromEntries(g.order.map(p => [p, rd.ch[p]])), vals: Object.fromEntries(g.order.map(p => [p, duelVals(ch, p)])), score: Object.assign({}, d.score) });
    },
    final(S, g, ch) { const tb = {}; for (const p of g.order) tb[p] = [ch.data.hits[p]]; return { score: ch.data.score, tb, extra: { hits: ch.data.hits, parries: ch.data.parries } }; }
  };

  /* 6.2 Spire Race */
  CH.spire = {
    timer: 'SPIRE_T',
    init(S, g, ch) { ch.data = { dist: zeroMap(g), laps: {} }; for (const p of g.order) ch.data.laps[p] = []; },
    roundInit: (S, g, ch) => ch.round <= kOf(g).SPIRE_LAPS,
    stages: () => STD,
    choosers: g => g.order.slice(),
    validate(g, ch, pid, c) { const move = String(c.move); if (!['glide', 'dive', 'slip'].includes(move)) bad('Choose Glide, Dive or Slipstream.'); return { move }; },
    dflt: () => ({ move: 'glide' }),
    roll(S, g, ch, R) {
      const k = kOf(g), rd = ch.rd;
      for (const p of g.order) { const m = rd.ch[p].move; rd.rolls[p] = newRoll(R, m === 'glide' ? k.SPIRE_GLIDE : m === 'dive' ? k.SPIRE_DIVE : k.SPIRE_SLIP, 6); }
      ev(S, 'roll', { id: 'spire', round: ch.round, moves: Object.fromEntries(g.order.map(p => [p, rd.ch[p].move])), rolls: rollsPublic(rd) });
    },
    resolve(S, g, ch, R) {
      const k = kOf(g), rd = ch.rd, mv = {};
      let best = null;
      for (const p of g.order) {
        const m = rd.ch[p].move; if (m === 'slip') continue;
        const r = rd.rolls[p];
        const map = m === 'dive' ? (f => r.sf && r.sf.faces.includes(f) ? r.sf.to : f === 1 ? k.SPIRE_DIVE_ONE : f) : null;
        mv[p] = Math.max(0, rollSum(r, map) + (m === 'glide' ? k.SPIRE_GLIDE_BONUS : 0) + r.bonus - r.hex);
        if (best == null || mv[p] > best) best = mv[p];
      }
      for (const p of g.order) {
        if (rd.ch[p].move !== 'slip') continue;
        const r = rd.rolls[p];
        mv[p] = Math.max(0, rollSum(r) + r.bonus - r.hex + (best == null ? 0 : Math.floor(best / 2)));
      }
      for (const p of g.order) { ch.data.dist[p] += mv[p]; ch.data.laps[p].push(mv[p]); }
      ev(S, 'spire', { round: ch.round, moves: mv, choice: Object.fromEntries(g.order.map(p => [p, rd.ch[p].move])), dist: Object.assign({}, ch.data.dist), rolls: rollsPublic(rd) });
    },
    final(S, g, ch) {
      const d = ch.data, k = kOf(g); let best = -1, who = [];
      for (const p of g.order) for (const m of d.laps[p]) { if (m > best) { best = m; who = [p]; } else if (m === best && !who.includes(p)) who.push(p); }
      let fastest = null;
      if (who.length === 1) { fastest = who[0]; addSparks(g, fastest, k.SPIRE_FASTEST_SPARK); ev(S, 'fastest-lap', { p: fastest, move: best }); }
      const tb = {}; for (const p of g.order) tb[p] = [d.laps[p][d.laps[p].length - 1] || 0];
      return { score: d.dist, tb, extra: { fastest } };
    }
  };

  /* 6.3 Pantry Raid: a personal Shelf die for each player inside, a shared Snore die */
  CH.pantry = {
    timer: 'PANTRY_T',
    init(S, g, ch) { ch.data = { snore: 0, bag: zeroMap(g), bank: zeroMap(g), inside: {}, slip: {}, woke: false, caught: {}, done: false }; for (const p of g.order) ch.data.inside[p] = true; },
    roundInit(S, g, ch) { const d = ch.data; return !d.done && ch.round <= kOf(g).PANTRY_MAX_ROUNDS && g.order.some(p => d.inside[p]); },
    stages: (g, ch) => ch.round === 1 ? ['roll', 'tweak', 'resolve'] : STD,
    choosers: (g, ch) => g.order.filter(p => ch.data.inside[p]),
    validate(g, ch, pid, c) { const act = String(c.act); if (!['stay', 'slip'].includes(act)) bad('Stay or Slip out?'); return { act }; },
    dflt: (g, ch) => ({ act: ch.data.snore <= kOf(g).PANTRY_STAY_DEFAULT_MAX ? 'stay' : 'slip' }),
    roll(S, g, ch, R) {
      const d = ch.data, rd = ch.rd;
      if (ch.round > 1) {
        const sl = g.order.filter(p => d.inside[p] && rd.ch[p] && rd.ch[p].act === 'slip');
        if (sl.length) {
          const got = {};
          for (const p of sl) { d.bank[p] += d.bag[p]; got[p] = d.bag[p]; d.bag[p] = 0; d.inside[p] = false; d.slip[p] = ch.round; addIngs(g, p, randIngs(R, 1)); }
          ev(S, 'pantry-slip', { round: ch.round, who: sl, banked: got });
        }
      }
      if (!g.order.some(p => d.inside[p])) { d.done = true; ch.si = 99; return false; }
      rd.shared = { snore: R.d(6) };
      for (const p of g.order) if (d.inside[p]) rd.rolls[p] = newRoll(R, 1, 6);
      ev(S, 'pantry-roll', { round: ch.round, snoreDie: rd.shared.snore, snore: d.snore, shelf: Object.fromEntries(Object.keys(rd.rolls).map(p => [p, rd.rolls[p].dice[0]])), inside: g.order.filter(p => d.inside[p]) });
    },
    sharedRefs: (g, ch) => ch.rd.shared && ch.rd.shared.snore != null ? ['s:snore'] : [],
    setShared: ref => ref === 's:snore',
    canHush: (g, ch, pid) => !!ch.data.inside[pid] && ch.rd.shared && ch.rd.shared.snore != null,
    allowQ(g, ch, pid, e, refs) { if (e.fx === 'set') return refs.length > 0 || !!(ch.rd.shared && ch.rd.shared.snore != null); return null; },
    sparkPhase(S, g, ch, R) {
      const hushers = g.order.filter(p => ch.rd.tw[p] && ch.rd.tw[p].hush);
      if (hushers.length) { const was = ch.rd.shared.snore; ch.rd.shared.snore = R.d(6); ev(S, 'hush', { who: hushers, was, now: ch.rd.shared.snore }); }
    },
    resolve(S, g, ch, R) {
      const d = ch.data, k = kOf(g), rd = ch.rd, inside = g.order.filter(p => d.inside[p]);
      d.snore += rd.shared.snore;
      if (d.snore >= k.SNORE_WAKE) {
        d.woke = true; d.done = true;
        const lost = {};
        for (const p of inside) { lost[p] = d.bag[p]; d.bag[p] = 0; d.caught[p] = true; d.inside[p] = false; }
        ev(S, 'golem-wakes', { round: ch.round, snore: d.snore, caught: inside, lost });
        return;
      }
      const gain = {};
      for (const p of inside) { gain[p] = rollTotal(rd.rolls[p]); d.bag[p] += gain[p]; }
      if (ch.round >= k.PANTRY_MAX_ROUNDS) { for (const p of inside) { d.bank[p] += d.bag[p]; d.bag[p] = 0; d.inside[p] = false; d.slip[p] = ch.round + 1; } d.done = true; }
      ev(S, 'pantry', { round: ch.round, snore: d.snore, gain, rolls: rollsPublic(rd), bags: Object.assign({}, d.bag), bank: Object.assign({}, d.bank), done: d.done });
    },
    final(S, g, ch) { const d = ch.data, tb = {}; for (const p of g.order) tb[p] = [d.caught[p] ? 0 : (d.slip[p] || 0)]; return { score: d.bank, tb, extra: { woke: d.woke, caught: Object.keys(d.caught) } }; }
  };

  /* 6.4 Gargoyle's Wager: show one die, then talk, then guess */
  CH.wager = {
    timer: 'WAGER_T',
    init(S, g, ch) { ch.data = { score: zeroMap(g), shown: {} }; },
    roundInit: (S, g, ch) => ch.round === 1,
    stages: () => ['roll', 'tweak', 'apply', 'show', 'talk', 'choose', 'peek', 'reveal', 'react', 'score'],
    choosers: g => g.order.slice(),
    roll(S, g, ch, R) { const k = kOf(g); for (const p of g.order) ch.rd.rolls[p] = newRoll(R, k.WAGER_DICE, 6, { noSurge: true }); for (const p of g.order) ev(S, 'wager-dice', { p, dice: ch.rd.rolls[p].dice.slice() }, [p]); },
    validate(g, ch, pid, c) { return { guess: intIn(c.guess, 0, 3 * g.N, 'Guess a number from 0 to ' + 3 * g.N + '.') }; },
    star: (r, f) => faceVal(r, f) >= 5,
    stars: r => r.dice.concat(r.extra).filter(f => faceVal(r, f) >= 5).length,
    shownStars(g, ch, pid) { let n = 0; for (const p of g.order) { if (p === pid) continue; const i = ch.data.shown[p]; if (i != null && CH.wager.star(ch.rd.rolls[p], ch.rd.rolls[p].dice[i])) n++; } return n; },
    dflt(g, ch, pid) { return { guess: clampN(CH.wager.stars(ch.rd.rolls[pid]) + CH.wager.shownStars(g, ch, pid) + roundHalfUp((g.N - 1) * 2 / 3), 0, 3 * g.N) }; },
    starfall(S, g, ch, pid, n, R) { let t = 0; for (let i = 0; i < n; i++) t += R.d(6); ch.pp[pid].adj += t; },
    bonus(S, g, ch, pid, n) { ch.pp[pid].adj += n; },
    hex(S, g, ch, c, t, n) { ch.pp[t].adj -= n; },
    surges() {},   // no Surges; fizzles are counted once the dice are public
    peekInfo: (g, ch, x) => ({ dice: ch.rd.rolls[x].dice.slice(), sf: ch.rd.rolls[x].sf }),
    resolve(S, g, ch, R) {
      const k = kOf(g), rd = ch.rd; let actual = 0;
      for (const p of g.order) afterRoll(S, g, p, rd.rolls[p], R, 'wager');
      for (const p of g.order) actual += CH.wager.stars(rd.rolls[p]);
      const sc = {};
      for (const p of g.order) { const off = Math.abs(rd.ch[p].guess - actual); sc[p] = off < k.WAGER_SCORES.length ? k.WAGER_SCORES[off] : 0; ch.data.score[p] = sc[p]; }
      ch.data.actual = actual;
      ev(S, 'wager', { actual, guesses: Object.fromEntries(g.order.map(p => [p, rd.ch[p].guess])), dice: Object.fromEntries(g.order.map(p => [p, rd.rolls[p].dice.slice()])), shown: Object.assign({}, ch.data.shown), stars: Object.fromEntries(g.order.map(p => [p, CH.wager.stars(rd.rolls[p])])), score: sc });
    },
    final: (S, g, ch) => ({ score: ch.data.score, tb: {}, extra: { actual: ch.data.actual } })
  };

  /* 6.5 Midnight Market: Glow = ⌈kept ÷ 2⌉ + Lots (no Standard Awards); ranked by kept for consolation and Bounty */
  function lotCount(g) { const k = kOf(g); return Math.max(k.MARKET_LOTS_MIN, Math.min(g.N - 1, k.MARKET_LOTS_MAX)); }
  CH.market = {
    timer: 'MARKET_T', ownAdj: true,
    glowOf: (g, ch, pid, kept) => Math.ceil(kept / kOf(g).MARKET_GLOW_DIV),
    init(S, g, ch, R) { ch.data = { lots: R.shuffle(Object.keys(CONTENT.lots)).slice(0, lotCount(g)), paid: zeroMap(g), won: {}, sf: {} }; ev(S, 'market-lots', { lots: ch.data.lots.slice() }); },
    roundInit: (S, g, ch) => ch.round === 1,
    stages: () => ['choose', 'peek', 'reveal', 'react', 'roll', 'tweak', 'resolve', 'loot'],
    choosers: g => g.order.slice(),
    validate(g, ch, pid, c) {
      const L = ch.data.lots.length, k = kOf(g);
      const b = Array.isArray(c.bids) ? c.bids : [];
      if (b.length > L) bad('Too many bids.');
      const bids = []; let t = 0;
      for (let i = 0; i < L; i++) { const v = b[i] == null ? 0 : intIn(b[i], 0, k.MARKET_BUDGET, 'Bids are whole Moonbeams.'); bids.push(v); t += v; }
      if (t > k.MARKET_BUDGET) bad('You only have ' + k.MARKET_BUDGET + ' Moonbeams.');
      return { bids };
    },
    dflt: (g, ch) => ({ bids: ch.data.lots.map(() => 0) }),
    allowP: (g, ch, e) => e.fx !== 'lowlight' && e.fx !== 'starlure' && e.fx !== 'mirrorshade',
    roll(S, g, ch, R) {
      const rd = ch.rd, d = ch.data; rd.lotWin = {};
      let any = false;
      d.lots.forEach((lot, i) => {
        let mx = 0; for (const p of g.order) mx = Math.max(mx, rd.ch[p].bids[i]);
        if (!mx) return;
        const top = g.order.filter(p => rd.ch[p].bids[i] === mx);
        if (top.length === 1) rd.lotWin[i] = { p: top[0], bid: mx };
        else { any = true; const dice = {}; for (const p of top) dice[p] = R.d(6); rd.ro['l' + i] = { lot: i, players: top, dice, bid: mx, bonus: {}, hex: {} }; }
      });
      ev(S, 'market-bids', { bids: Object.fromEntries(g.order.map(p => [p, rd.ch[p].bids.slice()])), rolloffs: Object.fromEntries(Object.keys(rd.ro).map(x => [x, { players: rd.ro[x].players, dice: Object.assign({}, rd.ro[x].dice) }])) });
      return any;
    },
    refs(g, ch, pid) { const o = []; for (const key in ch.rd.ro) if (ch.rd.ro[key].players.includes(pid)) o.push({ ref: 'o:' + key, v: ch.rd.ro[key].dice[pid], sides: 6, spark: true }); return o; },
    allowQ(g, ch, pid, e) { if (e.fx === 'starfall') return false; return null; },
    steadfast(S, g, ch, pid, e) { ch.data.sf[pid] = { faces: e.faces, to: e.to }; },
    surges() {},
    resolve(S, g, ch, R) {
      const rd = ch.rd, d = ch.data, wins = Object.assign({}, rd.lotWin);
      for (const key in rd.ro) {
        const ro = rd.ro[key];
        const val = p => { const sf = d.sf[p]; const f = ro.dice[p]; return sf && sf.faces.includes(f) ? sf.to : f; };
        let cands = ro.players.slice(), guard = 0;
        for (;;) {
          let mx = -1; for (const p of cands) mx = Math.max(mx, val(p));
          cands = cands.filter(p => val(p) === mx);
          if (cands.length === 1 || guard++ > 40) break;
          for (const p of cands) ro.dice[p] = R.d(6);
          ev(S, 'rolloff-tie', { key, players: cands.slice(), dice: Object.assign({}, ro.dice) });
        }
        wins[ro.lot] = { p: cands[0], bid: ro.bid };
      }
      const out = [];
      for (const i in wins) {
        const w = wins[i], lot = d.lots[i];
        d.paid[w.p] += w.bid; d.won[w.p] = (d.won[w.p] || []).concat([lot]);
        out.push({ lot, p: w.p, bid: w.bid, got: grantLot(S, g, w.p, lot, R) });
      }
      ev(S, 'market', { wins: out, kept: Object.fromEntries(g.order.map(p => [p, kOf(g).MARKET_BUDGET - d.paid[p]])) });
    },
    stage: { loot(S, g, ch) { return openLoot(S, g, 'market') ? WAIT : undefined; } },
    final(S, g, ch) { const k = kOf(g), sc = {}; for (const p of g.order) sc[p] = clampN(k.MARKET_BUDGET - ch.data.paid[p] + ch.pp[p].adj, 0, k.MARKET_BUDGET); return { score: sc, tb: {} }; }
  };

  /* 6.6 Hall of Mirrors */
  CH.mirrors = {
    timer: 'MIRRORS_T', undertow: 'mirror',
    init(S, g, ch) { const k = kOf(g); ch.data = { M: clampN(g.N, k.MIRRORS_MIN, k.MIRRORS_MAX), score: zeroMap(g) }; },
    roundInit: (S, g, ch) => ch.round <= kOf(g).MIRRORS_ROUNDS,
    stages: () => STD,
    choosers: g => g.order.slice(),
    validate(g, ch, pid, c) { return { mirror: intIn(c.mirror, 1, ch.data.M, 'Choose a mirror from 1 to ' + ch.data.M + '.') }; },
    dflt: (g, ch, pid, R) => ({ mirror: 1 + R.int(ch.data.M) }),
    roll(S, g, ch, R) { for (const p of g.order) ch.rd.rolls[p] = newRoll(R, ch.rd.ch[p].mirror, 6); ev(S, 'roll', { id: 'mirrors', round: ch.round, at: Object.fromEntries(g.order.map(p => [p, ch.rd.ch[p].mirror])), rolls: rollsPublic(ch.rd) }); },
    resolve(S, g, ch, R) {
      const rd = ch.rd, d = ch.data, k = kOf(g), tot = {}, got = {}, by = {};
      for (const p of g.order) { tot[p] = rollTotal(rd.rolls[p]); const m = rd.ch[p].mirror; (by[m] = by[m] || []).push(p); }
      for (const m in by) {
        const ps = by[m];
        if (ps.length === 1) got[ps[0]] = tot[ps[0]];
        else { const mx = Math.max(...ps.map(p => tot[p])); const top = ps.filter(p => tot[p] === mx); for (const p of ps) got[p] = top.includes(p) ? (top.length > 1 ? Math.ceil(tot[p] / 2) : tot[p]) : 0; }
        if (+m === 1) for (const p of ps) addSparks(g, p, 1);
        if (+m === 2) for (const p of ps) addIngs(g, p, randIngs(R, 1));
        if (+m === 3 && g.N >= k.MIRROR3_SPARK_FROM) for (const p of ps) addSparks(g, p, 1);
      }
      for (const p of g.order) d.score[p] += got[p];
      ev(S, 'mirrors', { round: ch.round, at: Object.fromEntries(g.order.map(p => [p, rd.ch[p].mirror])), totals: tot, scored: got, rolls: rollsPublic(rd), score: Object.assign({}, d.score) });
    },
    final: (S, g, ch) => ({ score: ch.data.score, tb: {} })
  };

  /* 6.7 The Sulking Beast: one Test per challenge, answered at the Reveal */
  CH.beast = {
    timer: 'BEAST_T', ownAdj: true,
    init(S, g, ch, R) {
      const craving = R.pick(ING), d = ch.data = { craving, known: {}, knows: {}, guess: {}, gRound: {}, out: {}, tested: {} };
      for (const p of g.order) { const c = R.pick(ING.filter(x => x !== craving)); d.known[p] = [c]; d.tested[p] = 0; ev(S, 'beast-clue', { p, not: [c] }, [p]); }
    },
    roundInit: (S, g, ch) => ch.round <= kOf(g).BEAST_ROUNDS && g.order.some(p => !ch.data.out[p]),
    stages: () => STD,
    choosers: (g, ch) => g.order.filter(p => !ch.data.out[p]),
    validate(g, ch, pid, c) {
      const k = kOf(g), r = {};
      if (c.guess != null) { const ing = String(c.guess); if (!ING.includes(ing)) bad('Guess one of the six ingredients.'); r.guess = ing; }
      else { if (ch.round >= k.BEAST_ROUNDS) bad('In the last round you must guess.'); r.sniff = true; }
      if (c.test != null && c.test !== '') {
        const ing = String(c.test);
        if (ch.round >= k.BEAST_ROUNDS) bad('Round ' + k.BEAST_ROUNDS + ' is for guessing only: a Test would come too late.');
        if (ch.data.tested[pid] >= k.BEAST_TESTS) bad('You have used your Test.');
        if (!g.P[pid].ings.includes(ing)) bad('You do not have that ingredient to Test.');
        r.test = ing;
      }
      return r;
    },
    candidates(ch, pid) { const d = ch.data; if (d.knows[pid]) return [d.craving]; return ING.filter(x => !d.known[pid].includes(x)); },
    dflt(g, ch, pid, R) { if (ch.round < kOf(g).BEAST_ROUNDS) return { sniff: true }; const c = CH.beast.candidates(ch, pid); return { guess: c[R.int(c.length)] }; },
    publicChoice: (g, ch, pid, c) => Object.assign(c && c.guess ? { guessed: true } : { sniff: true }, c && c.test ? { tested: true } : {}),
    peekInfo: (g, ch, x) => ({ choice: ch.rd.ch[x] && (ch.rd.ch[x].guess ? { guessed: true } : { sniff: true }), not: ch.data.known[x].slice(), knows: !!ch.data.knows[x] }),
    onReveal(S, g, ch) {
      const d = ch.data;
      for (const p of g.order) {
        const c = ch.rd.ch[p]; if (!c || !c.test) continue;
        if (!removeOne(g.P[p].ings, c.test)) continue;
        d.tested[p]++;
        const yes = c.test === d.craving;
        if (yes) d.knows[p] = true; else if (!d.known[p].includes(c.test)) d.known[p].push(c.test);
        ev(S, 'beast-test', { p, ing: c.test, yes }, [p]);
      }
    },
    roll(S, g, ch, R) {
      const rd = ch.rd; let any = false;
      for (const p of g.order) if (rd.ch[p] && rd.ch[p].sniff) { rd.rolls[p] = newRoll(R, 1, 6); any = true; }
      ev(S, 'roll', { id: 'beast', round: ch.round, rolls: rollsPublic(rd), guessed: g.order.filter(p => rd.ch[p] && rd.ch[p].guess) });
      return any;
    },
    bonus(S, g, ch, pid, n) { ch.pp[pid].badj += n; },
    hex(S, g, ch, c, t, n) { ch.pp[t].adj -= n; },
    resolve(S, g, ch, R) {
      const rd = ch.rd, d = ch.data;
      for (const p of g.order) {
        const c = rd.ch[p]; if (!c) continue;
        if (c.guess) { d.guess[p] = c.guess; d.gRound[p] = ch.round; d.out[p] = true; continue; }
        const t = rollTotal(rd.rolls[p]);
        const n = t < kOf(g).BEAST_TWO_FROM ? 1 : 2;
        if (t >= 6) addSparks(g, p, 1);
        const learned = [];
        for (let i = 0; i < n; i++) {
          const left = ING.filter(x => x !== d.craving && !d.known[p].includes(x));
          if (!left.length) { if (!d.knows[p]) { d.knows[p] = true; learned.push('craving:' + d.craving); } break; }
          const x = R.pick(left); d.known[p].push(x); learned.push(x);
        }
        ev(S, 'beast-clue', { p, total: t, not: learned.filter(x => !x.startsWith('craving')), craving: d.knows[p] ? d.craving : null, spark: t >= 6 }, [p]);
      }
      ev(S, 'beast-round', { round: ch.round, guessed: g.order.filter(p => rd.ch[p] && rd.ch[p].guess), sniffed: g.order.filter(p => rd.ch[p] && rd.ch[p].sniff) });
    },
    final(S, g, ch) {
      const d = ch.data, k = kOf(g), sc = {};
      for (const p of g.order) {
        const ok = d.guess[p] === d.craving;
        let s = ok ? (k.BEAST_SCORES[d.gRound[p] - 1] || 0) + ch.pp[p].badj : 0;
        s = Math.max(0, s + ch.pp[p].adj);
        sc[p] = s;
        if (ok) addBond(S, g, p, k.BEAST_BOND);
      }
      ev(S, 'beast', { craving: d.craving, guesses: Object.assign({}, d.guess), rounds: Object.assign({}, d.gRound), tested: Object.assign({}, d.tested), score: sc });
      return { score: sc, tb: {}, extra: { craving: d.craving } };
    }
  };

  /* 6.8 Stargazer's Tug: a secret target number */
  CH.tug = {
    timer: 'TUG_T', ownAdj: true,
    init(S, g, ch) { ch.data = { C: kOf(g).TUG_CENTRE_PER * g.N, target: {}, dice: {}, spent: zeroMap(g), sky: 0 }; },
    roundInit: (S, g, ch) => ch.round <= 1 + kOf(g).TUG_NUDGE_ROUNDS,
    stages: (g, ch) => ch.round === 1 ? ['choose', 'rollPublic'] : ['choose', 'peek', 'reveal', 'react', 'nudge'],
    noCasts: (g, ch) => ch.round === 1,
    quickAtChoose: (g, ch) => ch.round > 1,
    choosers: g => g.order.slice(),
    chooseKind: (g, ch) => ch.round === 1 ? 'target' : 'nudge',
    validate(g, ch, pid, c) {
      const k = kOf(g), C0 = ch.data.C;
      if (ch.round === 1) return { target: intIn(c.target, C0 - k.TUG_RANGE, C0 + k.TUG_RANGE, 'Choose a target from ' + (C0 - k.TUG_RANGE) + ' to ' + (C0 + k.TUG_RANGE) + '.') };
      const list = Array.isArray(c.nudges) ? c.nudges : [];
      if (list.length > 1 + k.TUG_EXTRA_NUDGES) bad('At most ' + (1 + k.TUG_EXTRA_NUDGES) + ' nudges.');
      const nudges = list.map(x => { const die = intIn(x && x.die, 0, 1, 'Nudge die 1 or 2.'); const dir = Number(x && x.dir) > 0 ? 1 : -1; return { die, dir }; });
      if (Math.max(0, nudges.length - 1) > g.P[pid].sparks) bad('Extra nudges cost 1 Spark each.');
      return { nudges };
    },
    dflt: (g, ch) => ch.round === 1 ? { target: ch.data.C } : { nudges: [] },
    publicChoice: (g, ch, pid, c) => ch.round === 1 ? { target: '?' } : c,
    allowP: (g, ch, e) => ch.round > 1,
    castParams(g, ch, pid, e, c0) {
      if (e.timing !== 'Q' && e.fx !== 'kindle') return {};
      const r = {};
      if (e.fx === 'bonus' || e.fx === 'hex' || e.fx === 'hexAll') {
        const n = e.n + (e.fx !== 'bonus' ? hexPlus(g, pid) : 0);
        const mv = Array.isArray(c0.moves) ? c0.moves : [];
        if (mv.length > n) bad('At most ' + n + ' nudges from that.');
        r.moves = mv.map(m => { const owner = String(m && m.owner); if (!g.P[owner]) bad('Nudge whose die?'); return { owner, die: intIn(m.die, 0, 1, 'Die 1 or 2.'), dir: Number(m.dir) > 0 ? 1 : -1 }; });
      } else if (e.fx === 'reroll') { const l = Array.isArray(c0.refs) ? c0.refs.map(String) : []; if (!l.length || l.length > e.n || l.some(x => x !== 'd0' && x !== 'd1')) bad('Reroll your dice (d0, d1).'); r.refs = Array.from(new Set(l)); }
      else if (e.fx === 'set' || e.fx === 'kindle') {
        const l = e.fx === 'kindle' ? [{ ref: c0.ref || 'd0', face: 6 }] : (Array.isArray(c0.sets) ? c0.sets : []);
        if (!l.length || l.length > (e.n || 1)) bad('Set your dice.');
        r.sets = l.map(s => ({ ref: s.ref === 'd1' ? 'd1' : 'd0', face: intIn(s.face, 1, 6, 'Face 1–6.') }));
      } else if (e.fx !== 'steadfast') bad('That has no use here.');
      return r;
    },
    allowQ: () => false,
    stage: {
      rollPublic(S, g, ch, R) {
        const d = ch.data;
        for (const p of g.order) { d.target[p] = ch.rd.ch[p].target; const r = newRoll(R, 2, 6, { noSurge: true }); d.dice[p] = r.dice.slice(); afterRoll(S, g, p, r, R, 'tug'); }
        d.sky = sum(g.order.map(p => sum(d.dice[p])));
        ev(S, 'tug-roll', { dice: JSON.parse(JSON.stringify(d.dice)), sky: d.sky, centre: d.C });
        addLead(g, kOf(g).A_ROLL, 'roll');
      },
      nudge(S, g, ch, R) {
        const d = ch.data, rd = ch.rd, order = priority(g), moves = [];
        const effs = rd.peff || [];
        const clampDie = (p, i, dv) => { d.dice[p][i] = clampN(d.dice[p][i] + dv, 1, 6); };
        for (const p of order) {
          for (const x of effs) {
            if (x.pid !== p) continue;
            if (x.e.fx === 'reroll') for (const ref of x.c.refs) d.dice[p][+ref[1]] = R.d(6);
            if (x.e.fx === 'set' || x.e.fx === 'kindle') for (const s of x.c.sets) d.dice[p][+s.ref[1]] = s.face;
            if (x.e.fx === 'steadfast') d.dice[p] = d.dice[p].map(f => x.e.faces.includes(f) ? x.e.to : f);
          }
        }
        for (const p of order) {
          const c = rd.ch[p];
          const extra = Math.max(0, c.nudges.length - 1);
          if (extra) { addSparks(g, p, -extra); d.spent[p] += extra; ch.pp[p].spent += extra; }
          for (const n of c.nudges) { clampDie(p, n.die, n.dir); moves.push({ p, owner: p, die: n.die, dir: n.dir }); }
        }
        for (const x of effs) {
          if (!x.c.moves) continue;
          const blocked = {};
          for (const m of x.c.moves) {
            if (m.owner !== x.pid && guarded(g, ch, m.owner)) { blocked[m.owner] = (blocked[m.owner] || 0) + 1; continue; }
            clampDie(m.owner, m.die, m.dir); moves.push({ p: x.pid, owner: m.owner, die: m.die, dir: m.dir, spell: x.e.id });
          }
          for (const t in blocked) ev(S, 'nudge-blocked', { p: x.pid, target: t, n: blocked[t] });   // RULES §6.8: these nudges are not hexes, so no Spark for the Glimmerward
        }
        d.sky = sum(g.order.map(p => sum(d.dice[p])));
        ev(S, 'tug-nudge', { round: ch.round - 1, moves, dice: JSON.parse(JSON.stringify(d.dice)), sky: d.sky });
        addLead(g, kOf(g).A_SCORE, 'score');
      }
    },
    final(S, g, ch) {
      const d = ch.data, k = kOf(g), sc = {}, tb = {};
      for (const p of g.order) { sc[p] = Math.max(0, k.TUG_MAX - k.TUG_PER_STEP * Math.abs(d.sky - d.target[p])); tb[p] = [-d.spent[p]]; }
      ev(S, 'tug', { sky: d.sky, targets: Object.assign({}, d.target), score: sc });
      return { score: sc, tb, extra: { sky: d.sky } };
    }
  };

  /* 6.9 Cauldron Contest */
  CH.cauldron = {
    timer: 'CAULDRON_T', ownAdj: true,
    init(S, g, ch, R) {
      const k = kOf(g), d = ch.data = { heat: {}, state: {}, acts: zeroMap(g), adds: zeroMap(g) };
      for (const p of g.order) { const r = newRoll(R, 1, 6, { noSurge: true }); d.heat[p] = k.CAULDRON_START + sum(r.dice); d.state[p] = 'in'; afterRoll(S, g, p, r, R, 'cauldron'); }
      ev(S, 'cauldron-start', { heat: Object.assign({}, d.heat), ings: Object.fromEntries(g.order.map(p => [p, g.P[p].ings.length])) });
    },
    roundInit: (S, g, ch) => ch.round <= kOf(g).CAULDRON_ROUNDS && g.order.some(p => ch.data.state[p] === 'in'),
    stages: () => STD,
    choosers: (g, ch) => g.order.filter(p => ch.data.state[p] === 'in'),
    validate(g, ch, pid, c) {
      const act = String(c.act);
      if (act === 'stir' || act === 'settle') return { act };
      if (act === 'add') {
        if (ch.data.adds[pid] >= kOf(g).CAULDRON_ADD_MAX) bad('Only one ADD per contest.');
        const ing = String(c.ing); if (!g.P[pid].ings.includes(ing)) bad('You do not have that ingredient.'); return { act, ing };
      }
      bad('Stir, Add or Settle?');
    },
    dflt: (g, ch, pid) => ({ act: ch.data.heat[pid] <= kOf(g).CAULDRON_STIR_DEFAULT_MAX ? 'stir' : 'settle' }),
    hexable: (g, ch, t) => CH.cauldron.acted(ch, t),   // RULES §6.9: heat can only be added to a rival who Stirred or Added
    acted: (ch, p) => !!(ch.rd.ch[p] && (ch.rd.ch[p].act === 'stir' || ch.rd.ch[p].act === 'add')),
    roll(S, g, ch, R) {
      const d = ch.data, rd = ch.rd; let any = false;
      for (const p of g.order) {
        const c = rd.ch[p]; if (!c) continue;
        if (c.act === 'settle') d.state[p] = 'settled';
        if (c.act === 'add') { if (removeOne(g.P[p].ings, c.ing)) d.heat[p] += CONTENT.ingredients[c.ing].heat; else c.act = 'add-missing'; d.acts[p]++; d.adds[p]++; }
        if (c.act === 'stir') { rd.rolls[p] = newRoll(R, 1, 6, { noSurge: true }); d.acts[p]++; any = true; }
      }
      ev(S, 'roll', { id: 'cauldron', round: ch.round, rolls: rollsPublic(rd), heat: Object.assign({}, d.heat), choices: Object.fromEntries(g.order.filter(p => rd.ch[p]).map(p => [p, rd.ch[p]])) });
    },
    allowQ(g, ch, pid, e) {
      if (e.fx === 'bonus') return CH.cauldron.acted(ch, pid);
      if (e.fx === 'hex' || e.fx === 'hexAll') return true;
      return null;
    },
    bonusParams(g, ch, pid, e, c0) { const a = c0.amount == null ? null : intIn(c0.amount, -e.n, e.n, 'Change your heat by up to ' + e.n + '.'); return { amount: a }; },
    hexParams(g, ch, pid, e, c0, t) {
      if (!CH.cauldron.acted(ch, t)) bad('Only a rival who Stirred or Added this round can be heated.');
      const n = e.n + hexPlus(g, pid); return { amount: c0.amount == null ? n : intIn(c0.amount, 1, n, 'Add up to ' + n + ' heat.') };
    },
    bonus(S, g, ch, pid, n, c) {
      const d = ch.data; if (d.state[pid] !== 'in') return;
      let a = c && c.amount != null ? clampN(c.amount, -n, n) : null;
      if (a == null) { const r = ch.rd.rolls[pid]; const proj = d.heat[pid] + (r ? rollSum(r) : 0); a = clampN(kOf(g).CAULDRON_TARGET - proj, -n, n); }
      d.heat[pid] += a;
    },
    hex(S, g, ch, caster, t, n, c) {
      if (!CH.cauldron.acted(ch, t) || ch.data.state[t] !== 'in') return;
      const a = c && c.amount != null ? Math.min(c.amount, n) : n;
      ch.data.heat[t] += a;
    },
    resolve(S, g, ch) {
      const d = ch.data, rd = ch.rd, k = kOf(g), boiled = [];
      for (const p of g.order) { const r = rd.rolls[p]; if (r) d.heat[p] += Math.max(0, rollSum(r)); }
      for (const p of g.order) if (d.state[p] !== 'boiled' && d.heat[p] > k.CAULDRON_TARGET) { d.state[p] = 'boiled'; boiled.push(p); }
      ev(S, 'cauldron', { round: ch.round, heat: Object.assign({}, d.heat), state: Object.assign({}, d.state), boiled, rolls: rollsPublic(rd) });
    },
    final(S, g, ch, R) {
      const d = ch.data, k = kOf(g), sc = {}, tb = {};
      for (const p of g.order) {
        sc[p] = d.state[p] !== 'boiled' && d.heat[p] <= k.CAULDRON_TARGET ? d.heat[p] : 0;
        sc[p] = Math.max(0, sc[p] + ch.pp[p].adj);
        tb[p] = [-d.acts[p]];
        if (d.heat[p] === k.CAULDRON_TARGET && d.state[p] !== 'boiled') { addSparks(g, p, k.CAULDRON_PERFECT_SPARKS); ev(S, 'perfect20', { p }); }
      }
      return { score: sc, tb, extra: { heat: Object.assign({}, d.heat) } };
    }
  };

  /* 6.10 The Warding: Strength (N−1)d6 + WARD_BASE[N], hold +4, Craven −1, Valiant +2 */
  CH.warding = {
    timer: 'WARD_T', ownAdj: true,
    init(S, g, ch) { const k = kOf(g); ch.data = { light: {}, pts: zeroMap(g), total: zeroMap(g), waves: [] }; for (const p of g.order) ch.data.light[p] = k.WARD_LIGHT; ev(S, 'warding', { villain: g.villain, light: k.WARD_LIGHT }); },
    roundInit: (S, g, ch) => ch.round <= kOf(g).WARD_WAVES,
    stages: () => STD,
    choosers: g => g.order.slice(),
    validate(g, ch, pid, c) { const k = kOf(g); const mx = Math.min(k.WARD_MAX, ch.data.light[pid]); return { light: intIn(c.light == null ? 0 : c.light, 0, mx, 'Commit 0 to ' + mx + ' Light.') }; },
    dflt: (g, ch, pid) => ({ light: Math.min(kOf(g).WARD_DEFAULT, ch.data.light[pid]) }),
    roll(S, g, ch, R) {
      const rd = ch.rd, d = ch.data, k = kOf(g); rd.commit = {};
      for (const p of g.order) { const c = Math.min(rd.ch[p].light, d.light[p]); d.light[p] -= c; rd.commit[p] = c; }
      rd.strength = []; for (let i = 0; i < Math.max(1, g.N - 1); i++) rd.strength.push(R.d(6));
      rd.strengthBase = wardBase(g);
      ev(S, 'ward-roll', { wave: ch.round, commit: Object.assign({}, rd.commit), strength: rd.strength.slice(), base: rd.strengthBase, total: sum(rd.strength) + rd.strengthBase });
    },
    refs: () => [],
    sparkLight: () => true,
    allowQ: (g, ch, pid, e) => e.fx === 'bonus' || e.fx === 'hex' || e.fx === 'hexAll',
    sparkPhase(S, g, ch) { const k = kOf(g); for (const p of g.order) { const t = ch.rd.tw[p]; if (t && t.sparks) { ch.rd.commit[p] += k.WARD_SPARK_LIGHT * t.sparks; ev(S, 'spark-light', { p, sparks: t.sparks, light: k.WARD_SPARK_LIGHT * t.sparks }); } } },
    bonus(S, g, ch, pid, n) { ch.rd.commit[pid] += n; },
    hex(S, g, ch, c, t, n) { ch.rd.commit[t] = Math.max(0, ch.rd.commit[t] - n); },
    surges() {},
    resolve(S, g, ch) {
      const rd = ch.rd, d = ch.data, k = kOf(g), ward = sum(g.order.map(p => rd.commit[p])), str = sum(rd.strength) + rd.strengthBase, hold = ward >= str;
      const gained = zeroMap(g); let craven = [];
      if (hold) {
        const real = changeDusk(S, g, -1, null, 'ward-holds');
        for (const p of g.order) if (rd.commit[p] >= 1) { d.pts[p] += k.WARD_HOLD; gained[p] += k.WARD_HOLD; if (real < 0) g.P[p].st.duskDown += -real; }
      } else {
        changeDusk(S, g, 1, null, 'ward-breaks');
        const mn = Math.min(...g.order.map(p => rd.commit[p]));
        craven = g.order.filter(p => rd.commit[p] === mn);
        for (const p of craven) { d.pts[p] -= k.WARD_CRAVEN; gained[p] -= k.WARD_CRAVEN; }
      }
      const mx = Math.max(...g.order.map(p => rd.commit[p]));
      const valiant = mx >= 1 ? g.order.filter(p => rd.commit[p] === mx) : [];
      for (const p of valiant) { d.pts[p] += k.WARD_VALIANT; gained[p] += k.WARD_VALIANT; }
      for (const p of g.order) d.total[p] += rd.commit[p];
      d.waves.push({ ward, str, hold });
      ev(S, 'ward', { wave: ch.round, ward, strength: str, hold, commit: Object.assign({}, rd.commit), valiant, craven, gained, light: Object.assign({}, d.light) });
    },
    final(S, g, ch) { const d = ch.data, sc = {}, tb = {}; for (const p of g.order) { sc[p] = Math.max(0, d.pts[p] + d.light[p] + ch.pp[p].adj); tb[p] = [d.total[p]]; } return { score: sc, tb, extra: { waves: d.waves } }; }
  };

  /* 6.11 Rune Weaving */
  function runePattern(runes, k) {
    const P = k.RUNE_PATTERNS, cnt = {}; for (const f of runes) cnt[f] = (cnt[f] || 0) + 1;
    const c = Object.values(cnt).sort((a, b) => b - a), faces = Object.keys(cnt).map(Number).sort((a, b) => a - b);
    let run = 1, best = 1; for (let i = 1; i < faces.length; i++) { run = faces[i] === faces[i - 1] + 1 ? run + 1 : 1; best = Math.max(best, run); }
    let v = 0, name = null;
    const opt = (val, nm) => { if (val > v) { v = val; name = nm; } };
    if (c[0] >= 4) opt(P.four, 'four');
    if (best >= 4) opt(P.run4, 'run4');
    if (c[0] >= 3) opt(P.three, 'three');
    if (c[0] >= 2 && c[1] >= 2) opt(P.twoPair, 'twoPair');
    if (best >= 3) opt(P.run3, 'run3');
    if (c[0] >= 2) opt(P.pair, 'pair');
    return { v, name };
  }
  CH.rune = {
    timer: 'RUNE_T', undertow: 'rune',
    init(S, g, ch) { ch.data = { runes: {}, lastClaims: [] }; for (const p of g.order) ch.data.runes[p] = []; },
    roundInit: (S, g, ch) => ch.round <= kOf(g).RUNE_ROUNDS,
    stages: () => ['offer', 'choose', 'peek', 'reveal', 'react', 'roll', 'tweak', 'resolve'],
    choosers: g => g.order.slice(),
    validate(g, ch, pid, c) { return { rune: intIn(c.rune, 0, ch.rd.offer.length - 1, 'Claim one of the runes.') }; },
    dflt(g, ch) {   // the highest face; ties towards the position claimed by the fewest last round, then the leftmost
      const o = ch.rd.offer, lc = ch.data.lastClaims || []; let bi = 0;
      for (let i = 1; i < o.length; i++) if (o[i] > o[bi] || (o[i] === o[bi] && (lc[i] || 0) < (lc[bi] || 0))) bi = i;
      return { rune: bi };
    },
    stage: { offer(S, g, ch, R) { ch.rd.offer = []; for (let i = 0; i <= g.N; i++) ch.rd.offer.push(R.d(6)); ev(S, 'rune-offer', { round: ch.round, offer: ch.rd.offer.slice() }); addLead(g, kOf(g).A_ROLL, 'roll'); } },
    roll(S, g, ch, R) {
      const rd = ch.rd, by = {};
      for (const p of g.order) { const i = rd.ch[p].rune; (by[i] = by[i] || []).push(p); }
      ch.data.lastClaims = rd.offer.map((_, i) => (by[i] || []).length);
      rd.took = {};
      for (const i in by) {
        if (by[i].length === 1) { ch.data.runes[by[i][0]].push(rd.offer[i]); rd.took[by[i][0]] = rd.offer[i]; }
        else { const dice = {}; for (const p of by[i]) dice[p] = R.d(6); rd.ro['r' + i] = { rune: +i, face: rd.offer[i], players: by[i], dice, bonus: {}, hex: {}, extra: {} }; }
      }
      ev(S, 'rune-claims', { round: ch.round, claims: Object.fromEntries(g.order.map(p => [p, rd.ch[p].rune])), took: Object.assign({}, rd.took), rolloffs: Object.fromEntries(Object.keys(rd.ro).map(x => [x, { players: rd.ro[x].players, dice: Object.assign({}, rd.ro[x].dice), face: rd.ro[x].face }])) });
    },
    myRo(ch, pid) { for (const key in ch.rd.ro) if (ch.rd.ro[key].players.includes(pid)) return ch.rd.ro[key]; return null; },
    refs(g, ch, pid) {
      const o = [], ro = CH.rune.myRo(ch, pid);
      if (ro) o.push({ ref: 'o:r' + ro.rune, v: ro.dice[pid], sides: 6, spark: true });
      ch.data.runes[pid].forEach((v, i) => o.push({ ref: 'u' + i, v, sides: 6, spark: false }));
      return o;
    },
    allowQ(g, ch, pid, e, refs) { if (e.fx === 'starfall') return true; return null; },
    starfall(S, g, ch, pid, n, R) { let t = 0; for (let i = 0; i < n; i++) t += R.d(6); const ro = CH.rune.myRo(ch, pid); if (ro) ro.extra[pid] = (ro.extra[pid] || 0) + t; else ch.pp[pid].adj += t; },
    steadfast(S, g, ch, pid, e) { const u = ch.data.runes[pid]; for (let i = 0; i < u.length; i++) if (e.faces.includes(u[i])) u[i] = e.to; const ro = CH.rune.myRo(ch, pid); if (ro && e.faces.includes(ro.dice[pid])) ro.dice[pid] = e.to; },
    bonus(S, g, ch, pid, n) { const ro = CH.rune.myRo(ch, pid); if (ro) ro.bonus[pid] = (ro.bonus[pid] || 0) + n; else ch.pp[pid].adj += n; },
    hex(S, g, ch, c, t, n) { const ro = CH.rune.myRo(ch, t); if (ro) ro.hex[t] = (ro.hex[t] || 0) + n; else ch.pp[t].adj -= n; },
    surges() {},
    resolve(S, g, ch, R) {
      const rd = ch.rd, k = kOf(g), out = [];
      for (const key in rd.ro) {
        const ro = rd.ro[key];
        const val = p => ro.dice[p] + (ro.bonus[p] || 0) + (ro.extra[p] || 0) - (ro.hex[p] || 0);
        let cands = ro.players.slice(), guard = 0;
        for (;;) {
          let mx = -1e9; for (const p of cands) mx = Math.max(mx, val(p));
          cands = cands.filter(p => val(p) === mx);
          if (cands.length === 1 || guard++ > 40) break;
          for (const p of cands) ro.dice[p] = R.d(6);
          ev(S, 'rolloff-tie', { key, players: cands.slice(), dice: Object.assign({}, ro.dice) });
        }
        const w = cands[0];
        ch.data.runes[w].push(ro.face); rd.took[w] = ro.face;
        for (const p of ro.players) if (p !== w) addSparks(g, p, k.RUNE_LOSER_SPARK);
        out.push({ rune: ro.rune, face: ro.face, winner: w, players: ro.players, dice: Object.assign({}, ro.dice) });
      }
      ev(S, 'rune', { round: ch.round, rolloffs: out, took: Object.assign({}, rd.took), runes: JSON.parse(JSON.stringify(ch.data.runes)) });
    },
    final(S, g, ch) {
      const k = kOf(g), sc = {}, tb = {}, pats = {};
      for (const p of g.order) { const u = ch.data.runes[p], pt = runePattern(u, k); sc[p] = sum(u) + pt.v; tb[p] = [pt.v]; pats[p] = pt; }
      ev(S, 'rune-final', { runes: JSON.parse(JSON.stringify(ch.data.runes)), patterns: pats, score: sc });
      return { score: sc, tb, extra: { patterns: pats } };
    }
  };

  /* ------------------------------------------------------------------ step handlers */
  const STEP = {};
  const readyStep = close => ({ validate: () => ({}), dflt: () => ({}), close });

  STEP.rite = {
    validate(S, pid, p) { const P = S.g.P[pid]; const h = String(p.house); if (!P.houseOffer.includes(h)) bad('Choose one of your two lanterns.'); return { house: h }; },
    dflt(S, pid, R) { const P = S.g.P[pid]; return { house: P.houseOffer[R.int(P.houseOffer.length)] }; },
    close(S, R, st) {
      const g = S.g, k = kOf(g), houses = {};
      for (const pid of g.order) { const P = g.P[pid]; P.house = st.sub[pid].house; P.crest = g.modifier === 'founders' ? 2 * k.CREST_USES : k.CREST_USES; houses[pid] = P.house; }
      ev(S, 'rite', { houses });
      S.phase = 'draft';
      openStep(S, 'draft', g.order, k.T_DRAFT, k.A_RITE);
    }
  };
  STEP.draft = {
    validate(S, pid, p) {
      const P = S.g.P[pid], k = kOf(S.g);
      const keep = Array.isArray(p.spells) ? Array.from(new Set(p.spells.map(String))) : [];
      if (keep.length !== Math.min(k.START_KEEP, P.draftOffer.length) || keep.some(u => !P.draftOffer.some(s => s.uid === u))) bad('Keep ' + k.START_KEEP + ' of your ' + P.draftOffer.length + ' spells.');
      const amb = String(p.ambition);
      if (!P.ambOffer.includes(amb)) bad('Keep one of your two Ambitions.');
      return { spells: keep, ambition: amb };
    },
    dflt(S, pid, R) { const P = S.g.P[pid], k = kOf(S.g); const o = R.shuffle(P.draftOffer.map(s => s.uid)); return { spells: o.slice(0, k.START_KEEP), ambition: P.ambOffer[R.int(P.ambOffer.length)] }; },
    close(S, R, st) {
      const g = S.g, k = kOf(g);
      for (const pid of g.order) {
        const P = g.P[pid], sub = st.sub[pid];
        for (const s of P.draftOffer) { if (sub.spells.includes(s.uid)) P.book.push(s); else g.deck.push(s.id); }
        P.draftOffer = []; P.amb = sub.ambition; P.ambOffer = [];
      }
      g.deck = R.shuffle(g.deck);
      ev(S, 'draft', { books: Object.fromEntries(g.order.map(p => [p, g.P[p].book.length])) });
      S.phase = 'term';
      openStep(S, 'term', g.order, k.T_TERM, k.A_TERM);
    }
  };
  STEP.term = readyStep((S, R) => { ev(S, 'term', { villain: S.g.villain, creature: S.g.creature, modifier: S.g.modifier, timetable: S.g.timetable.slice() }); beginChallenge(S, R, 0); });
  STEP.brief = readyStep((S, R) => startChallengePlay(S, R));
  STEP.talk = readyStep((S, R) => chAdvance(S, R));

  STEP.choose = {
    validate(S, pid, p) {
      const g = S.g, ch = g.ch, C = CH[ch.id], pp = ch.pp[pid];
      const choice = C.validate(g, ch, pid, p.choice || {}, S);
      let casts = [];
      if (C.noCasts && C.noCasts(g, ch)) { if (Array.isArray(p.casts) && p.casts.length) bad('No spells in this step.'); }
      else casts = validateCasts(S, g, pid, p.casts, {
        when: 'P', quickToo: !!(C.quickAtChoose && C.quickAtChoose(g, ch)), limitLeft: pp.limit - pp.cast, noQuick: pp.noQuick, usedPowers: pp.used,
        allowFx: allowPrepared(g, ch, C), params: prepParams(S, g, ch, pid, C)
      });
      const alt = null;
      let undertow = false;
      if (p.undertow) {
        const P = g.P[pid];
        if (P.house !== 'tidewell' || P.crest < 1) bad('Undertow is not available.');
        if (!C.undertow || (C.undertow === 'target' && g.N === 2)) bad('Undertow can only change a target, a mirror or a rune.');
        undertow = true;
      }
      return { choice, casts, alt, undertow };
    },
    dflt(S, pid, R) { const g = S.g, ch = g.ch; return { choice: CH[ch.id].dflt(g, ch, pid, R), casts: [], alt: null, undertow: false, auto: true }; },
    close(S, R, st) {
      const g = S.g, ch = g.ch, rd = ch.rd;
      for (const pid of st.who) {
        const s = st.sub[pid];
        rd.ch[pid] = s.choice; rd.casts[pid] = s.casts;
        if (s.alt) rd.alt[pid] = s.alt;
        if (s.undertow) { rd.under[pid] = true; }   // spent and announced at the Reveal
      }
      if (CH[ch.id].afterChoose) CH[ch.id].afterChoose(S, g, ch, R);
      chAdvance(S, R);
    }
  };
  STEP.peek = {
    validate(S, pid, p) {
      const g = S.g;
      if (S.phase === 'finale') { if (p.dice == null) return {}; return { dice: intIn(p.dice, 0, finAvail(g, pid), 'Commit 0 to ' + finAvail(g, pid) + ' dice.') }; }
      const ch = g.ch, C = CH[ch.id];
      if (p.choice == null) return {};
      const r = { choice: C.validate(g, ch, pid, p.choice, S) };
      if (p.alt && ch.rd.alt[pid]) r.alt = C.validate(g, ch, pid, p.alt, S);
      return r;
    },
    dflt: () => ({}),
    close(S, R, st) {
      const g = S.g;
      if (S.phase === 'finale') { for (const pid of st.who) { const s = st.sub[pid]; if (s.dice != null && s.dice !== g.fin.rd.commit[pid]) { g.fin.rd.commit[pid] = s.dice; g.fin.rd.changed = (g.fin.rd.changed || []).concat([pid]); } } return finAdvance(S, R); }
      const ch = g.ch, changed = [];
      for (const pid of st.who) { const s = st.sub[pid]; if (s.choice) { ch.rd.ch[pid] = s.choice; changed.push(pid); } if (s.alt) ch.rd.alt[pid] = s.alt; }
      for (const pid of changed) ev(S, 'peek-change', { who: [pid] }, [pid]);
      chAdvance(S, R);
    }
  };
  STEP.react = {
    validate(S, pid, p) {
      const g = S.g;
      if (S.phase === 'finale') return { pick: p.pick === 1 || p.pick === '1' ? 1 : 0 };
      const ch = g.ch, C = CH[ch.id], r = {};
      if (ch.rd.under[pid] && p.choice != null && C.undertow) {
        const f = C.undertow, nc = Object.assign({}, ch.rd.ch[pid]);
        const v = p.choice[f] != null ? p.choice[f] : (p[f] != null ? p[f] : null);
        if (v != null) { nc[f] = v; r.choice = C.validate(g, ch, pid, nc, S); }
      }
      return r;
    },
    dflt: () => ({ pick: 0 }),
    close(S, R, st) {
      const g = S.g;
      if (S.phase === 'finale') { const rd = g.fin.rd; for (const pid of st.who) if (st.sub[pid].pick === 1 && rd.alt[pid] != null) rd.commit[pid] = rd.alt[pid]; ev(S, 'react', { picks: Object.fromEntries(st.who.map(p => [p, st.sub[p].pick || 0])), commit: Object.assign({}, rd.commit) }); return finAdvance(S, R); }
      const ch = g.ch, rd = ch.rd, out = {};
      for (const pid of st.who) {
        const s = st.sub[pid];
        if (s.choice) rd.ch[pid] = s.choice;
        out[pid] = CH[ch.id].publicChoice ? CH[ch.id].publicChoice(g, ch, pid, rd.ch[pid]) : rd.ch[pid];
      }
      ev(S, 'react', { choices: out });
      chAdvance(S, R);
    }
  };
  STEP.tweak = {
    validate(S, pid, p) { const g = S.g; return S.phase === 'finale' ? validateFinTweak(S, g, pid, p) : validateTweak(S, g, g.ch, pid, p); },
    dflt: () => ({ rerolls: [], casts: [] }),
    close(S, R, st) {
      const g = S.g;
      if (S.phase === 'finale') { for (const pid of st.who) g.fin.rd.tw[pid] = st.sub[pid]; return finAdvance(S, R); }
      for (const pid of st.who) g.ch.rd.tw[pid] = st.sub[pid];
      chAdvance(S, R);
    }
  };
  STEP.show = {
    validate(S, pid, p) { return { die: intIn(p.die == null ? -1 : p.die, 0, kOf(S.g).WAGER_DICE - 1, 'Choose one of your dice to show.') }; },
    dflt(S, pid) { const d = S.g.ch.rd.rolls[pid].dice; let lo = 0; for (let i = 1; i < d.length; i++) if (d[i] < d[lo]) lo = i; return { die: lo }; },
    close(S, R, st) {
      const g = S.g, ch = g.ch, shown = {};
      for (const pid of st.who) { ch.data.shown[pid] = st.sub[pid].die; shown[pid] = { die: st.sub[pid].die, face: ch.rd.rolls[pid].dice[st.sub[pid].die] }; }
      ev(S, 'wager-show', { shown });
      chAdvance(S, R);
    }
  };
  STEP.shush = {
    validate(S, pid, p) { if (!S.step.options.includes(p.target)) bad('Choose a rival to Shush.'); return { target: p.target }; },
    dflt(S, pid, R) { const g = S.g, o = S.step.options, b = brightestOf(g).filter(x => o.includes(x)); return { target: b.length ? b[0] : o[R.int(o.length)] }; },
    close(S, R, st) { const g = S.g, pid = st.who[0]; shush(S, g, st.sub[pid].target, 2 * (g.ci + 1), pid); afterChallenge(S, R); }
  };
  STEP.hunger = {
    validate(S, pid, p) { const P = S.g.P[pid]; if (!P.pots.some(x => x.uid === p.potion)) bad('Choose one of your potions.'); return { potion: p.potion }; },
    dflt(S, pid, R) { const P = S.g.P[pid]; return { potion: P.pots[R.int(P.pots.length)].uid }; },
    close(S, R, st) {
      const g = S.g, eaten = [];
      for (const pid of st.who) { const P = g.P[pid]; const i = P.pots.findIndex(x => x.uid === st.sub[pid].potion); if (i >= 0) { const pot = P.pots.splice(i, 1)[0]; eaten.push({ p: pid, id: pot.id }); } }
      ev(S, 'moth-eats', { who: eaten.map(x => x.p), n: eaten.length });
      for (const x of eaten) ev(S, 'moth-ate', { p: x.p, id: x.id }, [x.p]);
      changeDusk(S, g, eaten.length, null, 'moth');
      corridorEnd(S, R);
    }
  };

  /* ------------------------------------------------------------------ loot (picks after doors, passages and Market lots) */
  function task(g, pid, t) { g.loot = g.loot || {}; (g.loot[pid] = g.loot[pid] || []).push(t); }
  function drawN(g, R, n) { const r = []; for (let i = 0; i < n; i++) { const s = drawSpell(g, R); if (s) r.push(s); } return r; }
  function openLoot(S, g, ctx) {
    g.loot = g.loot || {};
    const who = g.order.filter(p => g.loot[p] && g.loot[p].length);
    if (!who.length) { g.loot = {}; return false; }
    openStep(S, 'loot', who, kOf(g).T_LOOT, takeLead(g), { ctx });
    for (const p of who) ev(S, 'loot-offer', { p, tasks: clone(g.loot[p]) }, [p]);
    return true;
  }
  STEP.loot = {
    validate(S, pid, p) {
      const g = S.g, P = g.P[pid], tasks = g.loot[pid] || [], picks = Array.isArray(p.picks) ? p.picks : [];
      const out = { picks: [], drop: [] };
      const drop = Array.isArray(p.drop) ? Array.from(new Set(p.drop.map(String))) : [];
      for (const u of drop) if (!P.book.some(s => s.uid === u)) bad('You can only drop your own spells.');
      out.drop = drop;
      let gain = 0;
      tasks.forEach((t, i) => {
        const a = picks[i];
        if (t.t === 'take') {
          const l = Array.isArray(a) ? Array.from(new Set(a.map(Number))) : [];
          if (l.length > t.n || l.some(x => !(x >= 0 && x < t.from.length))) bad('Take up to ' + t.n + ' of the spells shown.');
          out.picks.push(l); gain += l.length;
        } else if (t.t === 'rank') {
          const items = g.cor.rank[t.door].items;
          const l = Array.isArray(a) ? Array.from(new Set(a.map(Number))).filter(x => x >= 0 && x < items.length) : [];
          out.picks.push(l);
        } else if (t.t === 'ings') {
          const l = Array.isArray(a) ? a.map(String) : [];
          if (l.length !== t.n || l.some(x => !ING.includes(x))) bad('Choose ' + t.n + ' ingredients.');
          out.picks.push(l);
        } else if (t.t === 'gild') {
          const l = (Array.isArray(a) ? a : (a == null || a === '' ? [] : [a])).map(String);
          if (l.length > t.n || new Set(l).size !== l.length) bad('Gild up to ' + t.n + ' of your spells.');
          for (const u of l) { const sp = P.book.find(x => x.uid === u); if (!sp || sp.gold || drop.includes(u)) bad('Choose your own plain spells to gild.'); }
          out.picks.push(l);
        } else out.picks.push(null);
      });
      if (gain > drop.length && P.book.length - drop.length + gain > bookCap(g)) bad('Your spellbook holds ' + bookCap(g) + ' spells: drop one or take fewer.');
      return out;
    },
    dflt(S, pid, R) { return botLoot(S, S.g, pid, POL.default, R); },
    safe(S, pid) { return { picks: (S.g.loot[pid] || []).map(() => null), drop: [] }; },
    close(S, R, st) {
      const g = S.g, order = priority(g), drops = {};
      for (const pid of st.who) drops[pid] = st.sub[pid].drop.slice();
      const makeRoom = pid => {   // a new spell needs a free slot, or one of the spells its owner offered to drop
        const P = g.P[pid];
        if (P.book.length < bookCap(g)) return true;
        while (drops[pid] && drops[pid].length) {
          const u = drops[pid].shift(), i = P.book.findIndex(s => s.uid === u);
          if (i >= 0) { returnSpell(g, R, P.book[i].id); P.book.splice(i, 1); ev(S, 'drop-spell', { p: pid }); return true; }
        }
        return false;
      };
      for (const pid of order) {
        if (!st.who.includes(pid)) continue;
        const P = g.P[pid], sub = st.sub[pid], tasks = g.loot[pid] || [];
        tasks.forEach((t, i) => {
          const a = sub.picks[i];
          if (t.t === 'take') {
            const got = [];
            t.from.forEach((id, j) => { if (a && a.includes(j) && makeRoom(pid)) { addSpell(g, pid, id, t.gold); got.push(id); } else returnSpell(g, R, id); });
            ev(S, 'take-spells', { p: pid, n: got.length, src: pubSrc(t.src) }); if (got.length) ev(S, 'gain-spells', { p: pid, ids: got, gold: !!t.gold }, [pid]);
          } else if (t.t === 'ings') { const l = Array.isArray(a) && a.length === t.n ? a : randIngs(R, t.n); addIngs(g, pid, l); ev(S, 'gain-ings', { p: pid, n: l.length, src: pubSrc(t.src) }); ev(S, 'gain-ings-private', { p: pid, ings: l.slice() }, [pid]); }
          else if (t.t === 'gild') { for (const u of (a || [])) { const s0 = P.book.find(x => x.uid === u); if (s0 && !s0.gold) gildSpell(S, g, pid, s0, t.src || 'gift'); } }
        });
      }
      for (const door in (g.cor && g.cor.rank) || {}) {   // shared doors: in Priority order (Puddlewisp Grown Keeper first)
        const rk = g.cor.rank[door], items = rk.items.slice(), taken = items.map(() => false);
        let ord = order.filter(p => rk.group.includes(p));
        const pw = g.keeper && g.creature === 'puddlewisp' && keeperAt(g, g.keeper, 2) && ord.includes(g.keeper) ? g.keeper : null;
        if (pw) ord = [pw].concat(ord.filter(p => p !== pw));
        const res = {};
        for (const pid of ord) {
          const sub = st.sub[pid];
          const tIdx = (g.loot[pid] || []).findIndex(t => t.t === 'rank' && t.door === door);
          const pref = sub && tIdx >= 0 ? sub.picks[tIdx] || [] : [];
          let got = pref.find(j => !taken[j]);
          if (got == null) { const i = taken.indexOf(false); got = i >= 0 ? i : -1; }   // "each takes 1": your ranking ran out, so the first one left
          if (got >= 0 && door === 'library' && !makeRoom(pid)) got = -1;               // a full book with nothing offered to drop: declined
          if (got < 0) {   // anyone left without one gains 1 Spark
            addSparks(g, pid, door === 'library' ? kOf(g).LIB_SHARED_MISS_SPARK : kOf(g).GREEN_SHARED_MISS_SPARK);
            res[pid] = null; continue;
          }
          taken[got] = true; res[pid] = got;
          if (door === 'library') { addSpell(g, pid, items[got], false); ev(S, 'gain-spells', { p: pid, ids: [items[got]] }, [pid]); } else { addIngs(g, pid, [items[got]]); ev(S, 'gain-ings-private', { p: pid, ings: [items[got]] }, [pid]); }
        }
        if (door === 'library') items.forEach((id, j) => { if (!taken[j]) returnSpell(g, R, id); });
        ev(S, 'shared-picks', { door, got: Object.fromEntries(Object.keys(res).map(p => [p, res[p] == null ? null : (door === 'greenhouse' ? items[res[p]] : true)])) });
      }
      if (g.cor) g.cor.rank = {};
      g.loot = {};
      if (st.ctx === 'market') chAdvance(S, R); else startWorkshop(S, R);
    }
  };
  /* gilding (RULES v2 §5, §7): the Workshop Gild costs 3 ingredients of different types (2 of any type for the Mosshorn
     Grown Keeper or in Exam Week); doors, passages and lots gild for free. Exam Week: every gild also gives 1 Spark. */
  const PASSAGE_SRC = { stacks: 1, cellar: 1, classroom: 1 };   // which Passage you took is yours to tell (RULES §5)
  const pubSrc = src => !src ? null : PASSAGE_SRC[src] ? 'passage' : src;
  const gildCheap = (g, pid) => g.modifier === 'exam' || (keeperAt(g, pid, 2) && g.creature === 'mosshorn');
  function gildSpell(S, g, pid, s, src) {
    s.gold = true; g.P[pid].st.gilded++;
    if (g.modifier === 'exam') addSparks(g, pid, kOf(g).EXAM_GILD_SPARKS);
    ev(S, 'gild', { p: pid, id: s.shown ? s.id : null, src: pubSrc(src), gold: g.P[pid].book.filter(x => x.gold).length });
  }

  /* ------------------------------------------------------------------ lots */
  function grantLot(S, g, pid, lot, R) {
    const n = CONTENT.LOT_N, k = kOf(g);
    switch (lot) {
      case 'tome': task(g, pid, { t: 'take', from: drawN(g, R, n.tomeSee), n: 1, gold: true, src: 'tome' }); return 'pick';
      case 'crate': { const ids = []; for (let i = 0; i < n.crate; i++) ids.push(addPotion(g, pid, randPotion(R)).id); ev(S, 'gain-potion', { p: pid, ids }, [pid]); return 'potions'; }
      case 'jar': return addSparks(g, pid, n.jar) + ' sparks';
      case 'herbs': task(g, pid, { t: 'ings', n: n.herbs, src: 'herbs' }); return 'pick';
      case 'tutor': if (g.P[pid].book.some(x => !x.gold)) task(g, pid, { t: 'gild', n: n.tutorGild, src: 'tutor' }); return 'gild';
      case 'treats': addBond(S, g, pid, n.treatsBond); return 'treats';
      case 'oil': return addGlow(g, pid, n.oil, 'lots') + ' glow';
      case 'key': g.P[pid].passes += n.keyUses; addSparks(g, pid, n.keySparks); return 'key';
      case 'sealed': {
        const a = R.d(6), b = R.d(6), t = a + b;
        let got;
        if (t <= 5) { addIngs(g, pid, randIngs(R, 2)); got = 'ings'; }
        else if (t <= 8) { const p = addPotion(g, pid, randPotion(R)); ev(S, 'gain-potion', { p: pid, ids: [p.id] }, [pid]); got = 'potion'; }
        else if (t <= 11) { const id = drawSpell(g, R); if (id) { if (g.P[pid].book.length < bookCap(g) + 2) addSpell(g, pid, id, true); ev(S, 'gain-spells', { p: pid, ids: [id], gold: true }, [pid]); } got = 'spell'; }
        else { addGlow(g, pid, n.sealedGlow, 'lots'); got = 'glow'; }
        ev(S, 'sealed-crate', { p: pid, dice: [a, b], got });
        return got;
      }
    }
    return null;
  }

  /* ------------------------------------------------------------------ the Corridor */
  const OTHER_DOORS = ['greenhouse', 'study', 'well', 'trophy', 'menagerie', 'apothecary', 'bellrope'];
  const PASSAGES = Object.keys(CONTENT.passages);
  function greenCount(g) { const k = kOf(g); return g.modifier === 'harvest' ? k.HARVEST_GREEN : (k.GREENHOUSE[g.N] || 4); }
  function beginCorridor(S, R) {
    const g = S.g, k = kOf(g), N = g.N;
    S.phase = 'corridor'; g.ncor++;
    let extra = k.DOORS_EXTRA[N] || 2;
    if (g.villain === 'warden') extra = Math.max(1, extra - 1);
    if (g.modifier === 'open') extra++;
    const doors = ['library'].concat(R.shuffle(OTHER_DOORS).slice(0, extra));
    if (g.villain === 'crown') doors.push('crown');
    const cor = g.cor = { n: g.ci, last: g.ci === g.nch - 1, doors, dark: null, shelf: drawN(g, R, k.SHELF[N] || 3), green: doors.includes('greenhouse') ? randIngs(R, greenCount(g)) : [], apo: doors.includes('apothecary') ? randPotion(R) : null, passages: {}, casted: {}, rank: {}, ready: {}, acts: {} };
    if (g.villain === 'gloam') cor.dark = R.pick(doors.filter(d => d !== 'library' && d !== 'crown'));
    const thin = g.modifier === 'thinwalls';
    for (const pid of g.order) { cor.passages[pid] = R.shuffle(PASSAGES).slice(0, thin ? k.THINWALL_OFFER : 1); ev(S, 'passage-offer', { p: pid, passages: cor.passages[pid].slice() }, [pid]); }
    g.loot = g.loot || {};
    ev(S, 'corridor', { n: g.ci + 1, last: cor.last, doors: doors.slice(), dark: cor.dark, shelf: cor.shelf.length, green: cor.green.slice(), apo: cor.apo });
    openStep(S, 'doors', g.order, k.T_DOORS, takeLead(g));
  }
  STEP.doors = {
    validate(S, pid, p) {
      const g = S.g, cor = g.cor, P = g.P[pid], out = {};
      const door = String(p.door);
      if (door === 'passage') {
        if (P.passes < 1) bad('You have no Passage uses left.');
        const i = p.pass == null ? 0 : intIn(p.pass, 0, cor.passages[pid].length - 1, 'Choose one of your Passages.');
        out.door = 'passage'; out.pass = cor.passages[pid][i];
      } else {
        if (!cor.doors.includes(door)) bad('That door is not on display.');
        out.door = door;
        if (door === 'crown') { const d = String(p.crown); if (!cor.doors.includes(d) || d === 'crown') bad('Choose whose reward the Crown grants.'); out.crown = d; }
      }
      if (p.tailwind != null && p.tailwind !== '') {
        if (P.house !== 'stormcrest' || P.crest < 1) bad('Tailwind is not available.');
        const d = String(p.tailwind);
        if (!cor.doors.includes(d) || d === 'crown' || d === out.door) bad('Tailwind takes the shared reward of another door.');
        out.tailwind = d;
      }
      return out;
    },
    dflt: () => ({ door: 'library' }),
    close(S, R, st) { resolveDoors(S, R, st); }
  };
  function grantLone(S, g, pid, door, shown, R, why) {
    const cor = g.cor, k = kOf(g), N = g.N;
    switch (door) {
      case 'library': { const from = shown ? cor.shelf.splice(0) : drawN(g, R, k.SHELF[N] || 3); task(g, pid, { t: 'take', from, n: k.LIB_LONE_TAKE, src: why || 'library' }); break; }
      case 'greenhouse': { const items = shown ? cor.green.splice(0) : randIngs(R, greenCount(g)); addIngs(g, pid, items); ev(S, 'gain-ings', { p: pid, n: items.length, src: 'greenhouse' }); break; }
      case 'study': if (g.P[pid].book.some(x => !x.gold)) task(g, pid, { t: 'gild', n: k.STUDY_LONE_GILD, src: 'study' }); addSparks(g, pid, k.STUDY_LONE_SPARKS); break;
      case 'well': addSparks(g, pid, k.WELL_LONE); addGlow(g, pid, k.WELL_LONE_GLOW, 'doors'); break;
      case 'trophy': addGlow(g, pid, k.TROPHY_LONE, 'doors'); break;
      case 'menagerie': addBond(S, g, pid, k.MENAG_LONE_BOND); break;
      case 'apothecary': { const id = shown && cor.apo ? cor.apo : randPotion(R); if (shown) cor.apo = null; addPotion(g, pid, id); addIngs(g, pid, randIngs(R, 1)); ev(S, 'gain-potion', { p: pid, ids: [id] }, [pid]); break; }
      case 'bellrope': changeDusk(S, g, -k.BELL_LONE_DUSK, pid, 'bellrope'); addGlow(g, pid, k.BELL_LONE_GLOW, 'doors'); break;
    }
  }
  function grantShared(S, g, door, V, R) {
    const cor = g.cor, k = kOf(g);
    switch (door) {
      case 'library': cor.rank.library = { items: cor.shelf.splice(0), group: V.slice() }; for (const p of V) task(g, p, { t: 'rank', door: 'library', items: cor.rank.library.items.slice() }); break;
      case 'greenhouse': cor.rank.greenhouse = { items: cor.green.splice(0), group: V.slice() }; for (const p of V) task(g, p, { t: 'rank', door: 'greenhouse', items: cor.rank.greenhouse.items.slice() }); break;
      case 'study': for (const p of V) addSparks(g, p, k.STUDY_SHARED_SPARKS); break;
      case 'well': for (const p of V) addSparks(g, p, k.WELL_SHARED); break;
      case 'trophy': for (const p of V) addGlow(g, p, k.TROPHY_SHARED, 'doors'); break;
      case 'menagerie': for (const p of V) addBond(S, g, p, k.MENAG_SHARED_BOND); break;
      case 'apothecary': {
        let c = V.slice(), dice = {}, guard = 0;
        for (;;) { for (const p of c) dice[p] = R.d(6); const mx = Math.max(...c.map(p => dice[p])); c = c.filter(p => dice[p] === mx); if (c.length === 1 || guard++ > 40) break; }
        const w = c[0], id = cor.apo || randPotion(R); cor.apo = null;
        addPotion(g, w, id); ev(S, 'gain-potion', { p: w, ids: [id] }, [w]);
        for (const p of V) if (p !== w) addIngs(g, p, randIngs(R, 1));
        ev(S, 'apothecary-rolloff', { players: V.slice(), dice, winner: w });
        break;
      }
      case 'bellrope': changeDusk(S, g, -k.BELL_SHARED_DUSK, null, 'bellrope'); for (const p of V) addGlow(g, p, k.BELL_SHARED_GLOW, 'doors'); break;
    }
  }
  function grantSharedOne(S, g, pid, door, R) {   // Tailwind: one other door's shared reward, drawn fresh
    const k = kOf(g);
    switch (door) {
      case 'library': task(g, pid, { t: 'take', from: drawN(g, R, k.SHELF[g.N] || 3), n: 1, src: 'tailwind' }); break;   // "each takes 1" from a shelf
      case 'greenhouse': task(g, pid, { t: 'ings', n: 1, src: 'tailwind' }); break;
      case 'apothecary': addIngs(g, pid, randIngs(R, 1)); break;
      case 'study': addSparks(g, pid, k.STUDY_SHARED_SPARKS); break;
      case 'well': addSparks(g, pid, k.WELL_SHARED); break;
      case 'trophy': addGlow(g, pid, k.TROPHY_SHARED, 'doors'); break;
      case 'menagerie': addBond(S, g, pid, k.MENAG_SHARED_BOND); break;
      case 'bellrope': changeDusk(S, g, -k.BELL_SHARED_DUSK, null, 'tailwind'); addGlow(g, pid, k.BELL_SHARED_GLOW, 'doors'); break;
    }
  }
  function grantPassage(S, g, pid, pass, R) {
    const k = kOf(g);
    switch (pass) {
      case 'stacks': task(g, pid, { t: 'take', from: drawN(g, R, k.PASS_STACKS_SEE), n: 1, src: 'stacks' }); break;
      case 'cellar': { const r = randIngs(R, k.PASS_CELLAR_RANDOM); addIngs(g, pid, r); ev(S, 'gain-ings-private', { p: pid, ings: r }, [pid]); task(g, pid, { t: 'ings', n: k.PASS_CELLAR_CHOSEN, src: 'cellar' }); break; }
      case 'classroom': if (g.P[pid].book.some(x => !x.gold)) task(g, pid, { t: 'gild', n: k.PASS_CLASSROOM_GILD, src: 'classroom' }); addSparks(g, pid, k.PASS_CLASSROOM_SPARKS); break;
      case 'balcony': addSparks(g, pid, k.PASS_BALCONY_SPARKS); addGlow(g, pid, k.PASS_BALCONY_GLOW, 'passages'); break;
      case 'lab': { const p = addPotion(g, pid, randPotion(R)); ev(S, 'gain-potion', { p: pid, ids: [p.id] }, [pid]); break; }
      case 'nook': addBond(S, g, pid, k.PASS_NOOK_BOND); break;
      case 'crawl': addGlow(g, pid, k.PASS_TROPHY, 'passages'); break;
      case 'loft': changeDusk(S, g, -k.PASS_LOFT_DUSK, pid, 'loft'); addGlow(g, pid, k.PASS_LOFT_GLOW, 'passages'); break;
    }
  }
  function resolveDoors(S, R, st) {
    const g = S.g, cor = g.cor, k = kOf(g), order = priority(g);
    const at = {}, slipped = [];
    for (const d of cor.doors) at[d] = [];
    for (const pid of order) {
      const s = st.sub[pid];
      if (s.door === 'passage') { g.P[pid].passes--; slipped.push(pid); }
      else at[s.door].push(pid);
    }
    cor.at = at; cor.slipped = slipped; cor.choice = Object.fromEntries(g.order.map(p => [p, st.sub[p]]));
    ev(S, 'doors', { at: JSON.parse(JSON.stringify(at)), slipped: slipped.slice(), dark: cor.dark });
    for (const pid of g.order) {   // Shadow-walker and the Mosshorn's Young power: alone at a door, or through a Passage
      const s = st.sub[pid], alone = s.door === 'passage' || at[s.door].length === 1;
      if (alone) { g.P[pid].st.alone++; if (keeperAt(g, pid, 1) && g.creature === 'mosshorn') { addSparks(g, pid, k.MOSS_ALONE_SPARK); ev(S, 'creature-power', { p: pid, power: 'moss-alone', sparks: k.MOSS_ALONE_SPARK }); } }
      else g.P[pid].st.shared++;
    }
    if (g.villain === 'warden' && cor.doors.some(d => at[d].length >= k.WARDEN_CROWD)) changeDusk(S, g, 1, null, 'lockdown');
    for (const d of cor.doors) {
      const V = at[d]; if (!V.length) continue;
      if (d === 'crown') {
        for (const p of V) { grantLone(S, g, p, st.sub[p].crown, false, R, 'crown'); g.P[p].ash += k.CROWN_ASH; changeDusk(S, g, k.CROWN_DUSK, null, 'crown'); ev(S, 'crown-bargain', { p, door: st.sub[p].crown, ash: g.P[p].ash }); }
      } else if (d === cor.dark) {
        V.forEach((p, i) => { grantLone(S, g, p, d, i === 0, R, 'dark'); if (V.length === 1) grantLone(S, g, p, d, false, R, 'dark'); }); changeDusk(S, g, k.GLOAM_DUSK, null, 'darkened');   // once per Corridor, however many came (v2.1)
      } else if (V.length === 1) grantLone(S, g, V[0], d, true, R);
      else grantShared(S, g, d, V, R);
    }
    for (const pid of order) { const s = st.sub[pid]; if (s.door === 'passage') { grantPassage(S, g, pid, s.pass, R); ev(S, 'passage', { p: pid, pass: s.pass }, [pid]); } }
    for (const pid of order) { const s = st.sub[pid]; if (s.tailwind) { g.P[pid].crest--; grantSharedOne(S, g, pid, s.tailwind, R); ev(S, 'crest', { p: pid, power: 'tailwind', door: s.tailwind }); } }
    if (cor.shelf.length) { for (const id of cor.shelf) returnSpell(g, R, id); cor.shelf = []; }
    addLead(g, k.A_DOORS, 'doors');
    if (!openLoot(S, g, 'corridor')) startWorkshop(S, R);
  }

  /* ---- the Workshop: Brew, Gild, Feed, Cast (and Discard, to fix an over-full satchel, potion rack or book) */
  function startWorkshop(S, R) {
    const g = S.g, k = kOf(g), kp = g.keeper;
    if (kp && g.cstage >= 1) {
      if (g.creature === 'puddlewisp') { const x = randIngs(R, 1); addIngs(g, kp, x); ev(S, 'creature-power', { p: kp, power: 'puddle-gift' }); ev(S, 'gain-ings-private', { p: kp, ings: x }, [kp]); }
      if (g.creature === 'quillsquid') { const rv = rivals(g, kp), r = rv[R.int(rv.length)]; g.P[kp].intel['q' + g.ci] = { [r]: { spells: g.P[r].book.map(s => ({ id: s.id, gold: s.gold })) } }; ev(S, 'quill-ink', { p: kp, target: r, spells: g.P[r].book.map(s => ({ id: s.id, gold: s.gold })) }, [kp]); }
    }
    if (kp && g.cstage >= 2 && g.creature === 'lanterntoad') { addGlow(g, kp, 1, 'creature'); ev(S, 'creature-power', { p: kp, power: 'toad-glow', glow: 1 }); }
    g.cor.ready = {};
    openStep(S, 'workshop', g.order, k.T_WORKSHOP, takeLead(g));
  }
  const WS_OPS = ['brew', 'gild', 'feed', 'cast', 'discard'];
  function gildIngsOk(g, pid, l) {
    if (gildCheap(g, pid)) return l.length === kOf(g).GILD_COST_CHEAP;
    return l.length === kOf(g).GILD_COST && new Set(l).size === l.length;
  }
  function wsOp(S, pid, op, p, R) {
    const g = S.g, cor = g.cor, P = g.P[pid], k = kOf(g);
    if (cor.ready[pid]) bad('You are done in this Workshop.');
    switch (op) {
      case 'brew': {
        const id = String(p.recipe), pot = CONTENT.potions[id];
        if (!pot) bad('Unknown recipe.');
        if (P.pots.length >= potionCap(g)) bad('You can hold at most ' + potionCap(g) + ' potions.');
        let use = pot.recipe.slice(), root = false;
        if (Array.isArray(p.ings) && p.ings.length) {
          const l = p.ings.map(String);
          if (l.some(x => !ING.includes(x))) bad('Unknown ingredient.');
          const same = l.length === use.length && l.slice().sort().join() === use.slice().sort().join();
          if (!same) {
            if (p.rootcraft && P.house === 'fernhollow' && P.crest > 0 && l.length === 2) root = true;
            else if (keeperAt(g, pid, 3) && g.creature === 'puddlewisp' && l.length === use.length) {
              const a = use.slice(); let miss = 0; for (const x of l) if (!removeOne(a, x)) miss++;
              if (miss > 1) bad('Puddlewisp lets one ingredient be any type.');
            } else bad('That is not the recipe.');
            use = l;
          }
        }
        const tmp = P.ings.slice(); for (const x of use) if (!removeOne(tmp, x)) bad('You are missing ingredients for ' + pot.name + '.');
        P.ings = tmp;
        if (root) { P.crest--; ev(S, 'crest', { p: pid, power: 'rootcraft' }); }
        const made = addPotion(g, pid, id); P.st.brewed++;
        let first = false; if (!g.firstBrew[id]) { g.firstBrew[id] = { p: pid, cor: g.ci + 1 }; first = true; }
        ev(S, 'brew', { p: pid }); ev(S, 'brew-private', { p: pid, id, uid: made.uid, first }, [pid]);   // potion names are hidden: "first of the term" is told to the brewer and in the Chronicle
        return;
      }
      case 'gild': {
        const s = P.book.find(x => x.uid === p.spell);
        if (!s || s.gold) bad('Choose one of your plain spells to gild.');
        const l = Array.isArray(p.ings) ? p.ings.map(String) : [];
        if (!gildIngsOk(g, pid, l)) bad(gildCheap(g, pid) ? 'Gilding costs ' + k.GILD_COST_CHEAP + ' ingredients of any types.' : 'Gilding costs ' + k.GILD_COST + ' ingredients of different types.');
        const tmp = P.ings.slice(); for (const x of l) if (!removeOne(tmp, x)) bad('You do not have those ingredients.');
        P.ings = tmp;
        gildSpell(S, g, pid, s, 'workshop');
        return;
      }
      case 'feed': {
        const l = Array.isArray(p.ings) ? p.ings.map(String) : [];
        if (!l.length) bad('Choose ingredients to feed.');
        const tmp = P.ings.slice(); for (const x of l) if (!removeOne(tmp, x)) bad('You do not have those ingredients.');
        P.ings = tmp;
        const fav = CONTENT.creatures[g.creature].fav;
        let bond = 0;
        for (const x of l) bond += x === fav ? (g.modifier === 'hatchling' ? k.HATCH_FAV_BOND : k.FAV_BOND) : k.FEED_BOND;
        addBond(S, g, pid, bond);
        ev(S, 'feed', { p: pid, n: l.length, fav: l.filter(x => x === fav).length, bond });
        return;
      }
      case 'cast': {
        const s = P.book.find(x => x.uid === p.spell);
        if (!s) bad('You do not have that spell.');
        const e = spellFx(s.id, s.gold);
        if (e.timing !== 'C') bad(CONTENT.spells[s.id].name + ' is not a Corridor spell.');
        if (cor.casted[s.uid]) bad('Each Corridor spell once per Corridor.');
        const c = { target: null };
        if (e.fx === 'ings' && e.n) { const l = Array.isArray(p.ings) ? p.ings.map(String) : []; if (l.length !== e.n || l.some(x => !ING.includes(x))) bad('Choose ' + e.n + ' ingredient' + (e.n > 1 ? 's' : '') + '.'); c.ings = l; }
        cor.casted[s.uid] = true; s.shown = true;
        corridorSpell(S, g, pid, e, c, R);
        castEvent(S, g, pid, e, c, { when: 'workshop' });
        return;
      }
      case 'discard': {
        const items = Array.isArray(p.items) ? p.items.map(String) : [];
        for (const x of items) {
          if (x.startsWith('spell:')) { const i = P.book.findIndex(s => s.uid === x.slice(6)); if (i < 0) bad('No such spell.'); returnSpell(g, R, P.book[i].id); P.book.splice(i, 1); }
          else if (x.startsWith('ing:')) { if (!removeOne(P.ings, x.slice(4))) bad('No such ingredient.'); }
          else if (x.startsWith('pot:')) { const i = P.pots.findIndex(q => q.uid === x.slice(4)); if (i < 0) bad('No such potion.'); P.pots.splice(i, 1); }
          else bad('Unknown item.');
        }
        ev(S, 'discard', { p: pid, n: items.length });
        return;
      }
    }
    bad('Unknown Workshop action.');
  }
  function corridorSpell(S, g, pid, e, c, R) {
    switch (e.fx) {
      case 'sparks': addSparks(g, pid, e.n); break;
      case 'ings': { const l = (c.ings || []).concat(randIngs(R, e.rand || 0)); addIngs(g, pid, l); ev(S, 'gain-ings-private', { p: pid, ings: l }, [pid]); break; }
      case 'bond': addBond(S, g, pid, e.bond); break;
      case 'dawn': changeDusk(S, g, -e.dusk, pid, 'dawnflare'); addSparks(g, pid, e.sparks); break;
    }
  }
  STEP.workshop = {
    multi: true,
    validate() { return {}; },
    dflt() { return {}; },
    close(S, R) { workshopEnd(S, R); }
  };
  function ingValue(g, pid, ing) { const P = g.P[pid]; let v = 1; for (const id in CONTENT.potions) if (CONTENT.potions[id].recipe.includes(ing)) v += 0.5; if (ing === CONTENT.creatures[g.creature].fav) v += 1; v -= countOf(P.ings, ing) * 0.6; return v; }
  function enforceCaps(S, g, R) {
    for (const pid of g.order) {
      const P = g.P[pid];
      while (P.ings.length > satchelCap(g)) { let wi = 0, wv = 1e9; const dup = P.ings.some(x => countOf(P.ings, x) > 1); P.ings.forEach((x, i) => { if (dup && countOf(P.ings, x) < 2) return; const v = ingValue(g, pid, x); if (v < wv) { wv = v; wi = i; } }); P.ings.splice(wi, 1); ev(S, 'cap-discard', { p: pid, what: 'ingredient' }); }
      while (P.pots.length > potionCap(g)) { let wi = 0; P.pots.forEach((x, i) => { if ((POTION_V[x.id] || 3) < (POTION_V[P.pots[wi].id] || 3)) wi = i; }); P.pots.splice(wi, 1); ev(S, 'cap-discard', { p: pid, what: 'potion' }); }
      while (P.book.length > bookCap(g)) { let wi = 0, wv = 1e9; P.book.forEach((s, i) => { const v = (s.gold ? 3 : 0) + (CONTENT.spells[s.id].rarity === 'rare' ? 2 : 0); if (v < wv) { wv = v; wi = i; } }); returnSpell(g, R, P.book[wi].id); P.book.splice(wi, 1); ev(S, 'cap-discard', { p: pid, what: 'spell' }); }
      clampSparks(g, pid);
      if (new Set(P.ings).size >= ambK(g).collector) P.st.collector = true;
    }
  }
  function workshopEnd(S, R) {
    const g = S.g, k = kOf(g);
    enforceCaps(S, g, R);
    ev(S, 'workshop-end', { n: g.ci + 1 });
    if (g.villain === 'moth') {
      const who = g.order.filter(p => g.P[p].pots.length >= k.MOTH_MIN && !gloamed(g, p));
      if (who.length) { openStep(S, 'hunger', who, k.T_HUNGER, 0); return; }
    }
    corridorEnd(S, R);
  }
  function corridorEnd(S, R) {
    const g = S.g;
    g.lead = (g.lead + 1) % g.N;
    g.cor = null;
    if (g.ci + 1 < g.nch) beginChallenge(S, R, g.ci + 1); else beginFinale(S, R);
  }

  /* ------------------------------------------------------------------ the Long Bell */
  function finAvail(g, pid) { return g.fin.res[pid]; }
  function heartPerDie(g) { const k = kOf(g); return k.HEART_PER_DIE + (k.VILLAIN_HEART[g.villain] || 0) + (g.modifier === 'longnight' ? k.LONGNIGHT_HEART : 0); }   // smaller for the villains who already weaken your dice
  function beginFinale(S, R) {
    const g = S.g, k = kOf(g), N = g.N;
    S.phase = 'finale'; g.t = 2 * g.nch + 1;
    const lead = Math.max(...g.order.map(p => g.P[p].glow));
    const fin = g.fin = { toll: 0, tolls: g.modifier === 'longnight' ? k.LONGNIGHT_TOLLS : k.TOLLS, heart: 0, heartMax: 0, res: {}, start: {}, why: {}, dmg: {}, log: [], used: {}, overcap: {}, gloam: {}, puddle: {}, shards: {}, over: false, fallen: false, lastLight: [], rd: null };
    for (const pid of g.order) {
      const P = g.P[pid], why = {};
      why.base = k.RESOLVE_BASE;
      why.gold = Math.min(k.GOLD_RESOLVE_MAX, P.book.filter(s => s.gold).length);
      why.creature = keeperAt(g, pid, 3) && g.creature === 'lanterntoad' ? k.TOAD_RESOLVE : 0;
      why.underdog = Math.min(k.UNDERDOG_MAX, Math.floor((lead - P.glow) / k.UNDERDOG_STEP));
      why.night = g.modifier === 'longnight' ? k.LONGNIGHT_RESOLVE : 0;
      fin.res[pid] = sum(Object.values(why)); fin.start[pid] = fin.res[pid]; fin.why[pid] = why; fin.dmg[pid] = 0; fin.used[pid] = {}; fin.shards[pid] = 0;
    }
    const total = sum(g.order.map(p => fin.res[p]));
    fin.perDie = heartPerDie(g);
    fin.heart = fin.heartMax = Math.floor(fin.perDie * total) + N * g.dusk;   // RULES v2 §10.2
    g.snaps.prefin = standings(g);
    ev(S, 'finale', { heart: fin.heart, perDie: fin.perDie, totalResolve: total, dusk: g.dusk, tolls: fin.tolls, resolve: Object.assign({}, fin.res), why: JSON.parse(JSON.stringify(fin.why)) });
    nextToll(S, R);
  }
  function nextToll(S, R) {
    const g = S.g, fin = g.fin, k = kOf(g);
    fin.toll++;
    if (fin.toll > fin.tolls) return endFinale(S, R, false);
    const prev = fin.log[fin.log.length - 1];
    let requiem = [];
    if (g.villain === 'choir' && prev) { const mx = Math.max(...g.order.map(p => prev.dmg[p] || 0)); if (mx > 0) requiem = g.order.filter(p => (prev.dmg[p] || 0) === mx); }
    fin.rd = { n: fin.toll, commit: {}, casts: {}, tw: {}, rolls: {}, hushed: {}, hexed: {}, bonus: {}, requiem, hunted: [], swarm: [], stage: 'commit', revealed: false };
    ev(S, 'toll', { n: fin.toll, of: fin.tolls, heart: fin.heart, requiem });
    openStep(S, 'commit', g.order, k.T_FIN_CHOOSE, takeLead(g) + k.A_OMEN);
  }
  function finCastCtx(S, g, pid, when) {
    const fin = g.fin, rd = fin.rd;
    return {
      when, noSpells: rd.requiem.includes(pid), noQuick: when === 'FQ' && !!rd.hushed[pid], finaleUsed: fin.used[pid], finaleTimes: keeperAt(g, pid, 3) && g.creature === 'quillsquid' ? 2 : 1,
      allowFx: e => finAllowed(g, pid, e, when),
      params: (e, c0) => finParams(g, pid, e, c0, when)
    };
  }
  /* RULES v2 §7/§8: in the Long Bell only QUICK spells (each once) and potions with a finale entry */
  function finAllowed(g, pid, e, when) {
    if (e.kind === 'creature' || e.kind === 'crest') return false;
    if (e.kind === 'potion') return when === 'FP' ? ['owlsight', 'hushwater', 'glowdrop'].includes(e.id) : ['steadyhand', 'brightflask', 'thornwater'].includes(e.id);
    if (when !== 'FQ' || e.timing !== 'Q') return false;
    const r = g.fin.rd.rolls[pid];
    if (['reroll', 'set', 'steadfast'].includes(e.fx)) return !!(r && r.dice.length);
    return ['bonus', 'hex', 'hexAll', 'starfall'].includes(e.fx);
  }
  function finParams(g, pid, e, c0, when) {
    const r = {}, roll = g.fin.rd.rolls[pid];
    const ownRef = x => roll && /^d\d+$/.test(x) && +x.slice(1) < roll.dice.length;
    switch (e.fx) {
      case 'watch': { const t = Array.isArray(c0.targets) ? c0.targets : (c0.target ? [c0.target] : []); if (t.length !== 1) bad('Choose one rival whose commitment you will see.'); r.targets = [rivalParam(g, pid, t[0])]; break; }
      case 'hush': case 'hex': r.target = rivalParam(g, pid, c0.target); break;
      case 'reroll': { const l = Array.isArray(c0.refs) ? Array.from(new Set(c0.refs.map(String))) : []; if (!l.length || l.length > e.n || !l.every(ownRef)) bad('Choose up to ' + e.n + ' of your Moon dice.'); r.refs = l; break; }
      case 'set': { const l = Array.isArray(c0.sets) ? c0.sets : []; if (!l.length || l.length > e.n) bad('Set up to ' + e.n + ' dice.'); r.sets = l.map(s => { if (!ownRef(String(s.ref))) bad('Set your own Moon dice.'); return { ref: String(s.ref), face: intIn(s.face, 1, 12, 'Face 1–12.') }; }); break; }
    }
    return r;
  }
  STEP.commit = {
    validate(S, pid, p) {
      const g = S.g, fin = g.fin;
      const casts = validateCasts(S, g, pid, p.casts, finCastCtx(S, g, pid, 'FP'));
      return { dice: intIn(p.dice == null ? 0 : p.dice, 0, fin.res[pid], 'Commit 0 to ' + fin.res[pid] + ' Moon dice.'), casts };
    },
    dflt(S, pid) { const fin = S.g.fin, left = fin.tolls - fin.toll + 1; return { dice: Math.ceil(fin.res[pid] / Math.max(1, left)), casts: [], auto: true }; },
    close(S, R, st) {
      const g = S.g, rd = g.fin.rd;
      for (const pid of g.order) { const s = st.sub[pid]; rd.commit[pid] = s.dice; rd.casts[pid] = s.casts || []; }
      rd.stage = 'peek';
      finAdvance(S, R);
    }
  };
  function validateFinTweak(S, g, pid, p) {
    const P = g.P[pid], roll = g.fin.rd.rolls[pid];
    const rerolls = Array.isArray(p.rerolls) ? Array.from(new Set(p.rerolls.map(String))) : [];
    for (const r of rerolls) if (!roll || !/^d\d+$/.test(r) || +r.slice(1) >= roll.dice.length) bad('Reroll your own Moon dice.');
    if (rerolls.length > P.sparks) bad('Not enough Sparks.');
    const casts = validateCasts(S, g, pid, (p.casts || []).filter(c => !(c && c.src === 'creature' && c.power === 'crerollall')), finCastCtx(S, g, pid, 'FQ'));
    let puddle = false;
    if ((p.casts || []).some(c => c && c.src === 'creature' && c.power === 'crerollall')) {
      if (!(keeperAt(g, pid, 3) && g.creature === 'puddlewisp') || g.fin.puddle[pid] || !roll) bad('That power is not available.');
      puddle = true;
    }
    return { rerolls, casts, puddle };
  }
  function finAdvance(S, R) {
    const g = S.g, fin = g.fin, rd = fin.rd, k = kOf(g);
    if (rd.stage === 'peek') {
      rd.stage = 'reveal';
      const watchers = [], info = {};
      for (const pid of g.order) {
        const t = [].concat(...rd.casts[pid].filter(c => (effectOf(g, pid, c) || {}).fx === 'watch').map(c => c.targets || [])); if (!t.length) continue;   // RULES §8: Owlsight sees ONE rival's commitment
        watchers.push(pid); info[pid] = {}; for (const x of t) info[pid][x] = { dice: rd.commit[x] };
      }
      if (watchers.length) { rd.info = info; openStep(S, 'peek', watchers, k.T_REACT, 0, { info }); return; }
    }
    if (rd.stage === 'reveal') {
      rd.stage = 'tweak';
      finReveal(S, g, R);
      finRoll(S, g, R);
      if (!g.order.some(p => finCanTweak(g, p))) { rd.tw = {}; ev(S, 'tweak-skip', { toll: fin.toll }); rd.stage = 'strike'; return finStrike(S, g, R); }
      openStep(S, 'tweak', g.order, k.T_FIN_TWEAK, takeLead(g));
      return;
    }
    if (rd.stage === 'tweak') { rd.stage = 'strike'; return finStrike(S, g, R); }
  }
  function finCanTweak(g, pid) {
    const P = g.P[pid], fin = g.fin;
    if (P.sparks > 0 && fin.rd.rolls[pid]) return true;
    if (P.pots.length) return true;
    if (!fin.rd.requiem.includes(pid) && P.book.some(s => CONTENT.spells[s.id].timing === 'Q' && (fin.used[pid][s.uid] || 0) < (keeperAt(g, pid, 3) && g.creature === 'quillsquid' ? 2 : 1))) return true;
    if (keeperAt(g, pid, 3) && g.creature === 'puddlewisp' && !fin.puddle[pid] && fin.rd.rolls[pid]) return true;
    return false;
  }
  function finReveal(S, g, R) {
    const fin = g.fin, rd = fin.rd, k = kOf(g), order = priority(g), all = [];
    for (const pid of order) for (const c of rd.casts[pid]) { const e = effectOf(g, pid, c); if (!e) continue; all.push({ pid, e, c }); finSpend(S, g, pid, e); }
    for (const { pid, e, c } of all) {
      if (e.fx === 'glow') addGlow(g, pid, e.n, 'potions');
      castEvent(S, g, pid, e, c, { when: 'commit' });
    }
    for (const { pid, e, c } of all) if (e.fx === 'hush') { const v = landHex(S, g, rd.hexed, pid, c.target, e.id, null); if (v) { rd.hushed[v] = true; ev(S, 'hex', { p: pid, target: v, n: 0, id: e.id }); } }
    for (const pid of g.order) rd.commit[pid] = Math.min(rd.commit[pid], fin.res[pid]);
    const cm = g.order.map(p => rd.commit[p]);
    if (g.villain === 'moth' && Math.min(...cm) !== Math.max(...cm)) {
      const mn = Math.min(...cm);
      for (const p of g.order) if (rd.commit[p] === mn && fin.res[p] - rd.commit[p] >= 1) { fin.res[p]--; rd.swarm.push(p); }
    }
    if (g.villain === 'gloam') { const mx = Math.max(...cm); if (mx >= 1) rd.hunted = g.order.filter(p => rd.commit[p] === mx); }
    rd.revealed = true;
    rd.revealAt = (g.now || 0) + K.REVEAL_DELAY + (g.lead_ms || 0);
    ev(S, 'commit', { n: fin.toll, commit: Object.assign({}, rd.commit), swarm: rd.swarm.slice(), hunted: rd.hunted.slice(), casts: Object.fromEntries(g.order.map(p => [p, all.filter(x => x.pid === p).map(x => ({ src: x.c.src, id: x.e.id }))])) });
    addLead(g, k.A_REVEAL, 'reveal');
  }
  function finSpend(S, g, pid, e) {
    const P = g.P[pid], fin = g.fin;
    if (e.kind === 'spell') { fin.used[pid][e.uid] = (fin.used[pid][e.uid] || 0) + 1; const s = P.book.find(x => x.uid === e.uid); if (s) s.shown = true; }
    else if (e.kind === 'potion') { const i = P.pots.findIndex(x => x.uid === e.uid); if (i >= 0) P.pots.splice(i, 1); }
  }
  function eclipseFaces(g, pid) {
    const fin = g.fin, rd = fin.rd, f = [1];
    if (rd.hunted.includes(pid)) f.push(2);
    if (g.villain === 'crown') { const a = Math.min(3, g.P[pid].ash); for (let i = 2; i <= 1 + a; i++) if (!f.includes(i)) f.push(i); }
    return f;
  }
  function finRoll(S, g, R) {
    const fin = g.fin, rd = fin.rd;
    for (const pid of g.order) {
      const n = rd.commit[pid]; fin.res[pid] -= n;
      if (!n) continue;
      const r = newRoll(R, n, 12);
      if (keeperAt(g, pid, 3) && g.creature === 'bramblewump') { const ef = eclipseFaces(g, pid); const i = r.dice.findIndex(f => ef.includes(f)); if (i >= 0) { const was = r.dice[i]; r.dice[i] = R.d(12); ev(S, 'creature-power', { p: pid, power: 'bramble-eclipse', was, now: r.dice[i] }); } }
      rd.rolls[pid] = r;
    }
    ev(S, 'moon-roll', { n: fin.toll, rolls: Object.fromEntries(Object.keys(rd.rolls).map(p => [p, rd.rolls[p].dice.slice()])), res: Object.assign({}, fin.res) });
    addLead(g, kOf(g).A_ROLL, 'roll');
  }
  function finStrike(S, g, R) {
    const fin = g.fin, rd = fin.rd, k = kOf(g), order = priority(g), effs = [];
    for (const pid of order) {
      const t = rd.tw[pid]; if (!t) continue;
      if (t.rerolls.length) { addSparks(g, pid, -t.rerolls.length); for (const ref of t.rerolls) rd.rolls[pid].dice[+ref.slice(1)] = R.d(12); ev(S, 'spark-reroll', { p: pid, n: t.rerolls.length }); }
      if (t.puddle) { fin.puddle[pid] = true; const r = rd.rolls[pid]; r.dice = r.dice.map(() => R.d(12)); ev(S, 'creature-power', { p: pid, power: 'puddle-reroll' }); }
      for (const c of t.casts) { const e = effectOf(g, pid, c); if (!e) continue; finSpend(S, g, pid, e); effs.push({ pid, e, c }); castEvent(S, g, pid, e, c, { when: 'tweak' }); }
    }
    for (const x of effs) if (x.e.fx === 'reroll') { const r = rd.rolls[x.pid]; const refs = x.e.n >= 99 && !x.c.refs ? r.dice.map((_, i) => 'd' + i) : x.c.refs; for (const ref of refs) r.dice[+ref.slice(1)] = R.d(12); }
    for (const x of effs) if (x.e.fx === 'set') for (const s of x.c.sets) rd.rolls[x.pid].dice[+s.ref.slice(1)] = s.face;
    for (const x of effs) if (x.e.fx === 'starfall') { let r = rd.rolls[x.pid]; if (!r) r = rd.rolls[x.pid] = { dice: [], sides: 12, nat: [], extra: [], chains: [], noSurge: false, sf: null, bonus: 0, hex: 0 }; for (let i = 0; i < x.e.n; i++) r.extra.push(R.d(12)); }
    for (const x of effs) if (x.e.fx === 'steadfast' && rd.rolls[x.pid]) rd.rolls[x.pid].sf = { faces: x.e.faces, to: x.e.to };
    const landed = [];   // hexes: Priority order of casters, hex cap per toll
    for (const x of effs) {
      if (x.e.fx !== 'hex' && x.e.fx !== 'hexAll') continue;
      const targets = x.e.fx === 'hexAll' ? rivals(g, x.pid) : [x.c.target];
      for (const t of targets) { const v = landHex(S, g, rd.hexed, x.pid, t, x.e.id, null); if (v) landed.push({ x, victim: v }); }
    }
    for (const l of landed) if (l.x.e.noSurge && rd.rolls[l.victim]) rd.rolls[l.victim].blockSurge = true;
    const dmg = {}, raw = {};
    for (const pid of g.order) {
      const r = rd.rolls[pid];
      if (!r) { dmg[pid] = 0; raw[pid] = 0; continue; }
      surgeRoll(g, pid, r, R);
      if (r.surges) { g.P[pid].st.surges += r.surges; ev(S, 'surge', { p: pid, n: r.surges, chains: r.chains.map(c => c.slice()), label: 'moon' }); }
      const ef = eclipseFaces(g, pid), moss = keeperAt(g, pid, 3) && g.creature === 'mosshorn';
      const toad = keeperAt(g, pid, 3) && g.creature === 'lanterntoad';
      const val = f => (r.sf && (ef.includes(f) || r.sf.faces.includes(f))) ? r.sf.to : ef.includes(f) ? 0 : (g.villain === 'warden' && f >= 2 && f <= 4) ? 0 : (f === 12 && toad) ? k.TOAD_FULLMOON : f;
      const bonusVal = f => f === 1 ? 0 : (g.villain === 'warden' && f >= 2 && f <= 4) ? 0 : (f === 12 && toad) ? k.TOAD_FULLMOON : f;   // bonus Moon dice never Eclipse
      let s = 0;
      for (const f of r.dice) s += val(f);
      for (const f of r.extra) s += bonusVal(f);
      for (const c of r.chains) for (const f of c) s += bonusVal(f) + r.bplus;
      const halve = !r.sf && !moss && r.dice.some(f => ef.includes(f));
      if (halve) s = Math.floor(s / 2);
      r.halved = halve; r.eclipse = ef.slice();
      raw[pid] = s;
    }
    for (const pid of g.order) {
      let d = raw[pid];
      if (rd.commit[pid] >= 1 && keeperAt(g, pid, 3) && g.creature === 'thunderlark') d += k.LARK_FINALE;
      dmg[pid] = d;
    }
    for (const x of effs) if (x.e.fx === 'bonus') dmg[x.pid] += x.e.n;
    for (const { x, victim } of landed) {
      const n = x.e.n + hexPlus(g, x.pid);
      dmg[victim] = Math.max(0, dmg[victim] - n); g.P[x.pid].st.hexes++;
      ev(S, 'hex', { p: x.pid, target: victim, n, id: x.e.id });
    }
    for (const pid of g.order) dmg[pid] = Math.max(0, dmg[pid]);
    for (const pid of g.order) { fin.dmg[pid] += dmg[pid]; const st = g.P[pid].st; st.finDmg += dmg[pid]; if (dmg[pid] > st.bestToll) st.bestToll = dmg[pid]; const r = rd.rolls[pid]; if (r) { const longest = Math.max(0, ...r.chains.map(c => c.length)); if (longest > st.chain) st.chain = longest; if (dmg[pid] > st.biggest) st.biggest = dmg[pid]; } }
    const total = sum(g.order.map(p => dmg[p]));
    const before = fin.heart;
    fin.heart -= total;
    const mx = Math.max(...g.order.map(p => dmg[p]));
    const top = mx > 0 ? g.order.filter(p => dmg[p] === mx) : [];
    for (const p of top) g.P[p].st.tollTop++;
    const blows = g.order.map(p => ({ p, dmg: dmg[p] })).sort((a, b) => a.dmg - b.dmg || g.order.indexOf(a.p) - g.order.indexOf(b.p));
    const entry = { n: fin.toll, dmg, raw, commit: Object.assign({}, rd.commit), heartBefore: before, heartAfter: fin.heart, top, rolls: Object.fromEntries(Object.keys(rd.rolls).map(p => [p, { dice: rd.rolls[p].dice.slice(), extra: rd.rolls[p].extra.slice(), chains: rd.rolls[p].chains.map(c => c.slice()), halved: !!rd.rolls[p].halved }])) };
    const broke = fin.heart <= 0;
    if (!broke && top.length) { entry.shard = {}; for (const p of top) { entry.shard[p] = addGlow(g, p, roundHalfUp(k.SHARD / top.length), 'shards'); fin.shards[p] += entry.shard[p]; } }
    fin.log.push(entry);
    ev(S, 'strike', Object.assign({ blows, total, broke }, entry));
    for (const p of g.order) clampSparks(g, p);
    addLead(g, k.A_STRIKE, 'strike');
    if (broke) { fin.fallen = true; fin.lastLight = top; return endFinale(S, R, true); }
    nextToll(S, R);
  }
  function endFinale(S, R, fallen) {
    const g = S.g, fin = g.fin, k = kOf(g), rows = {};
    fin.over = true; fin.fallen = fallen;
    for (const pid of g.order) {
      const row = rows[pid] = { shards: fin.shards[pid] || 0 };
      row.valor = addGlow(g, pid, Math.floor(fin.dmg[pid] / k.VALOR_DIV), 'valor');
      if (fallen && fin.lastLight.includes(pid)) row.lastLight = addGlow(g, pid, roundHalfUp(k.LAST_LIGHT / fin.lastLight.length), 'lastLight');
      const left = fin.res[pid];
      row.unspent = left ? addGlow(g, pid, fallen ? left * k.UNSPENT_WIN : -left * k.UNSPENT_LOSE, 'unspent') : 0;
    }
    ev(S, fallen ? 'last-light' : 'villain-endures', { toll: fin.toll, lastLight: fin.lastLight.slice(), rows, dmg: Object.assign({}, fin.dmg) });
    reckoning(S, R);
  }

  /* ------------------------------------------------------------------ the Reckoning */
  /* the Ambition numbers for this term's length, and the card text with those numbers in it */
  function ambK(g) { const k = kOf(g), x = k.AMB_LENGTH[g.nch]; return x ? Object.assign({}, k.AMB, x) : k.AMB; }
  function ambText(g, id) {
    const base = CONTENT.ambitions[id].text, a = K.AMB, b = ambK(g);
    if (id === 'shadow') return base.replace(/\d+ of the \d+ Corridors/, Math.max(1, g.nch - b.shadowMiss) + ' of the ' + g.nch + ' Corridors');
    if (a[id] == null || a[id] === b[id]) return base;
    return base.replace(new RegExp('(^|[^0-9])' + a[id] + '(?![0-9])'), (m, p) => p + b[id]).replace(/\b1 potions\b/, '1 potion').replace(/\b1 or more gold spells/, 'a gold spell').replace(/in 1 or more challenges/, 'in a challenge').replace(/\b1 or more Bounties/, 'a Bounty');
  }
  function ambitionMet(g, pid, id) { const pr = ambitionProgress(g, pid, id); return pr.have >= pr.need; }
  function ambitionProgress(g, pid, id) {
    const P = g.P[pid], st = P.st, A = ambK(g);
    switch (id) {
      case 'alchemist': return { have: st.brewed, need: A.alchemist };
      case 'spellwright': return { have: P.book.filter(s => s.gold).length, need: A.spellwright };
      case 'beastfriend': return { have: P.bond, need: A.beastfriend };
      case 'champion': return { have: st.firsts, need: A.champion };
      case 'steady': return { have: st.tops, need: A.steady };
      case 'comeback': { const ok = st.lastAt.some(i => st.firstAt.some(j => j > i)); return { have: ok ? 1 : 0, need: 1, last: st.lastAt.length > 0 }; }
      case 'shadow': return { have: st.alone, need: Math.max(1, g.nch - A.shadowMiss), failed: st.shared > A.shadowMiss };
      case 'gambler': return { have: Math.min(1, st.gambler), need: 1 };
      case 'lightbringer': return { have: st.tollTop, need: A.lightbringer };
      case 'collector': return { have: st.collector ? A.collector : new Set(P.ings).size, need: A.collector };
      case 'daredevil': return { have: st.surges, need: A.daredevil };
      case 'bountyhunter': return { have: st.bounties, need: A.bountyhunter };
      case 'nightowl': return { have: st.bestToll, need: A.nightowl };
      case 'dawnbringer': return { have: st.duskDown + Math.min(A.dawnflareMax, st.flareDown), need: A.dawnbringer };
    }
    return { have: 0, need: 1 };
  }
  function reckoning(S, R) {
    const g = S.g, k = kOf(g), fin = g.fin;
    let keeper = null;
    if (g.keeper && g.cstage > 0) { const pride = k.KEEPER_PRIDE[g.cstage] || 0; addGlow(g, g.keeper, pride, 'keeper'); keeper = { p: g.keeper, stage: g.cstage, pride }; }
    ev(S, 'keeper-pride', { keeper });
    const reveal = g.order.slice().sort((a, b) => g.P[a].glow - g.P[b].glow || g.order.indexOf(a) - g.order.indexOf(b));
    const ambs = [];
    for (const pid of reveal) {
      const P = g.P[pid], met = ambitionMet(g, pid, P.amb);
      if (met) addGlow(g, pid, k.AMBITION_GLOW, 'ambition');
      ambs.push({ p: pid, id: P.amb, met, progress: ambitionProgress(g, pid, P.amb) });
      ev(S, 'ambition', { p: pid, id: P.amb, met, glow: met ? k.AMBITION_GLOW : 0 });
    }
    // final standings and tie-breaks: Glow, challenge wins, finale damage, Bond, then a Lantern roll-off
    const key = p => [g.P[p].glow, g.P[p].st.firsts, fin ? fin.dmg[p] : 0, g.P[p].bond];
    let ids = g.order.slice().sort((a, b) => cmpTb(key(b), key(a)));
    const rolloff = {};
    const out = [];
    let i = 0;
    while (i < ids.length) {
      let j = i + 1; while (j < ids.length && cmpTb(key(ids[j]), key(ids[i])) === 0) j++;
      let grp = ids.slice(i, j);
      if (grp.length > 1) {
        const ordered = [];
        let rest = grp.slice(), guard = 0;
        while (rest.length > 1 && guard++ < 60) {
          const roll = {}; for (const p of rest) { roll[p] = R.d(12); (rolloff[p] = rolloff[p] || []).push(roll[p]); }
          const mx = Math.max(...rest.map(p => roll[p]));
          const win = rest.filter(p => roll[p] === mx);
          if (win.length === 1) { ordered.push(win[0]); rest = rest.filter(p => p !== win[0]); }
        }
        grp = ordered.concat(rest);
      }
      out.push(...grp); i = j;
    }
    const standings = out.map((p, n) => ({ p, place: n + 1, glow: g.P[p].glow, by: Object.assign({}, g.P[p].glowBy), firsts: g.P[p].st.firsts, finDmg: fin ? fin.dmg[p] : 0, bond: g.P[p].bond, ambition: g.P[p].amb, met: ambs.find(a => a.p === p).met, house: g.P[p].house }));
    const winner = out[0];
    g.result = { standings, winner, keeper, ambitions: ambs, rolloff: Object.keys(rolloff).length ? rolloff : null, fallen: fin ? fin.fallen : false, lastLight: fin ? fin.lastLight.slice() : [] };
    g.result.chronicle = chronicle(S, g);
    S.phase = 'over'; S.winner = winner; S.step = null;
    ev(S, 'winner', { p: winner, standings: standings.map(s => ({ p: s.p, glow: s.glow, place: s.place })), rolloff: g.result.rolloff });
  }

  /* ------------------------------------------------------------------ the Chronicle (generated from the log and stats) */
  function chronicle(S, g) {
    const name = p => nameOf(S, p), fin = g.fin, res = g.results || [];
    const heads = res.map((r, i) => {
      const id = r.id, ws = g.order.filter(p => r.pos[p] === 1);
      const evs = S.log.filter(e => e.ci === i);
      let line = ws.map(name).join(' and ') + (ws.length > 1 ? ' shared ' : ' won ') + CONTENT.challenges[id].name + '.';
      const wake = evs.find(e => e.t === 'golem-wakes'); if (wake) line = 'The golem woke at ' + wake.snore + ' snores' + (wake.caught.length ? ', catching ' + wake.caught.map(name).join(' and ') + ' with full bags' : '') + '. ' + line;
      const per = evs.filter(e => e.t === 'perfect20'); if (per.length) line += ' ' + per.map(e => name(e.p)).join(' and ') + ' stirred a Perfect 20.';
      const duel = evs.filter(e => e.t === 'duel'); const pr = {}; for (const e of duel) for (const x of e.attacks) if (x.res === 'parry') pr[x.b] = (pr[x.b] || 0) + 1;
      const tp = Object.keys(pr).sort((a, b) => pr[b] - pr[a])[0]; if (tp && pr[tp] >= 2) line += ' ' + name(tp) + ' parried ' + pr[tp] + ' attacks.';
      const wg = evs.find(e => e.t === 'wager'); if (wg) { const ex = g.order.filter(p => wg.guesses[p] === wg.actual); if (ex.length) line += ' ' + ex.map(name).join(' and ') + ' counted the stars exactly (' + wg.actual + ').'; }
      const bs = evs.find(e => e.t === 'beast'); if (bs) line += ' The beast craved ' + CONTENT.ingredients[bs.craving].name + '.';
      const tg = evs.find(e => e.t === 'tug'); if (tg) { const ex = g.order.filter(p => tg.targets[p] === tg.sky); line += ' The sky settled at ' + tg.sky + (ex.length ? ', exactly where ' + ex.map(name).join(' and ') + ' wanted it' : '') + '.'; }
      const scores = g.order.map(p => r.score[p]).sort((a, b) => b - a);
      return { id, n: i + 1, winners: ws, line, margin: scores.length > 1 ? scores[0] - scores[1] : 0 };
    });
    const best = (f, min) => { let b = null, v = min == null ? 0 : min; for (const p of g.order) { const x = f(p); if (x > v) { v = x; b = p; } } return b ? { p: b, v } : null; };
    const moments = {
      longestSurge: best(p => g.P[p].st.chain),
      mostFizzles: best(p => g.P[p].st.fizzles),
      biggestBlow: best(p => g.P[p].st.biggest),
      mostHexes: best(p => g.P[p].st.hexes),
      bestToll: best(p => g.P[p].st.bestToll),
      closest: heads.length ? heads.slice().sort((a, b) => a.margin - b.margin)[0] : null
    };
    const sup = {}, used = {};
    const cands = [
      ['Golem Whisperer', p => (S.log.filter(e => e.t === 'pantry-slip' && e.who.includes(p)).length ? 1 : 0)],
      ['Bravest Crash', p => g.P[p].st.fizzles],
      ['Silver Tongue', p => S.log.filter(e => e.t === 'wager' && e.score[p] >= 10).length],
      ['Gold Leaf', p => g.P[p].st.gilded],
      ['Surge Chaser', p => g.P[p].st.surges],
      ['Lantern of Patience', p => g.P[p].sparks],
      ['The Unshushable', p => S.log.filter(e => e.t === 'whisper' && e.p === p).length],
      ['Bell Breaker', p => fin ? fin.dmg[p] : 0],
      ['Friend of Beasts', p => g.P[p].bond],
      ['Dawnkeeper', p => g.P[p].st.duskDown],
      ['Spell Scholar', p => g.P[p].book.filter(s => s.gold).length],
      ['Wandering Shadow', p => g.P[p].st.alone]
    ];
    for (const p of g.order) {
      let pick = null, pv = -1;
      for (const [title, f] of cands) { if (used[title]) continue; const v = f(p); const others = Math.max(0, ...g.order.filter(q => q !== p).map(f)); const score = v - others * 0.5; if (v > 0 && score > pv) { pv = score; pick = title; } }
      if (!pick) pick = 'Steady Lantern';
      used[pick] = true; sup[p] = pick;
    }
    return {
      title: 'The Lantern Cup, Term of ' + CONTENT.villains[g.villain].name.replace(/^The /, 'the '),
      villain: g.villain, creature: g.creature, modifier: g.modifier, at: S.at, seed: g.seed,
      players: g.order.map(p => ({ p, name: name(p), house: g.P[p].house, avatar: (S.players.find(x => x.id === p) || {}).avatar || null })),
      headlines: heads, moments,
      recipes: Object.keys(g.firstBrew).map(id => ({ id, p: g.firstBrew[id].p, name: name(g.firstBrew[id].p) + '\u2019s ' + CONTENT.potions[id].name, cor: g.firstBrew[id].cor })),
      diary: g.diary.slice(), keeper: g.keeper, stage: g.cstage,
      bell: fin ? { heart: fin.heartMax, tolls: fin.log.map(t => ({ n: t.n, dmg: t.dmg, before: t.heartBefore, after: t.heartAfter, shard: t.shard || null })), fallen: fin.fallen, lastLight: fin.lastLight.slice() } : null,
      halfway: g.snaps.half || null, first: g.snaps.c1 || null, superlatives: sup
    };
  }

  /* ------------------------------------------------------------------ actions */
  const STALE = { stale: true };
  const LOBBY_KINDS = ['join', 'leave', 'rename', 'avatar', 'kick', 'start', 'rematch', 'tap', 'pause', 'pace'];
  const SYSTEM_ONLY = ['bot', 'timeout'];
  const UNTIMED = { brief: 1, term: 1, talk: 1 };   // steps with nothing to choose, only a Ready light
  function closeStep(S, R, timedOut) {
    const st = S.step, H = STEP[st.type];
    st.auto = {};
    for (const pid of st.who) if (!st.done[pid]) {
      if (!H.multi) {
        let d = H.dflt(S, pid, R);
        if (H.safe) { try { S.step = st; d = H.validate(S, pid, Object.assign({}, d), R); } catch (e) { d = H.safe(S, pid, R); } }
        st.sub[pid] = d;
      }
      st.done[pid] = true; st.auto[pid] = true;
      // RULES §4 Ghost: only a missed CHOICE counts. Reading a brief to the end, or crafting without tapping Ready, does not.
      if (timedOut && S.g && S.g.P[pid] && !UNTIMED[st.type] && !(H.multi && S.g.cor && S.g.cor.acts[pid])) S.g.P[pid].missed++;
    }
    S.step = null;
    S.prevStep = { id: st.id, type: st.type, auto: Object.keys(st.auto) };
    H.close(S, R, st);
  }
  function stepAction(S, a, R) {
    const st = S.step, pid = a.player, p = a.payload || {};
    if (!st) bad('Nothing to choose right now.');
    if (p.step != null && Number(p.step) !== st.id) bad('That choice was for an earlier step.');
    if (!S.g || !S.g.P[pid]) bad('You are not playing in this game.');
    const H = STEP[st.type];
    if (!st.who.includes(pid)) bad('Nothing for you to choose right now.');
    if (st.done[pid]) bad('You have already locked in.');
    if (H.multi) {
      if (a.kind !== 'ready') bad('Use the Workshop actions, then Ready.');
      S.g.cor.ready[pid] = true; st.done[pid] = true; S.g.P[pid].missed = 0;
      ev(S, 'ws-ready', { p: pid });
      if (allDone(S)) closeStep(S, R, false);
      return;
    }
    st.sub[pid] = H.validate(S, pid, p, R);
    st.done[pid] = true;
    S.g.P[pid].missed = 0;
    if (allDone(S)) closeStep(S, R, false);
  }
  function workshopAction(S, a, R) {
    const st = S.step, pid = a.player, p = a.payload || {};
    if (!st || st.type !== 'workshop') bad('The Workshop is closed.');
    if (!st.who.includes(pid) || st.done[pid]) bad('You are done in this Workshop.');
    if (p.step != null && Number(p.step) !== st.id) bad('That was for an earlier Workshop.');
    if (a.kind === 'ws') {
      const ops = Array.isArray(p.ops) ? p.ops : [];
      if (ops.length > 24) bad('Too many Workshop actions at once.');
      for (const o of ops) { if (!o || !WS_OPS.includes(o.op)) bad('Unknown Workshop action.'); wsOp(S, pid, o.op, o, R); }
      S.g.cor.acts[pid] = (S.g.cor.acts[pid] || 0) + 1;
      S.g.P[pid].missed = 0;
      if (p.ready) { S.g.cor.ready[pid] = true; st.done[pid] = true; ev(S, 'ws-ready', { p: pid }); if (allDone(S)) closeStep(S, R, false); }
      return;
    }
    wsOp(S, pid, a.kind, p, R);
    S.g.cor.acts[pid] = (S.g.cor.acts[pid] || 0) + 1;
    S.g.P[pid].missed = 0;
  }
  function whisper(S, a) {
    const g = S.g, pid = a.player, emoji = String((a.payload || {}).emoji);
    if (!S.players.some(x => x.id === pid)) bad('You are not in this room.');
    if (!CONTENT.whispers.includes(emoji)) bad('Unknown Whisper.');
    if (g && g.P[pid]) {
      const P = g.P[pid];
      if (shushed(g, pid)) { if (P.whispers >= kOf(g).SHUSH_WHISPERS) bad('You are Shushed and have used your Whispers.'); P.whispers++; }
      else { if (P.wStep !== S.stepN) { P.wStep = S.stepN; P.wN = 0; } if (++P.wN > 6) bad('Easy on the Whispers.'); }
    }
    ev(S, 'whisper', { p: pid, emoji, shushed: !!(g && g.P[pid] && shushed(g, pid)) });
  }
  function dispatch(S, a, R) {
    const kind = a.kind;
    if (LOBBY_KINDS.includes(kind)) return lobbyAction(S, a, R);
    if (kind === 'ready' && S.phase === 'lobby') { const me = S.players.find(x => x.id === a.player); if (!me) bad('You are not in this room.'); me.ready = a.payload && a.payload.on != null ? !!a.payload.on : !me.ready; return; }
    if (kind === 'whisper') return whisper(S, a);
    if (S.phase === 'lobby' || S.phase === 'over' || !S.g) bad('The game is not running.');
    if (kind === 'lock' || kind === 'ready' || kind === 'tweak' || kind === 'act') return stepAction(S, a, R);
    if (kind === 'test') bad('In v2 the Test is part of your lock: add choice.test.');
    if (kind === 'ws' || WS_OPS.includes(kind)) return workshopAction(S, a, R);
    bad('Unknown action ' + kind + '.');
  }
  function doTimeout(S, a, R) {
    const st = S.step, p = a.payload || {};
    if (!st || st.deadline == null || S.paused || S.phase === 'over') throw STALE;
    if (p.step != null && Number(p.step) !== st.id) throw STALE;
    const at = typeof a.at === 'number' && isFinite(a.at) ? a.at : S.at;
    if (!(at >= st.deadline)) throw STALE;
    ev(S, 'timeout', { step: st.id, type: st.type, who: st.who.filter(x => !st.done[x]) });
    closeStep(S, R, true);
  }
  function applyMut(S, a) {
    const R = rngFor(a.entropy, a.seq);
    S.seq = a.seq != null ? a.seq : (S.seq || 0) + 1;
    if (typeof a.at === 'number' && isFinite(a.at) && a.at > (S.at || 0)) S.at = a.at;
    if (S.g) { S.g.now = S.at; S.g.seq = S.seq; }
    S.lastError = null;
    if (a.kind === 'timeout') return doTimeout(S, a, R);
    if (a.kind === 'bot') {
      const p = a.payload || {}, inner = p.action || {};
      if (!p.for || !S.players.some(x => x.id === p.for) || !inner.kind || SYSTEM_ONLY.includes(inner.kind) || LOBBY_KINDS.includes(inner.kind)) throw STALE;
      const GP = S.g && S.g.P[p.for], missed = GP ? GP.missed : 0;
      try { dispatch(S, { seq: a.seq, player: p.for, kind: inner.kind, payload: inner.payload || {}, entropy: a.entropy, at: a.at }, R); if (GP) GP.missed = Math.max(GP.missed, missed); }   // only the player's own move ends the Ghost
      catch (e) { if (e instanceof RuleError) throw STALE; throw e; }
      return;
    }
    dispatch(S, a, R);
  }
  function apply(state, action) {
    if (!state || !action) return state;
    const S = cloneState(state);
    try { applyMut(S, action); }
    catch (e) {
      if (e === STALE) return state;
      const r = Object.assign({}, state);
      r.lastError = { player: action.player, seq: action.seq, kind: action.kind, message: e instanceof RuleError ? e.message : 'Rules error: ' + (e && e.message) };
      if (!(e instanceof RuleError)) r.lastError.internal = true;
      return r;
    }
    if (S.log.length > K.LOG_MAX) S.log = S.log.slice(-K.LOG_MAX);
    return S;
  }
  function deadline(S) { return S && S.step && !S.paused && S.phase !== 'over' && S.step.deadline != null ? S.step.deadline : null; }
  function timeout(S, now) { const d = deadline(S); if (d == null || !(now >= d)) return null; return { kind: 'timeout', payload: { step: S.step.id } }; }

  /* ------------------------------------------------------------------ view (redacted state for one phone) */
  const SECRET_DATA = { beast: ['craving', 'guess', 'known', 'knows'], tug: ['target'] };
  function pubSpells(P, all) { return P.book.map(s => all || s.shown ? { uid: s.uid, id: s.id, gold: s.gold, shown: s.shown } : { uid: s.uid, id: null, gold: s.gold, shown: false }); }
  function view(S, pid) {
    if (!S) return null;
    const g = S.g, over = S.phase === 'over';
    const v = {
      v: S.v, phase: S.phase, me: pid, seq: S.seq, at: S.at, room: S.room, host: S.host, paused: !!S.paused, winner: S.winner, games: S.games,
      options: { length: S.options.length, pace: S.options.pace, forfeits: !!S.options.forfeits, challenges: S.options.challenges || null, replay: S.options.replaySeed != null },
      players: S.players.map((p, i) => ({ id: p.id, name: p.name, avatar: p.avatar, seat: i, color: i, host: S.host === p.id, ready: !!p.ready, gone: !!p.gone })),
      lastError: S.lastError && S.lastError.player === pid ? S.lastError : null,
      taps: S.taps
    };
    if (!g) { v.choices = lobbyChoices(S, pid); v.feed = feed(S, pid, 30); return v; }
    const k = kOf(g), live = brightestOf(g);
    v.term = {
      villain: g.villain, creature: g.creature, modifier: g.modifier, timetable: g.timetable.slice(), nch: g.nch, ci: g.ci, dusk: g.dusk, duskMax: k.DUSK_MAX,
      bondTotal: totalBond(g), stage: g.cstage, thresholds: thresholds(g), keeper: g.keeper, fav: CONTENT.creatures[g.creature].fav,
      brightest: g.ch ? g.ch.brightest.slice() : live, liveBrightest: live, lead: g.order[g.lead], priority: priority(g), seed: g.seed
    };
    const st = S.step;
    for (const pv of v.players) {
      const P = g.P[pv.id]; if (!P) continue;
      Object.assign(pv, {
        glow: P.glow, sparks: P.sparks, bond: P.bond, ings: P.ings.length, pots: P.pots.length,
        spells: { n: P.book.length, gold: P.book.filter(s => s.gold).length, list: pubSpells(P, over || pv.id === pid) },
        passes: P.passes, house: P.house, crest: P.crest + (pv.id !== pid && g.ch && g.ch.rd && g.ch.rd.held ? g.ch.rd.held.crest[pv.id] || 0 : 0), ash: P.ash, shushed: shushed(g, pv.id), whispersLeft: shushed(g, pv.id) ? Math.max(0, k.SHUSH_WHISPERS - P.whispers) : null,
        gloamward: gloamed(g, pv.id), keeper: g.keeper === pv.id, brightest: (g.ch ? g.ch.brightest : live).includes(pv.id), missed: P.missed,
        locked: !!(st && st.who.includes(pv.id) && st.done[pv.id] && (st.type !== 'peek' || pv.id === pid)), waiting: !!(st && st.who.includes(pv.id) && !st.done[pv.id] && (st.type !== 'peek' || pv.id === pid)),
        resolve: g.fin ? g.fin.res[pv.id] : null, finDmg: g.fin ? g.fin.dmg[pv.id] : null, firsts: P.st.firsts
      });
      if (over) { pv.ambition = P.amb; pv.ings = P.ings.slice(); pv.potions = P.pots.map(x => x.id); pv.by = Object.assign({}, P.glowBy); }
    }
    const P = g.P[pid];
    if (P) {
      v.you = {
        id: pid, glow: P.glow, sparks: P.sparks, bond: P.bond, ings: P.ings.slice(), potions: P.pots.map(x => ({ uid: x.uid, id: x.id })),
        spells: P.book.map(s => ({ uid: s.uid, id: s.id, gold: s.gold, shown: s.shown })), passes: P.passes, house: P.house, crest: P.crest, ash: P.ash,
        ambition: P.amb ? Object.assign({ id: P.amb, text: ambText(g, P.amb) }, ambitionProgress(g, pid, P.amb)) : null, ambOfferText: P.ambOffer.map(a => ambText(g, a)),
        houseOffer: P.houseOffer.slice(), draftOffer: P.draftOffer.map(s => ({ uid: s.uid, id: s.id })), ambOffer: P.ambOffer.slice(),
        intel: clone(P.intel), shushed: shushed(g, pid), gloamward: gloamed(g, pid), by: Object.assign({}, P.glowBy), stats: clone(P.st),
        gild: gildCheap(g, pid) ? { n: k.GILD_COST_CHEAP, different: false } : { n: k.GILD_COST, different: true },
        caps: { sparks: k.SPARK_CAP, satchel: satchelCap(g), potions: potionCap(g), book: bookCap(g) }
      };
    }
    const anon = !!st && st.type === 'peek' && !over;   // RULES §4: the others only learn that "someone is taking a second look"
    const seen = anon ? st.who.filter(p => p === pid) : st ? st.who : [];
    v.step = st ? { id: st.id, type: st.type, anon, opensAt: st.opensAt, deadline: st.deadline, who: seen.slice(), done: seen.filter(p => st.done[p]), mine: st.sub[pid] && st.type !== 'workshop' ? clone(st.sub[pid]) : null, waiting: pending(S, pid), info: st.info && st.info[pid] ? clone(st.info[pid]) : null, options: st.options || null, ctx: st.ctx || null } : null;
    v.prevStep = S.prevStep || null;
    if (g.ch) v.ch = chView(S, g, pid, over);
    if (g.cor) v.cor = corView(S, g, pid);
    if (g.fin) v.fin = finView(S, g, pid, over);
    if (g.loot && g.loot[pid]) v.loot = clone(g.loot[pid]);
    if (over) v.result = clone(g.result);
    v.dice = diceView(S, g, pid, over);
    v.timeline = g.tl ? { seq: g.tlSeq, marks: clone(g.tl) } : null;
    v.glowChanges = (g.glowLog || []).slice(-40).map(x => Object.assign({}, x));
    v.choices = choicesFor(S, pid);
    v.feed = feed(S, pid, 40);
    return v;
  }
  /* every die on the table right now, typed and owned, for the dice renderer */
  function diceView(S, g, pid, over) {
    const out = [];
    const pushRoll = (p, r, extra) => {
      const type = r.sides === 12 ? 'moon' : 'wand';
      r.dice.forEach((f, i) => out.push(Object.assign({ owner: p, type, ref: 'd' + i, face: f, nat: r.nat ? r.nat[i] : f }, extra)));
      r.extra.forEach((f, i) => out.push(Object.assign({ owner: p, type, ref: 'x' + i, face: f, extra: true }, extra)));
      r.chains.forEach((c, j) => c.forEach((f, i) => out.push(Object.assign({ owner: p, type, ref: 'c' + j + '.' + i, face: f, surge: true }, extra))));
    };
    if (g.ch && g.ch.rd) {
      const ch = g.ch, rd = ch.rd, priv = PRIVATE_DICE[ch.id] && !rd.revealed && !over;
      for (const p in rd.rolls) { if (priv && p !== pid) continue; pushRoll(p, rd.rolls[p], { round: ch.round }); }
      for (const key in rd.shared || {}) if (typeof rd.shared[key] === 'number') out.push({ owner: null, type: 'wand', shared: true, ref: 's:' + key, face: rd.shared[key], round: ch.round });
      for (const key in rd.ro || {}) { const ro = rd.ro[key]; for (const p of ro.players) out.push({ owner: p, type: 'wand', ref: 'o:' + key, face: ro.dice[p], rolloff: key, round: ch.round }); }
      if (rd.strength) rd.strength.forEach((f, i) => out.push({ owner: null, type: 'wand', shared: true, villain: true, ref: 'str' + i, face: f, round: ch.round }));
      if (rd.offer) rd.offer.forEach((f, i) => out.push({ owner: null, type: 'wand', shared: true, rune: true, ref: 'rune' + i, face: f, round: ch.round }));
      if (ch.id === 'tug' && ch.data.dice) for (const p in ch.data.dice) ch.data.dice[p].forEach((f, i) => out.push({ owner: p, type: 'wand', sky: true, ref: 'd' + i, face: f }));
      if (ch.id === 'rune' && ch.data.runes) for (const p in ch.data.runes) ch.data.runes[p].forEach((f, i) => out.push({ owner: p, type: 'wand', woven: true, ref: 'u' + i, face: f }));
    }
    if (g.fin && g.fin.rd) {
      const rd = g.fin.rd;
      for (const p in rd.rolls) { const ef = eclipseFaces(g, p); const r = rd.rolls[p]; const n0 = out.length; pushRoll(p, r, { toll: rd.n }); for (let i = n0; i < out.length; i++) { out[i].eclipse = !out[i].surge && ef.includes(out[i].face); out[i].fullMoon = out[i].face === 12; } }
    }
    return out;
  }
  function chView(S, g, pid, over) {
    const ch = g.ch, rd = ch.rd || newRd(0), C = CH[ch.id], sec = SECRET_DATA[ch.id] || [];
    const data = {};
    for (const key in ch.data) if (!sec.includes(key)) data[key] = clone(ch.data[key]);
    if (ch.id === 'beast') {   // the brief is on screen before the deal, so every field needs a default
      const d = ch.data, at = (o, dflt) => (o && o[pid] != null ? o[pid] : dflt);
      data.mine = { not: at(d.known, []).slice(), craving: at(d.knows, false) ? d.craving : null, guess: at(d.guess, null), tested: at(d.tested, 0) > 0 }; data.out = Object.assign({}, d.out);
    }
    if (ch.id === 'tug') data.mine = { target: ch.data.target && ch.data.target[pid] != null ? ch.data.target[pid] : null };
    const revealed = rd.revealed;
    const choices = {};
    for (const p in rd.ch) { if (p === pid) choices[p] = clone(rd.ch[p]); else if (revealed) choices[p] = C.publicChoice ? C.publicChoice(g, ch, p, rd.ch[p]) : clone(rd.ch[p]); }
    const rolls = {};
    for (const p in rd.rolls) { if (PRIVATE_DICE[ch.id] && !revealed && p !== pid) continue; const r = rd.rolls[p]; rolls[p] = { type: r.sides === 12 ? 'moon' : 'wand', dice: r.dice.slice(), nat: r.nat ? r.nat.slice() : null, extra: r.extra.slice(), chains: r.chains.map(c => c.slice()), bonus: r.bonus, hex: r.hex, sf: !!r.sf }; }
    const out = {
      id: ch.id, n: ch.idx + 1, round: ch.round, brightest: ch.brightest.slice(), data, choices, rolls, revealed, revealAt: rd.revealAt || null,
      casts: revealed ? castsPublic(g, rd.revealedCasts || {}) : {}, shroud: revealed ? Object.keys(rd.shroud) : [],
      shared: clone(rd.shared || {}), rolloffs: clone(rd.ro || {}), offer: rd.offer ? rd.offer.slice() : null,
      mine: { casts: clone(rd.casts[pid] || []), tweak: clone(rd.tw[pid] || null), pp: clone(ch.pp[pid]) },
      out: rd.out ? clone(rd.out) : null, commit: rd.commit ? clone(rd.commit) : null, strength: rd.strength ? rd.strength.slice() : null
    };
    if (ch.id === 'duel' && rd.mod) { out.vals = {}; for (const p of g.order) if (rd.rolls[p]) out.vals[p] = duelVals(ch, p); }
    if (ch.id === 'wager') { out.shown = {}; for (const p in ch.data.shown) out.shown[p] = { die: ch.data.shown[p], face: rd.rolls[p] ? rd.rolls[p].dice[ch.data.shown[p]] : null }; }
    if (ch.id === 'beast') out.testsLeft = kOf(g).BEAST_TESTS - (ch.data.tested && ch.data.tested[pid] || 0);
    out.hexed = Object.keys(ch.hexed || {});
    if (ch.id === 'wager' && !revealed) out.rolls = rolls;
    return out;
  }
  function corView(S, g, pid) {
    const cor = g.cor;
    const out = {
      n: cor.n + 1, last: cor.last, doors: cor.doors.slice(), dark: cor.dark, shelf: cor.shelf.slice(), green: cor.green.slice(), apo: cor.apo,
      passages: cor.passages[pid] ? cor.passages[pid].slice() : [], at: cor.at ? clone(cor.at) : null, slipped: cor.slipped ? cor.slipped.slice() : null,
      mine: cor.choice ? clone(cor.choice[pid]) : null, ready: Object.keys(cor.ready), casted: Object.keys(cor.casted).filter(u => g.P[pid] && g.P[pid].book.some(s => s.uid === u))
    };
    return out;
  }
  function finView(S, g, pid, over) {
    const fin = g.fin, rd = fin.rd;
    const out = { toll: fin.toll, tolls: fin.tolls, heart: fin.heart, heartMax: fin.heartMax, res: Object.assign({}, fin.res), start: Object.assign({}, fin.start), why: clone(fin.why), dmg: Object.assign({}, fin.dmg), log: clone(fin.log), over: fin.over, fallen: fin.fallen, lastLight: fin.lastLight.slice(), gloam: Object.assign({}, fin.gloam), used: clone(fin.used[pid] || {}) };
    if (rd) {
      const revealed = rd.stage !== 'commit' && rd.stage !== 'peek' && rd.stage !== 'reveal';
      out.rd = {
        n: rd.n, stage: rd.stage, revealed, revealAt: rd.revealAt || null, requiem: rd.requiem.slice(), hunted: rd.hunted.slice(), swarm: rd.swarm.slice(),
        commit: revealed ? Object.assign({}, rd.commit) : (rd.commit[pid] != null ? { [pid]: rd.commit[pid] } : {}),
        rolls: Object.fromEntries(Object.keys(rd.rolls).map(p => [p, { dice: rd.rolls[p].dice.slice(), extra: rd.rolls[p].extra.slice(), chains: rd.rolls[p].chains.map(c => c.slice()), eclipse: eclipseFaces(g, p) }])),
        mine: { tweak: clone(rd.tw[pid] || null), casts: clone(rd.casts[pid] || []), hushed: !!rd.hushed[pid], eclipse: g.P[pid] ? eclipseFaces(g, pid) : [1] }
      };
    }
    return out;
  }

  /* ------------------------------------------------------------------ choices (what the UI can offer right now) */
  const nm = (tbl, id) => (CONTENT[tbl][id] || {}).name || id;
  function playerOpts(S, g, list) { return list.map(p => ({ v: p, label: nameOf(S, p) })); }
  function lobbyChoices(S, pid) {
    const me = S.players.find(p => p.id === pid);
    if (S.phase === 'lobby') {
      if (!me) return S.players.length < 6 ? { kind: 'join', fields: [{ key: 'name', type: 'text' }, { key: 'avatar', type: 'text' }] } : null;
      return { kind: S.host === pid ? 'start' : 'ready', host: S.host === pid, canStart: S.host === pid && S.players.length >= 2, options: CONTENT.startOptions };
    }
    return null;
  }
  function castable(S, g, pid, when, extraFilter) {
    const P = g.P[pid], out = [];
    const add = (c, e, params) => { if (extraFilter && !extraFilter(e)) return; out.push(Object.assign({ src: c.src, uid: c.uid || null, power: c.power || null, id: e.id, fx: e.fx, gold: !!e.gold, timing: e.timing, hex: !!e.hex, name: e.kind === 'spell' ? CONTENT.spells[e.id].name : e.kind === 'potion' ? CONTENT.potions[e.id].name : e.kind === 'crest' ? 'Kindle' : e.name, text: e.kind === 'spell' ? (e.gold ? CONTENT.spells[e.id].goldText : CONTENT.spells[e.id].text) : e.kind === 'potion' ? CONTENT.potions[e.id].text : '' }, { params })); };
    const items = [];
    for (const s of P.book) items.push({ src: 'spell', uid: s.uid });
    for (const x of P.pots) items.push({ src: 'potion', uid: x.uid });
    for (const c of CREATURE_POWERS[g.creature] || []) items.push({ src: 'creature', power: c.power });
    if (P.house === 'emberwick') items.push({ src: 'crest' });
    for (const c of items) {
      const e = effectOf(g, pid, c); if (!e) continue;
      try { validateCastShape(S, g, pid, c, e, when); } catch (err) { continue; }
      const sp = paramSpec(S, g, pid, e, when); if (e.fx === 'hex' && sp[0] && sp[0].key === 'target' && !sp[0].options.length) continue;   // nobody it could land on
      add(c, e, sp);
    }
    return out;
  }
  function validateCastShape(S, g, pid, c, e, when) {
    // reuse the real validators with a dry run: params are not checked here, only timing, limits and usefulness
    const ch = g.ch;
    if (when === 'P' || when === 'Q') {
      const pp = ch.pp[pid], C = CH[ch.id];
      const ctx = when === 'P' ? { when: 'P', quickToo: !!(C.quickAtChoose && C.quickAtChoose(g, ch)), limitLeft: pp.limit - pp.cast, noQuick: pp.noQuick, usedPowers: pp.used, allowFx: allowPrepared(g, ch, C) }
        : { when: 'Q', limitLeft: pp.limit - pp.cast, noQuick: pp.noQuick, usedPowers: pp.used, allowFx: x => qAllowed(g, ch, pid, x, ownRefs(g, ch, pid)) };
      if (when === 'P' && C.noCasts && C.noCasts(g, ch)) bad('no casts');
      validateCasts(S, g, pid, [c], Object.assign(ctx, { params: () => ({}) }));
    } else validateCasts(S, g, pid, [c], Object.assign(finCastCtx(S, g, pid, when), { params: () => ({}) }));
  }
  function paramSpec(S, g, pid, e, when) {
    const riv = rivals(g, pid), ch = g.ch, fin = when === 'FP' || when === 'FQ';
    const refs = fin ? (g.fin.rd.rolls[pid] ? g.fin.rd.rolls[pid].dice.map((v, i) => ({ ref: 'd' + i, v, sides: 12 })) : []) : (when === 'Q' ? ownRefs(g, ch, pid) : []);
    const sp = [];
    const tugQ = ch && ch.id === 'tug' && when === 'P' && e.timing === 'Q';
    switch (e.fx) {
      case 'watch': if (e.n < 99 || fin) sp.push({ key: 'targets', type: 'players', max: fin ? 1 : e.n, options: riv }); break;
      case 'mirrorshade': if (!fin) sp.push({ key: 'target', type: 'player', options: riv }); break;
      case 'hush': sp.push({ key: 'target', type: 'player', options: riv }); break;
      case 'ings': if (e.n) sp.push({ key: 'ings', type: 'ingredients', n: e.n }); break;
      case 'reroll': sp.push({ key: 'refs', type: 'dice', max: (ch && CH[ch.id].rerollMax && !fin) ? CH[ch.id].rerollMax(g, ch, e) : e.n, dice: tugQ ? [{ ref: 'd0' }, { ref: 'd1' }] : refs, shared: !fin && ch && CH[ch.id].sharedRefs ? CH[ch.id].sharedRefs(g, ch, pid) : [] }); break;
      case 'set': case 'kindle': sp.push({ key: e.fx === 'kindle' ? 'ref' : 'sets', type: e.fx === 'kindle' ? 'die' : 'faces', max: e.n || 1, face: e.fx === 'kindle' ? 6 : null, dice: tugQ ? [{ ref: 'd0' }, { ref: 'd1' }] : refs.filter(r => e.fx !== 'kindle' || r.sides === 6), shared: !fin && ch && CH[ch.id].setShared ? ['s:snore'] : [] }); break;
      case 'hex':
        // offer only the rivals the challenge would accept (after the reveal, so nothing hidden is given away); the rule itself stays in hexParams
        sp.push({ key: 'target', type: 'player', options: when === 'Q' && ch && CH[ch.id].hexable ? riv.filter(t => CH[ch.id].hexable(g, ch, t)) : riv });
        if (tugQ) sp.push({ key: 'moves', type: 'nudges', max: e.n + hexPlus(g, pid) });
        else if (ch && !fin && ch.id === 'duel') sp.push({ key: 'ref', type: 'their-die', options: ['d0', 'd1'] });
        else if (ch && !fin && ch.id === 'cauldron') sp.push({ key: 'amount', type: 'number', min: 1, max: e.n + hexPlus(g, pid) });
        break;
      case 'hexAll': if (tugQ) sp.push({ key: 'moves', type: 'nudges', max: e.n + hexPlus(g, pid) }); break;
      case 'bonus':
        if (tugQ) sp.push({ key: 'moves', type: 'nudges', max: e.n });
        else if (ch && !fin && ch.id === 'duel') sp.push({ key: 'ref', type: 'die', options: ['d0', 'd1'] });
        else if (ch && !fin && ch.id === 'cauldron') sp.push({ key: 'amount', type: 'number', min: -e.n, max: e.n });
        break;
    }
    return sp;
  }
  function choiceFields(S, g, ch, pid) {
    const d = ch.data, k = kOf(g), P = g.P[pid];
    switch (ch.id) {
      case 'duel': { const v = duelVals(ch, pid), f = []; if (g.N > 2) f.push({ key: 'target', type: 'player', options: playerOpts(S, g, rivals(g, pid)).map(o => Object.assign(o, { dice: duelVals(ch, o.v) })) }); f.push({ key: 'strike', type: 'one', options: [{ v: 0, label: 'Strike ' + v[0] + ' / Guard ' + v[1], strike: v[0], guard: v[1] }, { v: 1, label: 'Strike ' + v[1] + ' / Guard ' + v[0], strike: v[1], guard: v[0] }] }); return f; }
      case 'spire': return [{ key: 'move', type: 'one', options: [{ v: 'glide', label: 'Glide', dice: k.SPIRE_GLIDE }, { v: 'dive', label: 'Dive', dice: k.SPIRE_DIVE }, { v: 'slip', label: 'Slipstream', dice: k.SPIRE_SLIP }] }];
      case 'pantry': return [{ key: 'act', type: 'one', options: [{ v: 'stay', label: 'Stay' }, { v: 'slip', label: 'Slip out' }], snore: d.snore, wake: k.SNORE_WAKE, bag: d.bag[pid] }];
      case 'wager': return [{ key: 'guess', type: 'number', min: 0, max: 3 * g.N }];
      case 'market': return [{ key: 'bids', type: 'bids', lots: d.lots.map(l => ({ v: l, label: nm('lots', l), text: CONTENT.lots[l].text })), budget: k.MARKET_BUDGET }];
      case 'mirrors': return [{ key: 'mirror', type: 'one', options: Array.from({ length: d.M }, (_, i) => ({ v: i + 1, label: 'Mirror ' + (i + 1), dice: i + 1, perk: i === 0 ? 'spark' : i === 1 ? 'ingredient' : (i === 2 && g.N >= k.MIRROR3_SPARK_FROM) ? 'spark' : null })) }];
      case 'beast': {
        const cand = CH.beast.candidates(ch, pid);
        const f = [{ key: 'guess', type: 'one', options: ING.map(x => ({ v: x, label: nm('ingredients', x), ruledOut: !cand.includes(x) })) }];
        if (ch.round < k.BEAST_ROUNDS) f.push({ key: 'sniff', type: 'flag', label: 'Sniff' });
        if (ch.data.tested[pid] < k.BEAST_TESTS && ch.round < k.BEAST_ROUNDS) f.push({ key: 'test', type: 'one', optional: true, label: 'Test (discard 1 ingredient; answered at the Reveal)', options: Array.from(new Set(P.ings)) });
        return f;
      }
      case 'tug': return ch.round === 1 ? [{ key: 'target', type: 'number', min: d.C - k.TUG_RANGE, max: d.C + k.TUG_RANGE, centre: d.C }]
        : [{ key: 'nudges', type: 'nudges', max: 1 + k.TUG_EXTRA_NUDGES, free: 1, cost: 1, dice: d.dice[pid].slice(), sky: d.sky, centre: d.C }];
      case 'cauldron': return [{ key: 'act', type: 'one', options: [{ v: 'stir', label: 'Stir' }, { v: 'add', label: 'Add', disabled: d.adds[pid] >= k.CAULDRON_ADD_MAX, ings: Array.from(new Set(P.ings)).map(x => ({ v: x, heat: CONTENT.ingredients[x].heat })) }, { v: 'settle', label: 'Settle' }], heat: d.heat[pid], target: k.CAULDRON_TARGET }];
      case 'warding': return [{ key: 'light', type: 'number', min: 0, max: Math.min(k.WARD_MAX, d.light[pid]), left: d.light[pid] }];
      case 'rune': return [{ key: 'rune', type: 'one', options: (ch.rd.offer || []).map((f, i) => ({ v: i, face: f })) }];
    }
    return [];
  }
  function choicesFor(S, pid) {
    const g = S.g, st = S.step;
    if (S.phase === 'over' || !g) return null;
    if (!st || !st.who.includes(pid)) return null;
    const P = g.P[pid], k = kOf(g), done = !!st.done[pid];
    const base = { step: st.id, type: st.type, done, opensAt: st.opensAt, deadline: st.deadline };
    let R0 = makeRng(hashStr(pid), st.id, 7, 7);
    const dflt = () => { try { return STEP[st.type].multi ? {} : STEP[st.type].dflt(S, pid, R0); } catch (e) { return null; } };
    switch (st.type) {
      case 'rite': return Object.assign(base, { kind: 'lock', title: 'The Lantern Rite', fields: [{ key: 'house', type: 'one', options: P.houseOffer.map(h => ({ v: h, label: nm('houses', h), text: CONTENT.houses[h].text })) }], default: dflt() });
      case 'draft': return Object.assign(base, { kind: 'lock', title: 'Choose your spells and your Ambition', fields: [{ key: 'spells', type: 'many', min: k.START_KEEP, max: k.START_KEEP, options: P.draftOffer.map(s => ({ v: s.uid, id: s.id, label: nm('spells', s.id), timing: CONTENT.spells[s.id].timing, text: CONTENT.spells[s.id].text })) }, { key: 'ambition', type: 'one', options: P.ambOffer.map(a => ({ v: a, label: nm('ambitions', a), text: ambText(g, a) })) }], default: dflt() });
      case 'term': case 'brief': case 'talk': return Object.assign(base, { kind: 'ready', title: st.type === 'talk' ? 'Table talk' : st.type === 'brief' ? CONTENT.challenges[g.timetable[g.ci]].name : 'The term ahead' });
      case 'choose': {
        const ch = g.ch, C = CH[ch.id];
        const noCasts = C.noCasts && C.noCasts(g, ch);
        return Object.assign(base, { kind: 'lock', challenge: ch.id, round: ch.round, sub: st.sub2 || null, fields: choiceFields(S, g, ch, pid), casts: noCasts ? [] : castable(S, g, pid, 'P'), undertow: P.house === 'tidewell' && P.crest > 0 && !!C.undertow && !(C.undertow === 'target' && g.N === 2), payload: '{step, choice:{...fields}, casts:[{src,uid|power,...params}], undertow?}', default: dflt() });
      }
      case 'peek': return Object.assign(base, { kind: 'lock', info: st.info[pid], fields: S.phase === 'finale' ? [{ key: 'dice', type: 'number', min: 0, max: g.fin.res[pid] }] : choiceFields(S, g, g.ch, pid), payload: S.phase === 'finale' ? '{step, dice?}' : '{step, choice?}' });
      case 'react': {
        if (S.phase === 'finale') return Object.assign(base, { kind: 'lock', fields: [{ key: 'pick', type: 'one', options: [{ v: 0, dice: g.fin.rd.commit[pid] }, { v: 1, dice: g.fin.rd.alt[pid] }] }] });
        const rd = g.ch.rd, C = CH[g.ch.id], f = [];
        if (rd.under[pid]) f.push({ key: 'choice', type: 'choice', only: C.undertow, current: rd.ch[pid], fields: choiceFields(S, g, g.ch, pid).filter(x => x.key === C.undertow) });
        return Object.assign(base, { kind: 'lock', fields: f, payload: '{step, choice?:{' + C.undertow + '}}' });
      }
      case 'tweak': {
        if (S.phase === 'finale') {
          const r = g.fin.rd.rolls[pid];
          const cs = castable(S, g, pid, 'FQ');
          if (r && keeperAt(g, pid, 3) && g.creature === 'puddlewisp' && !g.fin.puddle[pid]) cs.push({ src: 'creature', power: 'crerollall', id: 'crerollall', name: 'Puddlewisp: reroll all', fx: 'rerollAll', params: [] });
          return Object.assign(base, { kind: 'tweak', dice: r ? r.dice.map((v, i) => ({ ref: 'd' + i, v, sides: 12, spark: true })) : [], sparks: P.sparks, casts: cs, payload: '{step, rerolls:[ref], casts:[...]}' });
        }
        const ch = g.ch, C = CH[ch.id];
        return Object.assign(base, { kind: 'tweak', challenge: ch.id, dice: ownRefs(g, ch, pid), sparks: P.sparks, casts: castable(S, g, pid, 'Q'), hush: !!(C.canHush && C.canHush(g, ch, pid)), hushCost: k.PANTRY_HUSH_COST, sparkLight: !!(C.sparkLight && C.sparkLight(g, ch, pid)), sparkLightValue: k.WARD_SPARK_LIGHT, payload: '{step, rerolls:[ref], casts:[...], hush?, sparks?}' });
      }
      case 'shush': return Object.assign(base, { kind: 'lock', fields: [{ key: 'target', type: 'player', options: playerOpts(S, g, st.options) }], default: dflt() });
      case 'show': return Object.assign(base, { kind: 'lock', title: 'Show one die', fields: [{ key: 'die', type: 'one', options: g.ch.rd.rolls[pid].dice.map((f, i) => ({ v: i, face: f })) }], default: dflt() });
      case 'hunger': return Object.assign(base, { kind: 'lock', fields: [{ key: 'potion', type: 'one', options: P.pots.map(x => ({ v: x.uid, id: x.id, label: nm('potions', x.id) })) }], default: dflt() });
      case 'loot': return Object.assign(base, { kind: 'lock', tasks: clone(g.loot[pid] || []), book: P.book.map(s => ({ uid: s.uid, id: s.id, gold: s.gold })), bookCap: bookCap(g), payload: '{step, picks:[per task], drop:[spell uid]}', default: dflt() });
      case 'doors': {
        const cor = g.cor;
        return Object.assign(base, { kind: 'lock', doors: cor.doors.map(d => ({ v: d, label: nm('doors', d), lone: CONTENT.doors[d].lone, shared: CONTENT.doors[d].shared, dark: cor.dark === d })), passages: P.passes > 0 ? cor.passages[pid].map((x, i) => ({ v: i, id: x, label: nm('passages', x), text: CONTENT.passages[x].text })) : [], passes: P.passes, tailwind: P.house === 'stormcrest' && P.crest > 0, shelf: cor.shelf.slice(), green: cor.green.slice(), apo: cor.apo, payload: '{step, door, pass?, crown?, tailwind?}', default: { door: 'library' } });
      }
      case 'workshop': {
        const cor = g.cor;
        const recipes = Object.keys(CONTENT.potions).map(id => ({ id, name: nm('potions', id), recipe: CONTENT.potions[id].recipe.slice(), can: P.pots.length < potionCap(g) && canBrew(P.ings, CONTENT.potions[id].recipe) }));
        return Object.assign(base, {
          kind: 'workshop', ops: WS_OPS.slice(), recipes, rootcraft: P.house === 'fernhollow' && P.crest > 0, wildcard: keeperAt(g, pid, 3) && g.creature === 'puddlewisp',
          gild: { spells: P.book.filter(s => !s.gold).map(s => ({ uid: s.uid, id: s.id })), cost: gildCheap(g, pid) ? k.GILD_COST_CHEAP : k.GILD_COST, different: !gildCheap(g, pid), can: P.book.some(s => !s.gold) && (gildCheap(g, pid) ? P.ings.length >= k.GILD_COST_CHEAP : new Set(P.ings).size >= k.GILD_COST) },
          corridorSpells: P.book.filter(s => CONTENT.spells[s.id].timing === 'C').map(s => ({ uid: s.uid, id: s.id, gold: s.gold, used: !!cor.casted[s.uid], params: paramSpec(S, g, pid, spellFx(s.id, s.gold), 'C') })),
          fav: CONTENT.creatures[g.creature].fav,
          over: { satchel: Math.max(0, P.ings.length - satchelCap(g)), potions: Math.max(0, P.pots.length - potionCap(g)), book: Math.max(0, P.book.length - bookCap(g)) },
          payload: 'one op per action: brew{recipe,ings?,rootcraft?} gild{spell,ings} feed{ings} cast{spell,ings?} discard{items:["ing:x","pot:uid","spell:uid"]}; or ws{ops:[{op,...}],ready}; then ready{step}'
        });
      }
      case 'commit': return Object.assign(base, { kind: 'lock', fields: [{ key: 'dice', type: 'number', min: 0, max: g.fin.res[pid] }], resolve: g.fin.res[pid], heart: g.fin.heart, casts: castable(S, g, pid, 'FP'), requiem: g.fin.rd.requiem.includes(pid), payload: '{step, dice, casts:[potions: glowdrop, owlsight{targets:[1]}, hushwater{target}]}', default: dflt() });
    }
    return Object.assign(base, { kind: 'lock' });
  }
  function canBrew(ings, recipe) { const t = ings.slice(); for (const x of recipe) if (!removeOne(t, x)) return false; return true; }
  function legal(S, pid) {
    if (!S) return [];
    const out = [];
    if (S.phase === 'lobby') {
      const me = S.players.some(p => p.id === pid);
      if (!me) out.push({ kind: 'join', payload: { name: 'string', avatar: 'string' } });
      else { out.push({ kind: 'leave' }, { kind: 'rename', payload: { name: 'string', avatar: 'string?' } }, { kind: 'ready', payload: { on: 'bool?' } }, { kind: 'tap' }); if (S.host === pid) { out.push({ kind: 'start', payload: { options: CONTENT.startOptions.map(o => o.id) } }); if (S.players.length > 1) out.push({ kind: 'kick', payload: { player: S.players.filter(p => p.id !== pid).map(p => p.id) } }); } }
      return out;
    }
    if (S.phase === 'over') return [{ kind: 'rematch', payload: { same: 'bool?' } }, { kind: 'leave' }];
    const c = choicesFor(S, pid);
    if (c && !c.done) {
      if (c.kind === 'workshop') { for (const op of WS_OPS) out.push({ kind: op }); out.push({ kind: 'ws', payload: { ops: '[{op,...}]', ready: 'bool' } }); out.push({ kind: 'ready', payload: { step: c.step } }); }
      else out.push({ kind: c.kind, payload: Object.assign({ step: c.step }, c.default || {}), fields: c.fields || null, casts: c.casts || null });
    }
    out.push({ kind: 'whisper', payload: { emoji: CONTENT.whispers.slice() } });
    if (S.host === pid) out.push({ kind: 'pause', payload: { on: 'bool' } }, { kind: 'pace', payload: { pace: Object.keys(K.PACE) } });
    return out;
  }

  /* ------------------------------------------------------------------ the feed / log text */
  function visible(S, e, pid) { if (!e.vis) return true; if (S.phase === 'over') return true; return pid != null && e.vis.includes(pid); }
  function feed(S, pid, n) { const out = []; for (let i = S.log.length - 1; i >= 0 && out.length < n; i--) { const e = S.log[i]; if (visible(S, e, pid)) out.push(fmt(S, e)); } return out.reverse(); }
  function log(S, pid) { if (!S) return []; return S.log.filter(e => pid === undefined || visible(S, e, pid)).map(e => fmt(S, e)); }
  function fmt(S, e) { let text = ''; try { text = eventText(S, e); } catch (err) { text = e.t; } return { i: e.i, seq: e.seq, at: e.at, t: e.t, ci: e.ci, text, private: !!e.vis, data: e }; }
  function eventText(S, e) {
    const n = p => nameOf(S, p), names = l => (l || []).map(n).join(', ');
    const C = CONTENT;
    switch (e.t) {
      case 'join': return n(e.p) + ' arrived at the gate.';
      case 'leave': return n(e.p) + ' left.';
      case 'rejoin': return n(e.p) + ' is back.';
      case 'kick': return n(e.p) + ' was removed by the host.';
      case 'rematch': return 'Back to the lobby for another term' + (e.same ? ' (the same term again)' : '') + '.';
      case 'pause': return 'The host ' + (e.on ? 'paused' : 'resumed') + ' the game.';
      case 'pace': return 'Pace set to ' + e.pace + '.';
      case 'start': return 'The term begins: ' + C.villains[e.villain].name + ' stirs; the creature is a ' + C.creatures[e.creature].name + (e.modifier ? '; ' + C.modifiers[e.modifier].name : '') + '.';
      case 'rite': return 'The Lantern Rite: ' + Object.keys(e.houses).map(p => n(p) + ' → ' + C.houses[e.houses[p]].name).join(', ') + '.';
      case 'draft': return 'Spellbooks are packed and Ambitions sealed.';
      case 'term': return 'The timetable: ' + e.timetable.map(id => C.challenges[id].name).join(' · ') + '.';
      case 'challenge': return 'Challenge ' + e.n + ' of ' + e.of + ': ' + C.challenges[e.id].name + (e.brightest.length ? '. Brightest: ' + names(e.brightest) : '') + '.';
      case 'reveal': return 'Reveal!';
      case 'react': return 'Last-moment changes are locked.';
      case 'peek': return 'You peeked at ' + names(e.saw) + '.';
      case 'peek-change': return 'You changed your choice.';
      case 'cast': { const nmx = e.kind === 'spell' ? C.spells[e.id].name : e.kind === 'potion' ? C.potions[e.id].name : e.kind === 'crest' ? 'Kindle' : (CREATURE_POWERS[S.g && S.g.creature] || []).concat([]).find(x => x.power === e.id) ? CREATURE_POWERS[S.g.creature].find(x => x.power === e.id).name : e.id; return n(e.p) + (e.kind === 'potion' ? ' drank ' : ' cast ') + nmx + (e.gold ? ' (gold)' : '') + (e.target ? ' on ' + n(e.target) : e.targets ? ' on ' + names(e.targets) : '') + '.'; }
      case 'hex': return n(e.p) + ' hexed ' + n(e.target) + ' (−' + e.n + ').';
      case 'hex-fail': return n(e.target) + ' shrugged off a hex from ' + n(e.p) + (e.rebound ? ', and it rebounded!' : '.');
      case 'nudge-blocked': return n(e.target) + '\u2019s dice shrugged off ' + e.n + ' nudge' + (e.n > 1 ? 's' : '') + ' from ' + n(e.p) + '.';
      case 'shush': return n(e.p) + ' is Shushed' + (e.by ? ' by ' + n(e.by) : '') + '.';
      case 'shush-blocked': return n(e.p) + ' cannot be Shushed.';
      case 'surge': return n(e.p) + ' SURGED ×' + e.n + '!';
      case 'fizzle': return n(e.p) + ' fizzled' + (e.n > 1 ? ' ×' + e.n : '') + (e.forfeit ? ' — forfeit: ' + e.forfeit : '') + '.';
      case 'spark-reroll': return n(e.p) + ' spent ' + e.n + ' Spark' + (e.n > 1 ? 's' : '') + ' to reroll.';
      case 'hex-fizzle': return n(e.p) + '\u2019s hex on ' + n(e.target) + ' fizzled (one hex per target); a Spark comes back.';
      case 'tweak-skip': return 'No tweaks possible: straight on.';
      case 'duel-dice': return 'Duel dice: ' + Object.keys(e.vals).map(p => n(p) + ' ' + e.vals[p].join('+')).join(', ') + '.';
      case 'wager-show': return 'Shown: ' + Object.keys(e.shown).map(p => n(p) + ' ' + e.shown[p].face).join(', ') + '.';
      case 'gild': return n(e.p) + ' gilded ' + (e.id ? C.spells[e.id].name : 'a spell') + '.';
      case 'duel': return 'Volley ' + e.round + ': ' + e.attacks.map(x => x.res === 'hit' ? n(x.a) + ' hit ' + n(x.b) + ' (' + x.strike + ' > ' + x.guard + ')' : x.res === 'parry' ? n(x.b) + ' parried ' + n(x.a) : n(x.a) + '\u2019s attack slid off ' + n(x.b)).join('; ') + '.';
      case 'spire': return 'Lap ' + e.round + ': ' + Object.keys(e.moves).map(p => n(p) + ' ' + e.choice[p] + ' ' + e.moves[p]).join(', ') + '.';
      case 'fastest-lap': return n(e.p) + ' flew the fastest lap (' + e.move + ') and gains a Spark.';
      case 'pantry-roll': return 'The golem snores ' + e.snoreDie + ' (it was at ' + e.snore + ').';
      case 'pantry-slip': return names(e.who) + ' slipped out with ' + e.who.map(p => e.banked[p]).join(', ') + ' crumbs.';
      case 'hush': return names(e.who) + ' hushed the golem: snore ' + e.was + ' → ' + e.now + '.';
      case 'shared-reroll': return n(e.p) + ' rerolled the ' + e.die.replace('shelf0', 'left shelf').replace('shelf1', 'right shelf') + ' die: ' + e.was + ' → ' + e.now + '.';
      case 'pantry': return 'The golem is at ' + e.snore + '. ' + Object.keys(e.gain).map(p => n(p) + ' +' + e.gain[p]).join(', ') + (e.done ? '; the raid is over.' : '.');
      case 'golem-wakes': return 'THE GOLEM WAKES at ' + e.snore + '!' + (e.caught.length ? ' ' + names(e.caught) + ' drop everything.' : '');
      case 'wager-dice': return 'Your dice: ' + (e.dice ? e.dice.join(', ') : '') + '.';
      case 'wager': return 'The gargoyles count ' + e.actual + ' Stars. ' + Object.keys(e.guesses).map(p => n(p) + ' guessed ' + e.guesses[p] + ' (+' + e.score[p] + ')').join(', ') + '.';
      case 'market-lots': return 'Tonight\'s Lots: ' + e.lots.map(l => C.lots[l].name).join(', ') + '.';
      case 'market-bids': return 'Bids revealed.';
      case 'market': return e.wins.length ? e.wins.map(w => n(w.p) + ' won the ' + C.lots[w.lot].name + ' for ' + w.bid).join('; ') + '.' : 'Nobody bought anything.';
      case 'sealed-crate': return n(e.p) + ' cracks the Sealed Crate (' + e.dice.join('+') + '): ' + e.got + '.';
      case 'rolloff-tie': return 'A tie! ' + names(e.players) + ' roll off again.';
      case 'mirrors': return 'Mirrors: ' + Object.keys(e.scored).map(p => n(p) + ' +' + e.scored[p]).join(', ') + '.';
      case 'beast-clue': return (e.not && e.not.length ? 'Not ' + e.not.map(x => C.ingredients[x].name).join(' or ') + '.' : '') + (e.craving ? ' The beast craves ' + C.ingredients[e.craving].name + '!' : '');
      case 'beast-test': return 'You tested ' + C.ingredients[e.ing].name + ': ' + (e.yes ? 'it IS the craving!' : 'not the craving.');
      case 'beast-round': return (e.guessed.length ? names(e.guessed) + ' guessed. ' : '') + (e.sniffed.length ? names(e.sniffed) + ' sniffed.' : '');
      case 'beast': return 'The beast craved ' + C.ingredients[e.craving].name + '. ' + Object.keys(e.score).filter(p => e.score[p] > 0).map(p => n(p) + ' +' + e.score[p]).join(', ');
      case 'tug-roll': return 'The sky: ' + e.sky + ' (centre ' + e.centre + ').';
      case 'tug-nudge': return 'Nudges land: the sky is ' + e.sky + '.';
      case 'tug': return 'The sky settles at ' + e.sky + '. Targets: ' + Object.keys(e.targets).map(p => n(p) + ' ' + e.targets[p] + ' (+' + e.score[p] + ')').join(', ') + '.';
      case 'cauldron-start': return 'Cauldrons heat up: ' + Object.keys(e.heat).map(p => n(p) + ' ' + e.heat[p]).join(', ') + '.';
      case 'cauldron': return 'Heat: ' + Object.keys(e.heat).map(p => n(p) + ' ' + e.heat[p] + (e.state[p] === 'boiled' ? ' (boiled!)' : e.state[p] === 'settled' ? ' (settled)' : '')).join(', ') + '.';
      case 'perfect20': return n(e.p) + ' brewed a PERFECT 20!';
      case 'warding': return 'The ' + C.villains[e.villain].name.replace(/^The /, '') + ' batters the wards.';
      case 'ward-roll': return 'Wave ' + e.wave + ': strength ' + e.total + '.';
      case 'spark-light': return n(e.p) + ' poured ' + e.light + ' Spark-light into the ward.';
      case 'ward': return 'Wave ' + e.wave + ': the ward (' + e.ward + ' vs ' + e.strength + ') ' + (e.hold ? 'HOLDS' : 'BREAKS') + '.' + (e.valiant.length ? ' Valiant: ' + names(e.valiant) + '.' : '') + (e.craven && e.craven.length ? ' Craven: ' + names(e.craven) + '.' : '');
      case 'rune-offer': return 'Runes on the loom: ' + e.offer.join(', ') + '.';
      case 'rune-claims': return 'Claims revealed.';
      case 'rune': return e.rolloffs.map(r => n(r.winner) + ' won the ' + r.face + '-rune roll-off').join('; ') || 'Runes woven.';
      case 'rune-final': return 'Weaves: ' + Object.keys(e.score).map(p => n(p) + ' ' + e.score[p] + (e.patterns[p].name ? ' (' + e.patterns[p].name + ')' : '')).join(', ') + '.';
      case 'awards': return C.challenges[e.id].name + ' results: ' + e.rows.slice().sort((a, b) => a.pos - b.pos).map(r => r.pos + '. ' + n(r.p) + ' ' + r.score + ' → +' + r.glow + (r.bounty ? ' (+' + r.bounty + ' Bounty)' : '')).join(', ') + '.';
      case 'dusk': return 'Dusk ' + (e.d > 0 ? 'deepens' : e.d < 0 ? 'recedes' : 'holds') + ' to ' + e.dusk + (e.p ? ' (' + n(e.p) + ')' : '') + '.';
      case 'creature': return 'The ' + C.creatures[S.g ? S.g.creature : 'bramblewump'].name + ' ' + ['stirs', 'hatches!', 'grows!', 'is MIGHTY!'][e.stage];
      case 'keeper': return n(e.p) + ' is now the creature\'s Keeper.';
      case 'creature-power': return n(e.p) + '\'s creature helps (' + e.power + ').';
      case 'corridor': return 'Corridor ' + e.n + (e.last ? ' (the Last Corridor)' : '') + ': ' + e.doors.map(d => C.doors[d].name + (d === e.dark ? ' (darkened)' : '')).join(', ') + '.';
      case 'passage-offer': return 'Your secret passage: ' + e.passages.map(x => C.passages[x].name).join(' or ') + '.';
      case 'doors': return Object.keys(e.at).filter(d => e.at[d].length).map(d => C.doors[d].name + ': ' + names(e.at[d])).join(' · ') + (e.slipped.length ? ' · slipped away: ' + names(e.slipped) : '') + '.';
      case 'passage': return 'You took the ' + C.passages[e.pass].name + '.';
      case 'crown-bargain': return n(e.p) + ' struck a bargain with the Crown (Ash ' + e.ash + ').';
      case 'apothecary-rolloff': return n(e.winner) + ' won the Apothecary roll-off.';
      case 'quill-ink': return 'The Quillsquid writes out ' + n(e.target) + '\'s spellbook for you.';
      case 'loot-offer': return 'Choose your rewards.';
      case 'take-spells': return n(e.p) + ' took ' + e.n + ' spell' + (e.n === 1 ? '' : 's') + '.';
      case 'gain-spells': return 'You gained ' + e.ids.map(id => C.spells[id].name).join(', ') + (e.gold ? ' (gold)' : '') + '.';
      case 'gain-ings': return n(e.p) + ' gathered ' + e.n + ' ingredient' + (e.n === 1 ? '' : 's') + '.';
      case 'gain-ings-private': return 'You gained ' + (e.ings || []).map(x => C.ingredients[x].name).join(', ') + '.';
      case 'gain-potion': return 'You gained ' + (e.ids || [e.id]).map(x => C.potions[x].name).join(', ') + '.';
      case 'shared-picks': return 'Shared picks at the ' + C.doors[e.door].name + '.';
      case 'lose-ing': return n(e.to) + ' made off with your ' + C.ingredients[e.ing].name + '.';
      case 'drop-spell': return n(e.p) + ' returned a spell to the library.';
      case 'brew': return n(e.p) + ' brewed a potion.';
      case 'brew-private': return 'You brewed ' + C.potions[e.id].name + (e.first ? ' — the first of the term! It will carry your name in the Chronicle.' : '.');
      case 'feed': return n(e.p) + ' fed the creature (' + e.n + ').';
      case 'drink': return n(e.p) + ' drank ' + C.potions[e.id].name + '.';
      case 'discard': return n(e.p) + ' discarded ' + e.n + ' item' + (e.n === 1 ? '' : 's') + '.';
      case 'cap-discard': return n(e.p) + ' had to discard a' + (e.what === 'ingredient' ? 'n ' : ' ') + e.what + '.';
      case 'ws-ready': return n(e.p) + ' is ready.';
      case 'workshop-end': return 'The Workshop closes.';
      case 'moth-eats': return 'The Moth Queen drinks ' + e.n + ' potion' + (e.n === 1 ? '' : 's') + (e.who.length ? ' (' + names(e.who) + ')' : '') + '.';
      case 'moth-ate': return 'The Moth Queen drank your ' + C.potions[e.id].name + '.';
      case 'crest': return n(e.p) + ' used ' + C.houses[{ undertow: 'tidewell', tailwind: 'stormcrest', rootcraft: 'fernhollow', kindle: 'emberwick' }[e.power]].powerName + '.';
      case 'swap': return n(e.p) + ' swapped a die with ' + n(e.target) + '.';
      case 'finale': return 'THE LONG BELL. The Heart: ' + e.heart + ' (' + e.perDie + ' × ' + e.totalResolve + ' Resolve + Dusk). Resolve: ' + Object.keys(e.resolve).map(p => n(p) + ' ' + e.resolve[p]).join(', ') + '.';
      case 'toll': return 'Toll ' + e.n + ' of ' + e.of + '. The Heart stands at ' + e.heart + '.' + (e.requiem.length ? ' Requiem silences ' + names(e.requiem) + '.' : '');
      case 'commit': return 'Commitments: ' + Object.keys(e.commit).map(p => n(p) + ' ' + e.commit[p]).join(', ') + '.' + (e.swarm.length ? ' The Swarm takes a die from ' + names(e.swarm) + '.' : '') + (e.hunted.length ? ' Hunted: ' + names(e.hunted) + '.' : '');
      case 'moon-roll': return 'Moon dice tumble.';
      case 'strike': return 'Strike! ' + e.blows.map(b => n(b.p) + ' ' + b.dmg).join(', ') + '. The Heart: ' + Math.max(0, e.heartAfter) + '.' + (e.shard ? ' Bell Shard: ' + names(Object.keys(e.shard)) + '.' : '');
      case 'last-light': return 'LAST LIGHT! ' + names(e.lastLight) + ' shatter' + (e.lastLight.length === 1 ? 's' : '') + ' the bell in toll ' + e.toll + '.';
      case 'villain-endures': return 'The villain endures the Long Bell.';
      case 'keeper-pride': return e.keeper ? n(e.keeper.p) + ' earns Keeper\'s Pride (+' + e.keeper.pride + ').' : 'Nobody kept the creature.';
      case 'ambition': return n(e.p) + '\'s Ambition: ' + C.ambitions[e.id].name + ' — ' + (e.met ? 'ACHIEVED (+' + e.glow + ')' : 'not achieved') + '.';
      case 'winner': return n(e.p) + ' wins the Lantern Cup!';
      case 'timeout': return 'Time! Defaults for ' + (names(e.who) || 'nobody') + '.';
      case 'whisper': return n(e.p) + ': ' + e.emoji;
      case 'swap-private': return 'Swap.';
    }
    return e.t;
  }

  /* ------------------------------------------------------------------ bots (RULES §15) */
  const POL = {
    default: { name: 'default', risk: .35, spend: .35, hex: 0, trade: false, hoard: .5, amb: .5, engine: .4, noise: .12, finale: 'spread', pcast: .35 },
    balanced: { name: 'balanced', risk: .5, spend: .5, hex: .35, trade: true, hoard: .3, amb: .5, engine: .45, noise: .12, finale: 'smart', pcast: .45 },
    random: { name: 'random', random: true, risk: .5, spend: .5, hex: .5, trade: false, hoard: 0, amb: 0, engine: 0, noise: 1, finale: 'random', pcast: .5 },
    greedy: { name: 'greedy', risk: 1, spend: 1, hex: .3, trade: true, hoard: 0, amb: .2, engine: .2, noise: .1, finale: 'allin', pcast: .4 },
    cautious: { name: 'cautious', risk: 0, spend: .15, hex: 0, trade: false, hoard: .7, amb: .4, engine: .4, noise: .06, finale: 'spread', pcast: .3 },
    hoarder: { name: 'hoarder', risk: .4, spend: .05, hex: .2, trade: true, hoard: 1, amb: .3, engine: .6, noise: .1, finale: 'late', pcast: .2 },
    aggressor: { name: 'aggressor', risk: .6, spend: .6, hex: 1, trade: false, hoard: .2, amb: .3, engine: .2, noise: .1, finale: 'smart', leader: true, pcast: .4 },
    ambition: { name: 'ambition', risk: .5, spend: .5, hex: .3, trade: true, hoard: .3, amb: 1, engine: .5, noise: .1, finale: 'smart', pcast: .4 },
    engine: { name: 'engine', risk: .4, spend: .4, hex: .2, trade: true, hoard: .4, amb: .4, engine: 1, noise: .1, finale: 'smart', pcast: .35 },
    expert: { name: 'expert', risk: .5, spend: .55, hex: .5, trade: true, hoard: .4, amb: .7, engine: .6, noise: .04, finale: 'nash', expert: true, pcast: .45 }
  };
  const SPELL_V = { flitterbang: 5, brightspur: 5, tanglevine: 4, glimmerward: 2.5, kindlewink: 3, sparkwell: 4, greenthumb: 3, hearthbond: 3, lowlight: 4, steadfast: 3.5, dawnflare: 3.5, starlure: 4.5, shroud: 3, starfall: 5, moonlatch: 6.5, thunderclap: 4.5 };
  const POTION_V = { steadyhand: 3.5, brightflask: 4, glowdrop: 4, owlsight: 2.5, mirrorshade: 3.5, hushwater: 3, thornwater: 3.5 };
  const LOT_V = { tome: 3, crate: 3.5, jar: 1.5, herbs: 2, tutor: 3, treats: 1.5, oil: 4, key: 1.5, sealed: 2.5 };   // Glow-equivalents
  const AMB_P = { alchemist: .4, spellwright: .5, beastfriend: .5, champion: .45, steady: .5, comeback: .3, shadow: .35, gambler: .35, lightbringer: .35, collector: .35, daredevil: .45, bountyhunter: .4, nightowl: .35, dawnbringer: .35 };
  function spellValue(g, pid, id, gold, pol) {
    const s = CONTENT.spells[id]; let v = SPELL_V[id] || 3;
    if (s.timing === 'C') v += pol.engine * 1.5;
    if (s.timing === 'Q') v += pol.hoard * .8;   // QUICK spells carry into the Long Bell
    if (s.hex) v += pol.hex * 2;
    if (gold) v += 1.5 + pol.hoard;
    const P = g && pid ? g.P[pid] : null;
    if (P && P.amb === 'spellwright' && !gold) v += pol.amb;
    if (P && P.amb === 'dawnbringer' && id === 'dawnflare') v += 1.5 * pol.amb;
    if (P && P.amb === 'beastfriend' && id === 'hearthbond') v += 2 * pol.amb;
    if (P && P.book.some(x => x.id === id)) v -= 1.5;
    return v;
  }
  function potionValue(g, pid, id, pol) {
    let v = POTION_V[id] || 3; const P = g.P[pid];
    if (id === 'thornwater' || id === 'hushwater') v += pol.hex * 1.5;
    if (id === 'steadyhand' || id === 'brightflask') v += pol.hoard;
    if (P.amb === 'alchemist') v += 1;
    return v;
  }
  function lotValue(g, pid, lot, pol) { let v = LOT_V[lot] || 2; const P = g.P[pid]; if (lot === 'treats' && (P.amb === 'beastfriend' || pol.engine > .7)) v += 1.5; if (lot === 'herbs' && (P.amb === 'alchemist' || P.amb === 'collector')) v += 1.5; if (lot === 'tutor' && (P.amb === 'spellwright' || pol.hoard > .6)) v += 1.5; if (lot === 'tutor' && !P.book.some(s => !s.gold)) v -= 2.5; if (lot === 'tome' && P.book.length >= bookCap(g)) v -= 1; return v; }
  const leaderOf = (g, pid) => { let b = null, bv = -1; for (const p of g.order) if (p !== pid && g.P[p].glow > bv) { bv = g.P[p].glow; b = p; } return b; };
  function chLeader(g, ch, pid) {
    const d = ch.data, sc = d.score || d.dist || d.bank || d.pts || null;
    if (!sc) return leaderOf(g, pid);
    let b = null, bv = -1; for (const p of g.order) if (p !== pid && (sc[p] || 0) > bv) { bv = sc[p] || 0; b = p; } return b;
  }
  function softPick(R, vals, temp) { const mx = Math.max(...vals); const w = vals.map(v => Math.exp((v - mx) / Math.max(.05, temp))); const t = sum(w); let x = R.next() * t; for (let i = 0; i < w.length; i++) { x -= w[i]; if (x <= 0) return i; } return w.length - 1; }
  /* Duel of Lanterns: value of (target, split) given public dice; rivals assumed to Strike high with probability q */
  function duelEval(g, ch, pid, t, s, q) {
    const v = duelVals(ch, pid), strike = v[s], guard = v[1 - s], N = g.N;
    const tv = duelVals(ch, t), tlo = Math.min(...tv), thi = Math.max(...tv);
    const pHit = q * (strike > tlo ? 1 : 0) + (1 - q) * (strike > thi ? 1 : 0);
    let att = 3 * pHit - 1.5 * (1 - pHit), def = 0;
    for (const r of rivals(g, pid)) { const rv = duelVals(ch, r), hi = Math.max(...rv), lo = Math.min(...rv); const ph = q * (hi > guard ? 1 : 0) + (1 - q) * (lo > guard ? 1 : 0); def += (3 * (1 - ph) - 1.5 * ph) / Math.max(1, N - 1); }
    return att + def;
  }
  const CHB = {
    duel(S, g, ch, pid, pol, R) {
      const riv = rivals(g, pid);
      if (pol.random) return { target: R.pick(riv), strike: R.int(2) };
      const lead = pol.leader ? leaderOf(g, pid) : null, q = .45 + .3 * R.next();
      let best = null, bv = -1e9;
      for (const t of riv) for (const s of [0, 1]) { const v = duelEval(g, ch, pid, t, s, q) + (t === lead ? 1 : 0) + R.next() * pol.noise * 6; if (v > bv) { bv = v; best = { target: t, strike: s }; } }
      return best;
    },
    spire(S, g, ch, pid, pol, R) {
      if (pol.random) return { move: R.pick(['glide', 'dive', 'slip']) };
      const d = ch.data, mx = Math.max(...g.order.map(p => d.dist[p])), behind = mx - d.dist[pid];
      const pd = .05 + .5 * pol.risk + (behind > 6 ? .25 : 0) + (g.P[pid].amb === 'daredevil' ? .15 * pol.amb : 0);
      const ps = .2 + .15 * (1 - pol.risk);
      const x = R.next();
      return { move: x < pd ? 'dive' : x < pd + ps ? 'slip' : 'glide' };
    },
    pantry(S, g, ch, pid, pol, R) {
      if (pol.random) return { act: R.chance(.55) ? 'stay' : 'slip' };
      const d = ch.data, k = kOf(g), need = k.SNORE_WAKE - d.snore;
      const pw = Math.max(0, Math.min(6, 7 - need)) / 6;
      const mine = d.bank[pid] + d.bag[pid], best = Math.max(...rivals(g, pid).map(p => d.bank[p] + d.bag[p]));
      const thr = .14 + .45 * pol.risk + (mine < best ? .12 : -.08) + (g.P[pid].sparks > 0 ? .06 : 0) + (R.next() - .5) * pol.noise;
      return { act: pw <= thr ? 'stay' : 'slip' };
    },
    wager(S, g, ch, pid, pol, R) {
      if (pol.random) return { guess: R.int(3 * g.N + 1) };
      let gs = CH.wager.dflt(g, ch, pid).guess;
      if (R.next() < pol.noise * 2.5) gs += R.chance(.5) ? 1 : -1;
      return { guess: clampN(gs, 0, 3 * g.N) };
    },
    market(S, g, ch, pid, pol, R) {
      const d = ch.data, k = kOf(g), bids = d.lots.map(() => 0);
      if (pol.random) { let left = k.MARKET_BUDGET; for (let i = 0; i < bids.length; i++) { const x = R.int(Math.min(left, 4) + 1); bids[i] = x; left -= x; } return { bids }; }
      const vals = d.lots.map(l => lotValue(g, pid, l, pol)), ord = vals.map((v, i) => i).sort((a, b) => vals[b] - vals[a]);
      let budget = k.MARKET_BUDGET;
      const n = R.next() < .3 + .4 * pol.risk ? 2 : 1;
      for (const i of ord.slice(0, n)) {
        const b = clampN(Math.round(vals[i] * (.8 + .7 * pol.risk) + (R.next() - .5) * 2.5), 0, budget);
        if (b * .5 >= vals[i] + .5) continue;   // a Moonbeam kept is worth half a Glow
        bids[i] = b; budget -= b;
      }
      return { bids };
    },
    mirrors(S, g, ch, pid, pol, R) {
      const M = ch.data.M; if (pol.random) return { mirror: 1 + R.int(M) };
      const pAlone = Math.pow((M - 1) / M, g.N - 1), vals = [];
      for (let m = 1; m <= M; m++) vals.push(3.5 * m * (pAlone + (1 - pAlone) * .45) + (m === 1 ? 1 : m === 2 ? .8 : 0) + pol.risk * m * .5);
      return { mirror: 1 + softPick(R, vals, 1.5 + pol.noise * 6) };
    },
    beast(S, g, ch, pid, pol, R) {
      const k = kOf(g), c = CH.beast.candidates(ch, pid), P = g.P[pid];
      let out;
      if (ch.round >= k.BEAST_ROUNDS) out = { guess: R.pick(c) };
      else if (pol.random) out = R.chance(.35) ? { guess: R.pick(c) } : { sniff: true };
      else {
        const now = k.BEAST_SCORES[ch.round - 1] / c.length, next = (k.BEAST_SCORES[ch.round] || 0) / Math.max(1, c.length - 1.8);
        const v = now - next + (pol.risk - .5) * 1.5 + (R.next() - .5) * pol.noise * 4;
        out = v >= 0 ? { guess: R.pick(c) } : { sniff: true };
      }
      if (out.sniff && ch.data.tested[pid] < k.BEAST_TESTS && !pol.random) {
        const testable = Array.from(new Set(P.ings)).filter(x => c.includes(x));
        if (testable.length && c.length > 1 && R.next() < .75) out.test = R.pick(testable);
      }
      return out;
    },
    tug(S, g, ch, pid, pol, R) {
      const d = ch.data, k = kOf(g);
      if (ch.round === 1) { if (pol.random) return { target: d.C - k.TUG_RANGE + R.int(2 * k.TUG_RANGE + 1) }; const spread = 1 + 3 * pol.risk; return { target: clampN(Math.round(d.C + (R.next() + R.next() - 1) * spread * 1.6), d.C - k.TUG_RANGE, d.C + k.TUG_RANGE) }; }
      if (pol.random) return { nudges: R.chance(.5) ? [{ die: R.int(2), dir: R.chance(.5) ? 1 : -1 }] : [] };
      const want = Math.sign(d.target[pid] - d.sky);
      if (!want || (pol.expert && R.next() < .2)) return { nudges: [] };
      const last = ch.round === 1 + k.TUG_NUDGE_ROUNDS;
      const extra = last && pol.spend >= .3 ? Math.max(0, Math.min(k.TUG_EXTRA_NUDGES, g.P[pid].sparks, Math.abs(d.target[pid] - d.sky) - 1)) : 0;
      const dice = d.dice[pid].slice(), nudges = [];
      for (let i = 0; i < 1 + extra; i++) { const di = want > 0 ? (dice[0] <= dice[1] ? 0 : 1) : (dice[0] >= dice[1] ? 0 : 1); if ((want > 0 && dice[di] < 6) || (want < 0 && dice[di] > 1)) { nudges.push({ die: di, dir: want }); dice[di] += want; } }
      return { nudges };
    },
    cauldron(S, g, ch, pid, pol, R) {
      const k = kOf(g), h = ch.data.heat[pid], T = k.CAULDRON_TARGET, P = g.P[pid], canAdd = ch.data.adds[pid] < k.CAULDRON_ADD_MAX;
      if (pol.random) { const o = ['stir', 'settle']; if (P.ings.length && canAdd) o.push('add'); const a = R.pick(o); return a === 'add' ? { act: 'add', ing: R.pick(P.ings) } : { act: a }; }
      const gap = T - h, exact = canAdd && P.ings.find(x => CONTENT.ingredients[x].heat === gap);
      if (exact && R.next() > .1) return { act: 'add', ing: exact };
      if (h <= 13 + Math.round(pol.risk * 3)) return { act: 'stir' };
      const fits = canAdd ? P.ings.filter(x => CONTENT.ingredients[x].heat <= gap).sort((a, b) => CONTENT.ingredients[b].heat - CONTENT.ingredients[a].heat) : [];
      if (fits.length && gap >= 2 && R.next() < .7) return { act: 'add', ing: fits[0] };
      return { act: 'settle' };
    },
    warding(S, g, ch, pid, pol, R) {
      const left = ch.data.light[pid], k = kOf(g);
      if (pol.random) return { light: R.int(Math.min(k.WARD_MAX, left) + 1) };
      let c = pol.name === 'cautious' ? 3 : 2 + (R.next() < .55 - .35 * pol.risk ? 1 : 0);
      if (ch.round === k.WARD_WAVES) c = Math.max(c, Math.min(left, 3));
      return { light: Math.min(c, left, k.WARD_MAX) };
    },
    rune(S, g, ch, pid, pol, R) {
      const o = ch.rd.offer, mine = ch.data.runes[pid], k = kOf(g);
      if (pol.random) return { rune: R.int(o.length) };
      const base = runePattern(mine, k).v;
      const vals = o.map((f, i) => { const gain = f + runePattern(mine.concat([f]), k).v - base; const rank = o.filter(x => x > f).length; const pC = Math.min(.9, Math.max(0, .85 - rank * .22) * (g.N - 1) / 3) / o.filter(x => x === f).length; return gain * (1 - pC) + pC * .5; });
      return { rune: softPick(R, vals, .6 + pol.noise * 4) };
    }
  };

  /* ------------------------------------------------------------------ the Expert (RULES §15, bot 8)
     Looks ahead with small Monte Carlo rollouts and solves the simultaneous games (Duel, Mirrors, Warding, Runes, doors,
     the tolls) by fictitious play, so that its choices are close to an equilibrium. It reads only what its own seat may
     know: rivals' hidden items, spells and Ambitions are never looked at (tools/test.js proves it). */
  const xWand = R => { let t = R.d(6); if (t === 6) { const a = R.d(6); t += a; if (a === 6) t += R.d(6); } return t; };
  function xAward(g, sc, pid) {   // Glow for the placement `sc` gives, ties shared
    const A = kOf(g).AWARDS[g.N] || kOf(g).AWARDS[4]; let up = 0, tie = 0;
    for (const p of g.order) if (p !== pid) { if (sc[p] > sc[pid]) up++; else if (sc[p] === sc[pid]) tie++; }
    let t = 0; for (let i = up; i <= up + tie; i++) t += A[i] || 0;
    return t / (tie + 1) + (up + 1 > g.N / 2 ? .5 : 0);   // the consolation Spark is worth about half a Glow
  }
  /* the last solution of each kind is kept: every Expert at the table faces the same public game, so it is solved once */
  const xMemo = {};
  function xOnce(kind, key, fn) { const m = xMemo[kind]; if (m && m.key === key) return m.v; const v = fn(makeRng(hashStr(key), 3, 1, 4)); xMemo[kind] = { key, v }; return v; }
  const xBest = (vals, R, noise) => { let b = 0, bv = -1e9; vals.forEach((v, i) => { const x = v + R.next() * (noise || 0); if (x > bv) { bv = x; b = i; } }); return b; };
  const xDraw = (w, R) => { let x = R.next() * sum(w); for (let i = 0; i < w.length; i++) { x -= w[i]; if (x < 0) return i; } return w.length - 1; };

  /* the Duel: fictitious play on the public dice. Returns, per player, the frequency of every (target, strike) pair. */
  const duelSolve = (g, ch) => xOnce('duel', [g.seed, ch.round, JSON.stringify(g.order.map(p => duelVals(ch, p)))].join('|'), () => duelSolve_(g, ch, 60));
  function duelSolve_(g, ch, iters) {
    const ids = g.order, V = {}, act = {}; let n = 0;
    for (const p of ids) { V[p] = duelVals(ch, p); act[p] = []; for (const t of ids) if (t !== p) for (const s of [0, 1]) act[p].push({ t, s, w: 1 }); }
    n = 2 * (ids.length - 1);
    for (let it = 0; it < (iters || 60); it++) for (const p of ids) {
      const low = {}; for (const t of ids) if (t !== p) { low[t] = [0, 0]; for (const a of act[t]) low[t][a.s] += a.w / n; }   // how often t strikes with die 0 / 1
      const def = [0, 0]; for (const r of ids) if (r !== p) for (const a of act[r]) if (a.t === p) for (const s of [0, 1]) if (V[r][a.s] <= V[p][1 - s]) def[s] += a.w / n;
      let best = null, bv = -1;
      for (const a of act[p]) { const u = low[a.t][0] * (V[p][a.s] > V[a.t][1] ? 1 : 0) + low[a.t][1] * (V[p][a.s] > V[a.t][0] ? 1 : 0) + def[a.s] - a.w * 1e-6; if (u > bv) { bv = u; best = a; } }
      best.x = (best.x || 0) + 1;
      if (p === ids[ids.length - 1]) { for (const q of ids) for (const a of act[q]) if (a.x) { a.w += a.x; a.x = 0; } n++; }
    }
    return act;
  }
  /* Hall of Mirrors: the symmetric equilibrium of one round, per (N, M), from a fixed-seed table of expected scores */
  const xMirrorCache = {};
  function mirrorMix(N, M) {
    const key = N + '/' + M; if (xMirrorCache[key]) return xMirrorCache[key];
    const R = makeRng(N, M, 77, 5), E = [], S = 1500;
    for (let m = 1; m <= M; m++) { E[m] = []; for (let k = 0; k < N; k++) { let t = 0; for (let i = 0; i < S; i++) { let me = 0; for (let j = 0; j < m; j++) me += xWand(R); let lose = false, tie = false; for (let q = 0; q < k; q++) { let o = 0; for (let j = 0; j < m; j++) o += xWand(R); if (o > me) lose = true; else if (o === me) tie = true; } t += lose ? 0 : tie ? Math.ceil(me / 2) : me; } E[m][k] = t / S + (m <= 2 ? 1 : 0); } }
    let w = Array(M).fill(1 / M);
    const binom = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
    for (let it = 0; it < 400; it++) { const u = w.map((pm, i) => { let v = 0; for (let k = 0; k < N; k++) v += binom(N - 1, k) * Math.pow(pm, k) * Math.pow(1 - pm, N - 1 - k) * E[i + 1][k]; return v; }); const mean = sum(u.map((x, i) => x * w[i])); w = w.map((p, i) => p * Math.exp(.03 * (u[i] - mean))); const s = sum(w); w = w.map(x => x / s); }
    return (xMirrorCache[key] = w);
  }
  /* Rune Weaving: the value of a loom with cards still to come, assuming the better of two random runes each round */
  let xRuneCache = {}, xRuneKey = '';
  function runeWorth(k, mine, left) {
    const pk = JSON.stringify(k.RUNE_PATTERNS); if (pk !== xRuneKey) { xRuneCache = {}; xRuneKey = pk; }
    if (left <= 0) return runePattern(mine, k).v + sum(mine);
    const key = mine.slice().sort().join('') + '/' + left; if (xRuneCache[key] != null) return xRuneCache[key];
    const v = [0]; for (let f = 1; f <= 6; f++) v[f] = runeWorth(k, mine.concat([f]), left - 1);
    let t = 0; for (let a = 1; a <= 6; a++) for (let b = 1; b <= 6; b++) t += Math.max(v[a], v[b]);
    return (xRuneCache[key] = t / 36);
  }
  /* The Warding: one wave as a game between all seats (commit 0-4), solved by sampled fictitious play */
  /* The Beast: policy 0 guesses at once; policy n (1–5) sniffs, then guesses in round 2 if at most n ingredients are left. Fictitious play on placement awards. */
  const beastSolve = g => xOnce('beast', [g.N, g.kkey, kOf(g).BEAST_TWO_FROM, kOf(g).BEAST_TESTS].join('|'), R => {
    const k = kOf(g), S = k.BEAST_SCORES, two = (7 - k.BEAST_TWO_FROM) / 6, f = Array(6).fill(1), u = Array(6).fill(0);
    const play = a => {
      let n = 5, t = k.BEAST_TESTS; if (a === 0) return R.next() < 1 / n ? S[0] : 0;
      const sniff = () => { if (t > 0) { t--; n = R.next() < 1 / n ? 1 : Math.max(1, n - 1); } n = Math.max(1, n - (R.next() < two ? 2 : 1)); };
      sniff(); if (n <= a) return R.next() < 1 / n ? S[1] : 0; sniff(); return R.next() < 1 / n ? S[2] : 0;
    };
    const place = (mine, o) => { let hi = 0, eq = 1; for (const x of o) { if (x > mine) hi++; else if (x === mine) eq++; } let v = 0; for (let i = hi; i < hi + eq; i++) v += k.AWARDS[g.N][i] || 0; return v / eq; };
    for (let it = 0; it < 150; it++) { for (let a = 0; a < 6; a++) u[a] = 0; for (let m = 0; m < 60; m++) { const o = []; for (let j = 1; j < g.N; j++) o.push(play(xDraw(f, R))); for (let a = 0; a < 6; a++) u[a] += place(play(a), o); } f[u.indexOf(Math.max(...u))] += 1 + it * .05; }
    return f.map(x => Math.max(0, x - 1));
  });
  const wardSolve = (g, ch) => xOnce('ward', [g.N, g.kkey, wardBase(g), kOf(g).WARD_CRAVEN, kOf(g).WARD_VALIANT, kOf(g).WARD_HOLD, ch.round, g.seed, JSON.stringify([ch.data.light, ch.data.pts, ch.data.total])].join('|'), R => wardSolve_(g, ch, R));
  function wardSolve_(g, ch, R) {
    const k = kOf(g), d = ch.data, ids = g.order, last = ch.round >= k.WARD_WAVES, left = {}, base = {};
    for (const p of ids) { left[p] = Math.min(k.WARD_MAX, d.light[p]); base[p] = d.pts[p]; }
    const LV = [-.8, 1, 2.3, 3.4, 4.3, 5.2, 6.1], lightV = l => (last ? l : l > 6 ? l : LV[l]);   // what Light kept for the next wave is worth
    const freq = {}, avg = {}; for (const p of ids) { freq[p] = Array(left[p] + 1).fill(0); freq[p][Math.min(2, left[p])] = 1; freq[p][Math.min(3, left[p])] += 1; avg[p] = null; }
    const M = 20, sc = {};
    for (let it = 0; it < 40; it++) for (const p of ids) {
      const u = Array(left[p] + 1).fill(0);
      for (let s = 0; s < M; s++) {
        const cm = {}; for (const q of ids) if (q !== p) cm[q] = xDraw(freq[q], R);
        let str = wardBase(g); for (let i = 0; i < Math.max(1, g.N - 1); i++) str += R.d(6);
        for (let c = 0; c <= left[p]; c++) {
          cm[p] = c; let w = 0, mx = 0, mn = 99; for (const q of ids) { w += cm[q]; mx = Math.max(mx, cm[q]); mn = Math.min(mn, cm[q]); }
          const hold = w >= str;
          for (const q of ids) sc[q] = Math.max(last ? 0 : -9, base[q] + (hold ? (cm[q] >= 1 ? k.WARD_HOLD : 0) : cm[q] === mn ? -k.WARD_CRAVEN : 0) + (cm[q] === mx && mx >= 1 ? k.WARD_VALIANT : 0) + lightV(d.light[q] - cm[q])) + (last ? (d.total[q] + cm[q]) * .01 : 0);
          u[c] += last ? xAward(g, sc, p) : xSoftRank(g, sc, p);
        }
      }
      freq[p][xBest(u, R, 1e-3)]++;
    }
    return freq;
  }
  function xSoftRank(g, sc, pid) { const A = kOf(g).AWARDS[g.N]; let up = 0; for (const p of g.order) if (p !== pid) up += 1 / (1 + Math.exp((sc[pid] - sc[p]) / 2)); const i = Math.floor(up), f = up - i; return A[i] * (1 - f) + (A[i + 1] == null ? A[i] : A[i + 1]) * f; }

  /* The Long Bell: every seat's commitment this toll, solved together by sampled fictitious play. The pay-off is a soft
     "who is ahead at the end" (own share of exp(Glow/3)), so leaders protect and trailing players gamble. */
  const xDmg = {};
  function dmgTable(faces, plate, sparks, n) {   // 256 sampled tolls of n Moon dice: Eclipses halve, sparks reroll the worst dice
    const key = faces.join('') + (plate ? 'p' : '') + sparks + '/' + n; if (xDmg[key]) return xDmg[key];
    const R = makeRng(n + 1, sparks + 7, faces.length * 13 + (plate ? 5 : 0), 99), out = [];
    for (let s = 0; s < 256; s++) {
      const d = []; for (let i = 0; i < n; i++) d.push(R.d(12)); d.sort((a, b) => a - b);
      for (let i = 0; i < Math.min(sparks, n); i++) if (faces.includes(d[i]) || d[i] <= 4) d[i] = R.d(12);
      let t = 0, half = false; for (const f of d) { if (faces.includes(f)) { half = true; continue; } if (plate && f >= 2 && f <= 4) continue; t += f; if (f === 12) { let c = R.d(12); t += c === 1 ? 0 : c; if (c === 12) { c = R.d(12); t += c === 1 ? 0 : c; } } }
      out.push(half ? Math.floor(t / 2) : t);
    }
    return (xDmg[key] = out);
  }
  function finSolve(S, g) {
    const fin = g.fin, k = kOf(g), ids = g.order, T = fin.tolls - fin.toll + 1, key = [g.seed, S.room && S.room.seed, fin.toll, fin.heart, ids.map(p => fin.res[p] + '.' + g.P[p].glow + '.' + g.P[p].sparks).join()].join('|');
    return xOnce('fin', key, R => finSolve_(g, T, R));
  }
  function finSolve_(g, T, R) {
    const fin = g.fin, k = kOf(g), ids = g.order, N = ids.length, D = ids.map(p => fin.res[p]), G = ids.map(p => g.P[p].glow + (g.keeper === p ? k.KEEPER_PRIDE[g.cstage] : 0));
    const opts = D.map(d => { const o = []; for (let n = 0; n <= d; n++) if (d <= 5 || n <= 1 || n === d || n % 2 === d % 2 || n === Math.round(d / 2)) o.push(n); return o; });
    const faces = ids.map(p => eclipseFaces(g, p)), plate = g.villain === 'warden', sp = ids.map(p => Math.min(3, g.P[p].sparks));
    const hit = (i, n, late) => { if (!n) return 0; const t = dmgTable(faces[i], plate, late ? Math.min(1, sp[i]) : sp[i], n); return t[R.int(256)]; };
    const freq = opts.map(o => o.map(() => 1)), dm = Array(N), glow = Array(N), left = Array(N), val = Array(N);
    const end = (heart, first, n0) => {   // plays out the rest of the finale; `first` holds this toll's damage
      const tot = ids.map(p => fin.dmg[p] || 0); for (let i = 0; i < N; i++) { glow[i] = G[i]; left[i] = D[i] - n0[i]; dm[i] = first[i]; }
      for (let t = T; t >= 1; t--) {
        if (t < T) for (let i = 0; i < N; i++) { const n = t === 1 ? left[i] : [0, Math.ceil(left[i] / 2), left[i]][R.int(3)]; left[i] -= n; dm[i] = hit(i, n, true); }
        let h = heart, mx = 0; for (let i = 0; i < N; i++) { h -= dm[i]; tot[i] += dm[i]; mx = Math.max(mx, dm[i]); }
        const tops = dm.filter(x => x === mx).length;
        if (h <= 0) { for (let i = 0; i < N; i++) { if (dm[i] === mx && mx > 0) glow[i] += Math.floor(k.LAST_LIGHT / tops + .5); glow[i] += Math.floor(tot[i] / k.VALOR_DIV) + left[i] * k.UNSPENT_WIN; } return; }
        for (let i = 0; i < N; i++) if (dm[i] === mx && mx > 0) glow[i] += Math.floor(k.SHARD / tops + .5);
        heart = h;
      }
      for (let i = 0; i < N; i++) glow[i] += Math.floor(tot[i] / k.VALOR_DIV) - left[i] * k.UNSPENT_LOSE;
    };
    const share = i => { let mx = -1e9; for (const x of glow) mx = Math.max(mx, x); let t = 0; for (const x of glow) t += Math.exp((x - mx) / 3); return Math.exp((glow[i] - mx) / 3) / t; };
    const n0 = Array(N), first = Array(N), IT = 28, M = 10;
    for (let it = 0; it < IT; it++) for (let i = 0; i < N; i++) {
      const u = opts[i].map(() => 0);
      for (let s = 0; s < M; s++) {
        for (let j = 0; j < N; j++) if (j !== i) { n0[j] = opts[j][xDraw(freq[j], R)]; first[j] = hit(j, n0[j]); }
        const f0 = first.slice();
        for (let a = 0; a < opts[i].length; a++) { n0[i] = opts[i][a]; for (let j = 0; j < N; j++) first[j] = f0[j]; first[i] = hit(i, n0[i]); end(fin.heart, first, n0); u[a] += share(i); }
      }
      freq[i][xBest(u, R, 1e-4)] += 1 + it / 10;
    }
    const sol = {}; ids.forEach((p, i) => { const w = freq[i].map(x => Math.max(0, x - 1)); const t = sum(w) || 1; sol[p] = { opts: opts[i], w: w.map(x => (x / t < .04 ? 0 : x / t)) }; });
    return sol;
  }

  const XP = {
    duel(S, g, ch, pid, pol, R) {
      const act = duelSolve(g, ch)[pid].map(a => Object.assign({}, a, { w: Math.max(0, a.w - 1) }));
      if (pol.split) { const v = duelVals(ch, pid), hi = v[0] >= v[1] ? 0 : 1, s = pol.split === 'high' ? hi : pol.split === 'low' ? 1 - hi : R.int(2); const l = act.filter(a => a.s === s); const a = l[xDraw(l.map(x => x.w + .01), R)]; return { target: a.t, strike: a.s }; }
      const a = act[xDraw(act.map(x => x.w), R)]; return { target: a.t, strike: a.s };
    },
    spire(S, g, ch, pid, pol, R) {
      const k = kOf(g), d = ch.data, M = ['glide', 'dive', 'slip'], u = [0, 0, 0], riv = rivals(g, pid), left = k.SPIRE_LAPS - ch.round;
      const move = m => { if (m === 'glide') return xWand(R) + xWand(R) + k.SPIRE_GLIDE_BONUS; let t = 0; if (m === 'dive') { for (let i = 0; i < k.SPIRE_DIVE; i++) { const x = xWand(R); t += x === 1 ? k.SPIRE_DIVE_ONE : x; } return Math.max(0, t); } return xWand(R); };
      const lap = (sc, mv) => { let best = 0; const x = {}; for (const p of g.order) { x[p] = move(mv[p]); if (mv[p] !== 'slip') best = Math.max(best, x[p]); } for (const p of g.order) sc[p] += x[p] + (mv[p] === 'slip' ? Math.floor(best / 2) : 0); };
      const mix = [.42, .25, .33];
      for (let s = 0; s < 70; s++) { const rv = {}; for (const p of riv) rv[p] = M[xDraw(mix, R)]; for (let a = 0; a < 3; a++) { const sc = Object.assign({}, d.dist); lap(sc, Object.assign({ [pid]: M[a] }, rv)); for (let l = 0; l < left; l++) { const mv = {}; for (const p of g.order) mv[p] = M[xDraw(mix, R)]; lap(sc, mv); } u[a] += xAward(g, sc, pid) / 70; } }
      return { move: M[softPick(R, u, .12)] };
    },
    pantry(S, g, ch, pid, pol, R) {
      const d = ch.data, k = kOf(g), W = k.SNORE_WAKE; let stay = -1e9, slip = 0; const n = 50;
      const run = (first, thr) => { let t = 0; for (let s = 0; s < n; s++) { let sn = d.snore, r = ch.round; const bag = {}, bank = {}, ins = {}, th = {}; for (const p of g.order) { bag[p] = d.bag[p]; bank[p] = d.bank[p]; ins[p] = d.inside[p]; th[p] = p === pid ? thr : 5 + R.int(4); }
        for (;; r++) { for (const p of g.order) if (ins[p] && (p === pid && r === ch.round ? first === 'slip' : sn > th[p])) { ins[p] = false; bank[p] += bag[p] + r * .01; bag[p] = 0; } if (!g.order.some(p => ins[p]) || r > k.PANTRY_MAX_ROUNDS) break; let x = R.d(6); if (sn + x >= W && g.order.some(p => ins[p] && g.P[p].sparks > 0 && bag[p] >= 3)) x = R.d(6); sn += x; if (sn >= W) { for (const p of g.order) if (ins[p]) { bag[p] = 0; ins[p] = false; } break; } for (const p of g.order) if (ins[p]) bag[p] += xWand(R); }
        for (const p of g.order) if (ins[p]) bank[p] += bag[p]; t += xAward(g, bank, pid); } return t / n; };
      slip = run('slip', 0) + .4; for (const th of [d.snore, 6, 7, 8]) stay = Math.max(stay, run('stay', th));
      return { act: stay + (R.next() - .5) * .3 > slip ? 'stay' : 'slip' };
    },
    wager(S, g, ch, pid) {   // Stars are 5s and 6s; the shown die tells something about the other two if it was the lowest
      const mine = CH.wager.stars(ch.rd.rolls[pid]); let e = mine;
      for (const p of rivals(g, pid)) { const i = ch.data.shown[p], f = i == null ? null : ch.rd.rolls[p].dice[i]; if (f == null) { e += 1; continue; } e += (f >= 5 ? 1 : 0) + (f >= 5 ? 2 * (.35 * 1 / 3 + .65 * (f === 5 ? .7 : .6)) : 2 * (.25 / 3 + .75 * 2 / (7 - f))); }
      return { guess: clampN(Math.round(e), 0, 3 * g.N) };
    },
    market(S, g, ch, pid, pol, R) {
      const d = ch.data, k = kOf(g), L = d.lots.length, B = k.MARKET_BUDGET, my = d.lots.map(l => lotValue(g, pid, l, pol)), pub = d.lots.map(l => LOT_V[l] || 2), n = 60;
      const bidOf = v => { const o = v.map(() => 0), agg = .3 + 1.3 * R.next(); let left = B; const ord = v.map((_, i) => i).sort((a, b) => v[b] * (.6 + .8 * R.next()) - v[a]); for (const i of ord) { const b = clampN(Math.round(v[i] * agg + (R.next() - .5) * 1.5), 0, left); if (b > 2 * v[i]) continue; o[i] = b; left -= b; } return o; };
      const field = []; for (let s = 0; s < n; s++) field.push(rivals(g, pid).map(() => bidOf(pub)));
      const cand = [d.lots.map(() => 0)]; for (let i = 0; i < 28; i++) cand.push(bidOf(my));
      const u = cand.map(b => { let t = 0; for (const f of field) { let kept = B; for (let i = 0; i < L; i++) { if (!b[i]) continue; let mx = 0, tie = 1; for (const r of f) { if (r[i] > mx) { mx = r[i]; tie = 1; } else if (r[i] === mx) tie++; } if (b[i] > mx) { t += my[i]; kept -= b[i]; } else if (b[i] === mx && R.next() < 1 / (tie + 1)) { t += my[i]; kept -= b[i]; } } t += Math.ceil(kept / k.MARKET_GLOW_DIV); } return t / n; });
      return { bids: cand[softPick(R, u, .12)] };
    },
    mirrors(S, g, ch, pid, pol, R) {
      const M = ch.data.M, w = mirrorMix(g.N, M), k = kOf(g), u = Array(M).fill(0), n = 60, left = k.MIRRORS_ROUNDS - ch.round;
      const play = (sc, at) => { const by = {}; for (const p of g.order) (by[at[p]] = by[at[p]] || []).push(p); for (const m in by) { let mx = -1, tie = 0; const t = by[m].map(() => { let x = 0; for (let i = 0; i < +m; i++) x += xWand(R); if (x > mx) { mx = x; tie = 1; } else if (x === mx) tie++; return x; }); by[m].forEach((p, i) => { if (by[m].length === 1) sc[p] += t[i]; else if (t[i] === mx) sc[p] += tie > 1 ? Math.ceil(mx / 2) : mx; }); } };
      for (let s = 0; s < n; s++) { const at = {}, later = []; for (const p of rivals(g, pid)) at[p] = 1 + xDraw(w, R); for (let l = 0; l < left; l++) { const o = {}; for (const p of g.order) o[p] = 1 + xDraw(w, R); later.push(o); } for (let m = 1; m <= M; m++) { const sc = Object.assign({}, ch.data.score); play(sc, Object.assign({ [pid]: m }, at)); for (const o of later) play(sc, o); u[m - 1] += (xAward(g, sc, pid) + (m <= 2 ? .45 : 0)) / n; } }
      return { mirror: 1 + softPick(R, u, .15) };
    },
    beast(S, g, ch, pid, pol, R) {
      const k = kOf(g), c = CH.beast.candidates(ch, pid), P = g.P[pid], n = c.length, f = beastSolve(g);
      const testable = Array.from(new Set(P.ings)).filter(x => c.includes(x)), can = ch.data.tested[pid] < k.BEAST_TESTS && testable.length > 0;
      const go = ch.round >= k.BEAST_ROUNDS || n === 1 ? 1 : ch.round === 1 ? f[0] : sum(f.slice(Math.min(5, n))) / Math.max(1e-9, sum(f.slice(1)));
      if (R.next() < go) return { guess: R.pick(c) };
      return can ? { sniff: true, test: R.pick(testable) } : { sniff: true };
    },
    cauldron(S, g, ch, pid, pol, R) {
      const k = kOf(g), d = ch.data, T = k.CAULDRON_TARGET, P = g.P[pid], n = 60, heatOf = x => CONTENT.ingredients[x].heat;
      const canAdd = d.adds[pid] < k.CAULDRON_ADD_MAX, acts = [{ act: 'settle' }, { act: 'stir' }]; if (canAdd) for (const x of new Set(P.ings)) if (d.heat[pid] + heatOf(x) <= T) acts.push({ act: 'add', ing: x });
      const val = (a, thr) => { let t = 0; for (let s = 0; s < n; s++) { const h = {}, st = {}, ac = {}, th = {}, adds = {}; for (const p of g.order) { h[p] = d.heat[p]; st[p] = d.state[p]; ac[p] = d.acts[p]; th[p] = p === pid ? thr : 14 + R.int(4); adds[p] = d.adds[p] < k.CAULDRON_ADD_MAX && p !== pid && g.P[p].ings.length > 0 ? 1 : 0; } let mine = canAdd && a.act !== 'add' ? P.ings.map(heatOf) : [];
        for (let r = ch.round; r <= k.CAULDRON_ROUNDS; r++) for (const p of g.order) { if (st[p] !== 'in') continue; const first = p === pid && r === ch.round;
          if (first ? a.act === 'settle' : false) { st[p] = 'settled'; continue; }
          if (first && a.act === 'add') { h[p] += heatOf(a.ing); ac[p]++; continue; }
          if (!first) { const gap = T - h[p]; if (p === pid && mine.includes(gap)) { h[p] = T; ac[p]++; mine = []; continue; } if (adds[p] && gap <= 6 && gap > 0 && R.next() < .3) { h[p] += gap - (R.next() < .5 ? 0 : 1); adds[p] = 0; ac[p]++; continue; } if (h[p] > th[p]) { st[p] = 'settled'; continue; } }
          h[p] += R.d(6); ac[p]++; if (h[p] > T) st[p] = 'boiled'; }
        const sc = {}; for (const p of g.order) sc[p] = st[p] === 'boiled' ? 0 : h[p] - ac[p] * .01; t += xAward(g, sc, pid) + (sc[pid] > T - .5 ? .5 : 0); } return t / n; };
      const u = acts.map(a => (a.act === 'settle' ? val(a, 0) : Math.max(val(a, 14), val(a, 15), val(a, 16))) - (a.act === 'add' ? .35 : 0));
      return acts[softPick(R, u, .1)];
    },
    warding(S, g, ch, pid, pol, R) {
      if (pol.ward != null) return { light: Math.min(pol.ward, ch.data.light[pid]) };
      const f = wardSolve(g, ch)[pid].map((x, i) => Math.max(0, x - (i === 2 || i === 3 ? 1 : 0))), t = sum(f), w = f.map(x => (x / t < .05 ? 0 : x)); return { light: xDraw(w, R) };
    },
    rune(S, g, ch, pid, pol, R) {
      const o = ch.rd.offer, freq = xOnce('rune', [g.seed, ch.round, o.join(''), JSON.stringify(ch.data.runes)].join('|'), R1 => runeSolve(g, ch, R1));
      const w = freq[pid].map(x => x - 1), t = sum(w); return { rune: xDraw(w.map(x => (x / t < .05 ? 0 : x)), R) };
    }
  };
  function runeSolve(g, ch, R) {
      const k = kOf(g), o = ch.rd.offer, left = k.RUNE_ROUNDS - ch.round, G = {}, freq = {};
      for (const p of g.order) { const mine = ch.data.runes[p], none = runeWorth(k, mine, left); G[p] = o.map(f => runeWorth(k, mine.concat([f]), left) - none); freq[p] = o.map(() => 1); }
      const chance = (p, i) => { let dist = [1]; for (const q of g.order) if (q !== p) { const x = freq[q][i] / sum(freq[q]), nd = Array(dist.length + 1).fill(0); dist.forEach((v, j) => { nd[j] += v * (1 - x); nd[j + 1] += v * x; }); dist = nd; } return dist.reduce((t, v, j) => t + v / (j + 1), 0); };
      let u; for (let it = 0; it < 45; it++) for (const p of g.order) { u = o.map((_, i) => { const c = chance(p, i); return c * G[p][i] + (1 - c) * .6; }); freq[p][xBest(u, R, .02)]++; }
      return freq;
  }
  /* PREPARED spells and Mirrorshade that pay on the final placement: how likely am I to end where they pay? */
  const xLastRound = (g, ch, choice) => { const k = kOf(g); switch (ch.id) { case 'duel': return ch.round >= k.DUEL_VOLLEYS; case 'spire': return ch.round >= k.SPIRE_LAPS; case 'mirrors': return ch.round >= k.MIRRORS_ROUNDS; case 'warding': return ch.round >= k.WARD_WAVES; case 'rune': return ch.round >= k.RUNE_ROUNDS; case 'tug': return ch.round >= 1 + k.TUG_NUDGE_ROUNDS; case 'beast': return ch.round >= k.BEAST_ROUNDS || !!(choice && choice.guess); case 'pantry': return !!(choice && choice.act === 'slip') || ch.data.snore >= 5; case 'cauldron': return ch.round >= k.CAULDRON_ROUNDS || !!(choice && choice.act === 'settle'); } return true; };
  function xStanding(g, ch) {   // the public running score of the challenge, or null
    const d = ch.data, k = kOf(g), o = {};
    for (const p of g.order) switch (ch.id) { case 'spire': o[p] = d.dist[p]; break; case 'duel': case 'mirrors': o[p] = d.score[p]; break; case 'pantry': o[p] = d.bank[p] + d.bag[p]; break; case 'cauldron': o[p] = d.state[p] === 'boiled' ? 0 : d.heat[p]; break; case 'warding': o[p] = d.pts[p] + d.light[p]; break; case 'rune': o[p] = runeWorth(k, d.runes[p], k.RUNE_ROUNDS - ch.round + 1); break; default: return null; }
    return o;
  }
  const xSpread = { spire: 5, duel: 4, mirrors: 7, pantry: 5, cauldron: 2.5, warding: 3.5, rune: 6 };
  function xPlaceP(g, ch, pid, R) {   // [P(1st), P(bottom half), {rival: expected award}] from the standing plus noise
    const st = xStanding(g, ch); let first = 0, low = 0; const aw = {}; for (const p of g.order) aw[p] = 0; const n = 60, sd = xSpread[ch.id] || 3;
    for (let s = 0; s < n; s++) { const sc = {}; for (const p of g.order) sc[p] = (st ? st[p] : 0) + (R.next() + R.next() + R.next() - 1.5) * 2 * sd; let up = 0; for (const p of g.order) if (p !== pid && sc[p] > sc[pid]) up++; if (!up) first++; if (up + 1 > g.N / 2) low++; for (const p of g.order) if (p === pid || sc[p] > sc[pid]) aw[p] += xAward(g, sc, p) / n; else aw[p] += xAward(g, sc, pid) / n; }
    return { first: first / n, low: low / n, aw };
  }

  /* PREPARED attachments for a challenge Choose step (and Glowdrop, drunk at any Choose step) */
  function botPrepared(S, g, ch, pid, pol, R, choice) {
    const casts = [], pp = ch.pp[pid], P = g.P[pid], C = CH[ch.id];
    if (C.noCasts && C.noCasts(g, ch)) return { casts };
    let opts;
    try { opts = castable(S, g, pid, 'P'); } catch (e) { return { casts }; }
    if (pol.random) { if (opts.length && R.next() < .25) { const c = R.pick(opts); const x = fillParams(S, g, pid, c, pol, R, ch); if (x) casts.push(x); } return { casts }; }
    const bluff = ['duel', 'wager', 'market', 'mirrors'].includes(ch.id);
    const lead = leaderOf(g, pid), myRank = g.order.filter(p => g.P[p].glow > P.glow).length;
    const last = xLastRound(g, ch, choice), wait = pol.expert && !pol.early && !last;   // the Expert keeps placement effects for the last round, when the standings are known
    const pp0 = pol.expert && !wait && !C.glowOf ? xPlaceP(g, ch, pid, R) : null;
    let shadeT = null;
    const val = c => {
      if (wait && ['lowlight', 'starlure', 'mirrorshade'].includes(c.fx)) return 0;
      if (pp0) switch (c.fx) {
        case 'lowlight': return (c.gold ? 4 : 3) * pp0.low * 1.25;
        case 'starlure': return (3 * pp0.first + (c.gold ? 1 * (1 - pp0.first) : 0)) * 1.25;
        case 'mirrorshade': { let b = 0; for (const p of rivals(g, pid)) if (pp0.aw[p] - pp0.aw[pid] > b) { b = pp0.aw[p] - pp0.aw[pid]; shadeT = p; } return b; }
      }
      switch (c.fx) {
        case 'glow': return 9;
        case 'lowlight': return C.glowOf ? 0 : myRank >= g.N / 2 ? 2 : 1.2;
        case 'starlure': return C.glowOf ? 0 : myRank < g.N / 2 ? 1.8 : 1;
        case 'glimmer': return .5;
        case 'watch': return c.src === 'creature' ? (bluff ? 3 : 0) : bluff ? 1.4 : .2;
        case 'shroud': return c.src === 'creature' ? (ch.id === 'duel' ? 3 : 0) : ch.id === 'duel' ? 1.4 : .3;
        case 'mirrorshade': return C.glowOf ? 0 : myRank >= 1 && pol.hex > .2 ? 1.6 : .4;
        case 'hush': return pol.hex * 2;
        default: return 0;
      }
    };
    let spells = 0;
    for (const c of opts.slice().sort((a, b) => val(b) - val(a))) {
      const v = val(c);
      if (v <= 0) continue;
      const sure = pp0 && ['lowlight', 'starlure', 'mirrorshade'].includes(c.fx) ? v >= (g.ci >= g.nch - 1 ? .8 : 1.7) : null;   // the Expert casts these on their expected value, not on a coin
      if (c.src === 'spell') { if (spells >= pp.limit - pp.cast) continue; if (sure === false || sure == null && (v < 1 || R.next() > pol.pcast + (v - 1.4) * .3)) continue; spells++; }
      else if (c.src === 'potion') { if (sure === false || sure == null && c.fx !== 'glow' && (v < 1.2 || R.next() > .35 + v * .1 - pol.hoard * .3)) continue; }
      else if (c.src === 'creature') { if (v < 1) continue; }
      const x = fillParams(S, g, pid, c, pol, R, ch, lead);
      if (x && c.fx === 'mirrorshade' && shadeT) x.target = shadeT;
      if (x) casts.push(x);
      if (casts.length >= 3) break;
    }
    return { casts };
  }
  function fillParams(S, g, pid, c, pol, R, ch, lead) {
    const x = { src: c.src }; if (c.uid) x.uid = c.uid; if (c.power) x.power = c.power;
    lead = lead || leaderOf(g, pid);
    const riv = rivals(g, pid), tgt = pol.leader || R.next() < .6 ? lead : R.pick(riv);
    for (const p of c.params || []) {
      if (p.type === 'player') x[p.key] = tgt && p.options.includes(tgt) ? tgt : R.pick(p.options);
      else if (p.type === 'players') x[p.key] = [tgt || R.pick(p.options)];
      else if (p.type === 'one') x[p.key] = p.options[0];
      else if (p.type === 'ingredients') { x[p.key] = []; for (let i = 0; i < p.n; i++) x[p.key].push(neededIng(g, pid, R)); }
      else return null;
    }
    return x;
  }
  function neededIng(g, pid, R) {
    const P = g.P[pid], best = { v: -1, x: ING[0] };
    for (const id in CONTENT.potions) { const rec = CONTENT.potions[id].recipe, t = P.ings.slice(); const miss = rec.filter(x => !removeOne(t, x)); if (miss.length === 1) { const v = POTION_V[id] || 3; if (v > best.v) { best.v = v; best.x = miss[0]; } } }
    if (best.v < 0) { const m = ING.filter(x => !P.ings.includes(x)); if (m.length && (P.amb === 'collector' || P.book.some(s => !s.gold))) return R.pick(m); return R.pick(ING); }
    return best.x;
  }

  function wantRerolls(g, ch, pid) {
    const refs = ownRefs(g, ch, pid), out = [], rd = ch.rd;
    const k = kOf(g);
    for (const r of refs) {
      let gain = 0;
      if (r.ref[0] === 'o') { const ro = rd.ro[r.ref.slice(2)]; const others = ro.players.filter(p => p !== pid).map(p => ro.dice[p]); const mx = Math.max(...others); if (r.v <= mx) gain = 3 + (mx - r.v) * .3; }
      else if (r.ref[0] === 'u') gain = 0;
      else if (ch.id === 'cauldron') { if (ch.data.heat[pid] + r.v > k.CAULDRON_TARGET) gain = 4; }
      else if (ch.id === 'spire' && rd.ch[pid] && rd.ch[pid].move === 'dive') { if (r.v === 1) gain = 5; else if (r.v === 2) gain = 1.5; }
      else if (ch.id === 'beast') { if (r.v <= 3) gain = 2; }
      else if (ch.id === 'wager') gain = 0;
      else if (r.v <= 2) gain = 2.5 - r.v * .5 + 1;
      else if (r.v === 3) gain = .5;
      if (gain > 0) out.push({ ref: r.ref, v: r.v, gain, spark: r.spark });
    }
    return out.sort((a, b) => b.gain - a.gain);
  }
  function bestFace(g, ch, pid, ref) {
    const k = kOf(g);
    if (ch.id === 'cauldron') return clampN(k.CAULDRON_TARGET - ch.data.heat[pid], 1, 6);
    if (ch.id === 'pantry') return 1;
    return 6;
  }
  function botTweak(S, g, pid, pol, R) {
    const ch = g.ch, C = CH[ch.id], P = g.P[pid], pp = ch.pp[pid], k = kOf(g), rd = ch.rd;
    const out = { rerolls: [], casts: [] };
    let sparks = P.sparks;
    const lateGame = g.ci >= g.nch - 1;
    const reserve = pol.random ? 0 : Math.max(0, Math.round((pol.hoard * 4) * (lateGame ? 1.2 : 1) - pol.spend * 2));
    const want = wantRerolls(g, ch, pid);
    if (pol.random) { for (const w of want) if (sparks > 0 && R.chance(.4) && w.spark) { out.rerolls.push(w.ref); sparks--; } }
    else for (const w of want) { if (!w.spark || sparks - 1 < reserve || w.gain < 1.5) continue; out.rerolls.push(w.ref); sparks--; }
    if (C.canHush && C.canHush(g, ch, pid) && sparks > 0) {
      const d = ch.data, danger = d.snore + rd.shared.snore >= k.SNORE_WAKE;
      if (danger && (d.bag[pid] >= 3 || pol.random) && (pol.random ? R.chance(.5) : true)) { out.hush = true; sparks -= k.PANTRY_HUSH_COST; }
    }
    if (C.sparkLight && C.sparkLight(g, ch, pid) && sparks > 0 && rd.commit && rd.commit[pid] >= 1) {
      const ward = sum(g.order.map(p => rd.commit[p])), str = sum(rd.strength) + (rd.strengthBase || 0), gap = str - ward;
      if (gap > 0 && gap <= 2 * Math.min(2, sparks)) { const n = Math.ceil(gap / k.WARD_SPARK_LIGHT); if (n <= sparks - (pol.hoard > .8 ? 1 : 0)) { out.sparks = n; sparks -= n; } }
    }
    let opts = [];
    try { opts = castable(S, g, pid, 'Q'); } catch (e) { opts = []; }
    const lead = chLeader(g, ch, pid);
    const covered = new Set(out.rerolls);
    const remaining = want.filter(w => !covered.has(w.ref));
    let spellBudget = pp.limit - pp.cast;
    const scored = [];
    for (const c of opts) {
      let v = 0, x = { src: c.src }; if (c.uid) x.uid = c.uid; if (c.power) x.power = c.power;
      const free = c.src === 'creature';
      const refsOf = (p) => (p && p.dice) || [];
      switch (c.fx) {
        case 'reroll': { const pr = (c.params || [])[0] || {}; const allowed = new Set(refsOf(pr).map(r => r.ref).concat(pr.shared || [])); const picks = remaining.filter(w => allowed.has(w.ref) && w.ref[0] !== 's').slice(0, pr.max || 1).map(w => w.ref); if (!picks.length) break; x.refs = picks; v = 1.5 * picks.length + (free ? 2 : 0); break; }
        case 'set': case 'kindle': {
          const pr = (c.params || [])[0] || {};
          if (ch.id === 'pantry' && c.fx === 'set' && ch.data.inside[pid] && ch.data.snore + rd.shared.snore >= k.SNORE_WAKE) { x.sets = [{ ref: 's:snore', face: 1 }]; v = 3; break; }
          const dice = refsOf(pr).filter(r => r.ref[0] !== 'u' || ch.id === 'rune'); if (!dice.length) break;
          const worst = dice.slice().sort((a, b) => a.v - b.v)[0]; const face = c.fx === 'kindle' ? 6 : bestFace(g, ch, pid, worst.ref);
          if (worst.v >= face) break;
          if (c.fx === 'kindle') { if (face - worst.v < 4 || (!lateGame && pol.risk < .5 && R.next() < .7)) break; x.ref = worst.ref; v = 2; }
          else { x.sets = [{ ref: worst.ref, face }]; v = 1 + (face - worst.v) * .5; }
          break;
        }
        case 'steadfast': { const r = rd.rolls[pid]; if (!r) break; const ones = r.dice.filter(f => f === 1 || (c.gold && f === 2)).length; if (!ones) break; v = 1.4 * ones; break; }
        case 'starfall': v = rd.rolls[pid] || ch.id === 'pantry' || ch.id === 'rune' || ch.id === 'wager' ? 1.6 + (free ? 2 : 0) : 0; break;
        case 'bonus': {
          if (ch.id === 'cauldron') { const r = rd.rolls[pid]; const proj = ch.data.heat[pid] + (r ? r.dice[0] : 0); const a = clampN(k.CAULDRON_TARGET - proj, -(c.params[0] ? c.params[0].max : 2), c.params[0] ? c.params[0].max : 2); if (!a) break; x.amount = a; v = Math.abs(a) * .8 + (proj > k.CAULDRON_TARGET ? 3 : 0); break; }
          if (ch.id === 'duel') x.ref = duelVals(ch, pid)[0] >= duelVals(ch, pid)[1] ? 'd0' : 'd1';
          v = 1.3 + (free ? 2 : 0); break;
        }
        case 'hex': case 'hexAll': {
          if (!lead) break;
          v = pol.hex * 2.4 + (free ? 1.5 : 0) - (pol.hoard > .8 && c.src === 'potion' ? 2 : 0);
          if (c.fx === 'hex') {
            const tp = c.params.find(p => p.key === 'target'); x.target = tp && tp.options.includes(lead) ? lead : (tp ? tp.options[0] : lead);
            if (ch.id === 'cauldron') { if (!CH.cauldron.acted(ch, x.target)) { v = 0; break; } x.amount = c.params.find(p => p.key === 'amount').max; }
            if (ch.id === 'duel') x.ref = R.next() < .5 ? 'd0' : 'd1';
          }
          break;
        }
      }
      if (c.src === 'potion') v -= pol.hoard * 2 + (lateGame ? 0 : .5);
      if (v > 0) scored.push({ c, x, v });
    }
    scored.sort((a, b) => b.v - a.v);
    let pots = 0;
    for (const s of scored) {
      if (pol.random) { if (R.next() > .3) continue; }
      else if (s.v < 1.2 + (1 - pol.spend) * .8) continue;
      if (s.c.src === 'spell') { if (spellBudget <= 0) continue; if (!pol.random && R.next() > .55 + pol.spend * .4) continue; spellBudget--; }
      if (s.c.src === 'potion') { if (pots >= 1) continue; pots++; }
      out.casts.push(s.x);
    }
    try { validateTweak(S, g, ch, pid, out); } catch (e) { out.casts = []; try { validateTweak(S, g, ch, pid, out); } catch (e2) { return { kind: 'tweak', payload: { rerolls: [], casts: [] } }; } }
    return { kind: 'tweak', payload: out };
  }

  /* the Second Look and Undertow */
  function botPeek(S, g, pid, pol, R, st) {
    if (S.phase === 'finale' || pol.random) return { kind: 'lock', payload: {} };
    const ch = g.ch, info = st.info[pid] || {}, mine = ch.rd.ch[pid];
    if (ch.id === 'duel') {
      const seen = info[mine.target];
      if (seen && seen.choice) {
        const tv = duelVals(ch, mine.target), guard = tv[1 - seen.choice.strike], v = duelVals(ch, pid);
        if (v[mine.strike] <= guard && v[1 - mine.strike] > guard) return { kind: 'lock', payload: { choice: { target: mine.target, strike: 1 - mine.strike } } };
      }
    }
    if (ch.id === 'wager') {
      let known = 0, cnt = 0; for (const x in info) if (info[x].dice) { cnt++; known += info[x].dice.filter(f => f >= 5).length; }
      let shown = 0; for (const p of rivals(g, pid)) if (!info[p] && ch.data.shown[p] != null && ch.rd.rolls[p].dice[ch.data.shown[p]] >= 5) shown++;
      const guess = clampN(CH.wager.stars(ch.rd.rolls[pid]) + known + shown + roundHalfUp((g.N - 1 - cnt) * 2 / 3), 0, 3 * g.N);
      if (guess !== mine.guess) return { kind: 'lock', payload: { choice: { guess } } };
    }
    if (ch.id === 'mirrors') {
      const taken = {}; for (const x in info) if (info[x].choice) taken[info[x].choice.mirror] = (taken[info[x].choice.mirror] || 0) + 1;
      if (taken[mine.mirror]) { for (let m = ch.data.M; m >= 1; m--) if (!taken[m]) return { kind: 'lock', payload: { choice: { mirror: m } } }; }
    }
    return { kind: 'lock', payload: {} };
  }
  function botReact(S, g, pid, pol, R) {
    if (S.phase === 'finale') return { kind: 'lock', payload: {} };
    const ch = g.ch, rd = ch.rd;
    if (!rd.under[pid] || pol.random) return { kind: 'lock', payload: {} };
    if (ch.id === 'duel') {
      const strike = duelVals(ch, pid)[rd.ch[pid].strike];
      let best = rd.ch[pid].target, bv = -1;
      for (const t of rivals(g, pid)) { const guard = duelVals(ch, t)[1 - rd.ch[t].strike]; const v = strike > guard ? 10 - guard : 0; if (v > bv) { bv = v; best = t; } }
      return { kind: 'lock', payload: { choice: { target: best } } };
    }
    if (ch.id === 'mirrors') {
      const cnt = {}; for (const p of rivals(g, pid)) cnt[rd.ch[p].mirror] = (cnt[rd.ch[p].mirror] || 0) + 1;
      for (let m = ch.data.M; m >= 1; m--) if (!cnt[m]) return { kind: 'lock', payload: { choice: { mirror: m } } };
    }
    if (ch.id === 'rune') {
      const cnt = {}; for (const p of rivals(g, pid)) cnt[rd.ch[p].rune] = (cnt[rd.ch[p].rune] || 0) + 1;
      let best = rd.ch[pid].rune, bv = -1; rd.offer.forEach((f, i) => { if (!cnt[i] && f > bv) { bv = f; best = i; } });
      return { kind: 'lock', payload: { choice: { rune: best } } };
    }
    return { kind: 'lock', payload: {} };
  }

  /* corridor: doors, loot, Workshop */
  function doorValue(g, pid, door, pol, lone) {
    const k = kOf(g), P = g.P[pid], cor = g.cor;
    const space = bookCap(g) - P.book.length, plain = P.book.some(s => !s.gold);
    switch (door) {
      case 'library': { if (lone) { const vs = cor.shelf.map(id => spellValue(g, pid, id, false, pol)).sort((a, b) => b - a); return (vs[0] || 3) / 1.6 + (space >= 2 ? (vs[1] || 3) / 1.6 : 0) - (space <= 0 ? 2 : 0); } return space > 0 ? 2 : .6; }
      case 'greenhouse': { const n = lone ? cor.green.length || 4 : 1; return n * (.6 + (P.amb === 'alchemist' || P.amb === 'collector' ? .4 * pol.amb : 0) + pol.engine * .15); }
      case 'study': return lone ? (plain ? 2.2 + pol.hoard + (P.amb === 'spellwright' ? 1.5 * pol.amb : 0) : 0) + .6 : .6;
      case 'well': return lone ? k.WELL_LONE * (P.sparks >= k.SPARK_CAP - 1 ? .2 : .6) + k.WELL_LONE_GLOW : .6;
      case 'trophy': return lone ? k.TROPHY_LONE : k.TROPHY_SHARED;
      case 'menagerie': return (lone ? k.MENAG_LONE_BOND * .55 : .55) * (1 + pol.engine + (P.amb === 'beastfriend' ? pol.amb * 1.5 : 0));
      case 'apothecary': return lone ? (POTION_V[cor.apo] || 3.5) / 1.3 + .5 : (POTION_V[cor.apo] || 3.5) / (1.3 * 2) + .3;
      case 'bellrope': return (lone ? k.BELL_LONE_GLOW + .3 * k.BELL_LONE_DUSK : k.BELL_SHARED_GLOW + .1) + (P.amb === 'dawnbringer' && lone ? 2 * pol.amb : 0);
      case 'crown': { let b = 0; for (const d of cor.doors) if (d !== 'crown') b = Math.max(b, doorValue(g, pid, d, pol, true)); return b - 1.4 - .3; }
    }
    return 0;
  }
  const PASS_V = { stacks: 3, cellar: 2.6, classroom: 3, balcony: 2.8, lab: 3, nook: 2, crawl: 3, loft: 2.4 };
  /* a quantal-response model of where rivals go, from public information only: door values if alone / shared, and Passages */
  function doorOdds(g, pid) {
    const cor = g.cor, k = kOf(g), ds = cor.doors, L = {}, H = {};
    const lone = { library: 3.6, greenhouse: 2.6, study: 2.8, well: k.WELL_LONE * .6 + k.WELL_LONE_GLOW, trophy: k.TROPHY_LONE, menagerie: k.MENAG_LONE_BOND * .7, apothecary: 3.2, bellrope: k.BELL_LONE_GLOW + .5 }, shared = { library: 1.7, greenhouse: .8, study: .6, well: .6, trophy: 1, menagerie: .7, apothecary: 1.5, bellrope: 1.1 };
    for (const d of ds) { L[d] = lone[d] || 2; H[d] = shared[d] || .7; if (d === cor.dark) { H[d] = L[d] - .4; L[d] = 2 * L[d] - .4; } if (d === 'crown') { L[d] = H[d] = Math.max(...ds.filter(x => x !== 'crown').map(x => lone[x] || 2)) - 1.6; } }
    let q = {}; for (const d of ds) q[d] = 1 / (ds.length + 1); let ps = 1 / (ds.length + 1);
    const others = rivals(g, pid), n = others.length, can = others.filter(p => g.P[p].passes > 0).length / Math.max(1, n);
    for (let it = 0; it < 12; it++) { const w = {}, wp = can * Math.exp(2.6); let t = wp; for (const d of ds) { const a = Math.pow(1 - q[d], n); w[d] = Math.exp(a * L[d] + (1 - a) * H[d]); t += w[d]; } for (const d of ds) q[d] = .5 * q[d] + .5 * w[d] / t; ps = .5 * ps + .5 * wp / t; }
    const o = {}; for (const d of ds) o[d] = Math.pow(1 - q[d], n); return o;
  }
  function botDoors(S, g, pid, pol, R) {
    const cor = g.cor, P = g.P[pid], N = g.N, D = cor.doors.length, odds = pol.expert ? doorOdds(g, pid) : null;
    const pass = cor.passages[pid];
    const fin = (door, extra) => { const p = Object.assign({ door }, extra || {}); if (P.house === 'stormcrest' && P.crest > 0 && (cor.last || R.next() < .25)) { const o = cor.doors.filter(d => d !== 'crown' && d !== door); if (o.length) p.tailwind = o.sort((a, b) => doorValue(g, pid, b, pol, false) - doorValue(g, pid, a, pol, false))[0]; } return { kind: 'lock', payload: p }; };
    if (pol.random) {
      const opts = cor.doors.slice(); if (P.passes > 0) opts.push('passage');
      const d = R.pick(opts);
      if (d === 'passage') return fin('passage', { pass: R.int(pass.length) });
      if (d === 'crown') return fin('crown', { crown: R.pick(cor.doors.filter(z => z !== 'crown')) });
      return fin(d);
    }
    const A = ambK(g), shadow = P.amb === 'shadow' && P.st.shared <= A.shadowMiss;
    let best = null, bv = -1e9;
    for (const d of cor.doors) {
      const pAlone = odds ? odds[d] : d === 'library' ? .3 : Math.pow(1 - 1 / D, N - 1);
      let lone = doorValue(g, pid, d, pol, true), shared = doorValue(g, pid, d, pol, false);
      if (d === cor.dark) { lone = lone * 2 - .4; shared = doorValue(g, pid, d, pol, true) - .4; }
      if (d === 'crown') shared = lone;
      let v = pAlone * lone + (1 - pAlone) * (shadow ? shared - 3 * pol.amb : shared);
      v += R.next() * pol.noise * 6;
      if (v > bv) { bv = v; best = { door: d }; }
    }
    if (P.passes > 0) {
      const corsLeft = g.nch - g.ci;
      pass.forEach((x, i) => {
        let v = PASS_V[x] || 1;
        if (x === 'classroom' && !P.book.some(s => !s.gold)) v = 1;
        if (x === 'loft' && P.amb === 'dawnbringer') v += 2 * pol.amb;
        if (x === 'nook' && (P.amb === 'beastfriend' || pol.engine > .7)) v += 1.5;
        if (x === 'cellar' && (P.amb === 'alchemist' || P.amb === 'collector')) v += 1.5 * pol.amb;
        v -= P.passes >= corsLeft ? 0 : .8;
        if (shadow) v += 1.5 * pol.amb;
        if (keeperAt(g, pid, 1) && g.creature === 'mosshorn') v += .5;
        v += R.next() * pol.noise * 6;
        if (v > bv) { bv = v; best = { door: 'passage', pass: i }; }
      });
    }
    if (best.door === 'crown') best.crown = cor.doors.filter(d => d !== 'crown').sort((a, b) => doorValue(g, pid, b, pol, true) - doorValue(g, pid, a, pol, true))[0];
    const extra = Object.assign({}, best); delete extra.door;
    return fin(best.door, extra);
  }
  function botLoot(S, g, pid, pol, R) {
    const P = g.P[pid], tasks = g.loot[pid] || [], picks = [], drop = [];
    const book = P.book.map(s => ({ uid: s.uid, v: spellValue(g, pid, s.id, s.gold, pol) - 1 }));
    const cap = bookCap(g), gildPicked = [];
    let gain = 0;
    tasks.forEach(t => {
      if (t.t === 'take') {
        const ranked = t.from.map((id, i) => ({ i, v: spellValue(g, pid, id, t.gold, pol) + (pol.random ? R.next() * 5 : 0) })).sort((a, b) => b.v - a.v);
        const take = [];
        for (const r of ranked) {
          if (take.length >= t.n) break;
          if (book.length - drop.length + gain + take.length < cap) { take.push(r.i); continue; }
          const worst = book.filter(b => !drop.includes(b.uid) && !gildPicked.includes(b.uid)).sort((a, b) => a.v - b.v)[0];
          if (worst && r.v > worst.v + 1) { drop.push(worst.uid); take.push(r.i); }
        }
        gain += take.length; picks.push(take);
      } else if (t.t === 'rank') {
        picks.push(t.items.map((x, i) => ({ i, v: (t.door === 'library' ? spellValue(g, pid, x, false, pol) : ingValue(g, pid, x)) + (pol.random ? R.next() * 3 : 0) })).sort((a, b) => b.v - a.v).map(r => r.i));
      } else if (t.t === 'ings') { const l = []; for (let i = 0; i < t.n; i++) l.push(P.amb === 'collector' ? (ING.find(x => !P.ings.includes(x) && !l.includes(x)) || neededIng(g, pid, R)) : neededIng(g, pid, R)); picks.push(l); }
      else if (t.t === 'gild') { const l = P.book.filter(x => !x.gold && !drop.includes(x.uid) && !gildPicked.includes(x.uid)).sort((a, b) => spellValue(g, pid, b.id, true, pol) - spellValue(g, pid, a.id, true, pol)).slice(0, t.n).map(x => x.uid); gildPicked.push(...l); picks.push(l); }
      else picks.push(null);
    });
    return { picks, drop };
  }
  function botWorkshop(S, g, pid, pol, R) {
    const cor = g.cor, P = g.P[pid], k = kOf(g), ops = [];
    const ings = P.ings.slice(), pots = P.pots.map(x => ({ uid: x.uid, id: x.id }));
    const plain = P.book.filter(s => !s.gold).sort((a, b) => spellValue(g, pid, b.id, true, pol) - spellValue(g, pid, a.id, true, pol));
    const gildSet = () => {
      const cheap = gildCheap(g, pid), need = cheap ? k.GILD_COST_CHEAP : k.GILD_COST;
      const sorted = ings.slice().sort((a, b) => ingValue(g, pid, a) - ingValue(g, pid, b));
      const out = [];
      for (const x of sorted) { if (out.length >= need) break; if (!cheap && out.includes(x)) continue; out.push(x); }
      return out.length === need ? out : null;
    };
    if (pol.name === 'default') {   // the Ghost (RULES §5): brew the first recipe it can, otherwise Gild, otherwise nothing
      for (const id in CONTENT.potions) if (pots.length < potionCap(g) && canBrew(ings, CONTENT.potions[id].recipe)) { ops.push({ op: 'brew', recipe: id }); return { kind: 'ws', payload: { ops, ready: true } }; }
      const gs = gildSet(); if (gs && plain.length) ops.push({ op: 'gild', spell: plain[0].uid, ings: gs });
      return { kind: 'ws', payload: { ops, ready: true } };
    }
    if (pol.random) {
      for (const id in CONTENT.potions) if (pots.length < potionCap(g) && canBrew(ings, CONTENT.potions[id].recipe) && R.chance(.5)) { for (const x of CONTENT.potions[id].recipe) removeOne(ings, x); ops.push({ op: 'brew', recipe: id }); pots.push({ id }); }
      const gs = gildSet(); if (gs && plain.length && R.chance(.4)) { for (const x of gs) removeOne(ings, x); ops.unshift({ op: 'gild', spell: R.pick(plain).uid, ings: gs }); }
      if (ings.length && R.chance(.4)) { const x = R.pick(ings); removeOne(ings, x); ops.push({ op: 'feed', ings: [x] }); }
      while (ings.length > satchelCap(g)) ops.push({ op: 'discard', items: ['ing:' + ings.pop()] });
      return { kind: 'ws', payload: { ops, ready: true } };
    }
    const kept = [];   // a Collector still building the set spends only duplicates (unless it can no longer finish)
    if (P.amb === 'collector' && !P.st.collector && !(cor.last && new Set(ings).size < ambK(g).collector) && R.next() < .3 + pol.amb) for (const x of new Set(ings)) { kept.push(x); removeOne(ings, x); }
    let gilded = 0;   // gild first: casting Hearthbond can change the Keeper, and with it the Mosshorn's cheaper gild
    const gildWant = plain.length && (pol.hoard >= .4 || pol.engine >= .6 || P.amb === 'spellwright' || P.book.filter(s => s.gold).length < 1);
    if (gildWant) { const gs = gildSet(); if (gs && R.next() < .55 + .4 * Math.max(pol.hoard, pol.engine)) { for (const x of gs) removeOne(ings, x); ops.push({ op: 'gild', spell: plain[0].uid, ings: gs }); gilded++; } }
    if (!gilded && plain.length > (gildWant ? 1 : 0) && pol.hoard + pol.engine > .6) { const gs = gildSet(); if (gs) { for (const x of gs) removeOne(ings, x); ops.push({ op: 'gild', spell: plain[gildWant ? 1 : 0].uid, ings: gs }); gilded++; } }
    for (const s of P.book) {
      if (CONTENT.spells[s.id].timing !== 'C' || cor.casted[s.uid]) continue;
      const e = spellFx(s.id, s.gold || ops.some(o => o.op === 'gild' && o.spell === s.uid)), op = { op: 'cast', spell: s.uid };
      if (e.fx === 'ings' && e.n) { op.ings = []; for (let i = 0; i < e.n; i++) op.ings.push(neededIng(g, pid, R)); ings.push(...op.ings); }
      if (e.fx === 'bond' && !(pol.engine >= .4 || P.amb === 'beastfriend' || keeperRace(g, pid))) continue;
      ops.push(op);
    }
    for (let guard = 0; guard < 4 && pots.length < potionCap(g); guard++) {
      let best = null, bv = 0;
      for (const id in CONTENT.potions) { if (!canBrew(ings, CONTENT.potions[id].recipe)) continue; const v = potionValue(g, pid, id, pol); if (v > bv) { bv = v; best = id; } }
      if (!best) break;
      for (const x of CONTENT.potions[best].recipe) removeOne(ings, x);
      ops.push({ op: 'brew', recipe: best }); pots.push({ id: best });
    }
    if (pots.length < potionCap(g) && P.house === 'fernhollow' && P.crest > 0 && ings.length >= 2 && (cor.last || R.next() < .3)) {
      const best = Object.keys(CONTENT.potions).sort((a, b) => potionValue(g, pid, b, pol) - potionValue(g, pid, a, pol))[0];
      const use = ings.slice().sort((a, b) => ingValue(g, pid, a) - ingValue(g, pid, b)).slice(0, 2);
      for (const x of use) removeOne(ings, x);
      ops.push({ op: 'brew', recipe: best, ings: use, rootcraft: true }); pots.push({ id: best });
    }
    const fav = CONTENT.creatures[g.creature].fav;
    const feedMode = pol.engine >= .6 || P.amb === 'beastfriend' || keeperRace(g, pid);
    const needed = new Set(); for (const id in CONTENT.potions) { const t = ings.slice(); const miss = CONTENT.potions[id].recipe.filter(x => !removeOne(t, x)); if (miss.length <= 1) for (const x of CONTENT.potions[id].recipe) needed.add(x); }
    const feed = [];
    for (const x of ings.slice()) { if ((x === fav && (feedMode || R.next() < .4)) || (feedMode && !needed.has(x) && R.next() < .6)) { if (P.amb === 'collector' && countOf(ings, x) === 1 && !cor.last) continue; feed.push(x); removeOne(ings, x); } }
    while (ings.length && ings.length + kept.length > satchelCap(g)) { const x = ings.slice().sort((a, b) => ingValue(g, pid, a) - ingValue(g, pid, b))[0]; removeOne(ings, x); feed.push(x); }
    if (feed.length) ops.push({ op: 'feed', ings: feed });
    return { kind: 'ws', payload: { ops, ready: true } };
  }
  function keeperRace(g, pid) { const mx = Math.max(...g.order.map(p => g.P[p].bond)); return g.P[pid].bond > 0 && mx - g.P[pid].bond <= 3; }

  /* the Long Bell: 'expert' mixes the critic's plans 3-3-0 / 1-1-4 / 2-2-2 / 0-2-4 */
  const FIN_PLANS = [[.35, [.5, .5, 0]], [.3, [1 / 6, 1 / 6, 4 / 6]], [.23, [1 / 3, 1 / 3, 1 / 3]], [.12, [0, 1 / 3, 2 / 3]]];
  function botCommit(S, g, pid, pol, R) {
    const fin = g.fin, D = fin.res[pid], T = fin.tolls - fin.toll + 1;
    let n;
    const others = sum(rivals(g, pid).map(p => fin.res[p])), exp = (others + D) / T * 6.2;
    switch (pol.finale) {
      case 'nash': { const x = finSolve(S, g)[pid]; n = x.opts[xDraw(x.w, R)]; break; }
      case 'random': n = R.int(D + 1); break;
      case 'allin': n = D; break;
      case 'spread': n = Math.ceil(D / T); break;
      case 'burst': n = fin.toll === 1 ? Math.round(D * .6) : D; break;
      case 'late': n = T === 1 || exp * 1.3 >= fin.heart ? D : Math.min(D, R.int(2)); break;
      case 'expert': {
        if (T === 1) { n = D; break; }
        let x = R.next(), plan = FIN_PLANS[0][1]; for (const [w, pl] of FIN_PLANS) { if (x < w) { plan = pl; break; } x -= w; }
        const i = Math.min(fin.tolls - T, plan.length - 1), restFrac = plan.slice(i).reduce((a, b) => a + b, 0) || 1;
        n = Math.round(D * plan[i] / restFrac);
        if (exp * 1.05 >= fin.heart) n = Math.max(n, Math.ceil(D * .75));
        break;
      }
      default: n = T === 1 || exp * 1.1 >= fin.heart ? D : Math.ceil(D / T) + (R.next() < .35 ? 1 : 0);
    }
    n = clampN(n, 0, D);
    const casts = [];
    let opts = [];
    try { opts = castable(S, g, pid, 'FP'); } catch (e) { opts = []; }
    for (const c of opts) {
      if (pol.random && R.next() < .6) continue;
      const x = { src: c.src }; if (c.uid) x.uid = c.uid;
      let use = false;
      if (c.fx === 'glow') use = true;
      if (c.fx === 'hush') { use = pol.hex > .4 || (fin.toll === 1 && R.next() < .3); x.target = leaderOf(g, pid); }
      if (c.fx === 'watch') { use = !!pol.expert && R.next() < .5; x.targets = [leaderOf(g, pid)]; }
      if (use) casts.push(x);
    }
    let payload = { dice: n, casts };
    try { STEP.commit.validate(S, pid, payload); } catch (e) { payload = { dice: clampN(n, 0, D), casts: [] }; }
    return { kind: 'lock', payload };
  }
  function botFinTweak(S, g, pid, pol, R) {
    const fin = g.fin, rd = fin.rd, r = rd.rolls[pid], P = g.P[pid], out = { rerolls: [], casts: [] };
    const ef = r ? eclipseFaces(g, pid) : [1];
    let sparks = P.sparks;
    const dice = r ? r.dice.map((f, i) => ({ ref: 'd' + i, f })) : [];
    const ecl = dice.filter(x => ef.includes(x.f)), low = dice.filter(x => !ef.includes(x.f) && x.f <= 3);
    for (const x of ecl) if (sparks > 0) { out.rerolls.push(x.ref); sparks--; }
    const keep = pol.finale === 'spread' && fin.toll < fin.tolls ? 1 : 0;
    for (const x of low) if (sparks > keep && (pol.spend > .3 || fin.toll === fin.tolls)) { out.rerolls.push(x.ref); sparks--; }
    const left = ecl.filter(x => !out.rerolls.includes(x.ref));
    if (r && left.length >= 2 && keeperAt(g, pid, 3) && g.creature === 'puddlewisp' && !fin.puddle[pid]) out.casts.push({ src: 'creature', power: 'crerollall' });
    let opts = [];
    try { opts = castable(S, g, pid, 'FQ'); } catch (e) { opts = []; }
    const big = (rd.commit[pid] >= 2 && rd.commit[pid] >= fin.start[pid] / 3) || fin.toll === fin.tolls;
    const lead = leaderOf(g, pid);
    for (const c of opts) {
      if (pol.random && R.next() < .5) continue;
      const x = { src: c.src }; if (c.uid) x.uid = c.uid;
      let use = false;
      switch (c.fx) {
        case 'reroll': { const l = left.concat(low.filter(y => !out.rerolls.includes(y.ref))).slice(0, c.params[0].max).map(y => y.ref); if (l.length) { x.refs = l; use = true; } break; }
        case 'set': { const tgt = left[0] || dice.slice().sort((a, b) => a.f - b.f)[0]; if (tgt && tgt.f < 10) { x.sets = [{ ref: tgt.ref, face: 12 }]; use = true; } break; }
        case 'steadfast': use = left.length > 0; break;
        case 'bonus': case 'starfall': use = big; break;
        case 'hex': use = (pol.hex > .3 || fin.toll === fin.tolls) && !!lead; x.target = lead; break;
        case 'hexAll': use = pol.hex > .3 || fin.toll === fin.tolls; break;
      }
      if (use) out.casts.push(x);
    }
    try { validateFinTweak(S, g, pid, out); } catch (e) { out.casts = out.casts.filter(c => c.src === 'creature'); try { validateFinTweak(S, g, pid, out); } catch (e2) { out.casts = []; } }
    return { kind: 'tweak', payload: out };
  }

  /* entry point */
  function botAct(S, g, pid, pol, R, st) {
    const P = g.P[pid], k = kOf(g);
    switch (st.type) {
      case 'rite': {
        const pref = { emberwick: .8 + pol.risk, fernhollow: .8 + pol.engine * .6 + (P.amb === 'alchemist' ? .8 : 0), tidewell: pol.expert ? 1.4 : .9, stormcrest: .9 + pol.engine * .4 };
        const o = P.houseOffer; return { kind: 'lock', payload: { house: pol.random ? R.pick(o) : o[softPick(R, o.map(h => pref[h] || 1), .6)] } };
      }
      case 'draft': {
        const spells = P.draftOffer.map(s => ({ uid: s.uid, v: spellValue(g, pid, s.id, false, pol) + R.next() * (pol.random ? 10 : 1.5) })).sort((a, b) => b.v - a.v).slice(0, k.START_KEEP).map(x => x.uid);
        const ambs = P.ambOffer.map(a => ({ a, v: (AMB_P[a] || .3) * (1 + pol.amb) + R.next() * (pol.random ? 2 : .25) })).sort((x, y) => y.v - x.v);
        return { kind: 'lock', payload: { spells, ambition: ambs[0].a } };
      }
      case 'term': case 'brief': case 'talk': return { kind: 'ready', payload: {} };
      case 'show': {
        const d = g.ch.rd.rolls[pid].dice; let i = 0;
        if (pol.random) i = R.int(d.length);
        else { const stars = d.filter(f => f >= 5).length; const lo = d.indexOf(Math.min(...d)), hi = d.indexOf(Math.max(...d)); i = (stars === 1 && R.next() < .4 + (pol.expert ? .3 : 0)) || R.next() < .25 ? hi : lo; }
        return { kind: 'lock', payload: { die: i } };
      }
      case 'choose': {
        const ch = g.ch, C = CH[ch.id];
        const choice = ((pol.expert && XP[ch.id]) || CHB[ch.id])(S, g, ch, pid, pol, R);
        const prep = botPrepared(S, g, ch, pid, pol, R, choice);
        const payload = { choice, casts: prep.casts };
        if (P.house === 'tidewell' && P.crest > 0 && C.undertow && !(C.undertow === 'target' && g.N === 2) && !pol.random && R.next() < .25) payload.undertow = true;
        try { STEP.choose.validate(S, pid, payload); } catch (e) { payload.casts = []; delete payload.undertow; try { STEP.choose.validate(S, pid, payload); } catch (e2) { payload.choice = C.dflt(g, ch, pid, R); } }
        return { kind: 'lock', payload };
      }
      case 'peek': return botPeek(S, g, pid, pol, R, st);
      case 'react': return botReact(S, g, pid, pol, R);
      case 'tweak': return S.phase === 'finale' ? botFinTweak(S, g, pid, pol, R) : botTweak(S, g, pid, pol, R);
      case 'shush': { const o = st.options, l = brightestOf(g).filter(x => o.includes(x)); return { kind: 'lock', payload: { target: l[0] || o.slice().sort((a, b) => g.P[b].glow - g.P[a].glow)[0] } }; }
      case 'hunger': { const w = P.pots.slice().sort((a, b) => potionValue(g, pid, a.id, pol) - potionValue(g, pid, b.id, pol))[0]; return { kind: 'lock', payload: { potion: w.uid } }; }
      case 'loot': return { kind: 'lock', payload: botLoot(S, g, pid, pol, R) };
      case 'doors': return botDoors(S, g, pid, pol, R);
      case 'workshop': return botWorkshop(S, g, pid, pol, R);
      case 'commit': return botCommit(S, g, pid, pol, R);
    }
    return null;
  }
  function safeAction(S, pid, R) {
    const st = S.step; if (!st) return null;
    const H = STEP[st.type];
    if (H.multi) return { kind: 'ready', payload: { step: st.id } };
    if (st.type === 'tweak') return { kind: 'tweak', payload: { step: st.id, rerolls: [], casts: [] } };
    let p = {}; try { p = clone(H.dflt(S, pid, R)) || {}; } catch (e) { p = {}; }
    delete p.auto;
    return { kind: 'lock', payload: Object.assign(p, { step: st.id }) };
  }
  const POLX = {};
  /* test variants for the simulator: a fixed Duel split, a fixed Warding commitment, placement spells cast without waiting */
  const VARIANT = { duelhigh: { split: 'high' }, duellow: { split: 'low' }, duelany: { split: 'any' }, ward0: { ward: 0 }, ward2: { ward: 2 }, ward3: { ward: 3 }, early: { early: true } };
  function policyOf(name) {
    name = String(name || 'default');
    if (POL[name]) return POL[name];
    if (POLX[name]) return POLX[name];
    const [base, fin] = name.split('/');
    const p = Object.assign({}, POL[base] || POL.default);
    if (fin && VARIANT[fin]) Object.assign(p, VARIANT[fin]); else if (fin) p.finale = fin;
    p.name = base === 'default' ? 'default' : name;
    return (POLX[name] = p);
  }
  function bot(S, pid, policy) {
    if (!S || !S.g || !S.step || S.phase === 'over' || S.phase === 'lobby') return null;
    const st = S.step, g = S.g;
    if (!g.P[pid] || !st.who.includes(pid) || st.done[pid]) return null;
    const pol = policyOf(policy);
    const R = makeRng(hashStr(pid), S.seq | 0, st.id, hashStr(String(policy || 'default')) ^ (S.log.length * 2654435761));
    let a = null;
    try { a = botAct(S, g, pid, pol, R, st); } catch (e) { a = null; }
    if (!a) a = safeAction(S, pid, R);
    if (a) { a.payload = Object.assign({}, a.payload || {}); a.payload.step = st.id; }
    return a;
  }

  /* ------------------------------------------------------------------ export */
  const API = {
    CONTENT, K, lobby, apply, view, legal, deadline, timeout, bot, log,
    POLICIES: Object.keys(POL),
    _: { LOT_V, POTION_V, SPELL_V, policyOf, applyMut, cloneState, makeRng, rngFor, hashStr, kOf, priority, brightestOf, placeAll, runePattern, ambitionProgress, ambitionMet, ambText, ambK, CH, STEP, POL, STALE, RuleError, choicesFor, castable, eventText, validateTweak, ownRefs, duelSolve, wardSolve, finSolve, mirrorMix }
  };
  if (typeof Engine !== 'undefined' && Engine && typeof Engine === 'object') Object.assign(Engine, API);
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})();
