const AMOUNTS = [
  0.01, 1, 5, 10, 25, 50, 75, 100, 200, 300, 400, 500, 750,
  1000, 5000, 10000, 25000, 50000, 75000, 100000, 200000, 300000,
  400000, 500000, 750000, 1000000
];

const ROUND_TARGETS = [6, 5, 4, 3, 2, 1, 1, 1, 1, 1, 1];

const elements = {
  caseGrid: document.querySelector('#caseGrid'),
  moneyList: document.querySelector('#moneyList'),
  remainingCount: document.querySelector('#remainingCount'),
  roundLabel: document.querySelector('#roundLabel'),
  mainInstruction: document.querySelector('#mainInstruction'),
  subInstruction: document.querySelector('#subInstruction'),
  playerCaseStat: document.querySelector('#playerCaseStat'),
  roundProgressStat: document.querySelector('#roundProgressStat'),
  bestOfferStat: document.querySelector('#bestOfferStat'),
  revealToast: document.querySelector('#revealToast'),
  revealedAmount: document.querySelector('#revealedAmount'),
  offerModal: document.querySelector('#offerModal'),
  offerAmount: document.querySelector('#offerAmount'),
  offerContext: document.querySelector('#offerContext'),
  resultModal: document.querySelector('#resultModal'),
  resultEyebrow: document.querySelector('#resultEyebrow'),
  resultTitle: document.querySelector('#resultTitle'),
  resultMessage: document.querySelector('#resultMessage'),
  resultWinnings: document.querySelector('#resultWinnings'),
  resultCaseValue: document.querySelector('#resultCaseValue'),
  restartButton: document.querySelector('#restartButton'),
  playAgainButton: document.querySelector('#playAgainButton'),
  dealButton: document.querySelector('#dealButton'),
  noDealButton: document.querySelector('#noDealButton')
};

let game;
let toastTimer;
let offerTimer;

function shuffle(values) {
  const result = [...values];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [result[index], result[randomIndex]] = [result[randomIndex], result[index]];
  }
  return result;
}

function formatMoney(value) {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: value < 1 ? 2 : 0,
    maximumFractionDigits: value < 1 ? 2 : 0
  }).format(value);
}

function resetGame() {
  clearTimeout(toastTimer);
  clearTimeout(offerTimer);
  const shuffledAmounts = shuffle(AMOUNTS);
  game = {
    cases: shuffledAmounts.map((amount, index) => ({ id: index + 1, amount, opened: false })),
    playerCaseId: null,
    phase: 'selecting',
    round: 0,
    openedThisRound: 0,
    currentOffer: 0,
    bestOffer: 0
  };
  hideModal(elements.offerModal);
  hideModal(elements.resultModal);
  elements.revealToast.classList.remove('show');
  render();
}

function render() {
  renderCases();
  renderMoneyBoard();
  renderStatus();
}

function renderCases() {
  elements.caseGrid.innerHTML = '';
  game.cases.forEach((caseData) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'case';
    button.dataset.caseId = caseData.id;
    button.setAttribute('aria-label', `${caseData.id}号箱`);
    if (caseData.id === game.playerCaseId) button.classList.add('player-case');
    if (caseData.opened) button.classList.add('opened');
    const isPlayerCaseLocked = caseData.id === game.playerCaseId && game.phase !== 'selecting';
    const isInteractionLocked = !['selecting', 'opening'].includes(game.phase);
    button.disabled = caseData.opened || isPlayerCaseLocked || isInteractionLocked;
    button.innerHTML = `<span class="case-number">${caseData.id}</span>`;
    button.addEventListener('click', () => handleCaseClick(caseData.id));
    elements.caseGrid.appendChild(button);
  });
}

function renderMoneyBoard() {
  const activeAmounts = new Set(game.cases.filter((item) => !item.opened).map((item) => item.amount));
  elements.moneyList.innerHTML = AMOUNTS.map((amount) => (
    `<div class="money-item ${activeAmounts.has(amount) ? '' : 'eliminated'}">${formatMoney(amount)}</div>`
  )).join('');
  elements.remainingCount.textContent = `${activeAmounts.size} 项`;
}

function renderStatus() {
  const target = getRoundTarget();
  elements.playerCaseStat.textContent = game.playerCaseId ? `#${game.playerCaseId}` : '—';
  elements.bestOfferStat.textContent = game.bestOffer ? formatMoney(game.bestOffer) : '$0';

  if (game.phase === 'selecting') {
    elements.roundLabel.textContent = '准备开始';
    elements.mainInstruction.textContent = '选择一个属于你的箱子';
    elements.subInstruction.textContent = '它将保持关闭，直到你接受报价或坚持到最后。';
    elements.roundProgressStat.textContent = '0 / 0';
    return;
  }

  if (game.phase === 'ended') return;
  const remainingInRound = Math.max(0, target - game.openedThisRound);
  elements.roundLabel.textContent = `第 ${game.round + 1} 轮`;
  elements.mainInstruction.textContent = remainingInRound === 1 ? '再开启 1 个箱子' : `开启 ${remainingInRound} 个箱子`;
  elements.subInstruction.textContent = '每次开启后，银行家都会尝试买走你手中的箱子。';
  elements.roundProgressStat.textContent = `${game.openedThisRound} / ${target}`;
}

function getRoundTarget() {
  const unopenedOthers = game.cases.filter((item) => !item.opened && item.id !== game.playerCaseId).length;
  return Math.min(ROUND_TARGETS[Math.min(game.round, ROUND_TARGETS.length - 1)], Math.max(1, unopenedOthers));
}

function handleCaseClick(caseId) {
  if (game.phase === 'selecting') {
    game.playerCaseId = caseId;
    game.phase = 'opening';
    render();
    return;
  }

  if (game.phase !== 'opening' || caseId === game.playerCaseId) return;
  const selectedCase = game.cases.find((item) => item.id === caseId);
  if (!selectedCase || selectedCase.opened) return;

  selectedCase.opened = true;
  game.openedThisRound += 1;
  game.phase = 'revealing';
  showReveal(selectedCase.amount);
  render();
  offerTimer = setTimeout(showBankerOffer, 900);
}

function showReveal(amount) {
  elements.revealedAmount.textContent = formatMoney(amount);
  elements.revealToast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => elements.revealToast.classList.remove('show'), 2400);
}

function calculateOffer() {
  const remainingValues = game.cases.filter((item) => !item.opened).map((item) => item.amount);
  const expectedValue = remainingValues.reduce((sum, value) => sum + value, 0) / remainingValues.length;
  const progress = (AMOUNTS.length - remainingValues.length) / (AMOUNTS.length - 1);
  const maxValue = Math.max(...remainingValues);
  const riskRatio = expectedValue > 0 ? maxValue / expectedValue : 1;
  const riskPenalty = Math.min(0.1, Math.max(0, (riskRatio - 2) * 0.018));
  const bankerFactor = Math.min(0.94, 0.4 + progress * 0.5 - riskPenalty);
  const variance = 0.96 + Math.random() * 0.05;
  const rawOffer = expectedValue * bankerFactor * variance;

  let step = 0.01;
  if (rawOffer >= 100000) step = 1000;
  else if (rawOffer >= 10000) step = 500;
  else if (rawOffer >= 1000) step = 100;
  else if (rawOffer >= 100) step = 10;
  else if (rawOffer >= 10) step = 1;

  return Math.min(1000000, Math.max(0.01, Math.floor(rawOffer / step) * step));
}

function showBankerOffer() {
  game.phase = 'offer';
  game.currentOffer = calculateOffer();
  game.bestOffer = Math.max(game.bestOffer, game.currentOffer);
  const remainingCases = game.cases.filter((item) => !item.opened).length;
  elements.offerAmount.textContent = formatMoney(game.currentOffer);
  elements.offerContext.textContent = `场上还剩 ${remainingCases} 个未开启箱子，这是银行家的收购价。`;
  elements.bestOfferStat.textContent = formatMoney(game.bestOffer);
  showModal(elements.offerModal);
  renderCases();
}

function rejectOffer() {
  hideModal(elements.offerModal);
  const unopenedOthers = game.cases.filter((item) => !item.opened && item.id !== game.playerCaseId);
  if (unopenedOthers.length === 0) {
    finishWithoutDeal();
    return;
  }

  if (game.openedThisRound >= getRoundTarget()) {
    game.round += 1;
    game.openedThisRound = 0;
  }
  game.phase = 'opening';
  render();
}

function acceptOffer() {
  const playerCase = game.cases.find((item) => item.id === game.playerCaseId);
  finishGame({
    dealt: true,
    winnings: game.currentOffer,
    caseValue: playerCase.amount
  });
}

function finishWithoutDeal() {
  const playerCase = game.cases.find((item) => item.id === game.playerCaseId);
  finishGame({ dealt: false, winnings: playerCase.amount, caseValue: playerCase.amount });
}

function finishGame({ dealt, winnings, caseValue }) {
  game.phase = 'ended';
  game.cases.find((item) => item.id === game.playerCaseId).opened = true;
  hideModal(elements.offerModal);
  elements.resultEyebrow.textContent = dealt ? 'DEAL · 交易达成' : 'NO DEAL · 坚持到底';
  elements.resultTitle.textContent = dealt ? '你接受了银行家的报价' : '你的箱子揭晓了';
  const difference = winnings - caseValue;
  elements.resultMessage.textContent = dealt
    ? (difference >= 0 ? `明智的交易：报价比箱内金额高出 ${formatMoney(difference)}。` : `箱内金额比报价高出 ${formatMoney(Math.abs(difference))}。`)
    : '你拒绝了所有报价，最终带走箱子里的全部金额。';
  elements.resultWinnings.textContent = formatMoney(winnings);
  elements.resultCaseValue.textContent = formatMoney(caseValue);
  elements.mainInstruction.textContent = '本局游戏结束';
  elements.subInstruction.textContent = dealt ? '银行家买走了你的箱子。' : '你选择相信自己的箱子。';
  elements.roundLabel.textContent = dealt ? 'DEAL' : 'NO DEAL';
  renderCases();
  renderMoneyBoard();
  showModal(elements.resultModal);
}

function showModal(modal) {
  modal.classList.add('visible');
  modal.setAttribute('aria-hidden', 'false');
}

function hideModal(modal) {
  modal.classList.remove('visible');
  modal.setAttribute('aria-hidden', 'true');
}

elements.noDealButton.addEventListener('click', rejectOffer);
elements.dealButton.addEventListener('click', acceptOffer);
elements.restartButton.addEventListener('click', resetGame);
elements.playAgainButton.addEventListener('click', resetGame);

resetGame();
