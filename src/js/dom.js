// DOM helpers. This module only draws state and reports clicks.

const COLUMN_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SVG_NS = 'http://www.w3.org/2000/svg';
const EXPLOSION_PATH =
  'M12 2 L14.2 8.3 L20 5 L16.7 10.8 L23 12 L16.7 13.2 L20 19 L14.2 15.7 ' +
  'L12 22 L9.8 15.7 L4 19 L7.3 13.2 L1 12 L7.3 10.8 L4 5 L9.8 8.3 Z';

const ATTACKED_STATES = ['miss', 'hit', 'sunk'];
const SHIP_STATES = ['ship', 'hit', 'sunk'];

export const byId = (id) => document.getElementById(id);

function create(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

// (row 0, col 0) -> "A1"
export function coordLabel(row, col) {
  return `${COLUMN_LETTERS[col]}${row + 1}`;
}

// --- Helpers ---
export function showScreen(name) {
  document.querySelectorAll('[data-screen]').forEach((screen) => {
    screen.hidden = screen.dataset.screen !== name;
  });

  document
    .querySelector(`[data-screen="${name}"] [data-autofocus]`)
    ?.focus({ preventScroll: true });
}

export function setText(element, text) {
  element.textContent = text;
}

export function setHidden(element, hidden) {
  element.hidden = hidden;
}

// Marks as pressed the button whose data-<attribute> equals value.
export function setPressed(buttons, attribute, value) {
  buttons.forEach((button) => {
    button.setAttribute(
      'aria-pressed',
      String(button.dataset[attribute] === value)
    );
  });
}

// Empties containers so that no board stays in the DOM
// (e.g. while the device is being passed to the other player).
export function clearBoards(...containers) {
  containers.forEach((container) => container.replaceChildren());
}

// --- Board rendering ---
function createExplosionIcon() {
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'cell__icon');
  svg.setAttribute('aria-hidden', 'true');

  const path = document.createElementNS(SVG_NS, 'path');
  path.setAttribute('d', EXPLOSION_PATH);
  path.setAttribute('fill', 'currentColor');

  svg.append(path);
  return svg;
}

function cellDescription(state, revealed) {
  if (state === 'empty' || state === 'ship') {
    if (!revealed) return 'unknown';
    return state === 'ship' ? 'ship' : 'empty';
  }

  return state === 'sunk' ? 'sunk ship' : state;
}

function createCell(gameboard, row, col, { showShips, enabled, last }) {
  const state = gameboard.getCellState(row, col);
  const attacked = ATTACKED_STATES.includes(state);
  const interactive = enabled && !attacked;

  // If a cell has already been attacked,
  // it is rendered as a `div` instead of a `button`.
  const cell = create(interactive ? 'button' : 'div', 'cell');
  if (interactive) {
    cell.type = 'button';
  } else {
    cell.setAttribute('role', 'img');
  }

  cell.dataset.row = row;
  cell.dataset.col = col;
  cell.dataset.state = state;
  cell.setAttribute(
    'aria-label',
    `${coordLabel(row, col)}: ${cellDescription(state, showShips)}`
  );

  // Ships are drawn on your own board;
  // on the enemy board only sunk ships are revealed.
  if (SHIP_STATES.includes(state) && (showShips || state === 'sunk')) {
    const segment = gameboard.getShipSegment(row, col);
    cell.classList.add(
      'is-ship',
      `seg-${segment.orientation}`,
      `pos-${segment.position}`
    );
  }

  if (state === 'hit' || state === 'sunk') {
    cell.classList.add('is-hit');
    cell.append(createExplosionIcon());
  }

  if (state === 'sunk') cell.classList.add('is-sunk');

  if (state === 'miss') {
    cell.classList.add('is-miss');
    cell.append(create('span', 'cell__miss'));
  }

  if (last && last.row === row && last.col === col) {
    cell.classList.add('is-last');
  }

  return cell;
}

// Options:
//   showShips: draw intact ships (your own board).
//   enabled:   unattacked cells are clickable buttons.
//   last:      { row, col } of the most recent shot, to highlight it.
export function renderBoard(container, gameboard, options = {}) {
  const { showShips = false, enabled = false, last = null } = options;
  const { size } = gameboard;

  const board = create('div', 'board');
  board.style.setProperty('--size', size);

  const columns = create('div', 'board__cols');
  for (let col = 0; col < size; col++) {
    columns.append(create('span', 'board__label', COLUMN_LETTERS[col]));
  }

  const rows = create('div', 'board__rows');
  for (let row = 0; row < size; row++) {
    rows.append(create('span', 'board__label', String(row + 1)));
  }

  const grid = create('div', 'board__grid');
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      grid.append(
        createCell(gameboard, row, col, { showShips, enabled, last })
      );
    }
  }

  board.append(columns, rows, grid);
  container.replaceChildren(board);
}

// Returns { row, col } for a click/hover on an interactive cell, or null.
export function getCellFromEvent(event) {
  const cell =
    event.target instanceof Element
      ? event.target.closest('button.cell')
      : null;

  if (!cell) return null;

  return { row: Number(cell.dataset.row), col: Number(cell.dataset.col) };
}

// --- Ship placement ---
export function clearPlacementPreview(container) {
  container
    .querySelectorAll('.is-preview, .is-preview-invalid')
    .forEach((cell) =>
      cell.classList.remove('is-preview', 'is-preview-invalid')
    );
}

export function setPlacementPreview(container, coords, valid) {
  clearPlacementPreview(container);

  coords.forEach(([row, col]) => {
    const cell = container.querySelector(
      `.cell[data-row="${row}"][data-col="${col}"]`
    );
    cell?.classList.add(valid ? 'is-preview' : 'is-preview-invalid');
  });
}

// slots: [{ length, placed }]
export function renderShipList(container, slots, selectedIndex) {
  const items = slots.map((slot, index) => {
    const item = create('li');
    const button = create('button', 'ship-item');
    button.type = 'button';
    button.dataset.index = index;
    button.disabled = slot.placed;
    button.setAttribute(
      'aria-label',
      `${slot.length}-cell ship${slot.placed ? ' (placed)' : ''}`
    );
    button.setAttribute('aria-pressed', String(index === selectedIndex));

    if (slot.placed) button.classList.add('is-placed');
    if (index === selectedIndex) button.classList.add('is-selected');

    const bar = create('span', 'ship-bar');
    bar.style.setProperty('--len', slot.length);

    button.append(bar, create('span', 'ship-item__len', String(slot.length)));
    item.append(button);
    return item;
  });

  container.replaceChildren(...items);
}
