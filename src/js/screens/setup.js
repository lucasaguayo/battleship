import * as dom from '../dom.js';
import { GameController } from '../game.js';
import { Ship } from '../ship.js';
import { session, show } from '../session.js';
import { showPass } from './pass.js';

// Ship placement screen. In two-player mode it runs twice (once per player),
// with a "pass the device" screen in between.
let els = null;
let onBattleReady = null;

// Placement state for the player currently placing ships.
let setup = null;

// Returns an object with the details of the initial configuration.
// The returned object is what will be assigned to the `setup` variable.
function freshSetup(playerIndex) {
  const slots = session.game.players[playerIndex].gameboard
    .generateShips()
    .map((ship) => ({ length: ship.length, placed: false }));

  return {
    playerIndex,
    slots,
    selected: 0,
    orientation: 'horizontal',
    hover: null,
  };
}

function firstUnplaced(slots) {
  return slots.findIndex((slot) => !slot.placed);
}

function confirmLabel() {
  if (session.game.mode === 'two-player' && setup.playerIndex === 0) {
    return 'Confirm fleet - Pass device to Player 2';
  }
  return 'Start battle';
}

function render() {
  const { game } = session;
  const player = game.players[setup.playerIndex];

  dom.renderBoard(els.board, player.gameboard, {
    showShips: true,
    enabled: true,
  });
  dom.renderShipList(els.shipList, setup.slots, setup.selected);
  dom.setPressed(els.orientationButtons, 'orientation', setup.orientation);
  dom.setText(
    els.player,
    game.mode === 'two-player' ? `Player ${setup.playerIndex + 1}` : ''
  );
  dom.setText(els.status, '');
  dom.setText(els.confirm, confirmLabel());
  els.confirm.disabled = !game.isFleetPlaced(player);

  if (setup.hover) previewAt(setup.hover);
}

function previewAt(position) {
  setup.hover = position;

  if (!position || setup.selected < 0) {
    dom.clearPlacementPreview(els.board);
    return;
  }

  const { gameboard } = session.game.players[setup.playerIndex];
  const { length } = setup.slots[setup.selected];
  const { row, col } = position;

  dom.setPlacementPreview(
    els.board,
    gameboard.getShipCoordinates(length, row, col, setup.orientation),
    gameboard.canPlaceShip(length, row, col, setup.orientation)
  );
}

function placeSelectedShip({ row, col }) {
  if (setup.selected < 0) return;

  const slot = setup.slots[setup.selected];
  const { gameboard } = session.game.players[setup.playerIndex];
  const placed = gameboard.placeShip(
    new Ship(slot.length),
    row,
    col,
    setup.orientation
  );

  if (!placed) {
    dom.setText(
      els.status,
      "That ship doesn't fit there. Try another spot or rotate it."
    );
    return;
  }

  slot.placed = true;
  setup.selected = firstUnplaced(setup.slots);
  render();
}

function setOrientation(orientation) {
  setup.orientation = orientation;
  render();
}

function confirmFleet() {
  const { game } = session;

  // Two players: the first player hands the device over before the second
  // one places their ships.
  if (game.mode === 'two-player' && setup.playerIndex === 0) {
    dom.clearBoards(els.board);
    showPass({
      title: 'Pass the device to Player 2',
      text: 'Player 1, your fleet is hidden. Player 2, press the button when you are ready to place your ships.',
      button: "I'm Player 2 — Ready",
      onReady: () => {
        setup = freshSetup(1);
        render();
        show('setup');
      },
    });
    return;
  }

  const result = game.startBattle();
  if (!result.valid) {
    dom.setText(els.status, 'Place all your ships to start.');
    return;
  }

  dom.clearBoards(els.board);

  if (game.mode === 'two-player') {
    showPass({
      title: 'Pass the device to Player 1',
      text: 'Player 2, your fleet is hidden. Player 1, press the button when you are ready to attack.',
      button: "I'm Player 1 — Ready",
      onReady: onBattleReady,
    });
    return;
  }

  onBattleReady();
}

// onBattleReady() is called when every fleet is placed and the battle can start.
export function initSetup({ onBattleReady: callback }) {
  onBattleReady = callback;

  els = {
    player: dom.byId('setup-player'),
    board: dom.byId('setup-board'),
    shipList: dom.byId('ship-list'),
    orientationButtons: [...document.querySelectorAll('[data-orientation]')],
    randomize: dom.byId('randomize'),
    reset: dom.byId('reset-fleet'),
    status: dom.byId('setup-status'),
    confirm: dom.byId('confirm-fleet'),
  };

  els.board.addEventListener('click', (event) => {
    const position = dom.getCellFromEvent(event);
    if (position) placeSelectedShip(position);
  });

  els.board.addEventListener('mouseover', (event) => {
    const position = dom.getCellFromEvent(event);
    if (position) previewAt(position);
  });

  els.board.addEventListener('focusin', (event) => {
    const position = dom.getCellFromEvent(event);
    if (position) previewAt(position);
  });

  els.board.addEventListener('mouseleave', () => previewAt(null));

  els.shipList.addEventListener('click', (event) => {
    const item = event.target.closest('.ship-item');
    if (!item) return;

    const index = Number(item.dataset.index);
    if (setup.slots[index].placed) return;

    setup.selected = index;
    render();
  });

  els.orientationButtons.forEach((button) => {
    button.addEventListener('click', () =>
      setOrientation(button.dataset.orientation)
    );
  });

  document.addEventListener('keydown', (event) => {
    if (session.screen !== 'setup' || event.repeat) return;
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    if (event.key === 'r' || event.key === 'R') {
      setOrientation(
        setup.orientation === 'horizontal' ? 'vertical' : 'horizontal'
      );
    }
  });

  els.randomize.addEventListener('click', () => {
    session.game.randomizeFleet(setup.playerIndex);
    setup.slots.forEach((slot) => {
      slot.placed = true;
    });
    setup.selected = -1;
    render();
  });

  els.reset.addEventListener('click', () => {
    session.game.players[setup.playerIndex].gameboard.resetBoard();
    setup = freshSetup(setup.playerIndex);
    render();
  });

  els.confirm.addEventListener('click', confirmFleet);
}

// Creates a new game in the given mode and opens the placement screen.
export function startSetup(mode) {
  session.game = new GameController(mode);
  setup = freshSetup(0);
  render();
  show('setup');
}
