(function (global) {
  'use strict';

  var HUMAN = 'X';
  var COMPUTER = 'O';
  var EMPTY = '';

  var LINES = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8],
    [0, 3, 6], [1, 4, 7], [2, 5, 8],
    [0, 4, 8], [2, 4, 6]
  ];

  function emptyBoard() {
    return [EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY, EMPTY];
  }

  function winnerOf(board) {
    for (var i = 0; i < LINES.length; i++) {
      var a = LINES[i][0];
      var b = LINES[i][1];
      var c = LINES[i][2];
      if (board[a] !== EMPTY && board[a] === board[b] && board[b] === board[c]) {
        return board[a];
      }
    }
    return null;
  }

  function isFull(board) {
    for (var i = 0; i < board.length; i++) {
      if (board[i] === EMPTY) {
        return false;
      }
    }
    return true;
  }

  function availableMoves(board) {
    var moves = [];
    for (var i = 0; i < board.length; i++) {
      if (board[i] === EMPTY) {
        moves.push(i);
      }
    }
    return moves;
  }

  function opponent(player) {
    return player === HUMAN ? COMPUTER : HUMAN;
  }

  // Score is positive when the computer is winning, negative for the human.
  // Depth is subtracted/added so the computer prefers the fastest win and the
  // slowest loss rather than any win of equal value.
  function minimax(board, player, depth) {
    var win = winnerOf(board);
    if (win === COMPUTER) {
      return 10 - depth;
    }
    if (win === HUMAN) {
      return depth - 10;
    }
    if (isFull(board)) {
      return 0;
    }

    var moves = availableMoves(board);
    var best = player === COMPUTER ? -Infinity : Infinity;

    for (var i = 0; i < moves.length; i++) {
      var move = moves[i];
      board[move] = player;
      var score = minimax(board, opponent(player), depth + 1);
      board[move] = EMPTY;

      if (player === COMPUTER) {
        if (score > best) {
          best = score;
        }
      } else if (score < best) {
        best = score;
      }
    }
    return best;
  }

  function bestMove(board) {
    var moves = availableMoves(board);
    if (moves.length === 0) {
      return -1;
    }

    var work = board.slice();
    var bestScore = -Infinity;
    var best = moves[0];

    for (var i = 0; i < moves.length; i++) {
      var move = moves[i];
      work[move] = COMPUTER;
      var score = minimax(work, HUMAN, 1);
      work[move] = EMPTY;

      if (score > bestScore) {
        bestScore = score;
        best = move;
      }
    }
    return best;
  }

  // Probability that the computer plays a random legal move instead of the
  // optimal one. Keeping this above zero makes the computer beatable.
  var RANDOM_MOVE_CHANCE = 0.3;

  function randomMove(board, rng) {
    var moves = availableMoves(board);
    if (moves.length === 0) {
      return -1;
    }
    var index = Math.floor(rng() * moves.length);
    if (index >= moves.length) {
      index = moves.length - 1;
    }
    return moves[index];
  }

  function chooseMove(board, rng, chance) {
    var random = typeof rng === 'function' ? rng : Math.random;
    var probability = typeof chance === 'number' ? chance : RANDOM_MOVE_CHANCE;
    if (probability > 0 && random() < probability) {
      return randomMove(board, random);
    }
    return bestMove(board);
  }

  function initGame() {
    var boardEl = document.getElementById('board');
    var statusEl = document.getElementById('status');
    var resetBtn = document.getElementById('reset');
    var cells = boardEl ? boardEl.querySelectorAll('.cell') : [];

    var board = emptyBoard();
    var current = HUMAN;
    var over = false;

    function render() {
      for (var i = 0; i < cells.length; i++) {
        var value = board[i];
        cells[i].textContent = value;
        cells[i].classList.toggle('x', value === HUMAN);
        cells[i].classList.toggle('o', value === COMPUTER);
        cells[i].setAttribute(
          'aria-label',
          'Cell ' + (i + 1) + (value ? ' ' + value : ' empty')
        );
      }
    }

    function setStatus(text) {
      if (statusEl) {
        statusEl.textContent = text;
      }
    }

    function settle() {
      var win = winnerOf(board);
      if (win === HUMAN) {
        setStatus('You win!');
        over = true;
        return true;
      }
      if (win === COMPUTER) {
        setStatus('Computer wins!');
        over = true;
        return true;
      }
      if (isFull(board)) {
        setStatus("It's a draw!");
        over = true;
        return true;
      }
      return false;
    }

    function computerTurn() {
      if (over) {
        return;
      }
      var move = chooseMove(board);
      if (move >= 0) {
        board[move] = COMPUTER;
        render();
      }
      if (!settle()) {
        current = HUMAN;
        setStatus('Your turn (X)');
      }
    }

    function handleClick(index) {
      if (over || current !== HUMAN || board[index] !== EMPTY) {
        return;
      }
      board[index] = HUMAN;
      render();
      if (settle()) {
        return;
      }
      current = COMPUTER;
      setStatus('Computer thinking...');
      global.setTimeout(computerTurn, 300);
    }

    function bindCell(index) {
      cells[index].addEventListener('click', function () {
        handleClick(index);
      });
    }

    for (var i = 0; i < cells.length; i++) {
      bindCell(i);
    }

    if (resetBtn) {
      resetBtn.addEventListener('click', function () {
        board = emptyBoard();
        current = HUMAN;
        over = false;
        render();
        setStatus('Your turn (X)');
      });
    }

    render();
    setStatus('Your turn (X)');
  }

  var api = {
    HUMAN: HUMAN,
    COMPUTER: COMPUTER,
    EMPTY: EMPTY,
    LINES: LINES,
    RANDOM_MOVE_CHANCE: RANDOM_MOVE_CHANCE,
    emptyBoard: emptyBoard,
    winnerOf: winnerOf,
    isFull: isFull,
    availableMoves: availableMoves,
    opponent: opponent,
    bestMove: bestMove,
    randomMove: randomMove,
    chooseMove: chooseMove,
    initGame: initGame
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.TicTacToe = api;

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initGame);
  }
})(typeof window !== 'undefined' ? window : this);
