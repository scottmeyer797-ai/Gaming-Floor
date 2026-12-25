// Who can fight. Names, looks and temper are placeholders of mine; races and weapon types follow the design notes.
export const ROSTER = {
  ren:    { name: 'Ren', race: 'human', weapon: 'long', sign: '旅', title: 'Wanderer', color: '#5b8cff', trail: ['#a9d4ff', '#3f7dff'], line: 'Every road ends at a sword.' },
  sylwen: { name: 'Sylwen', race: 'elf', weapon: 'thin', sign: '疾', title: 'Swift blade of the elves', color: '#35c48c', trail: ['#c4ffe6', '#22b07e'], line: 'You will not see the cut.' },
  borin:  { name: 'Borin', race: 'dwarf', weapon: 'great', sign: '鋼', title: 'Dwarf of the deep forge', color: '#e08a3c', trail: ['#ffe0b0', '#e07a2c'], line: 'My sword is taller than me. So is my temper.' },
  garrok: { name: 'Garrok', race: 'orc', weapon: 'great', sign: '猛', title: 'Orc warbreaker', color: '#8fc24a', trail: ['#e9ffb0', '#7fae2a'], line: 'Stand still. It is quicker.' },
  alden:  { name: 'Alden', race: 'human', weapon: 'long', sign: '師', title: 'Master of the arena', color: '#7fb08c', trail: ['#e6f2dc', '#7fae8a'], line: 'Come. Show me your guard.' },
  herald: { name: 'The Herald', race: 'human', weapon: 'long', sign: '魔', title: 'Champion of the demon lord', color: '#ff4a3a', trail: ['#ffb08a', '#ff2a2a'], line: 'East or west, all blood is red.' },
};
export const PLAYABLE = ['ren', 'sylwen', 'borin', 'garrok'];
// The ladder. tell > 1 makes their strikes slower and easier to read; blood scales how much they can lose.
export const LADDER = [
  { who: 'alden', temper: 'trainer', tell: 2.5, level: 8 }, { who: 'borin', temper: 'dwarf', tell: 1.85, level: 9 }, { who: 'sylwen', temper: 'elf', tell: 2.0, level: 10 }, { who: 'garrok', temper: 'orc', tell: 1.32, level: 11 }, { who: 'herald', temper: 'herald', tell: 1.65, level: 12 },
];
export const DIFFICULTY = { easy: { name: 'Easy', tell: 1.28, react: 1.35, level: -3, note: 'Slow, clear strikes' }, normal: { name: 'Normal', tell: 1, react: 1, level: 0, note: 'As designed' }, hard: { name: 'Hard', tell: 0.8, react: 0.85, level: 3, note: 'Fast strikes, many feints' } };
