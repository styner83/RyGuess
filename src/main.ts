import './style.css';
import { playKey, playHit, playMiss, playWin } from './sounds';

// ── Types ──────────────────────────────────────────────────────────────────

type GamePhase =
  | 'welcome'
  | 'setup-p1'
  | 'handoff-p2-setup'
  | 'setup-p2'
  | 'handoff-p1-turn'
  | 'turn-p1'
  | 'result-p1'
  | 'handoff-p2-turn'
  | 'turn-p2'
  | 'result-p2'
  | 'won-p1'
  | 'won-p2';

type FourDigits = [number, number, number, number];
type FourBools  = [boolean, boolean, boolean, boolean];

interface GuessRecord {
  digits: FourDigits;
  hits:   FourBools;
}

interface State {
  phase:   GamePhase;
  secrets: [FourDigits | null, FourDigits | null];
  guesses: [GuessRecord[], GuessRecord[]];
}

// ── State ──────────────────────────────────────────────────────────────────

const fresh = (): State => ({
  phase:   'welcome',
  secrets: [null, null],
  guesses: [[], []],
});

let state = fresh();

// ── Helpers ────────────────────────────────────────────────────────────────

function scoreGuess(guess: FourDigits, secret: FourDigits): FourBools {
  return guess.map((d, i) => d === secret[i]) as unknown as FourBools;
}

// ── HTML builders ──────────────────────────────────────────────────────────

function digitBoxesHtml(secret: boolean): string {
  const type = secret ? 'password' : 'text';
  return `
    <div class="digit-boxes">
      ${[0, 1, 2, 3]
        .map(
          (i) =>
            `<input class="digit-input" type="${type}" inputmode="numeric"
              maxlength="1" autocomplete="off" data-idx="${i}" />`
        )
        .join('')}
    </div>`;
}

function guessRowHtml(g: GuessRecord, i: number): string {
  const cells = g.digits
    .map((d, j) => `<div class="gh-digit ${g.hits[j] ? 'hit' : 'miss'}">${d}</div>`)
    .join('');
  const count = g.hits.filter(Boolean).length;
  return `
    <div class="guess-row">
      <span class="guess-idx">#${i + 1}</span>
      <div class="guess-digit-row">${cells}</div>
      <span class="hit-count">${count}/4</span>
    </div>`;
}

// ── Screen builders ────────────────────────────────────────────────────────

type Screen = { html: string; setup: () => void };

function welcomeScreen(): Screen {
  return {
    html: `
      <div class="screen">
        <div class="bows">🎀</div>
        <h1 class="game-title">RyGuess</h1>
        <div class="bows">🎀</div>
        <p class="subtitle">The secret number game!</p>
        <div class="rules">
          🎀 Each player secretly picks a 4-digit number.<br>
          🎀 Take turns guessing each other's number.<br>
          🎀 After each guess you'll see which slots were right.<br>
          🎀 First to crack the code wins!
        </div>
        <button class="btn" id="start-btn">Let's Play! 🎀</button>
      </div>`,
    setup() {
      document.getElementById('start-btn')!.onclick = () => {
        state.phase = 'setup-p1';
        render();
      };
    },
  };
}

function setupScreen(player: 1 | 2): Screen {
  const other = player === 1 ? 2 : 1;
  return {
    html: `
      <div class="screen setup-screen">
        <div class="bows">🎀</div>
        <h2>Player ${player}</h2>
        <p class="instruction">
          Choose your secret 4-digit number.<br>
          Don't let Player ${other} see! 🙈
        </p>
        ${digitBoxesHtml(true)}
        <button class="btn" id="submit-btn" disabled>Lock it in 🔒</button>
      </div>`,
    setup() {
      setupBoxes(true, (digits) => {
        state.secrets[player - 1] = digits;
        state.phase = player === 1 ? 'handoff-p2-setup' : 'handoff-p1-turn';
        render();
      });
    },
  };
}

function handoffScreen(toPlayer: 1 | 2, message: string, next: GamePhase): Screen {
  return {
    html: `
      <div class="screen handoff-screen">
        <div class="bows">🎀</div>
        <h2>Pass the device!</h2>
        <div class="handoff-player">Player ${toPlayer}</div>
        <p class="handoff-message">${message}</p>
        <p class="handoff-hint">Other player: look away! 👀</p>
        <button class="btn" id="ready-btn">I'm ready! 🎀</button>
      </div>`,
    setup() {
      document.getElementById('ready-btn')!.onclick = () => {
        state.phase = next;
        render();
      };
    },
  };
}

function turnScreen(player: 1 | 2): Screen {
  const pIdx    = player - 1;
  const guesses = state.guesses[pIdx];
  const historyHtml = guesses.length === 0
    ? '<p class="no-history">No guesses yet — go for it!</p>'
    : [...guesses].reverse().map((g, i) => guessRowHtml(g, guesses.length - 1 - i)).join('');

  return {
    html: `
      <div class="screen turn-screen">
        <div class="turn-header">
          <span class="bow-small">🎀</span>
          <h2>Player ${player}'s Turn</h2>
          <span class="bow-small">🎀</span>
        </div>
        <p class="instruction">Guess Player ${player === 1 ? 2 : 1}'s secret number!</p>
        ${digitBoxesHtml(false)}
        <button class="btn" id="submit-btn" disabled>Guess!</button>
        <div class="history">${historyHtml}</div>
      </div>`,
    setup() {
      setupBoxes(false, (digits) => {
        const secret = state.secrets[player === 1 ? 1 : 0]!;
        const hits   = scoreGuess(digits, secret);
        state.guesses[pIdx].push({ digits, hits });

        if (hits.every(Boolean)) {
          playWin();
          state.phase = player === 1 ? 'won-p1' : 'won-p2';
        } else {
          state.phase = player === 1 ? 'result-p1' : 'result-p2';
        }
        render();
      });
    },
  };
}

function resultScreen(player: 1 | 2): Screen {
  const pIdx      = player - 1;
  const guesses   = state.guesses[pIdx];
  const last      = guesses[guesses.length - 1];
  const hitCount  = last.hits.filter(Boolean).length;
  const nextPhase = player === 1 ? 'handoff-p2-turn' : 'handoff-p1-turn';
  const nextPlayer = player === 1 ? 2 : 1;

  const message =
    hitCount === 0 ? "No matches this time... keep going! 💪" :
    hitCount === 1 ? "1 slot correct! 🎀" :
    hitCount === 2 ? "2 slots correct! 🎀🎀" :
                     "3 slots correct — SO close! 🎀🎀🎀";

  const boxesHtml = last.digits
    .map(
      (d, i) => `
      <div class="result-box ${last.hits[i] ? 'hit' : 'miss'}" data-slot="${i}">
        <span class="result-digit">${d}</span>
        <span class="slot-label">${last.hits[i] ? '✓' : '✗'} Slot ${i + 1}</span>
      </div>`
    )
    .join('');

  return {
    html: `
      <div class="screen result-screen">
        <h2>Guess #${guesses.length} Result</h2>
        <p class="instruction">Player ${player}'s guess:</p>
        <div class="result-boxes">${boxesHtml}</div>
        <p class="result-message" id="result-msg" style="opacity:0">${message}</p>
        <button class="btn" id="continue-btn" style="opacity:0" disabled>
          Pass to Player ${nextPlayer} 🎀
        </button>
      </div>`,
    setup() {
      const REVEAL_INTERVAL = 380; // ms between each slot reveal

      last.hits.forEach((hit, i) => {
        setTimeout(() => {
          const box = document.querySelector<HTMLElement>(`.result-box[data-slot="${i}"]`);
          box?.classList.add('revealed');
          if (hit) playHit();
          else      playMiss();
        }, i * REVEAL_INTERVAL);
      });

      // After all boxes revealed, show message + button
      const allRevealedAt = last.hits.length * REVEAL_INTERVAL + 100;
      setTimeout(() => {
        const msg = document.getElementById('result-msg');
        const btn = document.getElementById('continue-btn') as HTMLButtonElement | null;
        if (msg) { msg.style.transition = 'opacity 0.35s'; msg.style.opacity = '1'; }
        if (btn) {
          btn.style.transition = 'opacity 0.35s';
          btn.style.opacity = '1';
          btn.disabled = false;
        }
      }, allRevealedAt);

      document.getElementById('continue-btn')!.addEventListener('click', () => {
        state.phase = nextPhase;
        render();
      });
    },
  };
}

function winScreen(player: 1 | 2): Screen {
  const guesses = state.guesses[player - 1].length;
  return {
    html: `
      <div class="screen">
        <div class="bows big">🎀🎀🎀</div>
        <h1 class="win-title">Player ${player} Wins!</h1>
        <p class="win-subtitle">Cracked it in ${guesses} ${guesses === 1 ? 'guess' : 'guesses'}!</p>
        <div class="confetti-bow">🎀✨🎀</div>
        <button class="btn" id="play-again-btn">Play Again! 🎀</button>
      </div>`,
    setup() {
      document.getElementById('play-again-btn')!.onclick = () => {
        state = fresh();
        render();
      };
    },
  };
}

// ── Box input controller ───────────────────────────────────────────────────

function setupBoxes(secret: boolean, onSubmit: (digits: FourDigits) => void) {
  const inputs    = Array.from(document.querySelectorAll<HTMLInputElement>('.digit-input'));
  const submitBtn = document.getElementById('submit-btn') as HTMLButtonElement;
  const values    = ['', '', '', ''];

  function refresh() {
    submitBtn.disabled = values.some((v) => v === '');
    inputs.forEach((inp, i) => inp.classList.toggle('filled', values[i] !== ''));
  }

  inputs.forEach((input, idx) => {
    input.addEventListener('focus', () => input.select());

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace') {
        e.preventDefault();
        if (values[idx] !== '') {
          values[idx] = '';
          input.value = '';
        } else if (idx > 0) {
          values[idx - 1] = '';
          inputs[idx - 1].value = '';
          inputs[idx - 1].focus();
        }
        refresh();
      } else if (e.key === 'ArrowLeft' && idx > 0) {
        e.preventDefault();
        inputs[idx - 1].focus();
      } else if (e.key === 'ArrowRight' && idx < 3) {
        e.preventDefault();
        inputs[idx + 1].focus();
      }
    });

    input.addEventListener('input', () => {
      const digit = input.value.replace(/\D/g, '').slice(-1);
      if (digit !== '') {
        playKey();
        values[idx] = digit;
        if (!secret) input.value = digit;
        if (idx < 3) inputs[idx + 1].focus();
      } else {
        values[idx] = '';
        input.value = '';
      }
      refresh();
    });
  });

  submitBtn.addEventListener('click', () => {
    if (values.every((v) => v !== '')) {
      onSubmit(values.map(Number) as FourDigits);
    }
  });

  inputs[0].focus();
}

// ── Render ─────────────────────────────────────────────────────────────────

function render() {
  let screen: Screen;

  switch (state.phase) {
    case 'welcome':          screen = welcomeScreen();                                                           break;
    case 'setup-p1':         screen = setupScreen(1);                                                           break;
    case 'handoff-p2-setup': screen = handoffScreen(2, 'get ready to enter your secret number!', 'setup-p2');  break;
    case 'setup-p2':         screen = setupScreen(2);                                                           break;
    case 'handoff-p1-turn':  screen = handoffScreen(1, "it's your turn to guess!", 'turn-p1');                 break;
    case 'turn-p1':          screen = turnScreen(1);                                                            break;
    case 'result-p1':        screen = resultScreen(1);                                                          break;
    case 'handoff-p2-turn':  screen = handoffScreen(2, "it's your turn to guess!", 'turn-p2');                 break;
    case 'turn-p2':          screen = turnScreen(2);                                                            break;
    case 'result-p2':        screen = resultScreen(2);                                                          break;
    case 'won-p1':           screen = winScreen(1);                                                             break;
    case 'won-p2':           screen = winScreen(2);                                                             break;
  }

  document.getElementById('app')!.innerHTML = screen.html;
  screen.setup();
}

render();
