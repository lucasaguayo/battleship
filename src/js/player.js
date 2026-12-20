import { Gameboard } from './gameboard.js';
import {
  getAvailableCoordinates,
  chooseRandomTarget,
  chooseTarget,
} from './ai.js';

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

  // --- For the computer ---
  // Returns an array containing the unattacked cells on the enemy board.
  getAvailableCoordinates(enemyGameboard) {
    return getAvailableCoordinates(enemyGameboard);
  }

  // Attacks the given [row, col] target.
  #attackTarget(enemyGameboard, target) {
    if (!target) {
      return { valid: false, reason: 'no_available_coordinates' };
    }

    const [row, col] = target;
    return {
      ...this.attack(enemyGameboard, row, col),
      row,
      col,
    };
  }

  // Chooses and attacks a random available cell and returns a detailed object.
  randomAttack(enemyGameboard) {
    if (!enemyGameboard) {
      throw new Error('A valid enemy gameboard is required.');
    }

    if (this.type !== 'computer') {
      throw new Error('Only the computer can make random attacks.');
    }

    return this.#attackTarget(
      enemyGameboard,
      chooseRandomTarget(enemyGameboard)
    );
  }

  // Prioritizes attacking around a cell that has just been hit.
  smartAttack(enemyGameboard) {
    if (!enemyGameboard) {
      throw new Error('A valid enemy gameboard is required.');
    }

    if (this.type !== 'computer') {
      throw new Error('Only the computer can make smart attacks.');
    }

    return this.#attackTarget(enemyGameboard, chooseTarget(enemyGameboard));
  }
}
