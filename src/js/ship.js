export class Ship {
  #hits;

  constructor(length) {
    if (!Number.isInteger(length) || length < 1) {
      throw new Error('Ship length must be a positive integer.');
    }

    this.length = length;
    this.#hits = 0;
  }

  // Increment the counter of shots received by one.
  hit() {
    this.#hits++;
  }

  // Check if the ship has been sunk.
  isSunk() {
    return this.#hits >= this.length;
  }
}
