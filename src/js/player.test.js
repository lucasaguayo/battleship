import { Player } from './player';
import { Gameboard } from './gameboard';
import { Ship } from './ship';

describe('Player', () => {
  describe('constructor', () => {
    test('creates a real player with its own 10x10 gameboard by default', () => {
      const player = new Player();

      expect(player.type).toBe('real');
      expect(player.gameboard).toBeInstanceOf(Gameboard);
      expect(player.gameboard.size).toBe(10);
    });

    test('creates a computer player', () => {
      expect(new Player('computer').type).toBe('computer');
    });

    test('accepts a custom board size', () => {
      expect(new Player('real', 5).gameboard.size).toBe(5);
    });

    test('each player has its own gameboard', () => {
      const a = new Player();
      const b = new Player();
      expect(a.gameboard).not.toBe(b.gameboard);
    });

    test('throws for an invalid player type', () => {
      expect(() => new Player('robot')).toThrow('Invalid player type');
    });
  });

  describe('attack', () => {
    test('sends the attack to the enemy gameboard and returns its result', () => {
      const player = new Player();
      const enemy = new Player('computer');
      const ship = new Ship(2);
      enemy.gameboard.placeShip(ship, 0, 0);

      const result = player.attack(enemy.gameboard, 0, 0);

      expect(result).toMatchObject({ valid: true, result: 'hit', ship });
    });

    test('registers a miss on the enemy gameboard', () => {
      const player = new Player();
      const enemy = new Player('computer');

      player.attack(enemy.gameboard, 4, 4);

      expect(enemy.gameboard.missedAttacks).toEqual([[4, 4]]);
    });

    test('does not touch its own gameboard', () => {
      const player = new Player();
      const enemy = new Player('computer');

      player.attack(enemy.gameboard, 4, 4);

      expect(player.gameboard.attacked.size).toBe(0);
    });

    test('throws if no enemy gameboard is given', () => {
      expect(() => new Player().attack(undefined, 0, 0)).toThrow(
        'A valid enemy gameboard is required.'
      );
    });
  });

  describe('getAvailableCoordinates', () => {
    test('returns all 100 coordinates on a fresh board', () => {
      const player = new Player('computer');
      const enemy = new Gameboard();

      expect(player.getAvailableCoordinates(enemy)).toHaveLength(100);
    });

    test('excludes coordinates that were already attacked', () => {
      const player = new Player('computer');
      const enemy = new Gameboard();

      enemy.receiveAttack(0, 0);
      enemy.receiveAttack(3, 7);

      const available = player.getAvailableCoordinates(enemy);

      expect(available).toHaveLength(98);
      expect(available).not.toContainEqual([0, 0]);
      expect(available).not.toContainEqual([3, 7]);
    });
  });

  describe('randomAttack', () => {
    test('throws for a real player', () => {
      expect(() => new Player('real').randomAttack(new Gameboard())).toThrow(
        'Only the computer can make random attacks.'
      );
    });

    test('returns the attack result together with the coordinates used', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();

      const result = computer.randomAttack(enemy);

      expect(result.valid).toBe(true);
      expect(enemy.isWithinBounds(result.row, result.col)).toBe(true);
      expect(enemy.attacked.size).toBe(1);
    });

    describe('with a controlled Math.random', () => {
      afterEach(() => {
        jest.restoreAllMocks();
      });

      test('picks the available coordinate at the random index', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0);
        const computer = new Player('computer');
        const enemy = new Gameboard();

        const result = computer.randomAttack(enemy);

        expect([result.row, result.col]).toEqual([0, 0]);
      });

      test('skips coordinates that were already attacked', () => {
        jest.spyOn(Math, 'random').mockReturnValue(0);
        const computer = new Player('computer');
        const enemy = new Gameboard();
        enemy.receiveAttack(0, 0);

        const result = computer.randomAttack(enemy);

        expect([result.row, result.col]).toEqual([0, 1]);
      });
    });

    test('never repeats a coordinate and covers the whole board in 100 attacks', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();
      const seen = new Set();

      for (let i = 0; i < 100; i++) {
        const result = computer.randomAttack(enemy);
        expect(result.valid).toBe(true);
        seen.add(`${result.row},${result.col}`);
      }

      expect(seen.size).toBe(100);
    });

    test('reports when there are no coordinates left', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();

      for (let i = 0; i < 100; i++) computer.randomAttack(enemy);

      expect(computer.randomAttack(enemy)).toEqual({
        valid: false,
        reason: 'no_available_coordinates',
      });
    });

    test('can sink every ship on a board by attacking randomly', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();
      enemy.placeShipsRandomly();

      while (!enemy.allSunk()) computer.randomAttack(enemy);

      expect(enemy.allSunk()).toBe(true);
    });
  });

  describe('smartAttack', () => {
    test('throws for a real player', () => {
      expect(() => new Player('real').smartAttack(new Gameboard())).toThrow(
        'Only the computer can make smart attacks.'
      );
    });

    test('returns the attack result together with the coordinates used', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();

      const result = computer.smartAttack(enemy);

      expect(result.valid).toBe(true);
      expect(enemy.isWithinBounds(result.row, result.col)).toBe(true);
      expect(enemy.hasBeenAttacked(result.row, result.col)).toBe(true);
    });

    test('keeps attacking next to a ship it has hit', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();
      enemy.placeShip(new Ship(3), 4, 4); // (4,4) (4,5) (4,6)
      enemy.receiveAttack(4, 4);

      const result = computer.smartAttack(enemy);

      expect([
        [3, 4],
        [5, 4],
        [4, 3],
        [4, 5],
      ]).toContainEqual([result.row, result.col]);
    });

    test('sinks a ship in a few shots once it has found it', () => {
      for (let i = 0; i < 100; i++) {
        const computer = new Player('computer');
        const enemy = new Gameboard();
        const ship = new Ship(4);
        enemy.placeShip(ship, 4, 4); // (4,4) .. (4,7)
        enemy.receiveAttack(4, 4); // the first hit

        let shots = 0;
        while (!ship.isSunk()) {
          computer.smartAttack(enemy);
          shots += 1;
        }

        // Worst case: 3 misses around the hit, then the 3 remaining cells.
        expect(shots).toBeLessThanOrEqual(6);
      }
    });

    test('reports when there are no coordinates left', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();

      for (let i = 0; i < 100; i++) computer.smartAttack(enemy);

      expect(computer.smartAttack(enemy)).toEqual({
        valid: false,
        reason: 'no_available_coordinates',
      });
    });

    test('can sink every ship on a board', () => {
      const computer = new Player('computer');
      const enemy = new Gameboard();
      enemy.placeShipsRandomly();

      while (!enemy.allSunk()) computer.smartAttack(enemy);

      expect(enemy.allSunk()).toBe(true);
    });
  });
});
