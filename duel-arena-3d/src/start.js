import { App } from './main.js';
window.game = new App(); window.game.boot().catch(e => { console.error(e); if (!e.told) trouble(e.stack || e); });
