// Every place a duel can be fought in. Names are placeholders. `make` builds it; Dawnline is the first arena and stays as it was.
import { Arena } from '../arena.js'; import { world } from '../../engine/toon.js'; import { Venue, light } from './venue.js'; import { Moonwell } from './moon.js'; import { DragonGrave } from './forge.js'; import { Heavenreach } from './heaven.js'; import { Rootheart } from './rootheart.js'; import { CrownOfFrost } from './frost.js'; import { ThousandSwords } from './swords.js';
export const ARENAS = [
  { id: 'moon', name: 'Moonwell Shrine', vibe: 'Night on a still lake. A huge moon behind a red shrine gate, cherry trees and paper lanterns.', make: Moonwell },
  { id: 'forge', name: 'Dragon’s Grave', vibe: 'Inside a dead dragon’s ribs above a lake of lava. Its skull still breathes fire.', make: DragonGrave },
  { id: 'heaven', name: 'Heavenreach', vibe: 'A marble court above the clouds, with floating islands, waterfalls and a sky castle.', make: Heavenreach },
  { id: 'root', name: 'Rootheart', vibe: 'A hidden glade under giant trees, with glowing mushrooms and old standing stones.', make: Rootheart },
  { id: 'frost', name: 'Crown of Frost', vibe: 'A frozen lake under the northern lights, ringed by ice crystals and a frozen king.', make: CrownOfFrost },
  { id: 'swords', name: 'Field of a Thousand Swords', vibe: 'An old battlefield of white grass and a blood-red sun, planted with a thousand blades.', make: ThousandSwords },
  { id: 'dawn', name: 'Dawnline', vibe: 'The first arena: a stadium at sunrise, with a crowd.', make: Arena },
];
export const arenaById = id => ARENAS.find(a => a.id === id) || ARENAS[0];
// Dawnline has no clean-up of its own, so give its graphics memory back here
function retire(old, scene, stage) { stage.before = null; scene.remove(old.group); old.marks?.rt.dispose(); const seen = new Set(), drop = x => { if (x && !seen.has(x)) { seen.add(x); x.dispose?.(); } }; old.group.traverse(o => { drop(o.geometry); for (const m of [o.material].flat()) if (m) { for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture && !Object.values(world).includes(u)) drop(u.value); drop(m); } }); }
// takes the old arena down and builds the new one; resolves when it can be drawn
export async function openArena(id, scene, stage, old) {
  if (old) old instanceof Venue ? old.dispose() : retire(old, scene, stage); const A = arenaById(id); if (A.make === Arena) light(stage); const a = new A.make(scene, stage); a.id = A.id; await a.ready; a.settings ||= {}; return a;
}
