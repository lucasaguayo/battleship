# Battleship

A browser-based Battleship game built with vanilla JavaScript. Play against a computer that hunts down your fleet, or pass the device to a friend.
Built for [The Odin Project](https://www.theodinproject.com/lessons/node-path-javascript-battleship) curriculum.

Here is the [Live demo](https://lucasaguayo.github.io/battleship/).

<p align="center">
  <img src="docs/screenshots/battle.png" alt="A battle in progress: the player's grid with sunk and damaged ships on the left, the opponent's grid with hits and misses on the right" width="760">
</p>

## How to play

1. **Choose a mode** and press _Start game_.
2. **Place your fleet:** five ships of length 5, 4, 3, 3 and 2. Pick a ship from the list, hover the grid to preview it, and click to place it. Rotate with <kbd>R</kbd>, or press _Randomize_. In two-player mode each player places their own fleet, with a _pass the device_ screen in between.
3. **Take turns firing** at the opponent's grid. A hit does not grant an extra shot: players alternate every turn.
4. **In two-player mode, press _End turn_** after your shot; the screen hides everything until the next player confirms they are ready.
5. **Sink every enemy ship to win.** When the game ends, the winner is announced and the whole enemy fleet is revealed.

## Screenshots

|                                   Main menu                                    |                                          Ship placement                                          |                                              Pass the device (2 players)                                               |
| :----------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------: | :--------------------------------------------------------------------------------------------------------------------: |
| <img src="docs/screenshots/menu.png" alt="Main menu with game mode selection"> | <img src="docs/screenshots/setup.png" alt="Ship placement with a live preview of the next ship"> | <img src="docs/screenshots/pass-device.png" alt="Screen asking to pass the device to Player 2, with no board visible"> |

## Getting started

You need [Node.js](https://nodejs.org/) (an LTS version) installed.

```bash
git clone https://github.com/lucasaguayo/battleship.git
cd battleship
npm install
```

## Project structure

```
src/
├── index.js          Composition root: wires the screens together
├── session.js        State shared by every screen (current game, visible screen)
├── dom.js            Rendering helpers: boards, ship list, placement preview
├── screens/
│   ├── menu.js       Mode selection
│   ├── setup.js      Ship placement (runs once per player)
│   ├── pass.js       "Pass the device" screen
│   └── battle.js     Turns, rendering of the battle, end of game
├── game.js           GameController: phases, turns, winner
├── player.js         Player: attacks (random and smart)
├── ai.js             Computer strategy (hunt & target)
├── gameboard.js      Board state: placement, attacks, cell queries
├── ship.js           Ship: length, hits, sunk status
├── styles.css
├── template.html
└── *.test.js         Jest tests, next to the module they cover
```

## Ideas for the future

- Drag and drop ship placement.
- Choosing the board size and the fleet from the menu. The board size is already a constructor parameter.
- Moving around the grid with the arrow keys.
- Sound effects.

## Acknowledgements

Built as part of [The Odin Project](https://www.theodinproject.com/) JavaScript curriculum.
Typeface: [Chakra Petch](https://fonts.google.com/specimen/Chakra+Petch) via Google Fonts.
