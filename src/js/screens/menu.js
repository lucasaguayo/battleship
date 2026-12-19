import * as dom from '../dom.js';
import { show } from '../session.js';

// Main menu: choose a game mode and start.
// onStart(mode) is called with 'computer' or 'two-player'.
export function initMenu({ onStart }) {
  const modeButtons = [...document.querySelectorAll('[data-mode]')];
  const startGame = dom.byId('start-game');
  const menuHint = dom.byId('menu-hint');

  let selectedMode = null;

  modeButtons.forEach((button) => {
    button.addEventListener('click', () => {
      selectedMode = button.dataset.mode;
      dom.setPressed(modeButtons, 'mode', selectedMode);
      startGame.disabled = false;
      dom.setText(
        menuHint,
        selectedMode === 'computer'
          ? 'You will face the computer.'
          : 'Two players, one device (boards are hidden between turns).'
      );
    });
  });

  startGame.addEventListener('click', () => {
    if (selectedMode) onStart(selectedMode);
  });
}

export function showMenu() {
  show('menu');
}
