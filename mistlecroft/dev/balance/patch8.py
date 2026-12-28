F='/home/user/claude-favourites/mistlecroft/src/10_engine.js'
s=open(F,encoding='utf-8').read()
def r(a,b,n=1):
    global s
    assert s.count(a)==n,(s.count(a),a); s=s.replace(a,b)
r("    // creature numbers\n    TOAD_FULLMOON","""    AMB_LENGTH: {   // the same table for terms that are not 5 challenges long (by number of challenges)
      1: { alchemist: 1, spellwright: 1, beastfriend: 3, champion: 1, steady: 1, collector: 3, daredevil: 1, bountyhunter: 1, shadowMiss: 0 },
      2: { alchemist: 1, spellwright: 1, beastfriend: 4, champion: 1, steady: 2, collector: 4, daredevil: 2, bountyhunter: 1, shadowMiss: 0 },
      3: { alchemist: 1, spellwright: 1, beastfriend: 5, champion: 1, steady: 2, collector: 4, daredevil: 2, bountyhunter: 1 },
      4: { beastfriend: 6, steady: 3 },
      6: { beastfriend: 8, daredevil: 4 },
      7: { alchemist: 3, spellwright: 3, beastfriend: 9, champion: 3, steady: 5, shadowMiss: 2, daredevil: 4, bountyhunter: 3 }
    },
    // creature numbers
    TOAD_FULLMOON""")
r("LENGTH: { short: 3, standard: 5, long: 6 }","LENGTH: { short: 3, standard: 5, long: 7 }, LENGTH_MAX: 7")
r("k.AMB.gambler","ambK(g).gambler"); r("kOf(g).AMB.collector","ambK(g).collector"); r("A = kOf(g).AMB;","A = ambK(g);"); r("A = kOf(g).AMB,","A = ambK(g),"); r("k.AMB.collector","ambK(g).collector")
r("  function ambitionMet(g, pid, id) {","""  /* the Ambition numbers for this term's length, and the card text with those numbers in it */
  function ambK(g) { const k = kOf(g), x = k.AMB_LENGTH[g.nch]; return x ? Object.assign({}, k.AMB, x) : k.AMB; }
  function ambText(g, id) {
    const base = CONTENT.ambitions[id].text, a = K.AMB, b = ambK(g);
    if (id === 'shadow') return base.replace(/\\d+ of the \\d+ Corridors/, Math.max(1, g.nch - b.shadowMiss) + ' of the ' + g.nch + ' Corridors');
    if (a[id] == null || a[id] === b[id]) return base;
    return base.replace(new RegExp('(^|[^0-9])' + a[id] + '(?![0-9])'), (m, p) => p + b[id]).replace(/\\b1 potions\\b/, '1 potion').replace(/\\b1 or more gold spells/, 'a gold spell').replace(/in 1 or more challenges/, 'in a challenge').replace(/\\b1 or more Bounties/, 'a Bounty');
  }
  function ambitionMet(g, pid, id) {""")
r("ambition: P.amb ? Object.assign({ id: P.amb }, ambitionProgress(g, pid, P.amb)) : null,","ambition: P.amb ? Object.assign({ id: P.amb, text: ambText(g, P.amb) }, ambitionProgress(g, pid, P.amb)) : null, ambOfferText: P.ambOffer.map(a => ambText(g, a)),")
r("text: CONTENT.ambitions[a].text })) }], default: dflt() });","text: ambText(g, a) })) }], default: dflt() });")
r("c >= 1 && c <= 6) r.challenges = c;","c >= 1 && c <= K.LENGTH_MAX) r.challenges = c;")
r("o.timetable.length <= 6 &&","o.timetable.length <= K.LENGTH_MAX &&")
r("opts.timetable.slice(0, 6)","opts.timetable.slice(0, k.LENGTH_MAX)")
r("s: '3 challenges · ~30 min'","s: '3 challenges · ~20 min'"); r("s: '5 challenges · ~45 min'","s: '5 challenges · ~30 min'"); r("s: '6 challenges · ~55 min'","s: '7 challenges · ~40 min'")
open(F,'w',encoding='utf-8').write(s)
