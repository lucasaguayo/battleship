import { showScreen } from './dom.js';

// State shared by every screen. Anything that only one screen cares about
// (hover position, round counter, timers...) lives inside that screen's module.
export const session = {
  game: null, // current GameController
  screen: 'menu', // name of the visible screen
};

export function show(screen) {
  session.screen = screen;
  showScreen(screen);
}
