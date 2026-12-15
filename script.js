const SYMBOLS = ["🍒", "🍋", "🍊", "🍇", "🔔", "💎", "7️⃣", "⭐"];
const PAYOUTS = {
  "7️⃣": 100, "💎": 60, "🔔": 40, "⭐": 30,
  "🍇": 20, "🍊": 15, "🍋": 10, "🍒": 6,
};

let balance = 1000;
let bet = 10;
let spinning = false;

const reels = document.querySelectorAll(".reel");
const balanceEl = document.getElementById("balance");
const betInput = document.getElementById("betInput");
const quickBtns = document.querySelectorAll(".quick-btn");
const resultEl = document.getElementById("result");
const spinBtn = document.getElementById("spinBtn");

function updateBalance() {
  balanceEl.textContent = `Баланс: ${balance} ₽`;
}

function updateBet() {
  betInput.disabled = spinning;
  spinBtn.disabled = spinning || bet > balance || balance < 1;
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
  let v = parseInt(value, 10);
  if (isNaN(v) || v < 1) v = 1;
  if (v > balance) v = balance;
  bet = v;
  betInput.value = bet;
  updateBet();
}

betInput.addEventListener("input", () => {
  if (spinning) return;
  let v = parseInt(betInput.value, 10);
  if (isNaN(v) || v < 1) v = 1;
  bet = v;
  updateBet();
});

betInput.addEventListener("blur", () => {
  if (spinning) return;
  if (bet > balance) bet = balance;
  if (bet < 1) bet = 1;
  betInput.value = bet;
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
  return SYMBOLS[Math.floor(Math.random() * SYMBOLS.length)];
}

async function spin() {
  if (spinning) return;
  if (bet > balance) {
    resultEl.textContent = "Недостаточно средств!";
    resultEl.style.color = "#ff4444";
    return;
  }

  spinning = true;
  updateBet();

  balance -= bet;
  updateBalance();
  resultEl.textContent = "";
  resultEl.style.color = "#ffd700";

  reels.forEach(r => r.classList.add("spin"));

  const final = Array.from({ length: 5 }, randomSymbol);
  const stopTimes = [600, 800, 1000, 1200, 1400];
  const startTime = performance.now();
  const stopped = [false, false, false, false, false];

  await new Promise(resolve => {
    function tick() {
      const elapsed = performance.now() - startTime;
      for (let i = 0; i < 5; i++) {
        if (!stopped[i]) {
          if (elapsed >= stopTimes[i]) {
            reels[i].textContent = final[i];
            reels[i].classList.remove("spin");
            stopped[i] = true;
          } else {
            reels[i].textContent = randomSymbol();
          }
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
  const counts = {};
  final.forEach(s => {
    counts[s] = (counts[s] || 0) + 1;
  });

  let bestSymbol = null;
  let bestCount = 0;
  for (const [sym, cnt] of Object.entries(counts)) {
    if (cnt > bestCount) {
      bestCount = cnt;
      bestSymbol = sym;
    }
  }

  let won = 0;
  let msg = "";
  let color = "#ffd700";

  if (bestCount === 5) {
    const mult = PAYOUTS[bestSymbol];
    won = bet * mult;
    msg = `🎉🎉 ДЖЕКПОТ! ${bestSymbol}×5 +${won} ₽ (×${mult})`;
    color = "#00ff88";
  } else if (bestCount === 4) {
    const mult = Math.floor(PAYOUTS[bestSymbol] / 2);
    won = bet * mult;
    msg = `🔥 ${bestSymbol}×4 +${won} ₽ (×${mult})`;
    color = "#00ff88";
  } else if (bestCount === 3) {
    const mult = Math.max(1, Math.floor(PAYOUTS[bestSymbol] / 4));
    won = bet * mult;
    msg = `✨ ${bestSymbol}×3 +${won} ₽ (×${mult})`;
    color = "#ffd700";
  } else if (bestCount === 2) {
    won = bet;
    msg = `Пара ${bestSymbol} — ставка возвращена`;
    color = "#888";
  } else {
    msg = "Повезёт в следующий раз 💸";
    color = "#ff4444";
  }

  balance += won;
  updateBalance();
  resultEl.textContent = msg;
  resultEl.style.color = color;

  if (won > 0) {
    resultEl.classList.remove("win-flash");
    void resultEl.offsetWidth;
    resultEl.classList.add("win-flash");
    reels.forEach(r => {
      r.classList.remove("win-flash");
      void r.offsetWidth;
      r.classList.add("win-flash");
    });
  }

  if (bet > balance && balance >= 1) {
    bet = balance;
    betInput.value = bet;
  }

  spinning = false;

  if (balance < 1) {
    resultEl.textContent = "GameOver. Refresh page";
    resultEl.style.color = "#ff4444";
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