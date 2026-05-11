const TIMER_DURATION_SECONDS = 150;
const TIMER_DURATION_MS = TIMER_DURATION_SECONDS * 1000;
function buildFallbackProblems(count = 10) {
  return Array.from({ length: count }, (_, i) => ({
    title: `Problema ${i + 1}`,
    text: `[Vendosni këtu tekstin e problemit ${i + 1}]`,
    answer: `[Vendosni këtu përgjigjen e problemit ${i + 1}]`
  }));
}

function loadProblemsFromHtml() {
  const problemItems = Array.from(document.querySelectorAll("#problem-bank .problem-item"));

  if (!problemItems.length) {
    return buildFallbackProblems();
  }

  const parsedProblems = problemItems.map((item, index) => {
    const title = item.querySelector(".problem-bank-title")?.textContent.trim() || `Problema ${index + 1}`;
    const text =
      item.querySelector(".problem-bank-question")?.textContent.trim() ||
      `[Vendosni këtu tekstin e problemit ${index + 1}]`;
    const answerElement = item.querySelector(".problem-bank-answer");
    const answer =
      answerElement?.innerHTML.trim() ||
      `[Vendosni këtu përgjigjen e problemit ${index + 1}]`;

    return { title, text, answer };
  });

  return parsedProblems.length ? parsedProblems : buildFallbackProblems();
}

const problems = loadProblemsFromHtml();
const TOTAL_PROBLEMS = problems.length;

const screens = {
  start: document.getElementById("start-screen"),
  rules: document.getElementById("rules-screen"),
  quiz: document.getElementById("quiz-screen"),
  end: document.getElementById("end-screen")
};

const elements = {
  startBtn: document.getElementById("start-btn"),
  continueBtn: document.getElementById("continue-btn"),
  restartBtn: document.getElementById("restart-btn"),
  fullscreenBtn: document.getElementById("fullscreen-btn"),
  pauseBtn: document.getElementById("pause-btn"),
  answerBtn: document.getElementById("answer-btn"),
  nextBtn: document.getElementById("next-btn"),
  timerDisplay: document.getElementById("timer-display"),
  progressFill: document.getElementById("progress-fill"),
  problemCounter: document.getElementById("problem-counter"),
  problemTitle: document.getElementById("problem-title"),
  problemText: document.getElementById("problem-text"),
  stateMessage: document.getElementById("state-message"),
  answerModal: document.getElementById("answer-modal"),
  answerText: document.getElementById("answer-text"),
  closeModalBtn: document.getElementById("close-modal-btn")
};

let currentProblemIndex = 0;
let timerInterval = null;
let timerStartTimestamp = 0;
let elapsedMsBeforeCurrentRun = 0;
let canRevealAndAdvance = false;
let timeoutTriggered = false;

function showScreen(screenElement) {
  Object.values(screens).forEach((screen) => screen.classList.remove("active"));
  screenElement.classList.add("active");
}

function formatTime(remainingMs) {
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
}

function updateTimerAndProgress(remainingMs) {
  const safeMs = Math.max(0, remainingMs);
  elements.timerDisplay.textContent = formatTime(safeMs);
  const percent = (safeMs / TIMER_DURATION_MS) * 100;
  elements.progressFill.style.width = `${percent}%`;
}

function updateActionButtons() {
  elements.answerBtn.disabled = !canRevealAndAdvance;
  elements.nextBtn.disabled = !canRevealAndAdvance;
}

function setStateMessage(text, type = "") {
  elements.stateMessage.textContent = text;
  elements.stateMessage.classList.remove("ready", "timeout");
  if (type) {
    elements.stateMessage.classList.add(type);
  }
}

function stopTimerInterval() {
  if (timerInterval !== null) {
    clearInterval(timerInterval);
    timerInterval = null;
  }
}

function isFullscreenSupported() {
  const root = document.documentElement;
  return Boolean(
    root.requestFullscreen ||
      root.webkitRequestFullscreen ||
      root.msRequestFullscreen ||
      document.exitFullscreen ||
      document.webkitExitFullscreen ||
      document.msExitFullscreen
  );
}

function getFullscreenElement() {
  return document.fullscreenElement || document.webkitFullscreenElement || document.msFullscreenElement;
}

function updateFullscreenButtonState() {
  if (!elements.fullscreenBtn) {
    return;
  }

  if (!isFullscreenSupported()) {
    elements.fullscreenBtn.disabled = true;
    elements.fullscreenBtn.textContent = "Fullscreen N/A";
    elements.fullscreenBtn.setAttribute("aria-pressed", "false");
    return;
  }

  const isFullscreen = Boolean(getFullscreenElement());
  elements.fullscreenBtn.textContent = isFullscreen ? "Dil nga Ekrani i Plotë" : "Ekran i Plotë";
  elements.fullscreenBtn.setAttribute("aria-pressed", String(isFullscreen));
}

async function toggleFullscreenMode() {
  if (!isFullscreenSupported()) {
    return;
  }

  try {
    if (getFullscreenElement()) {
      if (document.exitFullscreen) {
        await document.exitFullscreen();
      } else if (document.webkitExitFullscreen) {
        document.webkitExitFullscreen();
      } else if (document.msExitFullscreen) {
        document.msExitFullscreen();
      }
    } else {
      const root = document.documentElement;
      if (root.requestFullscreen) {
        await root.requestFullscreen();
      } else if (root.webkitRequestFullscreen) {
        root.webkitRequestFullscreen();
      } else if (root.msRequestFullscreen) {
        root.msRequestFullscreen();
      }
    }
  } catch (error) {
    console.error("Nuk u aktivizua ekrani i plotë:", error);
  } finally {
    updateFullscreenButtonState();
  }
}

function playTimeUpSound() {
  try {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      return;
    }

    const audioContext = new AudioContextClass();
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
    oscillator.frequency.exponentialRampToValueAtTime(660, audioContext.currentTime + 0.65);

    gainNode.gain.setValueAtTime(0.0001, audioContext.currentTime);
    gainNode.gain.exponentialRampToValueAtTime(0.25, audioContext.currentTime + 0.03);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.95);

    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    oscillator.start();
    oscillator.stop(audioContext.currentTime + 1);

    oscillator.onended = () => {
      audioContext.close();
    };
  } catch (error) {
    console.error("Nuk u luajt tingulli i përfundimit të kohës:", error);
  }
}

function handleTimeEnd() {
  if (timeoutTriggered) {
    return;
  }

  timeoutTriggered = true;
  stopTimerInterval();
  elapsedMsBeforeCurrentRun = TIMER_DURATION_MS;
  canRevealAndAdvance = true;
  elements.pauseBtn.disabled = true;
  elements.pauseBtn.textContent = "Koha Mbaroi";
  updateTimerAndProgress(0);
  updateActionButtons();
  setStateMessage("Koha përfundoi. Tani mund të shikoni përgjigjen ose të kaloni në faqen tjetër.", "timeout");
  playTimeUpSound();
}

function tickTimer() {
  const elapsedInThisRun = Date.now() - timerStartTimestamp;
  const elapsedTotal = elapsedMsBeforeCurrentRun + elapsedInThisRun;
  const remainingMs = TIMER_DURATION_MS - elapsedTotal;
  updateTimerAndProgress(remainingMs);

  if (remainingMs <= 0) {
    handleTimeEnd();
  }
}

function startProblemTimer() {
  timerStartTimestamp = Date.now();
  stopTimerInterval();
  timerInterval = setInterval(tickTimer, 100);
  tickTimer();
}

function resetProblemState() {
  stopTimerInterval();
  elapsedMsBeforeCurrentRun = 0;
  canRevealAndAdvance = false;
  timeoutTriggered = false;
  elements.pauseBtn.disabled = false;
  elements.pauseBtn.textContent = "Ndalo Kohën";
  updateTimerAndProgress(TIMER_DURATION_MS);
  updateActionButtons();
  setStateMessage('Pritni deri sa të mbarojë koha ose shtypni "Ndalo Kohën" për të vazhduar.');
}

function closeAnswerModal() {
  elements.answerModal.classList.add("hidden");
  elements.answerModal.setAttribute("aria-hidden", "true");
}

function openAnswerModal() {
  if (!canRevealAndAdvance) {
    return;
  }
  elements.answerText.innerHTML = problems[currentProblemIndex].answer;
  elements.answerModal.classList.remove("hidden");
  elements.answerModal.setAttribute("aria-hidden", "false");
}

function renderCurrentProblem() {
  const current = problems[currentProblemIndex];
  elements.problemCounter.textContent = `Problema ${currentProblemIndex + 1} / ${TOTAL_PROBLEMS}`;
  elements.problemTitle.textContent = current.title;
  elements.problemText.textContent = current.text;
}

function loadProblem(index) {
  currentProblemIndex = index;
  closeAnswerModal();
  renderCurrentProblem();
  resetProblemState();
  startProblemTimer();
}

function startQuiz() {
  showScreen(screens.quiz);
  loadProblem(0);
}

function pauseCurrentTimer() {
  if (canRevealAndAdvance || timeoutTriggered) {
    return;
  }

  const elapsedInThisRun = Date.now() - timerStartTimestamp;
  elapsedMsBeforeCurrentRun = Math.min(TIMER_DURATION_MS, elapsedMsBeforeCurrentRun + elapsedInThisRun);
  stopTimerInterval();
  canRevealAndAdvance = true;
  elements.pauseBtn.disabled = true;
  elements.pauseBtn.textContent = "Koha u Ndal";
  updateActionButtons();
  setStateMessage("Koha u ndalua. Tani mund të shikoni përgjigjen ose të kaloni në faqen tjetër.", "ready");
}

function goToNextProblem() {
  if (!canRevealAndAdvance) {
    return;
  }

  if (currentProblemIndex < TOTAL_PROBLEMS - 1) {
    loadProblem(currentProblemIndex + 1);
  } else {
    stopTimerInterval();
    closeAnswerModal();
    showScreen(screens.end);
  }
}

function restartQuizFlow() {
  stopTimerInterval();
  closeAnswerModal();
  showScreen(screens.start);
}

elements.startBtn.addEventListener("click", () => showScreen(screens.rules));
elements.continueBtn.addEventListener("click", startQuiz);
elements.restartBtn.addEventListener("click", restartQuizFlow);
if (elements.fullscreenBtn) {
  elements.fullscreenBtn.addEventListener("click", toggleFullscreenMode);
}
elements.pauseBtn.addEventListener("click", pauseCurrentTimer);
elements.answerBtn.addEventListener("click", openAnswerModal);
elements.nextBtn.addEventListener("click", goToNextProblem);
elements.closeModalBtn.addEventListener("click", closeAnswerModal);
document.addEventListener("fullscreenchange", updateFullscreenButtonState);
document.addEventListener("webkitfullscreenchange", updateFullscreenButtonState);
document.addEventListener("MSFullscreenChange", updateFullscreenButtonState);

elements.answerModal.addEventListener("click", (event) => {
  if (event.target === elements.answerModal) {
    closeAnswerModal();
  }
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeAnswerModal();
  }
});

updateFullscreenButtonState();
showScreen(screens.start);