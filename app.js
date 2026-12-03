'use strict';

const app = document.querySelector('#app');
const toast = document.querySelector('#announcement');
const shareDialog = document.querySelector('#share-dialog');
const shareValue = document.querySelector('#share-value');
const storageKey = 'hanukkah-20-self-report-v3';
const previousStorageKey = 'hanukkah-20-self-report-v2';
const questionSetVersion = 4;
const trackKeys = Object.keys(quiz);
const descriptions = {
  kids: 'סביבונים, סופגניות והמכבים',
  adults: 'היסטוריה, מסורת ושירי חנוכה'
};
const trackIcons = {
  kids: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M6 25C2 12 13 5 27 5c0 14-7 25-21 20Z" fill="#9bbf73" stroke="#4c7440" stroke-width="2"/><path d="M5 28 22 11M12 21v-7m1 6h7" stroke="#4c7440" stroke-width="2" stroke-linecap="round"/></svg>',
  adults: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M8 6h17v21H8Z" fill="#f4dfac" stroke="#805d37" stroke-width="2"/><path d="M8 6a3 3 0 0 0-6 0v2h6m17 19a3 3 0 0 0 6 0v-2h-6M12 12h9m-9 5h9m-9 5h6" stroke="#805d37" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  bingo: '<svg viewBox="0 0 32 32" aria-hidden="true"><path d="M11 7V5a5 5 0 0 1 10 0v2M8 8h16M8 27h16" stroke="#805d37" stroke-width="2" stroke-linecap="round"/><rect x="9" y="9" width="14" height="17" rx="5" fill="#f9ce76" stroke="#805d37" stroke-width="2"/><path d="M16 12v11m-4-10v9m8-9v9" stroke="#bb853f" stroke-width="1.5"/></svg>'
};
let toastTimer;
let questionLayoutObserver;
let updateQuestionLayout = () => {};
let questionLayoutFrame;
const questionLayoutCache = new Map();

function countAnswers(run) {
  return run.answers.filter(answer => answer !== null).length;
}

function freshRun(key) {
  return { answers: Array(quiz[key].questions.length).fill(null), position: 0, finished: false };
}

function loadRuns() {
  let cached;
  let legacy = false;
  try {
    cached = JSON.parse(localStorage.getItem(storageKey));
    if (!cached) {
      cached = JSON.parse(localStorage.getItem(previousStorageKey));
      legacy = true;
    }
  } catch {
    cached = null;
  }
  return Object.fromEntries(trackKeys.map(key => {
    const run = freshRun(key);
    const saved = cached?.[key];
    let savedAnswers = saved?.answers;
    let savedPosition = saved?.position;
    let savedFinished = saved?.finished === true;
    if (legacy && key === 'adults' && Array.isArray(savedAnswers) && [18, 20].includes(savedAnswers.length)) {
      // Preserve answers from both previous question sets; the two restored items start unmarked.
      const previousOrder = savedAnswers.length === 18
        ? [0, 1, 2, null, 3, 4, 5, 6, 7, 8, 9, null, 10, 11, 12, 13, 14, 15, 16, 17]
        : [0, 1, 2, null, 4, 5, 6, 7, 8, 9, 10, null, 12, 13, 14, 15, 16, 17, 3, 19];
      const previousLength = savedAnswers.length;
      savedAnswers = previousOrder.map(index => index === null ? null : savedAnswers[index]);
      if (Number.isInteger(savedPosition)) {
        const previousPosition = Math.min(Math.max(savedPosition, 0), previousLength - 1);
        const retainedPosition = previousOrder.indexOf(previousPosition);
        savedPosition = retainedPosition >= 0 ? retainedPosition : previousPosition;
      }
      if (savedFinished) savedPosition = 3;
      savedFinished = false;
    }
    if (Array.isArray(savedAnswers)) {
      run.answers = run.answers.map((_, index) => {
        const answer = savedAnswers[index];
        return typeof answer === 'boolean' ? answer : null;
      });
    }
    if (Number.isInteger(savedPosition)) {
      run.position = Math.min(Math.max(savedPosition, 0), run.answers.length - 1);
    }
    run.finished = savedFinished && run.position === run.answers.length - 1;
    if (key === 'adults' && cached && cached.questionSetVersion !== questionSetVersion) {
      // Questions 12 and 17 were replaced; retain marks for all other questions.
      run.answers[11] = null;
      run.answers[16] = null;
      if (run.finished) {
        run.position = 11;
        run.finished = false;
      }
    }
    return [key, run];
  }));
}

const runs = loadRuns();
const bingoStorageKey = 'kramim-bingo-v1';
const bingoRun = loadBingo();

function loadBingo() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(bingoStorageKey));
  } catch {
    saved = null;
  }
  let choices = saved?.choices;
  let position = saved?.position;
  if (choices?.length === 10 && bingoQuestions.length === 9) {
    choices = choices.filter((_, index) => index !== 5);
    if (Number.isInteger(position) && position > 5) position -= 1;
  }
  return {
    choices: bingoQuestions.map((item, index) => {
      const choice = choices?.[index];
      return Number.isInteger(choice) && choice >= 0 && choice < item.options.length ? choice : null;
    }),
    position: Number.isInteger(position) ? Math.max(0, Math.min(position, bingoQuestions.length - 1)) : 0,
    finished: saved?.finished === true
  };
}

function saveBingo() {
  try {
    localStorage.setItem(bingoStorageKey, JSON.stringify(bingoRun));
  } catch {
    // The current tab remains playable when browser storage is unavailable.
  }
}

function saveRuns() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ questionSetVersion, ...runs }));
  } catch {
    // The current tab remains playable when browser storage is unavailable.
  }
}

function showHome() {
  const tracks = trackKeys.map(key => {
    const track = quiz[key];
    const run = runs[key];
    const answered = countAnswers(run);
    const started = run.position > 0 || answered > 0;
    const action = run.finished ? 'לסיכום' : started ? 'להמשיך' : 'מתחילים';
    const description = started && !run.finished ? `ממשיכים משאלה ${run.position + 1}` : descriptions[key];
    return `<a class="track with-guardian ${track.theme}" href="#${key}">
      <span class="track-count">${track.questions.length} שאלות</span>
      <span class="track-title">${trackIcons[key]}<span>${track.label}</span></span>
      <span class="track-description">${description}</span>
      <span class="track-action" aria-hidden="true">${action}</span>
      <img class="track-guardian" src="${track.guardian}" alt="" aria-hidden="true" width="1536" height="1024" decoding="async">
    </a>`;
  }).join('');
  app.innerHTML = `<header class="home-heading">
    <h1 id="quiz-title" tabindex="-1">חידון כרמים לחנוכה</h1>
  </header>
  <section class="village-banner" aria-label="כפר הכרם הנסתר">
    <img src="hidden-vineyard-leaders.jpg" alt="כפר הכרם הנסתר בסגנון אנימה ובהשראת בית הכרם הירוקה; ברכס הרחוק חצובות המנהיגה הראשונה משמאל והמנהיגה הנוכחית מימין" width="1672" height="941" decoding="async">
  </section>
  <section class="track-area" aria-labelledby="track-heading">
    <h2 id="track-heading" class="track-heading">בוחרים מסלול</h2>
    <div class="track-list">${tracks}
      <a class="track bingo" href="#bingo">
        <span class="track-count">${bingoQuestions.length} שאלות · רק לשם הצחוק</span>
        <span class="track-title">${trackIcons.bingo}<span>בינגו כרמים</span></span>
        <span class="track-description">כל התשובות ברוח הקהילה 😉</span>
        <span class="track-action" aria-hidden="true">${bingoRun.finished ? 'לבינגו שלנו' : bingoRun.choices.some(choice => choice !== null) ? 'ממשיכים' : 'מדליקים נר'}</span>
      </a>
    </div>
  </section>`;
}

function showBingo() {
  if (bingoRun.finished) {
    showBingoResults();
    return;
  }
  const index = bingoRun.position;
  const item = bingoQuestions[index];
  const selected = bingoRun.choices[index];
  const candles = bingoQuestions.map((_, candleIndex) => {
    const lit = bingoRun.choices[candleIndex] !== null;
    const shamash = candleIndex === 4;
    return `<button type="button" class="bingo-candle${shamash ? ' is-shamash' : ''}${lit ? ' is-lit' : ''}" data-bingo-candle="${candleIndex}" aria-label="${shamash ? 'השמש, שאלה 5' : `נר ${candleIndex + 1}`}${lit ? ', בחרנו תשובה' : ''}"${candleIndex === index ? ' aria-current="step"' : ''}>
      <span class="little-candle" aria-hidden="true"></span><span>${shamash ? 'שמש' : candleIndex + 1}</span>
    </button>`;
  }).join('');
  const options = item.options.map((option, optionIndex) => `<button type="button" class="bingo-option" data-bingo-option="${optionIndex}" aria-pressed="${selected === optionIndex}">
    <span class="bingo-option-number" aria-hidden="true">${optionIndex + 1}</span><span>${option}</span>
  </button>`).join('');
  app.innerHTML = `<section class="play bingo-play" aria-labelledby="bingo-title">
    <div class="bingo-header"><span class="tag bingo-tag">רק לשם הצחוק</span><h1 id="bingo-title">בינגו כרמים</h1><p>אין כאן תשובה אחת נכונה 😉</p></div>
    <nav class="bingo-menorah" aria-label="בחירת שאלה בחנוכייה">
      <div class="bingo-candles">${candles}</div>
      <span class="bingo-menorah-stand" aria-hidden="true"></span>
    </nav>
    <div class="question-card">
      <p class="bingo-count">${index === 4 ? 'השמש · שאלה 5' : `נר ${index + 1}`} מתוך ${bingoQuestions.length}</p>
      <h2 class="question-title" tabindex="-1">${item.prompt}</h2>
      <div class="bingo-options" role="group" aria-label="בוחרים תשובה בשביל הצחוק">${options}</div>
      <p class="bingo-reaction" role="status" aria-live="polite">${selected !== null ? 'בחירה ברוח כרמים 😄 הנר נדלק!' : ''}</p>
      <div class="question-actions">
        ${index ? '<button class="button button-line" type="button" id="bingo-previous">הקודמת</button>' : '<span></span>'}
        <button class="button" type="button" id="bingo-next">${index + 1 === bingoQuestions.length ? 'סיום הבינגו' : 'לנר הבא'}</button>
      </div>
    </div>
    <a class="back-home" href="#">בחירת מסלול</a>
  </section>`;
  app.querySelectorAll('[data-bingo-candle]').forEach(button => {
    button.addEventListener('click', () => {
      bingoRun.position = Number(button.dataset.bingoCandle);
      saveBingo();
      render(true);
    });
  });
  app.querySelectorAll('[data-bingo-option]').forEach(button => {
    button.addEventListener('click', () => {
      const choice = Number(button.dataset.bingoOption);
      bingoRun.choices[index] = bingoRun.choices[index] === choice ? null : choice;
      saveBingo();
      app.querySelectorAll('[data-bingo-option]').forEach(optionButton => {
        optionButton.setAttribute('aria-pressed', String(Number(optionButton.dataset.bingoOption) === bingoRun.choices[index]));
      });
      const lit = bingoRun.choices[index] !== null;
      const candle = app.querySelector(`[data-bingo-candle="${index}"]`);
      candle.classList.toggle('is-lit', lit);
      candle.setAttribute('aria-label', `${index === 4 ? 'השמש, שאלה 5' : `נר ${index + 1}`}${lit ? ', בחרנו תשובה' : ''}`);
      app.querySelector('.bingo-reaction').textContent = lit ? 'בחירה ברוח כרמים 😄 הנר נדלק!' : '';
    });
  });
  app.querySelector('#bingo-previous')?.addEventListener('click', () => {
    bingoRun.position -= 1;
    saveBingo();
    render(true);
  });
  app.querySelector('#bingo-next').addEventListener('click', () => {
    if (index + 1 === bingoQuestions.length) bingoRun.finished = true;
    else bingoRun.position += 1;
    saveBingo();
    render(true);
  });
}

function showBingoResults() {
  const review = bingoQuestions.map((item, index) => {
    const choice = bingoRun.choices[index];
    return `<details><summary>${item.prompt}</summary><div class="answer-details"><p>${choice === null ? 'עוד לא בחרנו תשובה לנר הזה' : item.options[choice]}</p></div></details>`;
  }).join('');
  app.innerHTML = `<section class="results bingo-play">
    <div class="score-panel bingo-finish"><p class="bingo-finish-icon" aria-hidden="true">🕯️</p><h1 tabindex="-1">כרמים, חג שמח!</h1><p>יש דברים שרק בכרמים מבינים 😄</p></div>
    <div class="result-actions"><button class="button" type="button" id="bingo-restart">עוד סיבוב?</button><a class="button button-line" href="#">בחירת מסלול</a></div>
    <div class="review"><h2>הבינגו שלנו</h2>${review}</div>
  </section>`;
  app.querySelector('#bingo-restart').addEventListener('click', () => {
    bingoRun.choices.fill(null);
    bingoRun.position = 0;
    bingoRun.finished = false;
    saveBingo();
    render(true);
  });
}

function showQuestion(key) {
  const track = quiz[key];
  const run = runs[key];
  const index = run.position;
  const total = track.questions.length;
  const item = track.questions[index];
  const revealed = run.answers[index] !== null;
  app.innerHTML = `<section class="play" aria-label="${track.name}">
    <div class="play-bar"><span class="tag ${track.theme}"><img class="track-avatar" src="${track.guardian}" alt="" aria-hidden="true" width="48" height="32">${track.name}</span><span class="play-count">שאלה ${index + 1} מתוך ${total}</span></div>
    <progress class="progress" value="${index + 1}" max="${total}" aria-label="התקדמות בחידון"></progress>
    <form class="question-card" id="question-form">
      <h1 class="question-title" tabindex="-1">${item.prompt}</h1>
      <p class="thinking-note">חשבו על התשובה, ואז בדקו אם צדקתם.</p>
      <div class="answer-slot">
      <button class="button button-reveal" id="reveal" type="button" aria-expanded="${revealed}" aria-controls="revealed-answer"${revealed ? ' hidden' : ''}>הצגת התשובה</button>
      <section id="revealed-answer" class="revealed-answer" aria-labelledby="answer-title"${revealed ? '' : ' hidden'}>
        <h2 id="answer-title" tabindex="-1">התשובה</h2>
        <p class="answer-text">${item.answer}</p>
        <p class="answer-note">${item.note}</p>
        <div class="self-report" role="group" aria-label="סימון רשות אם צדקנו">
          <button class="report-choice report-yes" id="report-yes" type="button" aria-label="צדקנו" title="צדקנו" aria-pressed="${run.answers[index] === true}"><span aria-hidden="true">✓</span></button>
          <button class="report-choice report-no" id="report-no" type="button" aria-label="לא צדקנו" title="לא צדקנו" aria-pressed="${run.answers[index] === false}"><span aria-hidden="true">✗</span></button>
        </div>
      </section>
      </div>
      <div class="question-actions">
        ${index ? '<button class="button button-line" type="button" id="previous">הקודמת</button>' : '<span></span>'}
        <button class="button" id="advance" type="submit">${index + 1 === total ? 'לסיכום החידון' : 'השאלה הבאה'}</button>
      </div>
    </form>
    <a class="back-home" href="#">בחירת מסלול</a>
  </section>`;

  const form = app.querySelector('#question-form');
  const reveal = form.querySelector('#reveal');
  const answer = form.querySelector('#revealed-answer');
  const yes = form.querySelector('#report-yes');
  const no = form.querySelector('#report-no');
  reveal.addEventListener('click', () => {
    answer.hidden = false;
    reveal.setAttribute('aria-expanded', 'true');
    reveal.hidden = true;
    form.querySelector('#answer-title').focus({ preventScroll: true });
  });
  function setReport(value) {
    run.answers[index] = run.answers[index] === value ? null : value;
    yes.setAttribute('aria-pressed', String(run.answers[index] === true));
    no.setAttribute('aria-pressed', String(run.answers[index] === false));
    saveRuns();
  }
  yes.addEventListener('click', () => setReport(true));
  no.addEventListener('click', () => setReport(false));
  form.querySelector('#previous')?.addEventListener('click', () => {
    run.position -= 1;
    saveRuns();
    render(true);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (index + 1 === total) run.finished = true;
    else run.position += 1;
    saveRuns();
    render(true);
  });
}

function showResults(key) {
  const track = quiz[key];
  const run = runs[key];
  const total = track.questions.length;
  const score = run.answers.filter(answer => answer === true).length;
  const unmarked = total - countAnswers(run);
  const review = track.questions.map((item, index) => {
    const selected = run.answers[index];
    const correct = selected === true;
    const status = selected === null ? 'ללא סימון' : correct ? 'צדקנו' : 'לא צדקנו';
    const statusClass = selected === null ? 'unmarked' : correct ? 'right' : 'wrong';
    const symbol = selected === null ? '–' : correct ? '✓' : '✗';
    const [label, link] = sources[item.source] ?? [];
    return `<details><summary><span class="${statusClass}" aria-hidden="true">${symbol}</span>
      <span>${index + 1}. ${item.prompt}</span></summary>
      <div class="answer-details">
        <p class="${statusClass}">${status}</p>
        <p class="right"><strong>התשובה</strong> ${item.answer}</p>
        <p>${item.note}</p>
        ${link ? `<a href="${link}" target="_blank" rel="noopener noreferrer">${label}</a>` : ''}
      </div></details>`;
  }).join('');
  app.innerHTML = `<section class="results">
    <div class="score-panel">
      <h1 tabindex="-1">סיכום החידון | ${track.name}</h1>
      <p class="summary-total">הצלחתם ב־${score} מתוך ${total} שאלות</p>
      ${unmarked ? `<p>${unmarked} שאלות נותרו ללא סימון</p>` : ''}
    </div>
    <div class="result-actions">
      <button class="button" type="button" id="share-score">שיתוף התוצאה</button>
      <a class="button button-line" href="#">חזרה לבחירת מסלול</a>
      <button class="button button-line" type="button" id="restart">לשחק שוב</button>
    </div>
    <div class="review"><h2>התשובות וההסברים</h2>${review}</div>
  </section>`;
  app.querySelector('#share-score').addEventListener('click', () => {
    share(`שיחקנו ב${track.name} של ״חידון כרמים לחנוכה״ וסימנו שצדקנו ב־${score} מתוך ${total} שאלות.${unmarked ? ` ${unmarked} שאלות נותרו ללא סימון.` : ''}`, key, { includeLink: false });
  });
  app.querySelector('#restart').addEventListener('click', () => {
    runs[key] = freshRun(key);
    saveRuns();
    render(true);
  });
}

function reserveQuestionLayout() {
  questionLayoutObserver?.disconnect();
  updateQuestionLayout = () => {};
  const card = app.querySelector('.question-card');
  if (!card) return;
  const key = location.hash.slice(1);
  const items = key === 'bingo' ? bingoQuestions : quiz[key]?.questions;
  if (!items) return;
  const title = card.querySelector('.question-title');
  function measure(element, width, text) {
    const clone = element.cloneNode(text === undefined);
    clone.removeAttribute('id');
    clone.removeAttribute('hidden');
    clone.removeAttribute('tabindex');
    clone.querySelectorAll('[id]').forEach(node => node.removeAttribute('id'));
    clone.setAttribute('aria-hidden', 'true');
    if (text !== undefined) clone.textContent = text;
    Object.assign(clone.style, { position: 'fixed', left: '-10000px', top: '0', width: `${width}px`, height: 'auto', minHeight: '0', maxHeight: 'none', margin: '0', display: 'block', visibility: 'hidden', pointerEvents: 'none' });
    card.append(clone);
    const height = Math.ceil(clone.getBoundingClientRect().height);
    clone.remove();
    return height;
  }
  updateQuestionLayout = () => {
    if (!card.isConnected) return;
    const width = title.getBoundingClientRect().width;
    if (!width) return;
    const compact = getComputedStyle(card.querySelector('.question-actions')).position === 'fixed';
    const cacheKey = `${key}:${width}:${compact}:${getComputedStyle(title).font}`;
    let sizes = questionLayoutCache.get(cacheKey);
    if (!sizes) {
      sizes = { title: Math.max(...items.map(item => measure(title, width, item.prompt))) };
      if (key !== 'bingo' && !compact) {
        sizes.answer = Math.max(...items.map(item => measure(card.querySelector('.answer-text'), width, item.answer)));
        sizes.note = Math.max(...items.map(item => measure(card.querySelector('.answer-note'), width, item.note)));
      }
      questionLayoutCache.set(cacheKey, sizes);
    }
    card.style.setProperty('--question-title-height', `${sizes.title}px`);
    if (key === 'bingo') {
      const options = card.querySelector('.bingo-options');
      const style = getComputedStyle(options);
      const columns = style.gridTemplateColumns.split(/\s+/).length;
      const rows = Math.ceil(Math.max(...items.map(item => item.options.length)) / columns);
      const height = options.querySelector('.bingo-option').getBoundingClientRect().height;
      card.style.setProperty('--bingo-options-height', `${rows * height + (rows - 1) * parseFloat(style.rowGap)}px`);
    } else if (!compact) {
      card.style.setProperty('--answer-text-height', `${sizes.answer}px`);
      card.style.setProperty('--answer-note-height', `${sizes.note}px`);
      const answerHeight = measure(card.querySelector('.revealed-answer'), width);
      card.style.setProperty('--answer-slot-height', `${Math.max(answerHeight, 65)}px`);
    }
  };
  updateQuestionLayout();
  if (typeof ResizeObserver !== 'undefined') {
    let observedWidth = title.getBoundingClientRect().width;
    questionLayoutObserver = new ResizeObserver(entries => {
      const width = entries[0].contentRect.width;
      if (Math.abs(width - observedWidth) > .5) {
        observedWidth = width;
        updateQuestionLayout();
      }
    });
    questionLayoutObserver.observe(card);
  }
  if (document.fonts) document.fonts.ready.then(() => { if (card.isConnected) updateQuestionLayout(); });
}

function render(moveFocus = false) {
  const key = location.hash.slice(1);
  if (key === 'bingo') showBingo();
  else if (!trackKeys.includes(key)) showHome();
  else if (runs[key].finished) showResults(key);
  else showQuestion(key);
  reserveQuestionLayout();
  if (moveFocus) {
    app.querySelector('[tabindex="-1"]')?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
}

function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toastTimer = setTimeout(() => { toast.textContent = ''; }, 2600);
}

async function share(message, key, { includeLink = true } = {}) {
  const url = new URL(location.href);
  url.hash = key ?? '';
  const hosted = url.protocol === 'https:' || url.protocol === 'http:';
  const shareUrl = includeLink && hosted ? url.href : null;
  const value = [message, shareUrl].filter(Boolean).join('\n');
  if (navigator.share) {
    try {
      await navigator.share({ title: 'כפר הכרם הנסתר | חידון כרמים לחנוכה', text: message, ...(shareUrl ? { url: shareUrl } : {}) });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      announce(message ? (shareUrl ? 'התוצאה והקישור הועתקו' : 'התוצאה הועתקה') : 'הקישור הועתק');
      return;
    } catch {
      // The dialog provides a manual copy fallback.
    }
  }
  shareValue.value = value;
  shareDialog.showModal();
  shareValue.select();
}

const shareSite = document.querySelector('#share-site');
if (location.protocol === 'file:') shareSite.hidden = true;
else shareSite.addEventListener('click', () => share());
window.addEventListener('hashchange', () => render(true));
window.addEventListener('resize', () => {
  cancelAnimationFrame(questionLayoutFrame);
  questionLayoutFrame = requestAnimationFrame(() => updateQuestionLayout());
});
render();
