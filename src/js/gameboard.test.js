import { Ship } from './ship';
import { Gameboard } from './gameboard';

describe('Gameboard', () => {
  let gameboard;

  // A fresh board for every test, so tests don't leak state into each other.
  beforeEach(() => {
    gameboard = new Gameboard();
  });

  describe('createBoard / resetBoard', () => {
    test('creates a 10x10 board filled with null', () => {
      expect(gameboard.board).toHaveLength(10);
      gameboard.board.forEach((row) => {
        expect(row).toHaveLength(10);
        expect(row.every((cell) => cell === null)).toBe(true);
      });
    });

    test('resetBoard restores the initial state and keeps the board size', () => {
      gameboard.placeShip(new Ship(2), 0, 0);
      gameboard.receiveAttack(5, 5);

      gameboard.resetBoard();

      expect(gameboard.board).toHaveLength(10);
      expect(gameboard.board.flat().every((cell) => cell === null)).toBe(true);
      expect(gameboard.ships).toEqual([]);
      expect(gameboard.missedAttacks).toEqual([]);
      expect(gameboard.attacked.size).toBe(0);
    });
  });

  describe('isWithinBounds', () => {
    test('accepts coordinates inside the board', () => {
      expect(gameboard.isWithinBounds(3, 5)).toBe(true);
      expect(gameboard.isWithinBounds(0, 0)).toBe(true);
      expect(gameboard.isWithinBounds(9, 9)).toBe(true);
    });

    test('rejects coordinates outside the board', () => {
      expect(gameboard.isWithinBounds(-1, 7)).toBe(false);
      expect(gameboard.isWithinBounds(5, 11)).toBe(false);
      expect(gameboard.isWithinBounds(10, 0)).toBe(false);
      expect(gameboard.isWithinBounds(0, 10)).toBe(false);
    });
  });

  describe('getShipCoordinates', () => {
    test('returns horizontal coordinates by default', () => {
      expect(gameboard.getShipCoordinates(3, 4, 4)).toEqual([
        [4, 4],
        [4, 5],
        [4, 6],
      ]);
    });

    test('returns vertical coordinates', () => {
      expect(gameboard.getShipCoordinates(3, 4, 4, 'vertical')).toEqual([
        [4, 4],
        [5, 4],
        [6, 4],
      ]);
    });
  });

  describe('canPlaceShip', () => {
    test('returns true when the ship fits inside the board', () => {
      expect(gameboard.canPlaceShip(4, 3, 5)).toBe(true);
      expect(gameboard.canPlaceShip(4, 0, 6)).toBe(true); // ends exactly at col 9
    });

    test('returns false when the ship goes out of bounds', () => {
      expect(gameboard.canPlaceShip(4, 8, 5, 'vertical')).toBe(false);
      expect(gameboard.canPlaceShip(4, 0, 7, 'horizontal')).toBe(false);
    });

    test('returns false when the ship overlaps another one', () => {
      gameboard.placeShip(new Ship(3), 2, 2);
      expect(gameboard.canPlaceShip(3, 0, 3, 'vertical')).toBe(false); // crosses (2, 3)
    });
  });

  describe('placeShip', () => {
    test('places a ship and returns true', () => {
      const ship = new Ship(3);
      expect(gameboard.placeShip(ship, 3, 5)).toBe(true);
      expect(gameboard.ships).toContain(ship);
    });

    test('stores a reference to the ship in every cell it occupies', () => {
      const ship = new Ship(3);
      gameboard.placeShip(ship, 3, 5, 'vertical');

      expect(gameboard.board[3][5]).toBe(ship);
      expect(gameboard.board[4][5]).toBe(ship);
      expect(gameboard.board[5][5]).toBe(ship);
      expect(gameboard.board[6][5]).toBeNull();
    });

    test('returns false if the ship goes out of bounds', () => {
      const ship = new Ship(3);
      expect(gameboard.placeShip(ship, 9, 6, 'vertical')).toBe(false);
      expect(gameboard.ships).toHaveLength(0);
    });

    test('returns false for overlapping ships and leaves the board untouched', () => {
      gameboard.placeShip(new Ship(3), 0, 0);
      const overlapping = new Ship(3);

      expect(gameboard.placeShip(overlapping, 0, 2)).toBe(false);
      expect(gameboard.board[0][3]).toBeNull(); // no partial placement
      expect(gameboard.ships).toHaveLength(1);
    });

    test('allows ships next to each other without overlapping', () => {
      expect(gameboard.placeShip(new Ship(3), 0, 0)).toBe(true);
      expect(gameboard.placeShip(new Ship(3), 1, 0)).toBe(true);
    });

    test('returns false when no ship is provided', () => {
      expect(gameboard.placeShip(undefined, 0, 0)).toBe(false);
    });
  });

  describe('generateShips / placeShipsRandomly', () => {
    test('generates the five standard ships', () => {
      const lengths = gameboard
        .generateShips()
        .map((ship) => ship.length)
        .sort();
      expect(lengths).toEqual([2, 3, 3, 4, 5]);
    });

    test('places all five ships without overlapping (repeated to cover randomness)', () => {
      for (let i = 0; i < 25; i++) {
        gameboard.placeShipsRandomly();

        const occupied = gameboard.board.flat().filter(Boolean).length;
        expect(gameboard.ships).toHaveLength(5);
        expect(occupied).toBe(17); // 5 + 4 + 3 + 3 + 2, so no overlap
      }
    });

    test('replaces any previous placement', () => {
      gameboard.placeShip(new Ship(2), 0, 0);
      gameboard.placeShipsRandomly();
      expect(gameboard.ships).toHaveLength(5);
    });
  });

  describe('receiveAttack', () => {
    test('registers a hit on a ship', () => {
      const ship = new Ship(3);
      gameboard.placeShip(ship, 0, 0);

      const result = gameboard.receiveAttack(0, 1);

      expect(result).toEqual({
        valid: true,
        result: 'hit',
        ship,
        sunk: false,
      });
    });

    test('reports when a ship is sunk', () => {
      const ship = new Ship(2);
      gameboard.placeShip(ship, 0, 0);

      gameboard.receiveAttack(0, 0);
      const result = gameboard.receiveAttack(0, 1);

      expect(result.result).toBe('hit');
      expect(result.sunk).toBe(true);
      expect(ship.isSunk()).toBe(true);
    });

    test('registers a miss and stores its coordinates', () => {
      gameboard.placeShip(new Ship(2), 0, 0);

      const result = gameboard.receiveAttack(5, 5);

      expect(result).toEqual({
        valid: true,
        result: 'miss',
        ship: null,
        sunk: false,
      });
      expect(gameboard.missedAttacks).toEqual([[5, 5]]);
    });

    test('does not store hits as missed attacks', () => {
      gameboard.placeShip(new Ship(2), 0, 0);
      gameboard.receiveAttack(0, 0);
      expect(gameboard.missedAttacks).toEqual([]);
    });

    test('rejects out-of-bounds coordinates', () => {
      expect(gameboard.receiveAttack(10, 0)).toEqual({
        valid: false,
        reason: 'out_of_bounds',
      });
      expect(gameboard.receiveAttack(0, -1)).toEqual({
        valid: false,
        reason: 'out_of_bounds',
      });
    });

    test('rejects an attack on an already attacked coordinate', () => {
      gameboard.receiveAttack(3, 3);
      expect(gameboard.receiveAttack(3, 3)).toEqual({
        valid: false,
        reason: 'already_attacked',
      });
    });

    test('a repeated attack on a ship does not count as a second hit', () => {
      const ship = new Ship(2);
      gameboard.placeShip(ship, 0, 0);

      gameboard.receiveAttack(0, 0);
      gameboard.receiveAttack(0, 0); // repeated, must be ignored

      expect(ship.isSunk()).toBe(false);
    });

    test('a repeated miss is not stored twice', () => {
      gameboard.receiveAttack(4, 4);
      gameboard.receiveAttack(4, 4);
      expect(gameboard.missedAttacks).toHaveLength(1);
    });
  });

  describe('hasBeenAttacked', () => {
    test('returns false for every coordinate on a fresh board', () => {
      expect(gameboard.hasBeenAttacked(0, 0)).toBe(false);
      expect(gameboard.hasBeenAttacked(5, 5)).toBe(false);
      expect(gameboard.hasBeenAttacked(9, 9)).toBe(false);
    });

    test('returns true after a miss at that coordinate', () => {
      gameboard.receiveAttack(4, 4);
      expect(gameboard.hasBeenAttacked(4, 4)).toBe(true);
    });

    test('returns true after a hit at that coordinate', () => {
      gameboard.placeShip(new Ship(2), 0, 0);
      gameboard.receiveAttack(0, 1);
      expect(gameboard.hasBeenAttacked(0, 1)).toBe(true);
    });

    test('only reports the coordinate that was attacked', () => {
      gameboard.receiveAttack(1, 2);

      expect(gameboard.hasBeenAttacked(1, 2)).toBe(true);
      expect(gameboard.hasBeenAttacked(2, 1)).toBe(false); // row and col swapped
      expect(gameboard.hasBeenAttacked(1, 3)).toBe(false); // neighbour
      expect(gameboard.hasBeenAttacked(0, 2)).toBe(false); // neighbour
    });

    test('does not confuse coordinates whose digits concatenate the same', () => {
      gameboard.receiveAttack(1, 2);
      expect(gameboard.hasBeenAttacked(12, 0)).toBe(false);
      expect(gameboard.hasBeenAttacked(0, 12)).toBe(false);
    });

    test('is not affected by rejected attacks', () => {
      gameboard.receiveAttack(10, 0); // out of bounds
      expect(gameboard.hasBeenAttacked(10, 0)).toBe(false);
    });

    test('returns true again after a repeated attack was rejected', () => {
      gameboard.receiveAttack(3, 3);
      gameboard.receiveAttack(3, 3); // already_attacked
      expect(gameboard.hasBeenAttacked(3, 3)).toBe(true);
    });

    test('returns false again after the board is reset', () => {
      gameboard.receiveAttack(3, 3);
      gameboard.resetBoard();
      expect(gameboard.hasBeenAttacked(3, 3)).toBe(false);
    });
  });

  describe('getCellState', () => {
    test('returns "empty" for a cell without ship that was not attacked', () => {
      expect(gameboard.getCellState(5, 5)).toBe('empty');
    });

    test('returns "ship" for an intact ship cell', () => {
      gameboard.placeShip(new Ship(3), 2, 2);
      expect(gameboard.getCellState(2, 3)).toBe('ship');
    });

    test('returns "miss" after attacking water', () => {
      gameboard.receiveAttack(5, 5);
      expect(gameboard.getCellState(5, 5)).toBe('miss');
    });

    test('returns "hit" for a damaged ship that is still afloat', () => {
      gameboard.placeShip(new Ship(3), 2, 2);
      gameboard.receiveAttack(2, 3);

      expect(gameboard.getCellState(2, 3)).toBe('hit');
      expect(gameboard.getCellState(2, 2)).toBe('ship');
    });

    test('returns "sunk" for every cell of a sunk ship', () => {
      gameboard.placeShip(new Ship(2), 0, 0);
      gameboard.receiveAttack(0, 0);
      gameboard.receiveAttack(0, 1);

      expect(gameboard.getCellState(0, 0)).toBe('sunk');
      expect(gameboard.getCellState(0, 1)).toBe('sunk');
    });
  });

  describe('getShipSegment', () => {
    test('returns null for a cell without ship', () => {
      expect(gameboard.getShipSegment(0, 0)).toBeNull();
    });

    test('describes the start, middle and end of a horizontal ship', () => {
      gameboard.placeShip(new Ship(3), 2, 2, 'horizontal');

      expect(gameboard.getShipSegment(2, 2)).toEqual({
        orientation: 'horizontal',
        position: 'start',
      });
      expect(gameboard.getShipSegment(2, 3)).toEqual({
        orientation: 'horizontal',
        position: 'middle',
      });
      expect(gameboard.getShipSegment(2, 4)).toEqual({
        orientation: 'horizontal',
        position: 'end',
      });
    });

    test('describes the start and end of a vertical ship', () => {
      gameboard.placeShip(new Ship(2), 4, 7, 'vertical');

      expect(gameboard.getShipSegment(4, 7)).toEqual({
        orientation: 'vertical',
        position: 'start',
      });
      expect(gameboard.getShipSegment(5, 7)).toEqual({
        orientation: 'vertical',
        position: 'end',
      });
    });

    test('a ship of length 1 is a single segment', () => {
      gameboard.placeShip(new Ship(1), 3, 3);
      expect(gameboard.getShipSegment(3, 3)).toEqual({
        orientation: 'single',
        position: 'single',
      });
    });

    test('adjacent ships are not merged into one', () => {
      gameboard.placeShip(new Ship(2), 0, 0, 'horizontal');
      gameboard.placeShip(new Ship(2), 1, 0, 'horizontal');

      expect(gameboard.getShipSegment(0, 0)).toEqual({
        orientation: 'horizontal',
        position: 'start',
      });
      expect(gameboard.getShipSegment(1, 1)).toEqual({
        orientation: 'horizontal',
        position: 'end',
      });
    });
  });

  describe('allSunk', () => {
    test('returns false while at least one ship is afloat', () => {
      gameboard.placeShip(new Ship(1), 0, 0);
      gameboard.placeShip(new Ship(1), 2, 2);

      gameboard.receiveAttack(0, 0);

      expect(gameboard.allSunk()).toBe(false);
    });

    test('returns true when every ship is sunk', () => {
      gameboard.placeShip(new Ship(1), 0, 0);
      gameboard.placeShip(new Ship(1), 2, 2);

      gameboard.receiveAttack(0, 0);
      gameboard.receiveAttack(2, 2);

      expect(gameboard.allSunk()).toBe(true);
    });
  });
});
