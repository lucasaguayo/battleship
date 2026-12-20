import { Gameboard } from './gameboard';
import { Ship } from './ship';
import {
  chooseRandomTarget,
  chooseTarget,
  getAvailableCoordinates,
} from './ai';

// Random values used to explore every candidate the AI could pick.
const RNG_SAMPLES = [0, 0.2, 0.4, 0.6, 0.8, 0.99];

function attackAll(board, coords) {
  coords.forEach(([row, col]) => board.receiveAttack(row, col));
}

// Every target the AI can return for a board, sampled with several rng values.
function sampleTargets(board) {
  return RNG_SAMPLES.map((value) => chooseTarget(board, () => value));
}

// The AI must only ever return cells from `allowed`.
function expectOnly(board, allowed) {
  sampleTargets(board).forEach((target) => {
    expect(allowed).toContainEqual(target);
  });
}

describe('getAvailableCoordinates', () => {
  test('returns every cell on a fresh board', () => {
    expect(getAvailableCoordinates(new Gameboard())).toHaveLength(100);
  });

  test('leaves out the cells that were already attacked', () => {
    const board = new Gameboard();
    attackAll(board, [
      [0, 0],
      [3, 7],
    ]);

    const available = getAvailableCoordinates(board);

    expect(available).toHaveLength(98);
    expect(available).not.toContainEqual([0, 0]);
    expect(available).not.toContainEqual([3, 7]);
  });
});

describe('chooseRandomTarget', () => {
  test('uses the random value to pick among the available cells', () => {
    const board = new Gameboard();

    expect(chooseRandomTarget(board, () => 0)).toEqual([0, 0]);
    expect(chooseRandomTarget(board, () => 0.99)).toEqual([9, 9]);
  });

  test('skips cells that were already attacked', () => {
    const board = new Gameboard();
    board.receiveAttack(0, 0);

    expect(chooseRandomTarget(board, () => 0)).toEqual([0, 1]);
  });

  test('returns null when every cell was attacked', () => {
    const board = new Gameboard(2);
    attackAll(board, [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]);

    expect(chooseRandomTarget(board)).toBeNull();
  });
});

describe('chooseTarget: hunting', () => {
  test('hunts at random when there are no hits', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(3), 4, 4);

    expect(chooseTarget(board, () => 0)).toEqual([0, 0]);
    expect(chooseTarget(board, () => 0.99)).toEqual([9, 9]);
  });

  test('keeps hunting after misses', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(3), 4, 4);
    attackAll(board, [
      [0, 0],
      [0, 1],
    ]);

    expect(chooseTarget(board, () => 0)).toEqual([0, 2]);
  });

  test('returns null when every cell was attacked', () => {
    const board = new Gameboard(2);
    attackAll(board, [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]);

    expect(chooseTarget(board)).toBeNull();
  });
});

describe('chooseTarget: targeting after a hit', () => {
  test('attacks one of the four adjacent cells after a single hit', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(3), 4, 4); // (4,4) (4,5) (4,6)
    board.receiveAttack(4, 4);

    expectOnly(board, [
      [3, 4],
      [5, 4],
      [4, 3],
      [4, 5],
    ]);
  });

  test('covers all four adjacent cells depending on the random value', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(3), 4, 4);
    board.receiveAttack(4, 4);

    const targets = sampleTargets(board).map(String);

    expect(new Set(targets).size).toBeGreaterThan(1);
  });

  test('never proposes cells outside the board (corner hit)', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(3), 0, 0);
    board.receiveAttack(0, 0);

    expectOnly(board, [
      [0, 1],
      [1, 0],
    ]);
  });

  test('never proposes cells outside the board (bottom-right corner)', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(2), 9, 8);
    board.receiveAttack(9, 9);

    expectOnly(board, [
      [8, 9],
      [9, 8],
    ]);
  });

  test('skips adjacent cells that were already attacked', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(3), 4, 4);
    board.receiveAttack(4, 4);
    attackAll(board, [
      [3, 4],
      [5, 4],
      [4, 3],
    ]); // misses

    expectOnly(board, [[4, 5]]);
  });

  test('a hit that sinks the ship does not trigger targeting', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(1), 4, 4);
    board.receiveAttack(4, 4); // sunk straight away

    expect(chooseTarget(board, () => 0)).toEqual([0, 0]);
    expect(chooseTarget(board, () => 0.99)).toEqual([9, 9]);
  });
});

describe('chooseTarget: following a line', () => {
  test('continues along the row after two aligned hits', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(4), 4, 3); // (4,3) .. (4,6)
    attackAll(board, [
      [4, 4],
      [4, 5],
    ]);

    expectOnly(board, [
      [4, 3],
      [4, 6],
    ]);
  });

  test('continues along the column after two aligned hits', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(4), 3, 2, 'vertical'); // (3,2) .. (6,2)
    attackAll(board, [
      [4, 2],
      [5, 2],
    ]);

    expectOnly(board, [
      [3, 2],
      [6, 2],
    ]);
  });

  test('extends a longer line from either end', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(5), 4, 2); // (4,2) .. (4,6)
    attackAll(board, [
      [4, 3],
      [4, 4],
      [4, 5],
    ]);

    expectOnly(board, [
      [4, 2],
      [4, 6],
    ]);
  });

  test('uses only the open end when the other one is already a miss', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(4), 4, 4); // (4,4) .. (4,7)
    attackAll(board, [
      [4, 3], // miss: water to the left of the ship
      [4, 4],
      [4, 5],
    ]);

    expectOnly(board, [[4, 6]]);
  });

  test('uses only the open end when the line touches the edge of the board', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(4), 4, 0); // (4,0) .. (4,3)
    attackAll(board, [
      [4, 0],
      [4, 1],
    ]);

    expectOnly(board, [[4, 2]]);
  });

  test('falls back to adjacent cells when both ends of a line are blocked', () => {
    // Two vertical ships side by side: the two hits form a horizontal line
    // that is really two different ships.
    const board = new Gameboard();
    board.placeShip(new Ship(3), 3, 4, 'vertical'); // column 4
    board.placeShip(new Ship(3), 3, 5, 'vertical'); // column 5
    attackAll(board, [
      [4, 3], // miss
      [4, 6], // miss
      [4, 4], // hit
      [4, 5], // hit
    ]);

    expectOnly(board, [
      [3, 4],
      [5, 4],
      [3, 5],
      [5, 5],
    ]);
  });
});

describe('chooseTarget: after sinking a ship', () => {
  test('goes back to hunting instead of staying around the sunk ship', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(2), 0, 0);
    attackAll(board, [
      [0, 0],
      [0, 1],
    ]); // sunk

    // Hunting reaches the far end of the board; targeting never would.
    expect(chooseTarget(board, () => 0)).toEqual([0, 2]);
    expect(chooseTarget(board, () => 0.99)).toEqual([9, 9]);
  });

  test('still finishes another wounded ship after one was sunk', () => {
    const board = new Gameboard();
    board.placeShip(new Ship(2), 0, 0); // will be sunk
    board.placeShip(new Ship(3), 6, 6); // only wounded
    attackAll(board, [
      [0, 0],
      [0, 1], // first ship sunk
      [6, 7], // second ship wounded
    ]);

    expectOnly(board, [
      [5, 7],
      [7, 7],
      [6, 6],
      [6, 8],
    ]);
  });
});

describe('chooseTarget: fair play', () => {
  test('only asks about cells that were already attacked', () => {
    const board = new Gameboard();
    board.placeShipsRandomly();
    attackAll(board, [
      [0, 0],
      [5, 5],
      [9, 9],
    ]);

    const spy = jest.spyOn(board, 'getCellState');
    chooseTarget(board);

    expect(spy).toHaveBeenCalled();
    spy.mock.calls.forEach(([row, col]) => {
      expect(board.hasBeenAttacked(row, col)).toBe(true);
    });
    spy.mockRestore();
  });

  test('does not modify the board', () => {
    const board = new Gameboard();
    board.placeShipsRandomly();
    board.receiveAttack(3, 3);

    const before = board.attacked.size;
    chooseTarget(board);

    expect(board.attacked.size).toBe(before);
  });
});

// Small seeded generator so the simulations are reproducible.
function createSeededRandom(seed) {
  let state = seed;

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Plays a whole game against a random fleet and returns the number of shots.
function playGame(chooser) {
  const board = new Gameboard();
  board.placeShipsRandomly();

  let shots = 0;
  while (!board.allSunk()) {
    const target = chooser(board);
    if (!target)
      throw new Error('The AI ran out of targets before sinking everything.');

    const result = board.receiveAttack(...target);
    if (!result.valid) {
      throw new Error(`Invalid attack at ${target}: ${result.reason}`);
    }

    shots += 1;
  }

  return shots;
}

describe('chooseTarget: whole games', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  test('always finishes the game with legal, non-repeated attacks', () => {
    jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(7));

    for (let i = 0; i < 100; i++) {
      expect(playGame((board) => chooseTarget(board))).toBeLessThanOrEqual(100);
    }
  });

  test('needs far fewer shots than shooting at random', () => {
    jest.spyOn(Math, 'random').mockImplementation(createSeededRandom(12345));

    const games = 200;
    const average = (chooser) => {
      let total = 0;
      for (let i = 0; i < games; i++) total += playGame(chooser);
      return total / games;
    };

    const random = average((board) => chooseRandomTarget(board));
    const smart = average((board) => chooseTarget(board));

    expect(smart).toBeLessThan(random * 0.8);
  });
});
