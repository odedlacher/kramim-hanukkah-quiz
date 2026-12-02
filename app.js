'use strict';

const app = document.querySelector('#app');
const toast = document.querySelector('#announcement');
const shareDialog = document.querySelector('#share-dialog');
const shareValue = document.querySelector('#share-value');
const storageKey = 'hanukkah-20-self-report-v2';
const trackKeys = Object.keys(quiz);
const descriptions = {
  kids: 'סביבונים, סופגניות והמכבים',
  adults: 'היסטוריה, מסורת ושירי חנוכה'
};
let toastTimer;

function countAnswers(run) {
  return run.answers.filter(answer => answer !== null).length;
}

function freshRun(key) {
  return { answers: Array(quiz[key].questions.length).fill(null), position: 0, finished: false };
}

function loadRuns() {
  let cached;
  try {
    cached = JSON.parse(localStorage.getItem(storageKey));
  } catch {
    cached = null;
  }
  return Object.fromEntries(trackKeys.map(key => {
    const run = freshRun(key);
    const saved = cached?.[key];
    if (Array.isArray(saved?.answers)) {
      run.answers = run.answers.map((_, index) => {
        const answer = saved.answers[index];
        return typeof answer === 'boolean' ? answer : null;
      });
    }
    if (Number.isInteger(saved?.position)) {
      run.position = Math.min(Math.max(saved.position, 0), run.answers.length - 1);
    }
    run.finished = saved?.finished === true && run.position === run.answers.length - 1;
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
  return {
    choices: bingoQuestions.map((item, index) => {
      const choice = saved?.choices?.[index];
      return Number.isInteger(choice) && choice >= 0 && choice < item.options.length ? choice : null;
    }),
    position: Number.isInteger(saved?.position) ? Math.max(0, Math.min(saved.position, bingoQuestions.length - 1)) : 0,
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
    localStorage.setItem(storageKey, JSON.stringify(runs));
  } catch {
    // The current tab remains playable when browser storage is unavailable.
  }
}

function showHome() {
  const candles = '<i class="candle"></i>'.repeat(9);
  const tracks = trackKeys.map(key => {
    const track = quiz[key];
    const run = runs[key];
    const answered = countAnswers(run);
    const started = run.position > 0 || answered > 0;
    const action = run.finished ? 'לסיכום' : started ? 'להמשיך' : 'מתחילים';
    const description = started && !run.finished ? `ממשיכים משאלה ${run.position + 1}` : descriptions[key];
    return `<a class="track ${track.theme}" href="#${key}">
      <span class="track-count">${track.questions.length} שאלות</span>
      <span class="track-title">${track.label}</span>
      <span class="track-description">${description}</span>
      <span class="track-action" aria-hidden="true">${action}</span>
    </a>`;
  }).join('');
  app.innerHTML = `<section class="hero" aria-labelledby="quiz-title">
    <div>
      <h1 id="quiz-title" tabindex="-1">חידון כרמים<br> <span>לחנוכה</span></h1>
    </div>
    <div class="hero-art">
      <div class="art" aria-hidden="true">
        <span class="orbit"></span><span class="spark one">✦</span><span class="spark two">✧</span><span class="spark three">✦</span><span class="spark four">✧</span>
        <div class="candles">${candles}</div><span class="candles-base"></span>
      </div>
      <img class="porcupines" src="porcupines.png" alt="דורבן גדול ודורבן קטן יחד" width="1571" height="1001" decoding="async">
    </div>
  </section>
  <section class="track-area" aria-labelledby="track-heading">
    <h2 id="track-heading" class="track-heading">בוחרים מסלול</h2>
    <div class="track-list">${tracks}
      <a class="track bingo" href="#bingo">
        <span class="track-count">${bingoQuestions.length} שאלות · רק לשם הצחוק</span>
        <span class="track-title">בינגו כרמים</span>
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
    return `<button type="button" class="bingo-candle${lit ? ' is-lit' : ''}" data-bingo-candle="${candleIndex}" aria-label="נר ${candleIndex + 1}${lit ? ', בחרנו תשובה' : ''}"${candleIndex === index ? ' aria-current="step"' : ''}>
      <span class="little-candle" aria-hidden="true"></span><span>${candleIndex + 1}</span>
    </button>`;
  }).join('');
  const options = item.options.map((option, optionIndex) => `<button type="button" class="bingo-option" data-bingo-option="${optionIndex}" aria-pressed="${selected === optionIndex}">
    <span class="bingo-option-number" aria-hidden="true">${optionIndex + 1}</span><span>${option}</span>
  </button>`).join('');
  app.innerHTML = `<section class="play bingo-play" aria-labelledby="bingo-title">
    <div class="bingo-header"><span class="tag bingo-tag">רק לשם הצחוק</span><h1 id="bingo-title">בינגו כרמים</h1><p>אין כאן תשובה אחת נכונה 😉</p></div>
    <nav class="bingo-candles" aria-label="בחירת נר ושאלה">${candles}</nav>
    <div class="question-card">
      <p class="bingo-count">נר ${index + 1} מתוך ${bingoQuestions.length}</p>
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
      candle.setAttribute('aria-label', `נר ${index + 1}${lit ? ', בחרנו תשובה' : ''}`);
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
    <div class="play-bar"><span class="tag ${track.theme}">${track.name}</span><span class="play-count">שאלה ${index + 1} מתוך ${total}</span></div>
    <progress class="progress" value="${index + 1}" max="${total}" aria-label="התקדמות בחידון"></progress>
    <form class="question-card" id="question-form">
      <h1 class="question-title" tabindex="-1">${item.prompt}</h1>
      <p class="thinking-note">חשבו על התשובה, ואז בדקו אם צדקתם.</p>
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
    share(`שיחקנו ב${track.name} של ״חידון כרמים לחנוכה״ וסימנו שצדקנו ב־${score} מתוך ${total} שאלות.${unmarked ? ` ${unmarked} שאלות נותרו ללא סימון.` : ''}`, key);
  });
  app.querySelector('#restart').addEventListener('click', () => {
    runs[key] = freshRun(key);
    saveRuns();
    render(true);
  });
}

function render(moveFocus = false) {
  const key = location.hash.slice(1);
  if (key === 'bingo') showBingo();
  else if (!trackKeys.includes(key)) showHome();
  else if (runs[key].finished) showResults(key);
  else showQuestion(key);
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

async function share(message, key) {
  const url = new URL(location.href);
  url.hash = key ?? '';
  const hosted = url.protocol === 'https:' || url.protocol === 'http:';
  const value = [message, hosted ? url.href : null].filter(Boolean).join('\n');
  if (navigator.share) {
    try {
      await navigator.share({ title: 'חידון כרמים לחנוכה | חידון חנוכה', text: message, url: hosted ? url.href : undefined });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  if (navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(value);
      announce(message ? (hosted ? 'התוצאה והקישור הועתקו' : 'התוצאה הועתקה') : 'הקישור הועתק');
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
render();
