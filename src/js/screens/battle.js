import * as dom from '../dom.js';
import { PHASES } from '../game.js';
import { session, show } from '../session.js';
import { showPass } from './pass.js';

const COMPUTER_DELAY_MS = 300;

let els = null;
let callbacks = null;

// Battle-only state. Game rules live in GameController.
const state = {
  viewerIndex: 0, // whose point of view is on screen
  round: 1,
  locked: false, // true while the computer is "thinking"
  awaitingEndTurn: false, // two-player: waiting for "End turn"
  lastOn: [null, null], // last shot received by each player's board
  lastResult: '',
  timer: null,
};

// --- Text helpers ---
function playerName(index) {
  if (session.game.mode === 'computer') return index === 0 ? 'You' : 'Computer';
  return `Player ${index + 1}`;
}

function turnLabel(index) {
  if (session.game.mode === 'computer') {
    return index === 0 ? 'Your turn' : "Computer's turn";
  }
  return `Player ${index + 1}'s turn`;
}

function describeAttack(attackerIndex, result) {
  const coords = dom.coordLabel(result.row, result.col);

  let outcome = 'miss.';
  if (result.result === 'hit') {
    outcome = result.sunk
      ? `hit — a ${result.ship.length}-cell ship was sunk!`
      : 'hit!';
  }

  return `${playerName(attackerIndex)} fired at ${coords} — ${outcome}`;
}

// --- Rendering ---
function canAttack() {
  const { game } = session;

  return (
    game !== null &&
    game.phase === PHASES.PLAYING &&
    !state.locked &&
    !state.awaitingEndTurn &&
    game.currentPlayerIndex === state.viewerIndex &&
    game.currentPlayer.type === 'real'
  );
}

function render() {
  const { game } = session;
  const viewer = state.viewerIndex;
  const enemy = 1 - viewer;
  const over = game.isGameOver;

  // Renders the current player board.
  dom.renderBoard(els.ownBoard, game.players[viewer].gameboard, {
    showShips: true,
    last: state.lastOn[viewer],
  });
  // Renders the enemy board of the current player.
  dom.renderBoard(els.enemyBoard, game.players[enemy].gameboard, {
    showShips: over, // reveal the whole enemy fleet when the game ends
    enabled: canAttack(),
    last: state.lastOn[enemy],
  });

  // While the attacker still looks at their result (two players), the turn
  // already moved on in the controller, so the title follows the viewer.
  const turnOwner = state.awaitingEndTurn ? viewer : game.currentPlayerIndex;
  dom.setText(
    els.turnTitle,
    over ? 'Game over' : `Round ${state.round} - ${turnLabel(turnOwner)}`
  );

  dom.setHidden(els.endTurn, !state.awaitingEndTurn);
  if (state.awaitingEndTurn) {
    dom.setText(
      els.endTurn,
      `End turn. Pass device to ${playerName(game.currentPlayerIndex)}.`
    );
  }

  dom.setHidden(els.gameOverPanel, !over);
  if (over) {
    const winnerIndex = game.players.indexOf(game.winner);

    if (game.mode === 'computer') {
      dom.setText(
        els.winnerText,
        winnerIndex === 0
          ? 'Victory! Enemy fleet sunk.'
          : 'Defeat. Your fleet was sunk.'
      );
    } else {
      dom.setText(els.winnerText, `Player ${winnerIndex + 1} wins!`);
    }
  }
}

// --- Turn flow ---
function cancelTimer() {
  clearTimeout(state.timer);
  state.timer = null;
}

function attack({ row, col }) {
  const { game } = session;
  const attackerIndex = game.currentPlayerIndex;

  const result = game.playTurn(row, col);
  if (!result.valid) return;

  state.lastOn[1 - attackerIndex] = { row, col };
  state.lastResult = describeAttack(attackerIndex, result);
  dom.setText(els.status, state.lastResult);

  if (result.gameOver) {
    render();
    return;
  }

  if (game.mode === 'computer') {
    state.locked = true;
    render();
    state.timer = setTimeout(() => playComputer(game), COMPUTER_DELAY_MS);
    return;
  }

  state.awaitingEndTurn = true;
  render();
}

function playComputer(game) {
  if (game !== session.game) return; // the game was restarted meanwhile

  state.timer = null;
  state.locked = false;

  const result = game.playComputerTurn();
  if (result.valid) {
    state.lastOn[0] = { row: result.row, col: result.col };
    dom.setText(els.status, `${state.lastResult} ${describeAttack(1, result)}`);
    if (!result.gameOver) state.round += 1;
  }

  render();
}

function endTurn() {
  if (!state.awaitingEndTurn) return;

  const { game } = session;
  const next = game.currentPlayerIndex;
  const previous = 1 - next;

  state.awaitingEndTurn = false;
  dom.clearBoards(els.ownBoard, els.enemyBoard); // hide everything

  showPass({
    title: `Pass the device to ${playerName(next)}`,
    text: `${playerName(previous)}, look away. ${playerName(next)}, press the button when you are ready.`,
    button: `I'm ${playerName(next)} — Ready`,
    onReady: () => {
      state.viewerIndex = next; // prepare the view for the next player's turn
      if (next === 0) state.round += 1; // it increments only when the turn cycle restarts with Player 1 (index 0)
      dom.setText(els.status, `${state.lastResult} Your turn.`);
      render();
      show('battle');
    },
  });
}

// --- Public API ---
// callbacks: onPlayAgain(mode) and onMenu().
export function initBattle(handlers) {
  callbacks = handlers;

  els = {
    turnTitle: dom.byId('turn-title'),
    status: dom.byId('status'),
    gameOverPanel: dom.byId('game-over-panel'),
    winnerText: dom.byId('winner-text'),
    ownBoard: dom.byId('own-board'),
    enemyBoard: dom.byId('enemy-board'),
    // buttons:
    endTurn: dom.byId('end-turn'),
    playAgain: dom.byId('play-again'),
    toMenu: dom.byId('to-menu'),
  };

  els.enemyBoard.addEventListener('click', (event) => {
    const position = dom.getCellFromEvent(event);
    if (position && canAttack()) attack(position);
  });

  els.endTurn.addEventListener('click', endTurn);

  els.playAgain.addEventListener('click', () => {
    cancelTimer();
    callbacks.onPlayAgain(session.game.mode);
  });

  els.toMenu.addEventListener('click', () => {
    cancelTimer();
    dom.clearBoards(els.ownBoard, els.enemyBoard);
    callbacks.onMenu();
  });
}

// Called once every fleet is placed.
export function startBattle() {
  state.viewerIndex = 0;
  state.round = 1;
  state.locked = false;
  state.awaitingEndTurn = false;
  state.lastOn = [null, null];
  state.lastResult = '';
  cancelTimer();

  dom.setText(els.status, "Choose a coordinate on the opponent's grid.");
  render();
  show('battle');
}
