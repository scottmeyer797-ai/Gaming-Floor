// What the weapon moves page shows. Each clip: [series, sakugabooru post, from second, what was studied]
window.TITLE = 'Duel arena weapon moves';
window.GROUPS = [
  ['Bow', [
    ['bow-stand', 'Ready with the bow', 'An arrow on the string, the bow held low.'], ['bow-walk', 'Moving with the bow', 'Forward and back without losing the aim.'],
    ['bow-shot', 'Aimed shot', 'Arrow out of the quiver, full draw, release.'], ['bow-quick', 'Quick shots', 'Arrow after arrow.'],
    ['bow-charge', 'Charged shot', 'A slow full draw while the arrow fills with magic.'], ['bow-strafe', 'Shooting on the move', 'Two shots without standing still.'],
    ['bow-leap', 'Jump-back shot', 'Makes room and shoots from the air.'], ['bow-rain', 'Arrow rain', 'Shot into the sky, down on the enemy.'],
    ['bow-melee', 'Block and hit with the bow', 'When the enemy gets too close.'], ['bow-dodge', 'Dodge', 'Out of the way of an arrow.'], ['bow-draw', 'Take out the bow', 'Off the back, first arrow on the string.'], ['bow-win', 'Victory pose', ''],
  ]],
  ['Knives', [
    ['knife-stand', 'Ready with two knives', 'One held forward, one held backward.'], ['knife-sneak', 'Sneaking', 'Low and quiet.'],
    ['knife-slash', 'Double slash', 'Right, then left.'], ['knife-flurry', 'Flurry', 'A storm of short cuts.'], ['knife-lunge', 'Dash stab', 'Straight at the heart.'],
    ['knife-back', 'Stab from behind', 'The attack the assassin lives for.'], ['knife-throw', 'Throwing knives', ''], ['knife-plunge', 'Leaping stab', 'Both knives come down together.'],
    ['knife-dodge', 'Dodge', 'Under the sword.'], ['knife-parry', 'Block and strike back', 'Catches the sword between the knives.'], ['knife-draw', 'Draw the knives', ''], ['knife-win', 'Victory pose', ''],
  ]],
  ['Mage', [
    ['mage-stand', 'Ready with the staff', ''], ['mage-walk', 'Moving', 'The anime mage glides.'], ['mage-bolt', 'Staff bolt', 'The basic spell.'], ['mage-hand', 'Bare-hand spell', 'Cast with the free hand.'],
    ['mage-charge', 'Charged spell', 'Gathers power, then one big blast.'], ['mage-sweep', 'Wave', 'A wide arc of magic in front.'], ['mage-slam', 'Ground spell', 'The staff hits the floor and magic bursts up under the enemy.'],
    ['mage-ward', 'Magic shield', 'Stops a spell.'], ['mage-strike', 'Hit with the staff', 'When the enemy gets too close.'], ['mage-empty', 'Out of mana', 'The spell dies and the mage has to catch their breath.'],
    ['mage-dodge', 'Dodge', 'The anime one vanishes and appears somewhere else.'], ['mage-draw', 'Take out the staff', ''], ['mage-win', 'Victory pose', ''],
  ]],
  ['Sword and shield', [
    ['shield-stand', 'Ready behind the shield', ''], ['shield-walk', 'Moving behind the shield', ''], ['shield-block', 'Block', 'Two cuts for ours, one huge blow for the anime one.'], ['shield-parry', 'Knock the sword away', 'Opens the enemy up, then strikes.'],
    ['shield-bash', 'Shield bash', ''], ['shield-cut', 'Two cuts', 'From behind the shield.'], ['shield-thrust', 'Thrust', 'Over the rim of the shield.'], ['shield-dodge', 'Against an arrow', 'Stopped with the shield.'], ['shield-draw', 'Take out sword and shield', ''], ['shield-win', 'Victory pose', ''],
  ]],
  ['Reactions, for every fighter', [
    ['react-arrow', 'Hit by an arrow', 'The fighter in front is the one being hit.'], ['react-spell', 'Blown back by a spell', ''], ['react-back', 'Stabbed from behind', ''], ['react-dodge', 'Against an arrow', 'Ours leans away. The anime one cuts it out of the air.'],
    ['react-swap', 'Switch from sword to bow', ''], ['react-deathArrow', 'Killed by an arrow', ''],
  ]],
  ['How each kind of magic looks', ['fire', 'water', 'wind', 'earth', 'lightning', 'light', 'dark'].map(e => ['spell-' + e, e[0].toUpperCase() + e.slice(1) + ' magic', 'The charged spell in this element. Keep it, or ask for a redo.'])],
];
window.CLIPS = {
  'bow-stand': ['Tsurune', 60332, 8, 'the upright, unhurried bearing of a trained archer'], 'bow-walk': ['Arslan Senki', 88047, 0, 'running low with the bow flat'], 'bow-shot': ['Goblin Slayer', 60205, 0, 'the long still aim, then the string gone in one frame'], 'bow-quick': ['Arslan Senki', 88047, 4, 'arrow after arrow without lowering the bow'],
  'bow-charge': ['InuYasha', 28577, 1, 'light gathering on the arrowhead before the release'], 'bow-strafe': ['Solo Leveling', 252783, 1, 'low dashes from one side to the other'], 'bow-leap': ['Slayers Try', 136336, 1, 'a tumbling leap backwards through the air'], 'bow-rain': ['Tsurune', 60329, 3, 'both arms high over the head at the start of the draw'],
  'bow-melee': ['The Rising of the Shield Hero 3', 244623, 1, 'a full spin with the weapon held wide'], 'bow-dodge': ['Darker than Black', 110822, 5, 'springing away and landing low on one hand'], 'bow-draw': ['Tsurune', 76143, 3, 'arms opening until the bow is the centre of the picture'], 'bow-win': ['Arslan Senki', 88047, 5, 'turning away and looking back over the shoulder'],
  'knife-stand': ['Solo Leveling', 275615, 7, 'a deep crouch with one blade held back'], 'knife-sneak': ['Spy x Family Code: White', 262228, 1, 'the body thrown forward and the arms trailing'], 'knife-slash': ['Magi', 316859, 0, 'short cuts with the whole back behind them'], 'knife-flurry': ['Arslan Senki', 216268, 0, 'cuts so close together that only the flashes can be read'],
  'knife-lunge': ['DanMachi', 195236, 3, 'one push off the ground, across the clearing in a blink'], 'knife-back': ['Darker than Black', 162800, 37, 'already standing behind them'], 'knife-throw': ['Darker than Black', 106044, 2, 'the throw hidden inside a turn'], 'knife-plunge': ['Fate/stay night: Unlimited Blade Works', 207711, 2, 'coming down on the target from above'],
  'knife-dodge': ['Solo Leveling', 252783, 5, 'bent all the way back, then over the hands'], 'knife-parry': ['Fate/stay night: Unlimited Blade Works', 162432, 1, 'two short blades beating a big weapon aside'], 'knife-draw': ['Fate/stay night: Unlimited Blade Works', 198132, 0, 'arms crossing in front as both blades appear'], 'knife-win': ['Spy x Family Code: White', 262236, 0, 'the blade held up beside a quiet face'],
  'mage-stand': ["Frieren: Beyond Journey's End", 250881, 9, 'still body, only the hair and the light move'], 'mage-walk': ["Frieren: Beyond Journey's End", 241287, 13, 'floating instead of walking'], 'mage-bolt': ["Frieren: Beyond Journey's End", 241287, 3, 'a circle opens, a held breath, then the beam'], 'mage-hand': ['The Rising of the Shield Hero', 113885, 0, 'light packed between the hands and pushed out'],
  'mage-charge': ['Mushoku Tensei II', 258880, 2, 'a ball of fire that keeps growing over the caster'], 'mage-sweep': ['Mushoku Tensei II', 258880, 1, 'the element pulled round the body in a ribbon'], 'mage-slam': ['Slayers Evolution-R', 56828, 8, 'both arms high, then everything straight down'], 'mage-ward': ["Frieren: Beyond Journey's End", 250224, 7, 'magic breaking around one small standing figure'],
  'mage-strike': ['Akatsuki no Yona', 208047, 3, 'a pole spun once and swung up from below'], 'mage-empty': ['Mushoku Tensei', 171089, 1, 'the small figure sinking on their staff'], 'mage-dodge': ["Frieren: Beyond Journey's End", 250881, 6, 'gone in the white, back a moment later'], 'mage-draw': ['Granblue Fantasy', 256865, 0, 'the staff turning in the light before it is caught'], 'mage-win': ['Granblue Fantasy', 256865, 1, 'staff across the shoulders and a wink'],
  'shield-stand': ['The Rising of the Shield Hero', 174694, 0, 'everything low behind the shield'], 'shield-walk': ['The Rising of the Shield Hero', 226320, 1, 'charging with the shield first'], 'shield-block': ['The Rising of the Shield Hero', 113879, 17, 'driven down on one knee and still holding'], 'shield-parry': ['The Rising of the Shield Hero', 214042, 3, 'the shield thrown wide at the moment of contact'],
  'shield-bash': ['Fate/Apocrypha', 190094, 2, 'the face of the shield filling the picture'], 'shield-cut': ['Sword Art Online: Alicization', 84422, 3, 'one cut flowing into a turn and the next'], 'shield-thrust': ['Granblue Fantasy', 218041, 5, 'one long straight line through the enemy'], 'shield-dodge': ['The Rising of the Shield Hero', 113879, 20, 'rolling through and coming up with a cut'], 'shield-draw': ['Granblue Fantasy', 218041, 1, 'the sword knocked once against the shield'], 'shield-win': ['Fate/Apocrypha', 190093, 1, 'sword planted, shield at the side'],
  'react-arrow': ['Darker than Black', 229682, 11, 'spun round by the hit and caught on one knee'], 'react-spell': ['Slayers Try', 136336, 0, 'thrown head over heels, then a long skid'], 'react-back': ['Akatsuki no Yona', 293380, 4, 'the back arched and held, then the answer'], 'react-dodge': ['Fate/stay night: Unlimited Blade Works', 162432, 2, 'cutting shots out of the air'],
  'react-swap': ['Fate/stay night: Unlimited Blade Works', 198132, 3, 'one weapon gone and the next already aimed'], 'react-deathArrow': ['InuYasha', 121447, 8, 'hanging in the air a moment too long, then the drop'],
};
