(function (global) {
  'use strict';

  var WIDTH = 480;
  var HEIGHT = 320;
  var PADDLE_WIDTH = 10;
  var PADDLE_HEIGHT = 64;
  var PADDLE_MARGIN = 16;
  var BALL_RADIUS = 6;
  var PLAYER_SPEED = 300;
  // The computer paddle is deliberately a little slower than the ball's
  // vertical speed so it can be beaten.
  var CPU_SPEED = 150;
  var BALL_START_SPEED = 260;
  var BALL_MAX_SPEED = 480;
  var BALL_SPEED_UP = 12;
  var WIN_SCORE = 7;

  function clamp(value, min, max) {
    if (value < min) {
      return min;
    }
    if (value > max) {
      return max;
    }
    return value;
  }

  function randomServeAngle(rng) {
    var random = typeof rng === 'function' ? rng : Math.random;
    // Keep the serve angle shallow enough that the ball always moves
    // horizontally towards a paddle.
    return (random() * 2 - 1) * (Math.PI / 5);
  }

  function createGame() {
    return {
      width: WIDTH,
      height: HEIGHT,
      ball: { x: WIDTH / 2, y: HEIGHT / 2, vx: 0, vy: 0 },
      playerY: HEIGHT / 2,
      cpuY: HEIGHT / 2,
      playerScore: 0,
      cpuScore: 0,
      serving: true,
      over: false,
      winner: null
    };
  }

  function serve(state, direction, rng) {
    var angle = randomServeAngle(rng);
    var speed = BALL_START_SPEED;
    state.ball.x = state.width / 2;
    state.ball.y = state.height / 2;
    state.ball.vx = Math.cos(angle) * speed * direction;
    state.ball.vy = Math.sin(angle) * speed;
    state.serving = false;
  }

  function playerPaddleTop(state) {
    return state.playerY - PADDLE_HEIGHT / 2;
  }

  function cpuPaddleTop(state) {
    return state.cpuY - PADDLE_HEIGHT / 2;
  }

  function bounceOffPaddle(state, ball, isPlayer) {
    var paddleCenter = isPlayer ? state.playerY : state.cpuY;
    var offset = clamp((ball.y - paddleCenter) / (PADDLE_HEIGHT / 2), -1, 1);
    var speed = Math.min(
      BALL_MAX_SPEED,
      Math.sqrt(ball.vx * ball.vx + ball.vy * ball.vy) + BALL_SPEED_UP
    );
    var angle = offset * (Math.PI / 4);
    var direction = isPlayer ? 1 : -1;
    ball.vx = Math.cos(angle) * speed * direction;
    ball.vy = Math.sin(angle) * speed;
  }

  // Advances the simulation by dt seconds. Returns 'player' or 'cpu' when
  // someone scores, 'over' when the match ends, otherwise null.
  function stepGame(state, dt, input, rng) {
    if (state.over) {
      return 'over';
    }
    // Clamping dt keeps fast frames from letting the ball tunnel through
    // a paddle in a single step.
    dt = clamp(dt, 0, 0.02);

    // Player paddle follows the pointer or the keyboard.
    if (typeof input.pointerY === 'number') {
      state.playerY = clamp(input.pointerY, PADDLE_HEIGHT / 2, state.height - PADDLE_HEIGHT / 2);
    } else {
      var move = (input.up ? -1 : 0) + (input.down ? 1 : 0);
      state.playerY = clamp(
        state.playerY + move * PLAYER_SPEED * dt,
        PADDLE_HEIGHT / 2,
        state.height - PADDLE_HEIGHT / 2
      );
    }

    // Computer paddle chases the ball with a capped speed.
    var cpuTarget = state.ball.x > state.width / 2 ? state.ball.y : state.height / 2;
    var cpuDelta = cpuTarget - state.cpuY;
    var cpuStep = clamp(cpuDelta, -CPU_SPEED * dt, CPU_SPEED * dt);
    state.cpuY = clamp(
      state.cpuY + cpuStep,
      PADDLE_HEIGHT / 2,
      state.height - PADDLE_HEIGHT / 2
    );

    if (state.serving) {
      return null;
    }

    var ball = state.ball;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    if (ball.y - BALL_RADIUS < 0) {
      ball.y = BALL_RADIUS;
      ball.vy = Math.abs(ball.vy);
    } else if (ball.y + BALL_RADIUS > state.height) {
      ball.y = state.height - BALL_RADIUS;
      ball.vy = -Math.abs(ball.vy);
    }

    var playerFace = PADDLE_MARGIN + PADDLE_WIDTH;
    var cpuFace = state.width - PADDLE_MARGIN - PADDLE_WIDTH;
    if (
      ball.vx < 0 &&
      ball.x - BALL_RADIUS <= playerFace &&
      ball.x + BALL_RADIUS >= PADDLE_MARGIN &&
      ball.y >= playerPaddleTop(state) - BALL_RADIUS &&
      ball.y <= playerPaddleTop(state) + PADDLE_HEIGHT + BALL_RADIUS
    ) {
      ball.x = playerFace + BALL_RADIUS;
      bounceOffPaddle(state, ball, true);
    } else if (
      ball.vx > 0 &&
      ball.x + BALL_RADIUS >= cpuFace &&
      ball.x - BALL_RADIUS <= cpuFace + PADDLE_WIDTH &&
      ball.y >= cpuPaddleTop(state) - BALL_RADIUS &&
      ball.y <= cpuPaddleTop(state) + PADDLE_HEIGHT + BALL_RADIUS
    ) {
      ball.x = cpuFace - BALL_RADIUS;
      bounceOffPaddle(state, ball, false);
    }

    if (ball.x + BALL_RADIUS < 0) {
      state.cpuScore += 1;
      state.serving = true;
      ball.x = state.width / 2;
      ball.y = state.height / 2;
      ball.vx = 0;
      ball.vy = 0;
      if (state.cpuScore >= WIN_SCORE) {
        state.over = true;
        state.winner = 'cpu';
        return 'over';
      }
      return 'cpu';
    }
    if (ball.x - BALL_RADIUS > state.width) {
      state.playerScore += 1;
      state.serving = true;
      ball.x = state.width / 2;
      ball.y = state.height / 2;
      ball.vx = 0;
      ball.vy = 0;
      if (state.playerScore >= WIN_SCORE) {
        state.over = true;
        state.winner = 'player';
        return 'over';
      }
      return 'player';
    }
    return null;
  }

  function renderGame(state, ctx) {
    ctx.clearRect(0, 0, state.width, state.height);
    ctx.fillStyle = '#fff0f7';
    ctx.fillRect(0, 0, state.width, state.height);

    ctx.setLineDash([8, 10]);
    ctx.strokeStyle = '#ff9ec9';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(state.width / 2, 0);
    ctx.lineTo(state.width / 2, state.height);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#d6336c';
    ctx.fillRect(PADDLE_MARGIN, playerPaddleTop(state), PADDLE_WIDTH, PADDLE_HEIGHT);
    ctx.fillStyle = '#ff7a45';
    ctx.fillRect(
      state.width - PADDLE_MARGIN - PADDLE_WIDTH,
      cpuPaddleTop(state),
      PADDLE_WIDTH,
      PADDLE_HEIGHT
    );

    ctx.beginPath();
    ctx.arc(state.ball.x, state.ball.y, BALL_RADIUS, 0, Math.PI * 2);
    ctx.fillStyle = '#56132f';
    ctx.fill();
  }

  function initGame() {
    var canvas = document.getElementById('pong-canvas');
    var statusEl = document.getElementById('pong-status');
    var playerScoreEl = document.getElementById('pong-player-score');
    var cpuScoreEl = document.getElementById('pong-cpu-score');
    var resetBtn = document.getElementById('pong-reset');
    if (!canvas || !canvas.getContext) {
      return;
    }

    var ctx = canvas.getContext('2d');
    var state = createGame();
    var input = { up: false, down: false, pointerY: null };
    var lastTime = null;
    var rafId = null;
    var lastServeDirection = 1;

    function setStatus(text) {
      if (statusEl) {
        statusEl.textContent = text;
      }
    }

    function updateScores() {
      if (playerScoreEl) {
        playerScoreEl.textContent = String(state.playerScore);
      }
      if (cpuScoreEl) {
        cpuScoreEl.textContent = String(state.cpuScore);
      }
    }

    function startServe() {
      if (state.over) {
        return;
      }
      // Serve towards the player who just conceded.
      var direction = lastServeDirection;
      serve(state, direction);
      setStatus('Go!');
    }

    function handleEvent(event) {
      var outcome = event.detail;
      if (outcome === 'player' || outcome === 'cpu') {
        updateScores();
        lastServeDirection = outcome === 'player' ? 1 : -1;
        setStatus(
          outcome === 'player'
            ? 'Point to you! Press Space or tap to serve'
            : 'Point to the computer! Press Space or tap to serve'
        );
      } else if (outcome === 'over') {
        updateScores();
        setStatus(state.winner === 'player' ? 'You win!' : 'Computer wins!');
      }
    }

    function frame(time) {
      if (lastTime === null) {
        lastTime = time;
      }
      var dt = (time - lastTime) / 1000;
      lastTime = time;

      var outcome = stepGame(state, dt, input);
      if (outcome) {
        handleEvent({ detail: outcome });
      }
      renderGame(state, ctx);

      if (!state.over) {
        rafId = global.requestAnimationFrame(frame);
      } else {
        rafId = null;
      }
    }

    function reset() {
      state = createGame();
      lastServeDirection = 1;
      updateScores();
      setStatus('Press Space or tap to serve');
      if (rafId === null) {
        lastTime = null;
        rafId = global.requestAnimationFrame(frame);
      }
    }

    global.document.addEventListener('keydown', function (event) {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
        input.up = true;
        input.pointerY = null;
        event.preventDefault();
      } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
        input.down = true;
        input.pointerY = null;
        event.preventDefault();
      } else if ((event.key === ' ' || event.key === 'Enter') && state.serving) {
        startServe();
        event.preventDefault();
      }
    });

    global.document.addEventListener('keyup', function (event) {
      if (event.key === 'ArrowUp' || event.key === 'w' || event.key === 'W') {
        input.up = false;
      } else if (event.key === 'ArrowDown' || event.key === 's' || event.key === 'S') {
        input.down = false;
      }
    });

    function pointerYFrom(event) {
      var rect = canvas.getBoundingClientRect();
      var y = (event.clientY - rect.top) * (state.height / rect.height);
      return clamp(y, 0, state.height);
    }

    canvas.addEventListener('pointermove', function (event) {
      input.pointerY = pointerYFrom(event);
    });

    canvas.addEventListener('pointerdown', function (event) {
      input.pointerY = pointerYFrom(event);
      if (state.serving) {
        startServe();
      }
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', reset);
    }

    updateScores();
    rafId = global.requestAnimationFrame(frame);
  }

  var api = {
    WIDTH: WIDTH,
    HEIGHT: HEIGHT,
    PADDLE_WIDTH: PADDLE_WIDTH,
    PADDLE_HEIGHT: PADDLE_HEIGHT,
    PADDLE_MARGIN: PADDLE_MARGIN,
    BALL_RADIUS: BALL_RADIUS,
    PLAYER_SPEED: PLAYER_SPEED,
    CPU_SPEED: CPU_SPEED,
    BALL_START_SPEED: BALL_START_SPEED,
    WIN_SCORE: WIN_SCORE,
    createGame: createGame,
    serve: serve,
    stepGame: stepGame,
    renderGame: renderGame,
    initGame: initGame
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
  global.Pong = api;

  if (typeof document !== 'undefined') {
    document.addEventListener('DOMContentLoaded', initGame);
  }
})(typeof window !== 'undefined' ? window : this);
