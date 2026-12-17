import { Gameboard } from './gameboard.js';

const VALID_PLAYER_TYPES = ['real', 'computer'];

export class Player {
  constructor(type = 'real', boardSize = 10) {
    if (!VALID_PLAYER_TYPES.includes(type)) {
      throw new Error(
        `Invalid player type: "${type}". Must be "real" or "computer".`
      );
    }

    this.type = type;
    this.gameboard = new Gameboard(boardSize);
  }

  // Attacks a coordinate on the enemy board.
  attack(enemyGameboard, row, col) {
    if (!enemyGameboard) {
      throw new Error('A valid enemy gameboard is required.');
    }

    // Returns a detailed object.
    return enemyGameboard.receiveAttack(row, col);
  }

  // Returns an array containing the unattacked coordinates on the enemy board (for the computer).
  getAvailableCoordinates(enemyGameboard) {
    const availableCoords = [];
    for (let row = 0; row < enemyGameboard.size; row++) {
      for (let col = 0; col < enemyGameboard.size; col++) {
        if (!enemyGameboard.hasBeenAttacked(row, col)) {
          availableCoords.push([row, col]);
        }
      }
    }

    return availableCoords;
  }

  // Attacks a random coordinate and returns a detailed object.
  randomAttack(enemyGameboard) {
    if (!enemyGameboard) {
      throw new Error('A valid enemy gameboard is required.');
    }

    if (this.type !== 'computer') {
      throw new Error('Only the computer can make random attacks.');
    }

    const availableCoords = this.getAvailableCoordinates(enemyGameboard);

    if (availableCoords.length === 0) {
      return { valid: false, reason: 'no_available_coordinates' };
    }

    const randomIndex = Math.floor(Math.random() * availableCoords.length);
    const [row, col] = availableCoords[randomIndex];
    const result = this.attack(enemyGameboard, row, col);

    return {
      ...result,
      row,
      col,
    };
  }
}
