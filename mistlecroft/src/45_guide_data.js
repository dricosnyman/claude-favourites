/* =====================================================================
   MISTLECROFT — THE MINI-GAME GUIDE, ITS WORDS AND EXAMPLES (single source)
   Shown by 46_guide.js ("Learn the mini-games"). Nothing else holds these texts.

   G: one entry per mini-game: id, n (name), goal, do (what you do), sc (how you score), tip,
   and f, a worked example for four players (You, Ben, Cleo, Dev) as frames:
     [title, text, middle strip, row for You, row for Ben, row for Cleo, row for Dev]
   A row is "what|note|score". Notation in "what" and in the middle strip, tokens split by spaces:
     5  a die     5* a gold die (it matters here)     1x a red die (it hurts)     ?  a hidden die
     {text} a label     {text}g a gold label (good)     {text}b a red label (bad)     ~op plain text (+2, →)

   Every example is replayed through the real engine by dev/guide/check-examples.js, which
   `node tools/test.js` runs: a rule change that breaks an example fails the tests. That script
   reads the block between the DATA and END markers below, so keep both markers and keep `G` plain data.
   The Glow-per-place table is not repeated here: the screen reads it from Engine.K.AWARDS.
   ===================================================================== */
UI.GuideData = (function () {
/*DATA*/
const G=[
{id:'duel',n:'Duel of Lanterns',goal:'Split two dice into an attack and a defence, and pick who to attack. Everyone can see your dice, but not how you will use them.',
do:['Everyone rolls 2 dice in the open. No Surges.','In secret, choose one die as your <b>Strike</b> and the other as your <b>Guard</b>, and pick a rival to aim at.','All choices are shown. Your Strike is compared with your target’s Guard.','Play this 3 times. Each time is called a volley.'],
sc:['Strike <b>higher</b> than their Guard is a Hit: you get 3.','Strike <b>equal or lower</b> is a Parry: they get 3.','Your one Guard works against everybody who aims at you.','Tie-break: most Hits.'],
tip:'Look at the weakest dice on the table. Someone with a 6 and a 1 will often strike with the 6, which leaves a Guard of 1. When you expect to be attacked, put your high die on Guard.',
f:[
['Volley 1: everyone rolls','You have a 5 and a 2. Everybody can see all the dice. Now each player secretly decides which die attacks and which defends.','',"5 2||0","4 3||0","6 1||0","3 3||0"],
['Volley 1: the choices are shown','You guessed that Cleo would strike with her 6 and guard with her 1, so you aimed at her. Your own Guard is only 2.','',"{Strike} 5* {Guard} 2|aims at Cleo|0","{Strike} 3 {Guard} 4*|aims at you|0","{Strike} 6* {Guard} 1|aims at you|0","{Strike} 3 {Guard} 3|aims at Ben|0"],
['Volley 1: compare','Your 5 beats Cleo’s 1. But both Ben’s 3 and Cleo’s 6 beat your Guard of 2. Dev’s 3 does not beat Ben’s 4, so Ben scores for defending.','',"{Hit +3}g|5 beats Cleo’s 1|3","{Hit +3}g {Parry +3}g|3 beats your 2, and his 4 stops Dev|6","{Hit +3}g|6 beats your 2|3","{Blocked}b|3 does not beat Ben’s 4|0"],
['What if you had swapped?','With Strike 2 and Guard 5 you still hit Cleo, because 2 beats 1. And your 5 would have stopped Ben. That is 6 points in place of 3. A low Strike is enough against a weak Guard.','{Your better choice}',"{Strike} 2* {Guard} 5*|would have scored 6|3","||6","||3","||0"],
['Volley 2','Dev attacks you with a 6 and you guard with a 6. Equal means the defender wins, so you get 3 for the Parry as well as 3 for your Hit on Ben.','',"{Strike} 4 {Guard} 6*|hits Ben’s 1, stops Dev: +6|9","{Strike} 5 {Guard} 1|hits Cleo’s 4: +3|9","{Strike} 2 {Guard} 4|hits Ben’s 1: +3|6","{Strike} 6 {Guard} 5|stopped by your 6|0"],
['Volley 3 and the result','You aim 3 at Dev’s Guard of 3 and are stopped. You and Cleo both end on 9. Cleo made 3 Hits and you made 2, so she is placed above you.','',"{Strike} 3 {Guard} 1 {+3 Glow}g|3rd place|9","{Strike} 6 {Guard} 2 {+7 Glow}g|1st place, hits Cleo’s 5|12","{Strike} 5 {Guard} 5 {+5 Glow}g|2nd place on the tie-break|9","{Strike} 4 {Guard} 3 {+1 Glow}g|4th place|6"]]},
{id:'spire',n:'Spire Race',goal:'A three-lap broom race. Each lap you secretly fly safely, take a risk, or ride behind the fastest rider.',
do:['Each lap, choose one: <b>Glide</b>, <b>Dive</b> or <b>Slipstream</b>.','<b>Glide</b>: roll 2 dice and add 2.','<b>Dive</b>: roll 3 dice, but every 1 counts as −3. A lap is never less than 0.','<b>Slipstream</b>: roll 1 die and add half of the best lap by anyone who did not Slipstream, rounded down.'],
sc:['Your three laps are added together. The longest distance wins.','The single best lap of the race earns 1 Spark, if nobody equals it.','Tie-break: the better third lap.'],
tip:'Glide and Dive both average a little over 10, but Dive swings much more. Glide when you are ahead and Dive when you need to catch up. Slipstream is good when you expect others to go fast.',
f:[
['Lap 1: choose and roll','You Glide. Ben Dives and rolls a 1, which drags him back. Cleo rides behind the best lap, which is yours.','{Best lap to follow: 9} {Half of it: 4}',"{Glide} 4 3 ~+2|4 + 3 + 2 = 9|9","{Dive} 5 5 1x|5 + 5 − 3 = 7|7","{Slipstream} 4 ~+4|4 + half of 9 = 8|8","{Glide} 3 1 ~+2|3 + 1 + 2 = 6|6"],
['Lap 2: a Surge','Ben Dives again and rolls a 6. That Surges, so he rolls an extra die, a 4. His lap is 18. Cleo and Dev were Slipstreaming, so each adds half of it.','{Best lap to follow: 18} {Half of it: 9}',"{Glide} 5 3 ~+2|10 this lap|19","{Dive} 6* ~+ 4* 3 5|6 + 4 + 3 + 5 = 18|25","{Slipstream} 2 ~+9|11 this lap|19","{Slipstream} 5 ~+9|14 this lap|20"],
['Lap 3: a bad Dive','Cleo is behind and gambles on a Dive. Two 1s cost her 6, more than her 4 is worth, so she does not move at all. You ride behind Dev’s 11.','{Best lap to follow: 11} {Half of it: 5}',"{Slipstream} 3 ~+5|8 this lap|27","{Glide} 2 2 ~+2|6 this lap|31","{Dive} 1x 1x 4|4 − 3 − 3 is below 0, so 0|19","{Glide} 4 5 ~+2|11 this lap|31"],
['The result','Ben and Dev are level on 31. Dev’s third lap was 11 and Ben’s was 6, so Dev wins. Ben still gets a Spark for the fastest lap, his 18.','',"{+3 Glow}g|3rd place|27","{+5 Glow}g {+1 Spark}|2nd place, fastest lap|31","{+1 Glow}g|4th place|19","{+7 Glow}g|1st place on the tie-break|31"]]},
{id:'pantry',n:'Pantry Raid',goal:'Fill your bag with treats while the kitchen golem sleeps. Slip out in time, or lose everything in the bag.',
do:['Everyone starts inside. In round 1 you all stay.','From round 2, secretly choose <b>Stay</b> or <b>Slip out</b>. Slipping out saves your bag and gives you 1 random ingredient, but you are finished.','One shared <b>Snore</b> die is rolled and added to the Snore total. Each player still inside also rolls a die for treats.','When the Snore total reaches <b>12</b>, the golem wakes. Everyone inside loses their whole bag.'],
sc:['Your score is what you carried out safely.','The raid ends when the golem wakes, when nobody is left inside, or after round 8.','Tie-break: whoever slipped out later.'],
tip:'At a Snore total of 5 or less, the next roll cannot wake it. At 6 the chance is 1 in 6, at 7 it is 2 in 6, at 8 it is half, and at 9 it is 4 in 6. If you are inside you can also pay 1 Spark to Hush, which rolls the Snore die again.',
f:[
['Round 1: everyone is inside','The Snore die shows 3, so the total is 3 of 12. Each player puts their own roll in their bag.','{Snore die} 3 {Total 3 of 12}',"4|bag: 4|","2|bag: 2|","5|bag: 5|","3|bag: 3|"],
['Round 2: all four stay','The Snore total goes to 7. Ben rolls a 6, which Surges, and adds a 3.','{Snore die} 4 {Total 7 of 12}',"{Stay} 5|bag: 4 + 5 = 9|","{Stay} 6* ~+ 3*|bag: 2 + 9 = 11|","{Stay} 2|bag: 5 + 2 = 7|","{Stay} 4|bag: 3 + 4 = 7|"],
['Round 3: Ben leaves','Ben slips out before the roll, so his 11 is safe. The rest of you stay. The Snore total reaches 9.','{Snore die} 2 {Total 9 of 12}',"{Stay} 3|bag: 12|","{Slip out}g|11 is safe|11","{Stay} 4|bag: 11|","{Stay} 1|bag: 8|"],
['Round 4: you leave, the golem wakes','At 9, any Snore roll of 3 or more wakes it. You take your 12 and go. Cleo and Dev want one more. The die shows 5, the total is 14, and their bags are gone.','{Snore die} 5x {Total 14: awake!}b',"{Slip out}g|12 is safe|12","{Outside}|11 is safe|11","{Stay} {Caught}b|loses 11|0","{Stay} {Caught}b|loses 8|0"],
['The result','You win by one treat. Cleo and Dev are tied for 3rd and 4th. Those places pay 3 and 1, so they share and get 2 each.','',"{+7 Glow}g|1st place|12","{+5 Glow}g|2nd place|11","{+2 Glow}g|shared 3rd|0","{+2 Glow}g|shared 3rd|0"]]},
{id:'wager',n:'Gargoyle’s Wager',goal:'Everyone hides three dice and shows only one. Guess how many Stars there are on all the dice together. You may lie.',
do:['Everyone secretly rolls 3 dice. A 5 or a 6 is a <b>Star</b>. No Surges.','Choose 1 of your dice to show to everybody.','Talk for up to 45 seconds. Tell the truth or bluff.','Secretly guess the total number of Stars on everyone’s dice.'],
sc:['Exactly right: 10.','1 away: 6.','2 away: 3.','3 or more away: 0. There is no tie-break.'],
tip:'Count your own Stars, add the Stars the others are showing, and add 2 for every 3 rivals. With four players that is simply 2 more. Then adjust for what people say. On average there is 1 Star per player.',
f:[
['Everyone rolls in secret','You have a 6 and a 5, so 2 Stars. You cannot see anyone else’s dice.','',"6* 5* 2|2 Stars, only you know|","? ? ?||","? ? ?||","? ? ?||"],
['Each player shows one die','You show your 2, to look weak. Ben and Dev each show a Star.','{Stars you know about: 2 of yours + 2 shown = 4}',"{Shows} 2|“I have nothing.” (A lie)|","{Shows} 5*|“That is my only one.”|","{Shows} 4|“Mine are awful.”|","{Shows} 6*|“I have loads!”|"],
['Everyone guesses','You know of 4. Three rivals hide 6 more dice, and about 1 in 3 dice is a Star, so 2 more would make 6. You believe Cleo and Ben, so you lower it to 5.','',"{Guess 5}|4 known, plus 1|","{Guess 4}|trusts nobody|","{Guess 2}|counts only the Stars on show|","{Guess 7}|believes there are many more|"],
['All dice are shown','Count the 5s and 6s: 2 + 1 + 0 + 1 = 4 Stars. Ben is exactly right. Dev was bluffing: he had only the Star he showed.','{4 Stars in total}g',"6* 5* 2|guessed 5, 1 away|6","1 3 5*|guessed 4, exact|10","4 2 2|guessed 2, 2 away|3","6* 1 3|guessed 7, 3 away|0"],
['The result','Your bluff helped too: Cleo believed you had nothing and guessed far too low.','',"{+5 Glow}g|2nd place|6","{+7 Glow}g|1st place|10","{+3 Glow}g|3rd place|3","{+1 Glow}g|4th place|0"]]},
{id:'market',n:'Midnight Market',goal:'A secret auction. Everyone has 10 Moonbeams to bid on prizes, and the coins you keep are worth Glow too.',
do:['Some prizes, called Lots, are laid out: 2 with two or three players, 3 with four, and 4 with five or six.','Secretly split up to 10 Moonbeams over the Lots. You may bid on several, or on none.','The highest bid wins each Lot and is paid. <b>Losing bids come back to you.</b>','Equal highest bids roll a die each, and the higher roll wins the Lot.'],
sc:['You get 1 Glow for every 2 Moonbeams you keep, rounded up.','You also get whatever you won.','This is the only mini-game where your place does not decide your Glow. Places go by coins kept, and only count for the small extras: beating the leader, and the bottom-half Spark.'],
tip:'Bidding nothing gives you 5 Glow, so a prize must be worth more than the coins it costs. For Lantern Oil, worth 4 Glow, about 5 Moonbeams is a fair bid. Paying 1 coin from a full 10 costs no Glow, because 9 still rounds up to 5.',
f:[
['Three prizes tonight','You want the Lantern Oil. A quick sum: if you win it for 4, you keep 6 coins. That is 3 Glow plus 4, so 7.','{Lantern Oil: 4 Glow} {Spark Jar: 3 Sparks} {Herb Bundle: 3 ingredients}',"{10 Moonbeams}||","{10 Moonbeams}||","{10 Moonbeams}||","{10 Moonbeams}||"],
['The bids are shown','Ben bids 5 for the oil and beats your 4. Cleo and Dev both bid 3 for the jar, so they must roll for it. Only Cleo wants the herbs.','{Order: Oil, Jar, Herbs}',"{Oil 4} {Jar 1}|bids 5 in total|","{Oil 5}g|highest for the oil|","{Jar 3} {Herbs 2}g|highest for the herbs|","{Jar 3}|level with Cleo|"],
['The roll for the Spark Jar','Dev rolls higher and wins the jar. Cleo’s 3 coins for the jar come back to her.','{Spark Jar}',"{Lost both}|all 10 coins come back|","{Wins the oil}g|pays 5|","2 {Wins the herbs}g|pays 2|","5* {Wins the jar}g|pays 3|"],
['The result, in Glow','You won nothing and still get 5 Glow for your 10 coins. Ben’s 5 coins give 3 Glow, because 2½ rounds up, plus 4 for the oil.','',"{Kept 10}|5 Glow|5","{Kept 5}|3 + 4 = 7 Glow|7","{Kept 8} {3 ingredients}|4 Glow|4","{Kept 7} {3 Sparks}|3½ rounds up to 4 Glow|4"]]},
{id:'mirrors',n:'Hall of Mirrors',goal:'Bigger mirrors roll more dice, but if you share a mirror only the best roller scores. Go where the others are not.',
do:['With four players there are 4 mirrors: mirror 1 rolls 1 die, mirror 2 rolls 2, and so on. Three or fewer players get 3 mirrors, and five or six get 5.','Secretly walk up to one mirror. Everyone moves at the same time.','Roll the dice of your mirror. Play 3 rounds.'],
sc:['<b>Alone</b> at a mirror: you score your whole roll.','<b>Sharing</b>: only the highest roll there scores. The others get 0.','If the highest rolls are equal, each scores half, rounded up.','Everybody at mirror 1 also gets 1 Spark, and everybody at mirror 2 gets 1 random ingredient, even if they lose the roll. With five or six players, mirror 3 gives 1 Spark too.','There is no tie-break.'],
tip:'The biggest mirror attracts everybody. If two or three players are likely to go there, being alone at the next one is often better. Change your habit between rounds so nobody can follow you.',
f:[
['Round 1','Ben and Cleo both want the biggest mirror. Ben rolls 15 and Cleo 12, so Cleo gets nothing. You are alone at mirror 3 and keep your whole roll.','',"{Mirror 3} 5 2 4|alone: 11|11","{Mirror 4} 4 5 3 3|15, the higher roll|15","{Mirror 4} 2 4 5 1|12, beaten by Ben|0","{Mirror 1} 4|alone: 4, plus 1 Spark|4"],
['Round 2: an equal roll','You and Dev meet at mirror 4 and both roll 13. Half of 13 is 6½, so each scores 7. Cleo is alone at mirror 3, and her 6 Surges into another 5.','',"{Mirror 4} 3 3 5 2|13, level with Dev: 7|18","{Mirror 2} 2 5|alone: 7, plus an ingredient|22","{Mirror 3} 6* ~+ 5* 4 1|alone: 16|16","{Mirror 4} 5 4 3 1|13, level with you: 7|11"],
['Round 3','This time Cleo has the biggest mirror to herself. Ben and Dev collide at mirror 3, and Dev rolls higher.','',"{Mirror 2} 4 3|alone: 7, plus an ingredient|25","{Mirror 3} 1 3 2|6, beaten by Dev|22","{Mirror 4} 4 2 5 3|alone: 14|30","{Mirror 3} 5 5 2|12, the higher roll|23"],
['The result','Cleo scored nothing in round 1 and still won, because she was alone twice. Ben led after two rounds and finished last, because he lost the roll at a shared mirror in round 3.','',"{+5 Glow}g|2nd place|25","{+1 Glow}g|4th place|22","{+7 Glow}g|1st place|30","{+3 Glow}g|3rd place|23"]]},
{id:'beast',n:'The Sulking Beast',goal:'The creature craves one of six ingredients. Collect secret clues and guess which one. The longer you wait, the less it pays.',
do:['You start with 1 secret clue: an ingredient that it is <b>not</b>.','In rounds 1 and 2, choose <b>Guess</b> or <b>Sniff</b>. In round 3 you must guess.','<b>Sniff</b>: roll a die. A 1 to 4 gives 1 new clue, a 5 gives 2, and a 6 gives 2 plus a Spark.','Once in this mini-game, in round 1 or 2, you may also <b>Test</b>: give up one of your own ingredients and learn whether that is the one. The answer helps you in the next round.','You get one guess. The others see that you guessed, but not what.'],
sc:['Right in round 1: 9.','Right in round 2: 7.','Right in round 3: 5.','Wrong: 0. There is no tie-break.'],
tip:'Count what is left. After your first clue, 5 ingredients remain, so a guess is right 1 time in 5. With 3 left it is 1 in 3. Two or three left in round 2 is usually the moment to go. You may share clues, or lie about them.',
f:[
['The start','The six are Dewcap, Moonmoss, Frostfern, Starsalt, Emberroot and Stormseed. Your secret clue says it is not Frostfern.','{It craves…} ?',"{Not Frostfern}|5 left|","{1 secret clue}|5 left|","{1 secret clue}|5 left|","{1 secret clue}|5 left|"],
['Round 1','Dev guesses at once, hoping for 9 points. You Sniff and learn it is not Stormseed. You also Test your own Dewcap, and the answer is no.','{A right guess now pays 9}',"{Sniff} 3 {Test}|not Stormseed, not Dewcap: 3 left|","{Sniff} 5*|2 clues: 3 left|","{Sniff} 2|1 clue: 4 left|","{Guess}|locked in, 1 chance in 5|"],
['Round 2','Ben has 3 left and takes the risk for 7 points. You Sniff again and roll a 6: two clues and a Spark. It is not Starsalt and not Emberroot.','{A right guess now pays 7}',"{Sniff} 6* {+1 Spark}|only Moonmoss is left|","{Guess}|locked in, 1 chance in 3|","{Sniff} 4|1 clue: 3 left|","{Waiting}|has guessed|"],
['Round 3','You are now certain, but it only pays 5. Cleo has to guess with 3 left.','{A right guess now pays 5}',"{Guess Moonmoss}|certain|","{Waiting}|has guessed|","{Guess}|1 chance in 3|","{Waiting}|has guessed|"],
['The answer: Moonmoss','Ben was right earlier than you, so he wins. Being certain was worth 2nd place. You and Ben also gain 2 Bond with the creature.','{Moonmoss}g',"{+5 Glow}g|2nd place, right in round 3|5","{+7 Glow}g|1st place, right in round 2|7","{+2 Glow}g|said Starsalt, shared 3rd|0","{+2 Glow}g|said Emberroot, shared 3rd|0"]]},
{id:'tug',n:'Stargazer’s Tug',goal:'Everyone’s dice add up to one number, the Sky. Secretly pick the number you want, then nudge the dice towards it.',
do:['Secretly pick a target. The middle is 7 for each player, so 28 with four. You may go up to 6 higher or lower.','Everyone rolls 2 dice in the open. No Surges. All the dice together are the Sky.','Twice, secretly choose a nudge: turn one of your <b>own</b> dice up or down by 1, or pass. You may buy up to 2 more nudges each time, for 1 Spark each. A die cannot go above 6 or below 1.','All nudges happen together. Targets are shown only at the end.'],
sc:['Exactly on your target: 10.','Every step away costs 2: so 8, 6, 4, 2, then 0.','Tie-break: fewer Sparks spent.'],
tip:'A target near the middle is usually closer to where the dice land. Everyone sees which way you nudge, so a big pull gives your target away. If the Sky already sits on your number, think about who will pull next before you pass.',
f:[
['Everyone picks a secret target','You pick 30, a little above the middle.','{Middle: 28} {You may pick 22 to 34}',"{Target 30}|only you know|","{Target ?}||","{Target ?}||","{Target ?}||"],
['Everyone rolls','Add all eight dice: 7 + 7 + 7 + 8 = 29. You want it 1 higher.','{Sky 29}',"4 3|7|","5 2|7|","1 6|7|","4 4|8|"],
['First nudge','You turn your 4 into a 5. Cleo pays a Spark to nudge twice, so she clearly wants a high number. Up 3 and down 2 makes the Sky 30.','{Sky 29} ~→ {30}g',"5* 3 {+1}|4 becomes 5|","4x 2 {−1}|5 becomes 4|","3* 6 {+2}|1 becomes 3, pays 1 Spark|","3x 4 {−1}|4 becomes 3|"],
['Second nudge','The Sky is exactly on your 30, so you pass. But Ben and Dev both pull down and only Cleo pulls up. The Sky drops to 29.','{Sky 30} ~→ {29}g',"5 3 {Pass}||","3x 2 {−1}|4 becomes 3|","4* 6 {+1}|3 becomes 4|","3 3x {−1}|4 becomes 3|"],
['The targets are shown','You and Dev are each 1 away and score 8. Neither of you spent a Spark, so you stay level and share 1st and 2nd: 7 + 5 = 12, so 6 each.','{Sky 29}',"{Target 30} {+6 Glow}g|1 away, shared 1st|8","{Target 27} {+3 Glow}g|2 away, 3rd place|6","{Target 33} {+1 Glow}g|4 away, 4th place|2","{Target 28} {+6 Glow}g|1 away, shared 1st|8"]]},
{id:'cauldron',n:'Cauldron Contest',goal:'Get your cauldron as close to 20 as you can. Go over 20 and it boils over, and you score nothing.',
do:['Your heat starts at 6 plus one die. No Surges.','Up to 4 rounds. Each round, secretly choose <b>Stir</b>, <b>Add</b> or <b>Settle</b>.','<b>Stir</b>: roll a die and add it to your heat.','<b>Add</b>: use one of your ingredients for its exact heat, once per contest. Dewcap 1, Moonmoss 2, Frostfern 3, Starsalt 4, Emberroot 5, Stormseed 6.','<b>Settle</b>: stop and keep your heat.'],
sc:['The highest heat that is not over 20 wins.','Exactly 20 also earns 1 Spark.','Over 20 scores 0.','Tie-break: fewer rounds of stirring and adding.'],
tip:'At 14 or less, a Stir can never boil over. At 15 it fails 1 time in 6, at 16 it is 2 in 6, and at 17 it is half. Save your one ingredient for the end, when you need an exact number.',
f:[
['The starting heat','Everyone starts at 6 and adds one die. You roll a 5, so you start at 11.','',"~6+ 5||11","~6+ 2||8","~6+ 6||12","~6+ 4||10"],
['Round 1: everyone stirs','Nobody can boil over yet, so stirring is free.','',"{Stir} 4|11 + 4|15","{Stir} 6|8 + 6|14","{Stir} 5|12 + 5|17","{Stir} 3|10 + 3|13"],
['Round 2','You are on 15 and hold a Starsalt, worth exactly 4. Adding it gives 19 with no risk. Cleo stops at 17.','',"{Add Starsalt +4}g|15 + 4|19","{Stir} 3|14 + 3|17","{Settle}|stays|17","{Stir} 5|13 + 5|18"],
['Round 3','You settle on 19. Ben is on 17 and saw your 19 last round, so he stirs, although half the rolls boil over. He rolls a 4. Dev adds a Moonmoss for exactly 2.','',"{Settle}|stays|19","{Stir} 4x {Boiled over}b|17 + 4 = 21|0","{Settled}||17","{Add Moonmoss +2}g|18 + 2, a perfect 20|20"],
['The result','Dev settles in round 4 and wins. Cleo’s careful 17 still beat Ben, who pushed too far.','',"{+5 Glow}g|2nd place|19","{+1 Glow}g|4th place|0","{+3 Glow}g|3rd place|17","{+7 Glow}g {+1 Spark}|1st place|20"]]},
{id:'warding',n:'The Warding',goal:'The villain attacks twice. Everyone secretly gives Light to one shared shield. It needs enough, but every Light you keep is a point.',
do:['You have 6 Light for both attacks together.','For each attack, secretly give 0 to 4 Light.','The villain rolls one die fewer than there are players, and adds 4 with two players, 3 with three, 2 with four and nothing with five; with six, 2 is taken away. So with four players that is 3 dice plus 2. No Surges.','After the roll you may pay Sparks. Each Spark adds 2 Light to your gift.','If the gifts together <b>equal or beat</b> the villain, the shield holds.'],
sc:['The shield holds: everyone who gave at least 1 gets 4.','The shield breaks: whoever gave the least loses 1. If several are level, each loses 1.','Either way, whoever gave the most gets 2. If several are level, each gets 2.','At the end, each Light you kept is worth 1.','Tie-break: more Light given in total.'],
tip:'With four players the villain averages 12½, so about 3 Light each. Giving 1 still earns the full 4 if the shield holds, so watch who gives little. The shield also matters later: holding makes the villain at the end of the evening weaker, and breaking makes it stronger.',
f:[
['First attack: gifts are shown','You gave 3. Together there are 9 Light in the shield. Dev gave nothing and hopes the others will do it.','{Shield 9}',"{Gives 3}|3 Light left|","{Gives 2}|4 left|","{Gives 4}|2 left|","{Gives 0}|6 left|"],
['The villain rolls 11','That beats 9. You pay 1 Spark, which adds 2 Light to your gift. The shield is now 11, and equal is enough: it holds.','{Villain} 2 4 3 ~+2 {= 11} {Shield 11: holds}g',"{3 + 2 = 5} {1 Spark}|held +4, gave the most +2|6","{Gave 2}|held +4|4","{Gave 4}|held +4|4","{Gave 0}|gave nothing, gets nothing|0"],
['Second attack','You give 2 of your last 3. The shield is only 8 and the villain rolls 12. It breaks. Ben gave the most and Dev the least.','{Villain} 5 4 1 ~+2 {= 12} {Shield 8: breaks}b',"{Gives 2}|1 left|6","{Gives 3}|gave the most +2, 1 left|6","{Gives 2}|0 left|4","{Gives 1}|gave the least −1, 5 left|−1"],
['The result','Add the Light you kept. You and Ben are level on 7, but you gave 7 in total and he gave 5, so you win. Dev’s 5 saved Light brought him up to 4.','',"{+7 Glow}g|6 + 1 kept, 1st on the tie-break|7","{+5 Glow}g|6 + 1 kept, 2nd place|7","{+3 Glow}g|4 + 0 kept, 3rd on the tie-break|4","{+1 Glow}g|−1 + 5 kept, 4th place|4"]]},
{id:'rune',n:'Rune Weaving',goal:'Collect up to four runes that match or run in order. If two players want the same rune, they roll for it.',
do:['Each round, runes from 1 to 6 appear: one more than the number of players.','Secretly claim one of them.','If nobody else claimed it, it is yours. If others did, each rolls a die and the highest takes it. The losers get no rune this round, but 1 Spark.','Play 4 rounds.'],
sc:['Add the numbers on your runes, plus your one best pattern.','Pair 3 · Run of three 6 · Two pairs 7 · Three alike 9 · Run of four 12 · Four alike 15.','Tie-break: the better pattern.'],
tip:'A lower rune that nobody wants is often better than fighting for a 6, because missing a rune costs you numbers and a pattern. Before the last round, look at what the others need and claim something they do not.',
f:[
['Round 1','Five runes for four players. You quietly take a 4. Ben and Cleo both want the 6 and roll for it. Cleo wins, and Ben gets a Spark.','{On offer} 2 4 4 5 6',"{Takes 4}g|has 4|","{Wants 6} 3 {+1 Spark}|lost the roll|","{Wants 6} 5* {Takes 6}g|has 6|","{Takes 5}g|has 5|"],
['Round 2','Everyone claims a different rune. There are two 3s, so Cleo and Dev can each have one.','{On offer} 1 3 3 5 6',"{Takes 5}g|has 4 5|","{Takes 6}g|has 6|","{Takes 3}g|has 6 3|","{Takes 3}g|has 5 3|"],
['Round 3','You take the 3. Now you hold 3-4-5, a run of three. Either a 2 or a 6 would make it four.','{On offer} 2 3 4 6 6',"{Takes 3}g|has 3 4 5|","{Takes 6}g|has 6 6|","{Takes 6}g|has 6 3 6|","{Takes 4}g|has 3 4 5|"],
['Round 4: the fight','You go for a 6 and so does Cleo, on the same rune. You roll 5 against her 2 and take it. Dev has the same run as you and takes the 2 that nobody else claimed.','{On offer} 1 2 5 6 6',"{Wants 6} 5* {Takes 6}g|has 3 4 5 6|","{Takes 6}g|has 6 6 6|","{Wants 6} 2 {+1 Spark}|has 6 3 6|","{Takes 2}g|has 2 3 4 5|"],
['The result','You and Dev both have a run of four, worth 12, but your runes are higher. Ben missed a rune in round 1 and still came 2nd with three 6s.','',"3 4 5 6 {+7 Glow}g|18 + run of four 12, 1st|30","6 6 6 {+5 Glow}g|18 + three alike 9, 2nd|27","6 3 6 {+1 Glow}g|15 + pair 3, 4th|18","2 3 4 5 {+3 Glow}g|14 + run of four 12, 3rd|26"]]}
];
/*END*/
  const BASICS = [
    ['Everyone chooses in secret', 'All phones show the choices at the same moment. Then dice are rolled and points are counted.'],
    ['Your place earns Glow', 'A mini-game has its own points. They only decide who comes 1st, 2nd and so on, and your place pays Glow. Glow wins the evening. Only Midnight Market pays Glow directly.'],
    ['A 6 is a Surge', 'Roll one extra die and add it, and another if that is a 6 too: up to two extra dice for each 6. Where a mini-game says “no Surges”, a 6 is just a 6. The Snore die, the villain’s dice and rolls that decide who wins a prize or a rune never Surge.'],
    ['A Spark rerolls a die', 'After most rolls you may pay 1 Spark to roll one of your own dice again. In Stargazer’s Tug and The Warding, Sparks do something else. If you finish in the bottom half, you normally get 1 Spark, and last place also gets an ingredient. You can hold 5 Sparks at most.'],
    ['Ties share', 'Some mini-games have a tie-break. If players are still level, they share the Glow of their places equally, rounded to the nearest whole number (halves go up).'],
    ['And beating the leader', 'Finish above the player who had the most Glow when the mini-game began, and you get 1 extra Glow. In the first mini-game nobody leads yet. The examples leave this out, and also spells, potions and the extras for the bottom half.']
  ];
  return {
    games: G, basics: BASICS, who: ['You', 'Ben', 'Cleo', 'Dev'],
    title: 'Learn the eleven mini-games',
    intro: 'Each one has the rules in plain words and a full example with four players: you, Ben, Cleo and Dev. Press Watch to play the example, or step through it yourself.',
    payTitle: 'Glow for 1st place down to last',
    practice: 'Want to try them? Choose “Practise against bots” on the first screen of the game. There are no timers, and nothing you do there affects a real evening.',
    madeUp: 'The examples here are made up, but they follow the game’s real rules and numbers.'
  };
})();
