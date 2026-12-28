# Mistlecroft: view() contract (lead-owned)

What `Engine.view(state, playerId)` returns, per phase. The ENGINE builder may ADD fields but must not rename, remove or change the meaning of existing ones without the lead's OK. The screens are built on this.

## 9. view(state, pid) and choices (as implemented now)
`view` returns `{ v, phase, me, seq, at, room, host, paused, winner, games, options{length,pace,forfeits,challenges,replay}, players[], lastError (only if for me: {player, seq, kind, message}), taps, term, you, step, prevStep, ch?, cor?, fin?, loot?, result?, dice[], timeline, glowChanges[], choices, feed[] }`.
- **phase**: `lobby | rite | draft | term | challenge | corridor | finale | over`.
- **players[]**: `{id,name,avatar,seat,color,host,ready,gone, glow,sparks,bond,ings(count),pots(count), spells{n,gold,list:[{uid,id|null,gold,shown}]}, passes,house,crest,ash,shushed,whispersLeft,gloamward(false),keeper,brightest,missed,locked,waiting,resolve,finDmg,firsts}` (+ `ambition, ings[], potions[], by` when over).
- **term**: `{villain,creature,modifier,timetable[],nch,ci,dusk,duskMax,bondTotal,stage(0 egg…3 mighty),thresholds[3],keeper,fav,brightest[],liveBrightest[],lead,priority[],seed}`.
- **you**: `{id,glow,sparks,bond,ings[],potions[{uid,id}],spells[{uid,id,gold,shown}],passes,house,crest,ash, ambition{id,have,need,…}, houseOffer[],draftOffer[{uid,id}],ambOffer[], intel, shushed, gloamward, by{source:glow}, stats, gild{n,different}, caps{sparks,satchel,potions,book}}`.
- **step**: `{id,type,opensAt,deadline,who[],done[],mine,waiting,info (my Second Look data),options (shush),ctx (loot: 'market'|'corridor')}`; step types: `rite draft term brief choose peek reveal? react tweak talk show shush hunger loot doors workshop commit` (finale uses `commit`, `peek`, `tweak`).
- **ch**: `{id,n,round,brightest[],data (public challenge data; beast/tug secrets removed; data.mine = my beast clues / my tug target), choices{pid:choice} (own before reveal; all after, via publicChoice), rolls{pid:{type:'wand'|'moon',dice,nat,extra,chains,bonus,hex,sf}}, revealed, revealAt, casts, shroud[], shared, rolloffs, offer (runes), mine{casts,tweak,pp}, out, commit, strength, vals (duel dice after tweaks), shown (wager), testsLeft (beast), hexed[]}`.
- **cor**: `{n,last,doors[],dark,shelf[],green[],apo,passages[] (mine),at,slipped,mine,ready[],casted[]}`. **loot**: my tasks `[{t:'take',from[],n,gold,src} | {t:'rank',door,items[]} | {t:'ings',n,src} | {t:'gild',n,src}]`.
- **fin**: `{toll,tolls,heart,heartMax,res{},start{},why{},dmg{},log[{n,dmg,raw,commit,heartBefore,heartAfter,top,shard?,rolls}],over,fallen,lastLight[],used, rd{n,stage,revealed,revealAt,requiem[],hunted[],swarm[],commit (mine until revealed),rolls{pid:{dice,extra,chains,eclipse[]}},mine{tweak,casts,hushed,eclipse}}}`.
- **dice[]**: every die now on the table: `{owner|null, type:'wand'|'moon', ref, face, nat?, extra?, surge?, shared?, villain?, rune?, woven?, sky?, rolloff?, eclipse?, fullMoon?, round|toll}` (Wager dice hidden until reveal except mine).
- **timeline**: `{seq, marks:[{t:'reveal'|'roll'|'score'|'awards'|'doors'|'strike', at, ms}]}` — server times (action time + 600 ms + preceding animations); steps open (`opensAt`) after them.
- **glowChanges[]**: last 40 `{p,d,src,glow,seq,at}` (src: awards, market, bounty, doors, passages, potions, lots, spells, creature, keeper, ambition, valor, shards, lastLight, unspent).
- **feed[]**: last 40 visible events `{i,seq,at,t,ci,text,private,data}`; `Engine.log(state,pid)` gives all (unredacted if pid omitted).
- **choices** (null when nothing to do): base `{step,type,done,opensAt,deadline,kind}` plus, by type:
  - rite: `fields:[{key:'house',type:'one',options:[{v,label,text}]}]` → `lock{step,house}`
  - draft: fields spells (`many`, min=max=2) + ambition (`one`) → `lock{step,spells:[uid,uid],ambition}`
  - term/brief/talk: `kind:'ready'` → `ready{step}`
  - choose: `{challenge,round,sub ('target'|'nudge' for Tug),fields,casts:[castable],undertow:bool,default}` → `lock{step, choice:{…fields}, casts:[{src:'spell'|'potion'|'creature',uid|power,…params}], undertow?}`. Fields per challenge: duel `target`(player, with dice) + `strike`(0/1 with strike/guard values); spire `move`; pantry `act`; wager `guess`(number 0–3N); market `bids`(lots, budget); mirrors `mirror`(with perk); beast `guess`(one, ruledOut flags) + `sniff`(flag, not round 3) + `test`(one, optional); tug round 1 `target`(number C±6), nudge rounds `nudges`(max 3, free 1, cost 1, dice, sky); cauldron `act`(stir/add with ings, disabled after 1 ADD/settle); warding `light`(number); rune `rune`(faces).
  - castable entry: `{src,uid,power,id,fx,gold,timing,hex,name,text,params:[{key,type:'player'|'players'|'dice'|'faces'|'die'|'their-die'|'number'|'nudges'|'ingredients',…}]}`.
  - peek: `{info, fields}` → `lock{step, choice?}` (finale: `dice?`)
  - react (Undertow): `fields:[{key:'choice',only:<field>,current,fields}]` → `lock{step, choice:{<field>:v}}`
  - show (Wager): `fields:[{key:'die',options:[{v,face}]}]` → `lock{step,die}`
  - tweak: `{challenge,dice:[{ref,v,sides,spark}],sparks,casts,hush,hushCost,sparkLight,sparkLightValue}` → `tweak{step,rerolls:[ref],casts:[…],hush?,sparks?}` (finale: Moon dice refs `d0…`, plus Puddlewisp `{src:'creature',power:'crerollall'}`)
  - shush/hunger: `fields` → `lock{step,target}` / `lock{step,potion}`
  - loot: `{tasks,book,bookCap}` → `lock{step, picks:[per task: [indices] | [ranked indices] | [ings] | [spell uids]], drop:[uids]}`
  - doors: `{doors:[{v,label,lone,shared,dark}],passages:[{v,id,label,text}],passes,tailwind,shelf,green,apo}` → `lock{step,door|'passage',pass?,crown?,tailwind?}`
  - workshop: `{ops,recipes[{id,recipe,can}],rootcraft,wildcard,gild{spells,cost,different,can},corridorSpells[{uid,id,gold,used,params}],fav,over}` → single ops `brew{recipe,ings?,rootcraft?}`, `gild{spell,ings}`, `feed{ings}`, `cast{spell,ings?}`, `discard{items}` or `ws{ops:[{op,…}],ready}`, then `ready{step}`
  - commit: `{fields:[dice 0..res],resolve,heart,casts (Glowdrop, Owlsight{targets:[1]}, Hushwater{target}),requiem}` → `lock{step,dice,casts}`
- Lobby `choices`: `{kind:'join'|'start'|'ready', host, canStart, options: CONTENT.startOptions}`.
