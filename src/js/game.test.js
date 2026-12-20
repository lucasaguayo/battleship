import { GameController, PHASES } from './game';

// Fixed fleet layout used to make the games deterministic:
// ship lengths 5, 4, 3, 3, 2 placed horizontally at rows 0-4, starting at col 0.
const FLEET_LENGTHS = [5, 4, 3, 3, 2];

const fleetCells = FLEET_LENGTHS.flatMap((length, row) =>
  Array.from({ length }, (_, col) => [row, col])
);

// Coordinates with no ships on a board that uses the layout above.
const waterCells = [8, 9].flatMap((row) =>
  Array.from({ length: 10 }, (_, col) => [row, col])
);

function placeFleet(player) {
  player.gameboard.generateShips().forEach((ship, row) => {
    player.gameboard.placeShip(ship, row, 0, 'horizontal');
  });
}

function startTwoPlayerGame() {
  const game = new GameController('two-player');
  game.players.forEach((player) => placeFleet(player));
  game.startBattle();
  return game;
}

// Player 1 (index 0) sinks the whole fleet of player 2 while player 2 misses.
function playUntilFirstPlayerWins(game) {
  let last;

  fleetCells.forEach(([row, col], i) => {
    last = game.playTurn(row, col);
    if (!last.gameOver) game.playTurn(...waterCells[i]);
  });

  return last;
}

describe('GameController', () => {
  describe('constructor', () => {
    test('defaults to human vs computer, in the setup phase', () => {
      const game = new GameController();

      expect(game.mode).toBe('computer');
      expect(game.players.map((p) => p.type)).toEqual(['real', 'computer']);
      expect(game.phase).toBe(PHASES.SETUP);
      expect(game.winner).toBeNull();
      expect(game.isGameOver).toBe(false);
    });

    test('creates two human players in two-player mode', () => {
      const game = new GameController('two-player');
      expect(game.players.map((p) => p.type)).toEqual(['real', 'real']);
    });

    test('passes the board size to both players', () => {
      const game = new GameController('computer', 8);
      expect(game.players[0].gameboard.size).toBe(8);
      expect(game.players[1].gameboard.size).toBe(8);
    });

    test('the first player starts', () => {
      const game = new GameController('two-player');
      expect(game.currentPlayer).toBe(game.players[0]);
      expect(game.opponent).toBe(game.players[1]);
    });

    test('throws for an invalid mode', () => {
      expect(() => new GameController('online')).toThrow('Invalid game mode');
    });

    test('places the computer fleet automatically but leaves humans empty', () => {
      const game = new GameController('computer');

      expect(game.players[0].gameboard.ships).toHaveLength(0);
      expect(game.players[1].gameboard.ships).toHaveLength(5);
    });
  });

  describe('startNewGame', () => {
    test('with random placement, places every fleet and starts the battle', () => {
      const game = new GameController('two-player');
      game.startNewGame(true);

      expect(game.phase).toBe(PHASES.PLAYING);
      expect(game.players[0].gameboard.ships).toHaveLength(5);
      expect(game.players[1].gameboard.ships).toHaveLength(5);
      expect(game.currentPlayer).toBe(game.players[0]);
    });

    test('without random placement, waits in setup with empty human boards', () => {
      const game = new GameController('two-player');
      game.startNewGame(false);

      expect(game.phase).toBe(PHASES.SETUP);
      expect(game.players[0].gameboard.ships).toHaveLength(0);
      expect(game.players[1].gameboard.ships).toHaveLength(0);
    });

    test('resets a finished game', () => {
      const game = startTwoPlayerGame();
      playUntilFirstPlayerWins(game);
      expect(game.isGameOver).toBe(true);

      game.startNewGame(true);

      expect(game.phase).toBe(PHASES.PLAYING);
      expect(game.winner).toBeNull();
      expect(game.currentPlayer).toBe(game.players[0]);
      expect(game.players[0].gameboard.attacked.size).toBe(0);
      expect(game.players[1].gameboard.attacked.size).toBe(0);
    });
  });

  describe('setup phase', () => {
    test('randomizeFleet places the fleet of that player', () => {
      const game = new GameController('two-player');

      expect(game.randomizeFleet(0)).toBe(true);
      expect(game.players[0].gameboard.ships).toHaveLength(5);
      expect(game.players[1].gameboard.ships).toHaveLength(0);
    });

    test('randomizeFleet is rejected outside the setup phase', () => {
      const game = startTwoPlayerGame();
      expect(game.randomizeFleet(0)).toBe(false);
    });

    test('randomizeFleet is rejected for an unknown player', () => {
      const game = new GameController('two-player');
      expect(game.randomizeFleet(5)).toBe(false);
    });

    test('isFleetPlaced reports whether the whole fleet is on the board', () => {
      const game = new GameController('two-player');
      const [first] = game.players;

      expect(game.isFleetPlaced(first)).toBe(false);
      placeFleet(first);
      expect(game.isFleetPlaced(first)).toBe(true);
    });

    test('startBattle fails while a fleet is missing', () => {
      const game = new GameController('two-player');
      placeFleet(game.players[0]);

      expect(game.startBattle()).toEqual({
        valid: false,
        reason: 'fleets_not_placed',
      });
      expect(game.phase).toBe(PHASES.SETUP);
    });

    test('startBattle succeeds when every fleet is placed', () => {
      const game = new GameController('two-player');
      game.players.forEach((player) => placeFleet(player));

      expect(game.startBattle()).toEqual({ valid: true });
      expect(game.phase).toBe(PHASES.PLAYING);
    });

    test('startBattle fails if the battle already started', () => {
      const game = startTwoPlayerGame();
      expect(game.startBattle()).toEqual({
        valid: false,
        reason: 'not_in_setup',
      });
    });

    test('attacks are rejected during setup', () => {
      const game = new GameController('two-player');
      expect(game.playTurn(0, 0)).toEqual({
        valid: false,
        reason: 'not_playing',
      });
    });

    test('an empty board never ends the game by itself', () => {
      const game = new GameController('two-player');
      game.playTurn(0, 0);
      expect(game.isGameOver).toBe(false);
      expect(game.winner).toBeNull();
    });
  });

  describe('playTurn (two players)', () => {
    test('attacks the opponent board, not the own one', () => {
      const game = startTwoPlayerGame();

      game.playTurn(0, 0);

      expect(game.players[1].gameboard.attacked.size).toBe(1);
      expect(game.players[0].gameboard.attacked.size).toBe(0);
    });

    test('returns the attack result with attacker and coordinates', () => {
      const game = startTwoPlayerGame();
      const [first, second] = game.players;

      const result = game.playTurn(0, 0);

      expect(result).toMatchObject({
        valid: true,
        result: 'hit',
        row: 0,
        col: 0,
        attacker: first,
        gameOver: false,
        winner: null,
        nextPlayer: second,
      });
    });

    test('reports a miss', () => {
      const game = startTwoPlayerGame();
      expect(game.playTurn(9, 9)).toMatchObject({
        valid: true,
        result: 'miss',
      });
    });

    test('alternates turns after each valid attack', () => {
      const game = startTwoPlayerGame();
      const [first, second] = game.players;

      game.playTurn(0, 0);
      expect(game.currentPlayer).toBe(second);

      game.playTurn(0, 0);
      expect(game.currentPlayer).toBe(first);
    });

    test('an already attacked coordinate does not consume the turn', () => {
      const game = startTwoPlayerGame();
      const [first] = game.players;

      game.playTurn(9, 9);
      game.playTurn(9, 9); // second player
      expect(game.currentPlayer).toBe(first);

      expect(game.playTurn(9, 9)).toMatchObject({
        valid: false,
        reason: 'already_attacked',
      });
      expect(game.currentPlayer).toBe(first);
    });

    test('an out-of-bounds attack does not consume the turn', () => {
      const game = startTwoPlayerGame();

      expect(game.playTurn(10, 0)).toMatchObject({
        valid: false,
        reason: 'out_of_bounds',
      });
      expect(game.currentPlayer).toBe(game.players[0]);
    });

    test('reports when a ship is sunk', () => {
      const game = startTwoPlayerGame();

      // The patrol boat (length 2) is at row 4, cols 0-1.
      const first = game.playTurn(4, 0);
      game.playTurn(...waterCells[0]);
      const second = game.playTurn(4, 1);

      expect(first.sunk).toBe(false);
      expect(second.sunk).toBe(true);
    });

    test('the first player wins by sinking the whole fleet', () => {
      const game = startTwoPlayerGame();
      const last = playUntilFirstPlayerWins(game);

      expect(last.gameOver).toBe(true);
      expect(last.winner).toBe(game.players[0]);
      expect(last.nextPlayer).toBeNull();
      expect(game.winner).toBe(game.players[0]);
      expect(game.phase).toBe(PHASES.OVER);
      expect(game.isGameOver).toBe(true);
    });

    test('the second player can win too', () => {
      const game = startTwoPlayerGame();
      let last;

      fleetCells.forEach(([row, col], i) => {
        game.playTurn(...waterCells[i]); // first player misses
        last = game.playTurn(row, col); // second player hits
      });

      expect(last.gameOver).toBe(true);
      expect(last.winner).toBe(game.players[1]);
      expect(game.winner).toBe(game.players[1]);
    });

    test('rejects attacks once the game is over', () => {
      const game = startTwoPlayerGame();
      playUntilFirstPlayerWins(game);

      expect(game.playTurn(9, 9)).toEqual({
        valid: false,
        reason: 'not_playing',
      });
    });
  });

  describe('human vs computer', () => {
    function startComputerGame() {
      const game = new GameController('computer');
      game.startNewGame(true);
      return game;
    }

    test('the human cannot play while it is the computer turn', () => {
      const game = startComputerGame();

      game.playTurn(9, 9);

      expect(game.currentPlayer).toBe(game.players[1]);
      expect(game.playTurn(0, 0)).toEqual({
        valid: false,
        reason: 'computer_turn',
      });
    });

    test('the computer cannot play while it is the human turn', () => {
      const game = startComputerGame();

      expect(game.playComputerTurn()).toEqual({
        valid: false,
        reason: 'not_computer_turn',
      });
    });

    test('the computer attacks the human board and passes the turn back', () => {
      const game = startComputerGame();
      game.playTurn(9, 9);

      const result = game.playComputerTurn();

      expect(result.valid).toBe(true);
      expect(game.players[0].gameboard.attacked.size).toBe(1);
      expect(
        game.players[0].gameboard.hasBeenAttacked(result.row, result.col)
      ).toBe(true);
      expect(result.attacker).toBe(game.players[1]);
      expect(result.nextPlayer).toBe(game.players[0]);
      expect(game.currentPlayer).toBe(game.players[0]);
    });

    describe('computer strategy', () => {
      afterEach(() => {
        jest.restoreAllMocks();
      });

      test('the computer follows up next to a ship it has hit', () => {
        const game = new GameController('computer');
        placeFleet(game.players[0]); // human fleet: rows 0-4, from column 0
        game.startBattle();

        // Hunting picks the first free cell, (0, 0), which is part of a ship.
        jest.spyOn(Math, 'random').mockReturnValue(0);

        game.playTurn(9, 9);
        const first = game.playComputerTurn();
        game.playTurn(9, 8);
        const second = game.playComputerTurn();

        expect([first.row, first.col]).toEqual([0, 0]);
        expect(first.result).toBe('hit');
        expect([
          [0, 1],
          [1, 0],
        ]).toContainEqual([second.row, second.col]);
      });
    });

    test('the computer cannot play outside the battle phase', () => {
      const game = new GameController('computer');
      expect(game.playComputerTurn()).toEqual({
        valid: false,
        reason: 'not_playing',
      });
    });

    test('a full game ends with a winner and a fully sunk opponent', () => {
      const game = startComputerGame();
      const [human, computer] = game.players;

      for (let i = 0; i < 300 && !game.isGameOver; i++) {
        const [row, col] = human.getAvailableCoordinates(computer.gameboard)[0];
        const result = game.playTurn(row, col);

        if (!result.gameOver) game.playComputerTurn();
      }

      expect(game.isGameOver).toBe(true);
      expect([human, computer]).toContain(game.winner);

      const loser = game.winner === human ? computer : human;
      expect(loser.gameboard.allSunk()).toBe(true);
      expect(game.winner.gameboard.allSunk()).toBe(false);
    });
  });
});
