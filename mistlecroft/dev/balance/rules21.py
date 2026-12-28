import re,sys
F='/home/user/claude-favourites/mistlecroft/RULES.md'
s=open('/tmp/claude-0/s/935337507796/scratchpad/balance/RULES_before_v21.md',encoding='utf-8').read()
def r(a,b,n=1):
    global s
    c=s.count(a)
    if c!=n: print('COUNT',c,'want',n,'::',a[:110]); sys.exit(1)
    s=s.replace(a,b)
r("**Version 2.0.** Revised after CRITIQUE.md, under the lead's binding decisions.","**Version 2.1.** Version 2.0 (revised after CRITIQUE.md, under the lead's binding decisions) with numbers tuned by simulation.")
r("## Changelog v1.0 → v2.0 (the delta for the engine builder)","""## Changelog v2.0 → v2.1 (numbers only; no rule changed)
Evidence for every line is in BALANCE.md. Where the older v2.0 list below names a different number, this list wins.
- **Finale**: `HEART_PER_DIE` 5 → 6 (Rust Warden 4.5 → 5.5, Long Night 5.5 → 6.5), because the Heart fell in the first toll in a quarter of games.
- **Dusk**: `DUSK_PER_CHALLENGE` 1 → 2, because most villains reached the finale with almost no Dusk.
- **The Warding**: Craven −3 → −1, which turns "everyone gives the same" into a real decision. `WARD_BASE` is now set per player count: +4 / +3 / +2 / +0 / −2 for N = 2 / 3 / 4 / 5 / 6 (was +2 for all).
- **Sulking Beast**: a Sniff finds 1 clue on 1–4 (was 1–3), 2 clues on 5, and 2 clues plus a Spark on 6.
- **Creatures**: Keeper's Pride 2/4/6 → 1/2/3. The Mighty Lanterntoad no longer gives +1 Resolve.
- **Ambitions**: Alchemist 3 → 2 potions, Beastfriend 6 → 7 Bond, Steady Hand 3 → 4 challenges, Gambler 2 → 1 Spark, Lightbringer 2 → 1 toll, Night Owl 30 → 33 damage, Dawnbringer 3 → 2 Dusk. Terms that are not 5 challenges long have their own numbers (§12).
- **Timers**: most choice timers are longer (§4–§6, §10.2), so that nobody has to read a card in 12 seconds. The whole timer budget goes from 21 to 28 minutes. The step still ends as soon as everyone has locked.
- **Term length**: Long is 7 challenges (was 6). The length estimates in §1 and §14 are corrected.

## Changelog v1.0 → v2.0 (the delta for the engine builder)""")
# timeline
i=s.index("| 1:00–3:30 | Lantern Rite"); j=s.index("\n\n---",i)
s=s[:i]+"""| 1:00–4:00 | Lantern Rite (house), spell draft (keep 2 of 3), Ambition (keep 1 of 2), term reveal, and a 30-second practice roll that teaches Sparks. |
| 4:00–7:15 | Challenge 1 (about 2:00), then Corridor 1 (about 1:15). |
| 7:15–10:30 | Challenge 2 and Corridor 2. |
| 10:30–13:45 | Challenge 3 and Corridor 3. Halfway: the Chronicle snapshots the standings. |
| 13:45–17:00 | Challenge 4 and Corridor 4. |
| 17:00–20:15 | Challenge 5 and the **Last Corridor**. |
| 20:15–24:00 | The Long Bell: 3 tolls of about 1:00 each, then the Last Light. |
| 24:00–25:30 | The Reckoning: finale awards, Keeper's Pride, Ambitions revealed one by one, the winner. |
| 25:30–28:00 | The Chronicle, then "Play again" with the same room. |

This is a table that uses about 60% of each timer. If every timer ran out, the timed part would last 28 minutes instead of 19. With the lobby and the Chronicle, a standard 4-player evening runs **25–35 minutes**; a Long term of 7 challenges runs **32–45 minutes**. The number of players changes this by less than a minute, because everything is simultaneous."""+s[j:]
# §4
r("| **1. Briefing** | 12 s (ends when all tap Ready)","| **1. Briefing** | 25 s (ends when all tap Ready)")
r("`T_TWEAK` 7 s (ends when all tap Done)","`T_TWEAK` 12 s (ends when all tap Done)")
r("with a target length of 75 s.","with a target length of 75 s."); r("### Step A: Doors (20 s to choose, 4 s reveal)","### Step A: Doors (30 s to choose, 4 s reveal)")
r("### Step B: Workshop (`T_WORKSHOP` 30 s, ends when all tap Ready)","### Step B: Workshop (`T_WORKSHOP` 45 s, ends when all tap Ready)")
# §6 timers
r("3. **Choose** (20 s): a target rival, and which die","3. **Choose** (30 s): a target rival, and which die")
r("5. **Choose** (20 s): guess G","5. **Choose** (25 s): guess G")
r("- **Choose** (40 s): whole-Moonbeam bids","- **Choose** (50 s): whole-Moonbeam bids")
r("3 rounds: choose (20 s), reveal, roll, tweak.","3 rounds: choose (25 s), reveal, roll, tweak.")
r("1. **Choose** (25 s): GUESS (name an ingredient) or SNIFF.","1. **Choose** (30 s): GUESS (name an ingredient) or SNIFF.")
r("1. **Choose** (20 s): a secret **Target** T","1. **Choose** (25 s): a secret **Target** T")
r("3. **Nudge rounds** (×2, 20 s each)","3. **Nudge rounds** (×2, 25 s each)")
r("1. **Choose** (15 s): STIR","1. **Choose** (20 s): STIR")
r("1. **Choose** (20 s): commit 0–4 Light","1. **Choose** (25 s): commit 0–4 Light")
r("2. **Choose** (15 s): claim one rune.","2. **Choose** (20 s): claim one rune.")
# beast
r("On 1–3 they learn 1 new non-Craving; on 4–5, 2; on 6, 2 plus 1 Spark.","On 1–4 they learn 1 new non-Craving; on 5, 2; on 6, 2 plus 1 Spark.")
r("**Maths.** Expected score is 2.92 without a Test and 4.90 with one (critic DP), so early guessing is a live gamble and the Test is worth an ingredient without being a lock (band H7).","**Maths.** Only the order of the scores matters for the awards, so the question is when to jump ahead of the others. In equilibrium (4 players, Tests available) about 80% of guesses come in round 2 with two or three ingredients left, about 20% wait for round 3, and 60% are right (band H7). Before v2.1 the clues came so fast that waiting was nearly safe.")
# warding
r("3. **Roll**: villain **Strength** = (N − 1) shared Wand dice + `WARD_BASE` 2. No Surges; no rerolls.","3. **Roll**: villain **Strength** = (N − 1) shared Wand dice + `WARD_BASE` (+4 / +3 / +2 / +0 / −2 for N = 2 / 3 / 4 / 5 / 6). No Surges; no rerolls.")
r("the player(s) with the lowest commitment score **−3** (*Craven*)","the player(s) with the lowest commitment score **−1** (*Craven*)")
r("**Scaling.** Strength (N − 1) × 3.5 + 2 keeps pace with the Light committed.","**Scaling.** `WARD_BASE` falls as the table grows, because a bigger table free-rides more: each extra player adds 3.5 Strength but, in equilibrium, only about 2 Light.")
i=s.index("**Maths.** Re-running the critic's fictitious-play model (4 players, ranked awards, Craven −3"); j=s.index("\n",i)
s=s[:i]+"**Maths.** With Craven −3 the only equilibrium is that everyone gives the same: four Experts gave identical Light in about 85% of waves, which is exactly the decision-free tie this challenge was on probation for. With Craven −1, giving nothing becomes a real temptation, Experts mix over all five amounts, no two waves look alike, and the ward holds @WARDX@ of waves (@WARDM@ in mixed tables; band H6 is 45–65%). **The probation is over: the Warding stays.**"+s[j:]
r("\"CRAVEN −3\" stamps","\"CRAVEN −1\" stamps")
# creatures
r("**Keeper's Pride** at the Reckoning: Young +2, Grown +4, Mighty +6 Glow.","**Keeper's Pride** at the Reckoning: Young +1, Grown +2, Mighty +3 Glow.")
r("Each of your Surges adds +2. Finale: +1 Resolve, and your Full Moons count 14.","Each of your Surges adds +2. Finale: your Full Moons count 14.")
# finale
r("`DUSK_START` 0, then +1 after every challenge as night falls (so 5 at the finale before other changes).","`DUSK_START` 0, then +2 after every challenge as night falls (so 10 at the finale before other changes).")
r(" + the Lanterntoad's Mighty bonus + **Underdog**"," + **Underdog**")
r("- **Heart** = `HEART_PER_DIE` 5 × (the total Resolve of all players) + N × Dusk. Example at 4 players: total Resolve 22 and Dusk 5 give 110 + 20 = **130**.","- **Heart** = `HEART_PER_DIE` 6 × (the total Resolve of all players) + N × Dusk. Example at 4 players: total Resolve 22 and Dusk 5 give 132 + 20 = **152**.")
r("  2. **Choose** (25 s): commit 0 or more","  2. **Choose** (40 s): commit 0 or more")
i=s.index("**Why it works (critic model, 4 players).**"); j=s.index("\n",i)
s=s[:i]+"@WHY@"+s[j:]
r("`HEART_PER_DIE` = 4.5 (Heart rounded down). Maths: the mean face falls from 6.42 to 5.67 (×0.88), and 5 × 0.88 ≈ 4.4, rounded up to 4.5 to keep a slight lean towards toll 3.","`HEART_PER_DIE` = 5.5 (Heart rounded down). Maths: the mean face falls from 6.42 to 5.67 (×0.88), and 6 × 0.88 ≈ 5.3, rounded up to 5.5 to keep a slight lean towards toll 3.")
r("(10 s; the first tied-last player","(15 s; the first tied-last player")
r("loses one of their choice (8 s; the default is random)","loses one of their choice (12 s; the default is random)")
r("everyone gets +1 Resolve, and `HEART_PER_DIE` is 5.5.","everyone gets +1 Resolve, and `HEART_PER_DIE` is 6.5.")
# ambitions
r("| **Alchemist** | Brew 3 potions over the game. |","| **Alchemist** | Brew 2 potions over the game. |")
r("| **Beastfriend** | End with 6 or more Bond. |","| **Beastfriend** | End with 7 or more Bond. |")
r("| **Steady Hand** | Place in the top half in 3 or more challenges. |","| **Steady Hand** | Place in the top half in 4 or more challenges. |")
r("in which you spent 2 or more Sparks. |","in which you spent a Spark. |")
r("| **Lightbringer** | Deal the most damage (ties count) in 2 tolls of the finale. |","| **Lightbringer** | Deal the most damage (ties count) in a toll of the finale. |")
r("| **Night Owl** | Deal 30 or more damage in a single toll. |","| **Night Owl** | Deal 33 or more damage in a single toll. |")
r("| **Dawnbringer** | Lower Dusk by 3 or more yourself (Bell Rope lone, Bell Loft, held ward waves you committed to; Dawnflare counts at most 1). |","""| **Dawnbringer** | Lower Dusk by 2 or more yourself (Bell Rope lone, Bell Loft, held ward waves you committed to; Dawnflare counts at most 1). |

These are the numbers for a standard term of 5 challenges. In other lengths the card shows these instead (all others stay the same):

| Challenges | Alchemist | Spellwright | Beastfriend | Champion | Steady Hand | Shadow-walker | Collector | Daredevil | Bounty Hunter | Dawnbringer |
|---|---|---|---|---|---|---|---|---|---|---|
| 3 (Short) | 1 | 1 | 5 | 1 | 2 | 3 of 3 | 4 | 2 | 1 | 2 |
| 5 (Standard) | 2 | 2 | 7 | 2 | 4 | 4 of 5 | 5 | 3 | 2 | 2 |
| 7 (Long) | 3 | 3 | 9 | 3 | 5 | 4 of 7 | 5 | 4 | 3 | 3 |""")
# §13 estimates
i=s.index("Standard Awards about 20 per player (the winner usually 26–32)"); j=s.index("\n",i); s=s[:i]+"@SOURCES@"+s[j:]
# §14
r("| Warding Strength | 1d6+2 | 2d6+2 | 3d6+2 | 4d6+2 | 5d6+2 |","| Warding Strength | 1d6+4 | 2d6+3 | 3d6+2 | 4d6 | 5d6−2 |")
r("| Typical Heart (5.5 Resolve each, Dusk 5) | 65 | 98 | 130 | 163 | 195 |","| Typical Heart (5.5 Resolve each, Dusk 5) | 76 | 114 | 152 | 190 | 228 |")
r("| Expected length | 26–33 min | 31–38 | 36–46 | 39–48 | 42–52 |","| Expected length, Standard (5 challenges) | 24–34 min | 24–34 | 25–35 | 25–35 | 25–36 |\n| Expected length, Long (7 challenges) | 31–43 min | 31–44 | 32–45 | 32–45 | 32–46 |")
# §15
r("| Timers | Brief 12, `T_CHOOSE` 30, Second Look 8, Reveal 3, Roll 6, `T_TWEAK` 7, Doors 20, `T_WORKSHOP` 30, `T_TALK` 45, Show 10 (s) | Relaxed ×1.5, Brisk ×0.75 |","| Timers | Rite 30, Draft 60, Term 30, Brief 25, `T_CHOOSE` 30, Second Look 8, Reveal 3, Roll 6, `T_TWEAK` 12, Doors 30, Loot 25, `T_WORKSHOP` 45, `T_TALK` 45, Show 10, finale Choose 40 (s); each challenge's own Choose timer is in §6 | Relaxed ×1.5, Brisk ×0.75 |\n| Term length | Short 3, Standard 5, Long 7 challenges | |")
r("| Sulking Beast | 9 / 7 / 5, Sniff 1–3:1, 4–5:2, 6:2+Spark, 1 Test, +2 Bond | |","| Sulking Beast | 9 / 7 / 5, Sniff 1–4:1, 5:2, 6:2+Spark, 1 Test, +2 Bond | |")
r("| The Warding | Light 6, ≤ 4 per wave, `WARD_BASE` 2, hold +4, Craven −3, Valiant +2 | |","| The Warding | Light 6, ≤ 4 per wave, `WARD_BASE` 4/3/2/0/−2 for N = 2–6, hold +4, Craven −1, Valiant +2 | |")
r("| Creature | thresholds §9, Keeper's Pride 2/4/6 | |","| Creature | thresholds §9, Keeper's Pride 1/2/3 | |")
r("| Dusk | `DUSK_START` 0, +1 per challenge, range 0–15 | |","| Dusk | `DUSK_START` 0, +2 per challenge, range 0–15 | |")
r("`HEART_PER_DIE` 5 (Warden 4.5, Long Night 5.5)","`HEART_PER_DIE` 6 (Warden 5.5, Long Night 6.5)")
i=s.index("### Planned ablations"); j=s.index("\n---",i)
s=s[:i]+"@ABL@\n"+s[j:]
import json,os
fill=json.load(open('/tmp/claude-0/s/935337507796/scratchpad/balance/fill.json')) if os.path.exists('/tmp/claude-0/s/935337507796/scratchpad/balance/fill.json') else {}
for k,v in fill.items(): r('@'+k+'@',v)
left=re.findall(r'@[A-Z]+@',s)
if left: print('unfilled',left)
if '--write' in sys.argv and not left: open(F,'w',encoding='utf-8').write(s); print('written')
