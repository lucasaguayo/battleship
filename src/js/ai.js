// Computer opponent strategy ("hunt and target").
//
// These are pure functions: they only read a Gameboard through its public
// methods and never modify it. They return the [row, col] to attack next.
//
// The rules:
//   1. If a ship has been hit but is still afloat, keep attacking around it:
//        - two or more hits in a line -> continue along that line (both ends)
//        - otherwise                  -> try the four adjacent cells
//   2. Otherwise, hunt: attack a random cell that was not attacked yet.
//
// The list of cells to try next is recalculated from the board every turn
// instead of being stored. That way it can never go stale: when a ship sinks
// its cells stop being "wounded" on their own, adjacent ships are handled
// naturally and there is nothing to reset when a new game starts.
//
// Fairness: the AI only inspects cells that were already attacked, exactly
// what a human player can see. It never peeks at unattacked cells.

const LINE_DIRECTIONS = [
  [0, 1], // horizontal
  [1, 0], // vertical
];

const ADJACENT_DIRECTIONS = [
  [-1, 0], // up
  [1, 0], // down
  [0, -1], // left
  [0, 1], // right
];

// Creates a key for a cell so it can be stored in a Map.
const keyOf = (row, col) => `${row},${col}`;

// Returns a random cell from the list of available cells.
function pick(list, rng) {
  return list[Math.floor(rng() * list.length)];
}

// A cell can be attacked if it is inside the board and was not attacked yet.
function isAvailable(board, row, col) {
  return board.isWithinBounds(row, col) && !board.hasBeenAttacked(row, col);
}

// Returns an array containing the unattacked coordinates on the enemy board (for the computer).
export function getAvailableCoordinates(board) {
  const available = [];

  for (let row = 0; row < board.size; row++) {
    for (let col = 0; col < board.size; col++) {
      if (!board.hasBeenAttacked(row, col)) available.push([row, col]);
    }
  }

  return available;
}

// Searches for any cell that has not yet been attacked. Returns null if none remain.
export function chooseRandomTarget(board, rng = Math.random) {
  const available = getAvailableCoordinates(board);
  return available.length > 0 ? pick(available, rng) : null;
}

// Gets the cells with shots that resulted in a 'hit'.
// Cells of a sunk ship are reported as 'sunk', so they are left out.
function getWoundedCells(board) {
  const wounded = [];

  for (let row = 0; row < board.size; row++) {
    for (let col = 0; col < board.size; col++) {
      // Only ask about cells already attacked.
      if (
        board.hasBeenAttacked(row, col) &&
        board.getCellState(row, col) === 'hit'
      ) {
        wounded.push([row, col]);
      }
    }
  }

  return wounded;
}

// It finds the endpoints of 2 or more cells with a 'hit' that are aligned in a row or column.
function getLineTargets(board, wounded, isWounded) {
  const targets = new Map();

  for (const [row, col] of wounded) {
    for (const [dRow, dCol] of LINE_DIRECTIONS) {
      // If we move to the right (dCol = +1), the previous cell is (row, col - 1).
      // If we move downward (dRow = +1), the previous cell is (row - 1, col).
      // If it is wounded, it means that (row, col) is not the start of the streak,
      // so it skips it and waits until it reaches the first occurrence in the line.
      if (isWounded(row - dRow, col - dCol)) continue;

      let endRow = row;
      let endCol = col;
      let length = 1;

      // As long as the next cell in the direction (dRow, dCol) remains damaged
      while (isWounded(endRow + dRow, endCol + dCol)) {
        endRow += dRow; // We advance the end of the line, row by row...
        endCol += dCol; // ...and column by column.
        length += 1;
      }

      if (length < 2) continue;

      // Now we calculate the endpoints.
      const ends = [
        [row - dRow, col - dCol], // one step back.
        [endRow + dRow, endCol + dCol], // one step forward.
      ];

      for (const [r, c] of ends) {
        // We only add the endpoint if it is within the board and has not yet been attacked.
        if (isAvailable(board, r, c)) targets.set(keyOf(r, c), [r, c]);
      }
    }
  }

  return [...targets.values()];
}

// It seeks to explore around any damaged square (up, down, left, right).
function getAdjacentTargets(board, wounded) {
  const targets = new Map();

  for (const [row, col] of wounded) {
    for (const [dRow, dCol] of ADJACENT_DIRECTIONS) {
      const r = row + dRow;
      const c = col + dCol;

      if (isAvailable(board, r, c)) targets.set(keyOf(r, c), [r, c]);
    }
  }

  return [...targets.values()];
}

// Decides whether to attack a random cell or candidate cells,
// based on whether the previous shot was a 'hit' or not.
export function chooseTarget(board, rng = Math.random) {
  const wounded = getWoundedCells(board);

  if (wounded.length > 0) {
    const woundedKeys = new Set(wounded.map(([row, col]) => keyOf(row, col)));

    // Callback.
    const isWounded = (row, col) => woundedKeys.has(keyOf(row, col));

    const lineTargets = getLineTargets(board, wounded, isWounded);
    const candidates =
      // If there is a sequence of two or more hit cells
      lineTargets.length > 0
        ? // we store the possible endpoints of that sequence.
          lineTargets
        : // otherwise, we store any potential adjacent cells
          getAdjacentTargets(board, wounded);

    // In this way, it prioritizes attacking candidate cells.
    if (candidates.length > 0) return pick(candidates, rng);
  }

  // If it does not encounter any attacked cell, it proceeds to attack a random one.
  return chooseRandomTarget(board, rng);
}
