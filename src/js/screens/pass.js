import * as dom from '../dom.js';
import { show } from '../session.js';

// "Pass the device" screen. It has no game logic: it just hides everything
// until the next player confirms, then runs the callback it was given.
let els = null;
let onReady = null;

export function initPass() {
  els = {
    title: dom.byId('pass-title'),
    text: dom.byId('pass-text'),
    ready: dom.byId('pass-ready'), // button
  };

  // The callback is called when the button is clicked.
  els.ready.addEventListener('click', () => {
    const callback = onReady;
    onReady = null;
    if (callback) callback();
  });
}

// showPass assigns the new callback to onReady each time the screen is opened.
export function showPass({ title, text, button, onReady: callback }) {
  dom.setText(els.title, title);
  dom.setText(els.text, text);
  dom.setText(els.ready, button);
  onReady = callback;
  show('pass');
}
