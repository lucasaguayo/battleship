import { Player } from './player.js';

const VALID_MODES = ['computer', 'two-player'];

export const PHASES = Object.freeze({
  SETUP: 'setup',
  PLAYING: 'playing',
  OVER: 'over',
});

export class GameController {
  // Mode "computer": players[0] is human, players[1] is the computer.
  // Mode "two-player": both players are human.
  constructor(mode = 'computer', boardSize = 10) {
    if (!VALID_MODES.includes(mode)) {
      throw new Error(
        `Invalid game mode: "${mode}". Must be "computer" or "two-player".`
      );
    }

    this.mode = mode;
    this.boardSize = boardSize;
    this.players = [
      new Player('real', this.boardSize),
      new Player(mode === 'computer' ? 'computer' : 'real', this.boardSize),
    ];

    // Starts in the setup phase with empty boards
    // (the computer's fleet is placed automatically).
    this.startNewGame(false);
  }

  // -- Getters.
  get currentPlayer() {
    return this.players[this.currentPlayerIndex];
  }

  get opponent() {
    // 1 - 1 returns 0 (first player)
    // 1 - 0 returns 1 (second player)
    return this.players[1 - this.currentPlayerIndex];
  }

  get isGameOver() {
    return this.phase === PHASES.OVER;
  }

  // -- Methods.
  // Resets everything.
  // If `randomizePlacement` is true, every fleet is placed randomly and the battle starts.
  // Otherwise the game waits in the setup phase so that human players can place their own ships.
  startNewGame(randomizePlacement = true) {
    this.players.forEach((player) => {
      player.gameboard.resetBoard();

      if (player.type === 'computer' || randomizePlacement) {
        player.gameboard.placeShipsRandomly();
      }
    });

    this.currentPlayerIndex = 0;
    this.winner = null;
    this.phase = randomizePlacement ? PHASES.PLAYING : PHASES.SETUP;
  }

  // Checks whether a player has placed every ship of the fleet.
  isFleetPlaced(player) {
    const { gameboard } = player;
    return gameboard.ships.length === gameboard.generateShips().length;
  }

  // Places a player fleet randomly. Returns true on success (for setup phase only).
  randomizeFleet(playerIndex) {
    const player = this.players[playerIndex];

    if (this.phase !== PHASES.SETUP || !player) return false;

    player.gameboard.placeShipsRandomly();
    return true;
  }

  // Moves from setup to battle once every fleet is placed.
  startBattle() {
    if (this.phase !== PHASES.SETUP) {
      return { valid: false, reason: 'not_in_setup' };
    }

    if (!this.players.every((player) => this.isFleetPlaced(player))) {
      return { valid: false, reason: 'fleets_not_placed' };
    }

    this.phase = PHASES.PLAYING;
    return { valid: true };
  }

  // Change the player's turn.
  switchTurn() {
    // 1 - 1 returns 0 (first player)
    // 1 - 0 returns 1 (second player)
    this.currentPlayerIndex = 1 - this.currentPlayerIndex;
  }

  // The current (human) player attacks the opponent's board.
  playTurn(row, col) {
    if (this.phase !== PHASES.PLAYING) {
      return { valid: false, reason: 'not_playing' };
    }

    if (this.currentPlayer.type === 'computer') {
      return { valid: false, reason: 'computer_turn' };
    }

    const attacker = this.currentPlayer;
    const attackResult = attacker.attack(this.opponent.gameboard, row, col);

    // An invalid attack does not consume the turn.
    if (!attackResult.valid) return attackResult;

    return this.#finishAttack(attacker, { ...attackResult, row, col });
  }

  // The computer attacks the opponent's board at a random legal coordinate.
  playComputerTurn() {
    if (this.phase !== PHASES.PLAYING) {
      return { valid: false, reason: 'not_playing' };
    }

    if (this.currentPlayer.type !== 'computer') {
      return { valid: false, reason: 'not_computer_turn' };
    }

    const attacker = this.currentPlayer;
    const attackResult = attacker.randomAttack(this.opponent.gameboard);

    // An invalid attack does not consume the turn.
    if (!attackResult.valid) return attackResult;

    return this.#finishAttack(attacker, attackResult);
  }

  // Declares a winner or passes the turn after a valid attack.
  #finishAttack(attacker, attackResult) {
    if (this.opponent.gameboard.allSunk()) {
      this.phase = PHASES.OVER;
      this.winner = attacker;

      return {
        ...attackResult,
        attacker,
        gameOver: true,
        winner: attacker,
        nextPlayer: null,
      };
    }

    // If the current player's attack did not end the game,
    // the turn passes to the next player.
    this.switchTurn();

    return {
      ...attackResult,
      attacker,
      gameOver: false,
      winner: null,
      nextPlayer: this.currentPlayer,
    };
  }
}
