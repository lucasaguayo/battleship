import { Ship } from './ship.js';

export class Gameboard {
  constructor(size = 10) {
    this.size = size;
    this.board = this.createBoard(this.size);
    this.ships = [];
    this.missedAttacks = [];
    this.attacked = new Set();
  }

  // Creates a new board.
  createBoard(size) {
    return Array.from({ length: size }, () => Array(size).fill(null));
  }

  // Resets the board.
  resetBoard() {
    this.board = this.createBoard(this.size);
    this.ships = [];
    this.missedAttacks = [];
    this.attacked.clear();
  }

  // Checks whether a coordinate is valid.
  isWithinBounds(row, col) {
    return row >= 0 && row < this.size && col >= 0 && col < this.size;
  }

  // Returns the list of coordinates a ship would occupy.
  getShipCoordinates(length, startRow, startCol, orientation = 'horizontal') {
    const coords = [];
    for (let i = 0; i < length; i++) {
      const row = orientation === 'vertical' ? startRow + i : startRow;
      const col = orientation === 'horizontal' ? startCol + i : startCol;
      coords.push([row, col]);
    }

    return coords;
  }

  // Checks whether each of a ship's coordinates represents a valid position within the board.
  canPlaceShip(length, startRow, startCol, orientation = 'horizontal') {
    const coords = this.getShipCoordinates(
      length,
      startRow,
      startCol,
      orientation
    );

    return coords.every(([row, col]) => {
      return this.isWithinBounds(row, col) && this.board[row][col] === null;
    });
  }

  // Places a ship on the player's board. If placed successfully, returns true; otherwise, returns false.
  placeShip(ship, startRow, startCol, orientation = 'horizontal') {
    if (
      !ship ||
      !this.canPlaceShip(ship.length, startRow, startCol, orientation)
    )
      return false;

    const coords = this.getShipCoordinates(
      ship.length,
      startRow,
      startCol,
      orientation
    );

    // A reference to a ship is stored at each of its coords.
    coords.forEach(([row, col]) => {
      this.board[row][col] = ship;
    });

    this.ships.push(ship);
    return true;
  }

  // Place the ships in random positions and orientations.
  placeShipsRandomly() {
    this.resetBoard();
    const shipsToPlace = this.generateShips();

    for (const ship of shipsToPlace) {
      let placed = false;

      while (!placed) {
        const orientation = Math.random() < 0.5 ? 'horizontal' : 'vertical';
        const startRow = Math.floor(Math.random() * this.size);
        const startCol = Math.floor(Math.random() * this.size);

        placed = this.placeShip(ship, startRow, startCol, orientation);
      }
    }

    return this.ships;
  }

  // Generate the five types of ships for the game.
  generateShips() {
    const carrier = new Ship(5);
    const battleship = new Ship(4);
    const destroyer = new Ship(3);
    const submarine = new Ship(3);
    const patrolBoat = new Ship(2);

    return [carrier, battleship, destroyer, submarine, patrolBoat];
  }

  // Checks whether a coordinate has already been attacked or not
  hasBeenAttacked(row, col) {
    return this.attacked.has(this.#coordKey(row, col));
  }

  // Returns an object indicating whether or not a ship was attacked.
  receiveAttack(row, col) {
    if (!this.isWithinBounds(row, col)) {
      return {
        valid: false,
        reason: 'out_of_bounds',
      };
    }

    if (this.hasBeenAttacked(row, col)) {
      return {
        valid: false,
        reason: 'already_attacked',
      };
    }

    this.attacked.add(this.#coordKey(row, col));
    const targetShip = this.board[row][col];

    if (targetShip) {
      targetShip.hit();
      return {
        valid: true,
        result: 'hit',
        ship: targetShip,
        sunk: targetShip.isSunk(),
      };
    }

    this.missedAttacks.push([row, col]);
    return {
      valid: true,
      result: 'miss',
      ship: null,
      sunk: false,
    };
  }

  // Checks if all the ships have been sunk.
  allSunk() {
    return this.ships.every((ship) => ship.isSunk());
  }

  // Returns the state of a cell ('empty' | 'ship' | 'miss' | 'hit' | 'sunk'),
  getCellState(row, col) {
    const ship = this.board[row][col];
    if (!this.hasBeenAttacked(row, col)) return ship ? 'ship' : 'empty';
    if (!ship) return 'miss';
    return ship.isSunk() ? 'sunk' : 'hit';
  }

  // Gets the position of the cell within its ship, for drawing a single continuous shape.
  getShipSegment(row, col) {
    const ship = this.board[row][col];
    if (!ship) return null;

    // Checks whether the neighboring cells are part of the same ship.
    const sameShip = (r, c) =>
      this.isWithinBounds(r, c) && this.board[r][c] === ship;
    const horizontalShip = sameShip(row, col - 1) || sameShip(row, col + 1);
    const verticalShip = sameShip(row - 1, col) || sameShip(row + 1, col);

    if (!horizontalShip && !verticalShip)
      // It is a ship with length 1.
      return { orientation: 'single', position: 'single' };

    const orientation = horizontalShip ? 'horizontal' : 'vertical';
    const hasPrevious =
      orientation === 'horizontal'
        ? sameShip(row, col - 1)
        : sameShip(row - 1, col);
    const hasNext =
      orientation === 'horizontal'
        ? sameShip(row, col + 1)
        : sameShip(row + 1, col);

    let position = 'middle';
    if (!hasPrevious) position = 'start';
    else if (!hasNext) position = 'end';

    return { orientation, position };
  }

  // Returns a key for the coordinate.
  #coordKey(row, col) {
    return `${row},${col}`;
  }
}
