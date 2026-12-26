// Who can fight. Names, looks and temper are placeholders of mine; races and weapon types follow the design notes.
export const ROSTER = {
  ren:    { name: 'Ren', race: 'human', weapon: 'long', sign: '旅', title: 'Wanderer', color: '#5b8cff', trail: ['#a9d4ff', '#3f7dff'], line: 'Every road ends at a sword.' },
  sylwen: { name: 'Sylwen', race: 'elf', weapon: 'thin', sign: '疾', title: 'Swift blade of the elves', color: '#35c48c', trail: ['#c4ffe6', '#22b07e'], line: 'You will not see the cut.' },
  borin:  { name: 'Borin', race: 'dwarf', weapon: 'great', sign: '鋼', title: 'Dwarf of the deep forge', color: '#e08a3c', trail: ['#ffe0b0', '#e07a2c'], line: 'My sword is taller than me. So is my temper.' },
  garrok: { name: 'Garrok', race: 'orc', weapon: 'great', sign: '猛', title: 'Orc warbreaker', color: '#8fc24a', trail: ['#e9ffb0', '#7fae2a'], line: 'Stand still. It is quicker.' },
  alden:  { name: 'Alden', race: 'human', weapon: 'long', sign: '師', title: 'Master of the arena', color: '#7fb08c', trail: ['#e6f2dc', '#7fae8a'], line: 'Come. Show me your guard.' },
  // The skins Scott approved as paintings. All of them fight with the human numbers, so a skin is looks only. Names are placeholders of mine.
  crimson: { name: 'Kaede', race: 'human', weapon: 'long', sign: '紅', title: 'Red wind of the greenwood', color: '#3fae6a', trail: ['#ffc0a0', '#e0443c'], line: 'Try to keep up.', skin: true, art: '2' },
  brawler: { name: 'Baldur', race: 'human', weapon: 'great', sign: '剛', title: 'Quilted brawler', color: '#d9a238', trail: ['#ffe6a8', '#d9a238'], line: 'I had breakfast. You had courage.', skin: true, art: '3' },
  courier: { name: 'Yuki', race: 'human', weapon: 'thin', sign: '使', title: 'Courier of the violet hood', color: '#8a78f0', trail: ['#e4dcff', '#7a68e8'], line: 'I will be quick. I have deliveries.', skin: true, art: '4' },
  winter: { name: 'Eirlys', race: 'human', weapon: 'thin', sign: '雪', title: 'White coat of winter', color: '#e04450', trail: ['#ffffff', '#d0303c'], line: 'You are already cold.', skin: true, art: '5' },
  saint: { name: 'Amara', race: 'human', weapon: 'long', sign: '聖', title: 'Veiled saint of the dunes', color: '#f0b050', trail: ['#fff0c8', '#f09030'], line: 'The sand keeps every name.', skin: true, art: '8' },
  umbra: { name: 'Umbra', race: 'human', weapon: 'thin', sign: '影', title: 'Hooded mage of the violet flame', color: '#a060ff', trail: ['#f0c8ff', '#9a40ff'], line: 'Come closer. The dark does not bite.', skin: true, art: '1a' },
  nocturne: { name: 'Nocturne', race: 'human', weapon: 'long', sign: '夜', title: 'Night walker of the violet flame', color: '#7c6cff', trail: ['#dcd4ff', '#7040ff'], line: 'I have been waiting in your shadow.', skin: true, art: '1b' },
  drift: { name: 'Hayate', race: 'human', weapon: 'long', sign: '疾', title: 'Wanderer of the rope', color: '#a8a4dc', trail: ['#f0ecff', '#8a80d8'], line: 'The wind goes first. I follow.', skin: true, art: '6a' },
  gale: { name: 'Shigure', race: 'human', weapon: 'long', sign: '嵐', title: 'Blade of the storm cloth', color: '#6a90e0', trail: ['#d8e8ff', '#5078e0'], line: 'Do not blink.', skin: true, art: '6b' },
  warden: { name: 'Rurik', race: 'human', weapon: 'great', sign: '鉄', title: 'Scarred warden of the pass', color: '#e0803c', trail: ['#ffd8a0', '#e0702c'], line: 'Nobody comes through here.', skin: true, art: '7a' },
  marshal: { name: 'Osric', race: 'human', weapon: 'great', sign: '狼', title: 'Marshal of the wolf fur', color: '#5c9ce0', trail: ['#d0e8ff', '#4080d8'], line: 'I have buried better swords than yours.', skin: true, art: '7b' },
  herald: { name: 'The Herald', race: 'human', weapon: 'long', sign: '魔', title: 'Champion of the demon lord', color: '#ff4a3a', trail: ['#ffb08a', '#ff2a2a'], line: 'East or west, all blood is red.' },
};
export const PLAYABLE = ['ren', 'sylwen', 'borin', 'garrok', 'crimson', 'brawler', 'courier', 'winter', 'saint', 'umbra', 'nocturne', 'drift', 'gale', 'warden', 'marshal'];
// The ladder. tell > 1 makes their strikes slower and easier to read; blood scales how much they can lose.
export const LADDER = [
  { who: 'alden', temper: 'trainer', tell: 2.5, level: 8 }, { who: 'borin', temper: 'dwarf', tell: 1.85, level: 9 }, { who: 'sylwen', temper: 'elf', tell: 2.0, level: 10 }, { who: 'garrok', temper: 'orc', tell: 1.32, level: 11 }, { who: 'herald', temper: 'herald', tell: 1.65, level: 12 },
];
export const DIFFICULTY = { easy: { name: 'Easy', tell: 1.28, react: 1.35, level: -3, note: 'Slow, clear strikes' }, normal: { name: 'Normal', tell: 1, react: 1, level: 0, note: 'As designed' }, hard: { name: 'Hard', tell: 0.8, react: 0.85, level: 3, note: 'Fast strikes, many feints' } };
