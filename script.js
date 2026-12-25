const SYMBOLS = ["🍑", "🍌", "🍎", "🍇", "7️⃣", "🔔", "💎"];
const WILD = "🍾";
const WILD_CHANCE = 0.05;

// Индексы: flat[col*3 + row], col 0..4, row 0..2
const LINES = [
  // Горизонтали
  { name: "верх",      cells: [0, 3, 6, 9, 12] },
  { name: "середина",  cells: [1, 4, 7, 10, 13] },
  { name: "низ",       cells: [2, 5, 8, 11, 14] },

  // V, Λ, U, ∩, <, > — всегда активны
  { name: "V",         cells: [0, 4, 8, 10, 12] },
  { name: "Λ",         cells: [2, 4, 6, 10, 14] },
  { name: "U",         cells: [0, 5, 8, 11, 12] },
  { name: "∩",         cells: [2, 3, 6, 9, 14] },
  { name: "<",         cells: [0, 5, 6, 11, 12] },
  { name: ">",         cells: [2, 3, 8, 9, 14] },

  // Вертикали
  { name: "столбец 1", cells: [0, 1, 2] },
  { name: "столбец 2", cells: [3, 4, 5] },
  { name: "столбец 3", cells: [6, 7, 8] },
  { name: "столбец 4", cells: [9, 10, 11] },
  { name: "столбец 5", cells: [12, 13, 14] },

  // Фигуры
  { name: "квадрат",   cells: [3, 6, 9, 10, 11, 8, 5, 4] },
  { name: "ромб",      cells: [6, 10, 8, 4] },
];

let balance = 5000;
let bet = 10;
let spinning = false;

const reels = document.querySelectorAll(".reel");
const cells = document.querySelectorAll(".cell");
const balanceEl = document.getElementById("balance");
const betInput = document.getElementById("betInput");
const quickBtns = document.querySelectorAll(".quick-btn");
const resultEl = document.getElementById("result");
const spinBtn = document.getElementById("spinBtn");

function fmt(n) {
  return Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

function parseNum(str) {
  return parseInt(String(str).replace(/,/g, ""), 10);
}

function updateBalance() {
  balanceEl.textContent = `Баланс: ${fmt(balance)} ₽`;
}

function updateBet() {
  betInput.disabled = spinning;
  spinBtn.disabled = spinning || bet > balance || bet < 1 || balance < 1;
  quickBtns.forEach(b => {
    if (b.dataset.bet === "max") {
      b.disabled = spinning || balance < 1;
    } else {
      b.disabled = spinning || parseInt(b.dataset.bet, 10) > balance;
    }
  });
}

function setBet(value) {
  if (spinning) return;
  let v = parseNum(value);
  if (isNaN(v) || v < 1) v = 1;
  if (v > balance) v = balance;
  bet = v;
  betInput.value = fmt(bet);
  updateBet();
}

betInput.addEventListener("input", () => {
  if (spinning) return;

  const raw = betInput.value;
  const caretPos = betInput.selectionStart ?? raw.length;

  let digitsBeforeCaret = 0;
  for (let i = 0; i < caretPos; i++) {
    if (/\d/.test(raw[i])) digitsBeforeCaret++;
  }

  const digitsOnly = raw.replace(/\D/g, "");

  if (digitsOnly === "") {
    bet = 0;
    betInput.value = "";
    updateBet();
    return;
  }

  let v = parseInt(digitsOnly, 10);
  if (isNaN(v) || v < 1) v = 1;
  bet = v;

  const formatted = fmt(v);
  betInput.value = formatted;

  let newCaret = 0;
  let digitsSeen = 0;
  for (let i = 0; i < formatted.length && digitsSeen < digitsBeforeCaret; i++) {
    if (/\d/.test(formatted[i])) digitsSeen++;
    newCaret = i + 1;
  }
  if (digitsBeforeCaret === 0) newCaret = 0;
  betInput.setSelectionRange(newCaret, newCaret);

  updateBet();
});

betInput.addEventListener("blur", () => {
  if (spinning) return;
  let v = parseNum(betInput.value);
  if (isNaN(v) || v < 1) v = 1;
  if (v > balance) v = balance;
  bet = v;
  betInput.value = fmt(bet);
  updateBet();
});

quickBtns.forEach(b => {
  b.addEventListener("click", () => {
    if (spinning) return;
    if (b.dataset.bet === "max") {
      setBet(balance);
    } else {
      setBet(parseInt(b.dataset.bet, 10));
    }
  });
});

function randomSymbol() {
  if (Math.random() < WILD_CHANCE) return WILD;
  return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
}

function multForCount(cnt) {
  if (cnt <= 3) return 2;
  if (cnt === 4) return 3;
  return 5;
}

function evaluateLine(line) {
  const len = line.length;
  const candidates = [...SYMBOLS, WILD];

  let best = null;

  for (const sym of candidates) {
    let curLen = 0;
    let curStart = -1;
    let maxLen = 0;
    let maxStart = -1;

    for (let i = 0; i < len; i++) {
      const isMatch = (sym === WILD)
        ? (line[i] === WILD)
        : (line[i] === sym || line[i] === WILD);

      if (isMatch) {
        if (curLen === 0) curStart = i;
        curLen++;
        if (curLen > maxLen) {
          maxLen = curLen;
          maxStart = curStart;
        }
      } else {
        curLen = 0;
        curStart = -1;
      }
    }

    if (maxLen < 3) continue;

    const chainCells = [];
    for (let k = 0; k < maxLen; k++) chainCells.push(maxStart + k);

    if (sym !== WILD) {
      const hasSym = chainCells.some(i => line[i] === sym);
      if (!hasSym) continue;
    }

    if (
      !best ||
      maxLen > best.count ||
      (maxLen === best.count && best.symbol === WILD && sym !== WILD)
    ) {
      best = {
        symbol: sym,
        count: maxLen,
        start: maxStart,
        cells: chainCells,
        multiplier: multForCount(maxLen),
      };
    }
  }

  return best ? [best] : [];
}

async function spin() {
  if (spinning) return;
  if (bet < 1) {
    resultEl.innerHTML = `<div class="line-none">Введи ставку!</div>`;
    return;
  }
  if (bet > balance) {
    resultEl.innerHTML = `<div class="line-none">Недостаточно средств!</div>`;
    return;
  }

  spinning = true;
  updateBet();
  cells.forEach(c => c.classList.remove("win"));

  balance -= bet;
  updateBalance();
  resultEl.innerHTML = "";

  reels.forEach(r => r.classList.add("spin"));

  const final = Array.from({ length: 5 }, () =>
    Array.from({ length: 3 }, randomSymbol)
  );

  const stopTimes = [700, 900, 1100, 1300, 1500];
  const startTime = performance.now();
  const stopped = [false, false, false, false, false];

  await new Promise(resolve => {
    function tick() {
      const elapsed = performance.now() - startTime;
      for (let i = 0; i < 5; i++) {
        if (stopped[i]) continue;
        if (elapsed >= stopTimes[i]) {
          for (let j = 0; j < 3; j++) cells[i * 3 + j].textContent = final[i][j];
          reels[i].classList.remove("spin");
          stopped[i] = true;
        } else {
          for (let j = 0; j < 3; j++) cells[i * 3 + j].textContent = randomSymbol();
        }
      }
      if (stopped.every(s => s)) resolve();
      else requestAnimationFrame(tick);
    }
    tick();
  });

  checkWin(final);
}

function checkWin(final) {
  const flat = [];
  for (let col = 0; col < 5; col++) {
    for (let row = 0; row < 3; row++) {
      flat.push(final[col][row]);
    }
  }

  const winners = [];
  const winningCellIndices = new Set();

  LINES.forEach(line => {
    const lineSymbols = line.cells.map(idx => flat[idx]);
    const lineWinners = evaluateLine(lineSymbols);
    lineWinners.forEach(w => {
      winners.push({ ...w, lineName: line.name, lineRef: line });
      w.cells.forEach(localIdx => {
        winningCellIndices.add(line.cells[localIdx]);
      });
    });
  });

  let running = bet;
  const steps = [];

  if (winners.length > 0) {
    winners.forEach(w => {
      const prev = running;
      running = prev * w.multiplier;
      const usedWild = w.cells.some(i => flat[w.lineRef.cells[i]] === WILD);
      steps.push({
        symbol: w.symbol,
        count: w.count,
        mult: w.multiplier,
        prev,
        next: running,
        usedWild,
        lineName: w.lineName,
      });
    });
  }

  const totalWon = winners.length > 0 ? running : 0;
  const net = totalWon - bet;

  balance += totalWon;
  updateBalance();

  let html = "";

  if (steps.length > 0) {
    html += steps.map(s => {
      const wildNote = s.usedWild ? " +🍾" : "";
      return `<div class="line-info">${s.lineName}: ${s.symbol}×${s.count}${wildNote} → ${fmt(s.prev)} × ${s.mult} = ${fmt(s.next)} ₽</div>`;
    }).join("");
  } else {
    html += `<div class="line-none">Нет совпадений</div>`;
  }

  html += `<div class="line-divider"></div>`;

  const sign = net >= 0 ? "+" : "";
  const totalClass = net >= 0 ? "total-win" : "total-lose";
  html += `<div class="line-total ${totalClass}">Итог: ${sign}${fmt(net)} ₽</div>`;

  resultEl.innerHTML = html;

  if (winners.length > 0) {
    winningCellIndices.forEach(idx => cells[idx].classList.add("win"));
  }

  if (bet > balance && balance >= 1) {
    bet = balance;
    betInput.value = fmt(bet);
  }

  spinning = false;

  if (balance < 1) {
    resultEl.innerHTML = `<div class="line-none">Игра окончена! 😅 Обнови страницу, чтобы начать заново.</div>`;
  }

  updateBet();
}

spinBtn.addEventListener("click", spin);

document.addEventListener("keydown", e => {
  if (e.code === "Space" && !spinning) {
    e.preventDefault();
    spin();
  }
});

updateBalance();
updateBet();