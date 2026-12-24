# Design notes: 2026-12-24 brainstorm

Source: voice call with Scott, 2026-12-24. Companion to `Game_Design_Tokenomics_Summary_Report.pdf`.
Speech recognition may have misheard details. Decisions and suggestions are kept apart on purpose.

## Scott's decisions

- Would build the game even if it never made money. Earn/cash-out is added later and goes live only after revenue, player-count and other thresholds are met. Compared to a crypto airdrop for early users.
- Genre: RPG. Camera: considering third person, leaning toward first person (not final).
- Combat:
  - Six or seven fixed weak spots, all fatal areas.
  - The attacker aims with the mouse and presses a key to strike.
  - The defender must block the correct spot in time, using a key or controller bind. Feints are possible.
  - Stamina/fatigue slows attacks, which opens a counter. Blocking drains durability.
  - Ultra realistic: you cannot guard against two attackers at once, so fighting several is dangerous.
- Ping should matter less. Character level and stats (attack power, speed, durability) set swing and block speed, but lower-level players must be able to beat higher-level ones through skill.
- Mobs come in tiers. Goblins are slower, weaker, less accurate and attack in packs. Giants, for example, are a higher tier.
- A hit starts a bleed-out timer. A heart (center) strike is instant death and nothing can save you. A bleeding player can escape and patch up (takes a few seconds), or another player can help; the opponent will try to finish them.
- Movement: back away, sidestep, slide, roll and other realistic moves.

## Suggestions (not decided)

- Prototype three weak spots first.
- Cap the level advantage near the report's 15-25%. A perfect block staggers any level.
- Feints and dodges cost stamina. The starter weapon shouldn't break mid-fight. Give outnumbered players an escape.
- Make the heart the easiest spot to guard or the slowest to strike.
- Online: the server judges blocks, with lag compensation, generous block windows, clear telegraphs, and some timing randomness against bots.
- First prototype: one weapon with block, strike, feint and dodge. No token.
- Get legal sign-off before any payouts.

## Open questions

- What does death cost (gear, gold, respawn)?
- How do armor and weapon types change weak spots or speed?
- Ranged weapons, and how they are blocked.
- Fighting while bleeding or low on stamina.

---

# Second brainstorm (2026-12-24, later call)

Same source and caveat: voice call, speech recognition may have misheard details.

## Scott's decisions

- Death and loot: inventory has a set number of slots. The last two or three are drop slots, lost on death. Players keep their best gear in safe slots. In highly contested areas or certain high-stakes fights, you drop everything.
- Armor can cover each of the six or seven weak spots. It weakens with hits (depending on type), then the next hit lands clean.
- Trade-offs everywhere: big swords hit hard but swing slowly; knives and thin swords are fast but need more hits.
- Arrows: a fast enough player can swipe them out of the air; otherwise a well-aimed arrow hits the targeted weak spot. Bow skill levels up into multiple arrows at once or rapid fire.
- Bleeding speed depends on how many times your weak points were struck.
- Stamina never hits zero; a weakened player is slower.
- Hand to hand (punches, kicks, shoves) exists for self-defense if disarmed.
- Shields: the player can move the shield to cover different weak spots while fighting, including while attacking. Number of spots covered is undecided.
- Disarming: probably a skill (still to discuss). Grip weakens as stamina drops, so even a successful block can lose the sword: about 1 in 100 at full stamina, rising as stamina falls.
- There is a weak spot on the back. A teammate covering it is a good addition.
- Last stand: sounds cool but undecided. The opponent could back off and let it fizzle, which may be a fair trade-off.

## Suggestions (not decided)

- New loot and gold go into drop slots until banked at a village (Scott did not answer this).
- Clear borders, warnings and better rewards for full-loot zones.
- Heavier armor costs stamina or speed; show armor damage visibly.
- Multi-shot and rapid fire cost accuracy, stamina and arrows.
- Shield covers two or three spots, slows movement, one-handed only.
- Unarmed attacks are weak against armor; a timed move could disarm; a shove breaks turtling.
- Show a visible grip warning.
- Start the prototype with sword and knife.

## Open questions

- Last stand: in or out?
- Disarm: a skill or not?
- How many spots a shield covers.
- Tutorial and learning curve.

---

# Third brainstorm (2026-12-24, later call)

Same source and caveat: voice call, speech recognition may have misheard details.

## Scott's decisions

- Setting: fantasy medieval world with magic.
- Classes: mage, swordsman, spearman, archer, assassin, possibly more. A player can have up to two (for example a mage who adds swordsman to cover weakness up close). Each type has strengths and weaknesses.
- Magic: chosen when first starting (Scott wants to explore this more). Start with one element and reach up to two as you level. Elements: fire, water, wind, earth, light, dark.
- Conflict: guilds fight over food and building resources. Certain monsters drop very valuable loot. Guilds race to kill them, then must get the loot back to the guild home base while others may lie in wait.
- Map: decently sized and fun at launch, and grows with the active player count. Regions such as mountains, snow and deep forest each have their own loot and monsters, and players face that region's elements.
- Climate: without suitable clothing (for example warm clothes in snow) the climate affects the player. Same for other biomes.

## Suggestions (not decided)

- Allow dabbling in another path later; make light and dark rare or earned.
- The second class is weaker than a specialist's.
- Valuable loot slows the carrier or marks them on the map.
- Cold drains stamina; climate gear is craftable.

## Not yet discussed

- Story or bigger threat.
- Playable races.
- Guild size and base raiding.
- Day/night and seasons.

---

# Fourth brainstorm (2026-12-24, "Brainstorm the game design" thread)

Source: voice call with Scott. Speech recognition may have misheard details.
Where this section differs from an earlier one, this section is newer.

## Scott's decisions

**Magic**
- The player picks any spawn town. That town sets the starting element if they play a mage.
- Mages have a range of spells, some stronger than others, with cooldowns and casting times.
- Fireball is the strongest: hits the whole body, long cooldown, hard to cast so others can prepare. A direct hit badly wounds; it does not kill outright.
- Lower-level spells mostly wear down weapon, shield or armor durability (details later).
- Ice on the ground slows footwork (trap someone, or buy time to channel). Wind affects speed or dodging.

**Races**
- Playable: human, elf, dwarf, orc, with different body sizes and give and take.
- Orc: strongest at level 1. Elf: very fast. Human: balanced. Dwarf: smaller target (orc strength on top would be too much).
- Race edges stack on top of the level advantage.
- Goblins, giants, dragons and other mythical creatures are in the world.

**World, war and story**
- A common enemy: a demon lord. Demon territory in the west, safe side in the east.
- Snow biome in the north, jungle/forest in the south.
- A constant battle line that players fight over (players push it).
- Four generals, each commanding an army on a different stretch of the front.
- Loot and monster difficulty scale up with distance from spawn towns, toward the front.
- Guilds can work together to take land, then decide themselves whether to share it or fight over it.
- When the demon lord is beaten, the world moves on. Winners get land, titles, unique looks, names on a monument, and a money reward (in-game gold first).

**Groups and raids**
- Solo, team or guild (pick one). Guild cap 50; each size has its own strengths and weaknesses.
- Base raids happen inside raid windows. Sneak attacks allowed; no required declaration of war.

**Time**
- Two-hour days, realistic moon cycle; new moon is much darker and good for attacks.
- Some types should do better in the dark (for example, an assassin buff).

**Progression and player killing**
- Experience points plus improvement by using a skill. Level 1 against level 80 should be unfair.
- Attacking lower-level players is allowed but not worth it: poor loot and an XP deduction.
- Others can collect a bounty on a marked attacker, who drops everything on death.

**Death and combat**
- Respawn at the nearest camp or guild base you hold.
- Disarm move: about 50% chance when it hits the sword.
- Shield covers one spot and must be moved to meet the attack.
- Last stand is in: boosted speed and strength for a limited time.
- Tutorial: NPC trainer teaches the basics, then learn against low-level monsters.

**Money and build order**
- Start with as little out of pocket as possible. In-game gold first; earning real money is a goal for later, funded first by a share of sales.
- Finish planning first, then build the duel arena.

## Suggestions (not decided)

- Second element comes from travel or achievement, not the spawn town.
- Fireball: interrupted if the mage is hit; can be rolled away from or taken on a shield; burns all armor and starts bleeding. Give frozen players a way out.
- Dwarf: short reach, slower. Elf: bleeds out faster. Orc: biggest target, low stamina.
- Generals are fire, water, wind, earth; demon lord is dark; light hurts him most. Ignored generals push harder. Open with one or two generals at launch. Each fallen general opens a path west.
- Six spawn towns down the east edge; starting towns can never fall.
- Land claimed by planting a banner and holding it; upkeep in food and building resources.
- Teams of 2 to 6, cannot hold land, can be hired by guilds.
- Raid windows in busy evening hours, changes take about a week; raids take only part of storage; front land open any time.
- Assassin night buff is stealth, not damage. Torches and light magic counter the dark. Hide distant players at night.
- Seasons: one per 3 moon cycles (about a real week), changing the war; a new general each game year (not answered).
- Level gap: within ~10 skill decides, 10 to 30 the weaker can still win, far above that the veteran wins.
- Outlaw mark: red name, shown on map, spawn guards attack, bounty paid from the outlaw's own gold, clears only with time played; self-defense never marks.
- Short wait and weakness after respawn.
- Disarm odds shift with stamina (~30% fresh, ~70% exhausted).
- Shield costs no sword durability, stops arrows and fireballs, wears like armor.
- Last stand: ~10 seconds, once per fight, die unless patched up; no last stand from a heart strike.
- War should take the server months; freed west becomes land for guilds to contest.
- Real money: later arena tournaments, looks-only trading; lawyer review before any payouts; never sell power.
- Build order: duel arena, small raid, one stretch of front, full war.

## Open questions

- Light and dark magic: can players start with them?
- Seasons: should they change gameplay?
- Guild upkeep numbers, crafting.
- How long last stand lasts.
