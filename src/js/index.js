import '../css/style.css';
import { initMenu, showMenu } from './screens/menu.js';
import { initSetup, startSetup } from './screens/setup.js';
import { initPass } from './screens/pass.js';
import { initBattle, startBattle } from './screens/battle.js';

// Each screen owns its elements, listeners and state. This file only wires
// them together: it decides which screen comes after which.
initPass();
initMenu({ onStart: startSetup });
initSetup({ onBattleReady: startBattle });
initBattle({ onPlayAgain: startSetup, onMenu: showMenu });

showMenu();
