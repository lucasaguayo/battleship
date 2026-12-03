import { Ship } from './ship';

describe('Ship', () => {
  test('stores its length', () => {
    expect(new Ship(4).length).toBe(4);
  });

  test.each([0, -1, 2.5, NaN, Infinity, '3', null, undefined])(
    'throws if the length is not a positive integer (%p)',
    (invalidLength) => {
      expect(() => new Ship(invalidLength)).toThrow(
        'Ship length must be a positive integer.'
      );
    }
  );

  test('a new ship is not sunk', () => {
    expect(new Ship(3).isSunk()).toBe(false);
  });

  test('is not sunk while it has received fewer hits than its length', () => {
    const ship = new Ship(3);

    ship.hit();
    expect(ship.isSunk()).toBe(false);

    ship.hit();
    expect(ship.isSunk()).toBe(false);
  });

  test('is sunk when the hits equal its length', () => {
    const ship = new Ship(3);

    ship.hit();
    ship.hit();
    ship.hit();

    expect(ship.isSunk()).toBe(true);
  });

  test('a ship of length 1 sinks with a single hit', () => {
    const ship = new Ship(1);
    ship.hit();
    expect(ship.isSunk()).toBe(true);
  });

  test('stays sunk if it keeps receiving hits', () => {
    const ship = new Ship(2);

    ship.hit();
    ship.hit();
    ship.hit();

    expect(ship.isSunk()).toBe(true);
  });

  test('each ship keeps its own hits', () => {
    const shipA = new Ship(2);
    const shipB = new Ship(2);

    shipA.hit();
    shipA.hit();

    expect(shipA.isSunk()).toBe(true);
    expect(shipB.isSunk()).toBe(false);
  });
});
