(() => {
  const H5P_PATH = 'h5p/count-tf';
  const QUESTION_COUNT = 10;
  const LETTERS = ['A', 'B', 'C', 'D'];
  const LAST_COUNT_KEY = 'circle-quiz-last-count';
  const QUIZ_STATE_KEY = 'circle-quiz-state-v1';
  const COMPLETION_MESSAGE = '10 題完成！按「重新開始」清除紀錄並再玩一次。';
  const H5PPlayer = window.H5PStandalone?.H5P;
  const dependencies = [
    { machineName: 'H5P.MultiChoice', majorVersion: 1, minorVersion: 16 },
    { machineName: 'H5P.Question', majorVersion: 1, minorVersion: 5 },
    { machineName: 'H5P.JoubelUI', majorVersion: 1, minorVersion: 3 },
    { machineName: 'FontAwesome', majorVersion: 4, minorVersion: 5 },
    { machineName: 'H5P.Transition', majorVersion: 1, minorVersion: 0 },
    { machineName: 'H5P.FontIcons', majorVersion: 1, minorVersion: 0 }
  ];

  const originalFetch = window.fetch.bind(window);
  let questionIndex = 0;
  let answerLocked = false;
  let answerTimer = null;
  let numberingComplete = false;
  let currentAnswerFeedback = '';
  let quizComplete = false;
  let selectedAnswerIndex = null;
  let answerIsCorrect = null;
  let answerSource = null;
  let deficientCircleCount = 0;
  let revealedCircleCount = 0;
  let answerRecords = [];
  let savedCircleLayout = null;
  let isRestoringSession = false;
  let shouldRestoreH5PState = false;

  function randomInteger(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  function getPreviousCount() {
    try {
      const value = Number(localStorage.getItem(LAST_COUNT_KEY));
      return Number.isInteger(value) && value >= 4 && value <= 9 ? value : null;
    } catch (error) {
      console.warn('無法讀取上次的圓圈數量。', error);
      return null;
    }
  }

  function makeQuestion(index, excludedCount) {
    let circleCount = randomInteger(4, 9);
    while (circleCount === excludedCount) {
      circleCount = randomInteger(4, 9);
    }

    const choices = [circleCount, 3];
    const possibleAnswers = [4, 5, 6, 7, 8, 9].filter(value => value !== circleCount);
    while (choices.length < 4) {
      const pick = randomInteger(0, possibleAnswers.length - 1);
      choices.push(possibleAnswers.splice(pick, 1)[0]);
    }

    for (let i = choices.length - 1; i > 0; i -= 1) {
      const swapIndex = randomInteger(0, i);
      [choices[i], choices[swapIndex]] = [choices[swapIndex], choices[i]];
    }

    const correctLetter = LETTERS[choices.indexOf(circleCount)];
    return {
      題目: '請數一數，畫面上有幾個圓？',
      A: `${choices[0]} 個`,
      B: `${choices[1]} 個`,
      C: `${choices[2]} 個`,
      D: `${choices[3]} 個`,
      答案: correctLetter,
      circleCount,
      index
    };
  }

  function isValidCircleLayout(circles, count) {
    return circles === null || (
      Array.isArray(circles) &&
      circles.length === count &&
      circles.every(circle =>
        Number.isFinite(circle.x) && circle.x >= 0 && circle.x <= 1 &&
        Number.isFinite(circle.y) && circle.y >= 0 && circle.y <= 1 &&
        Number.isFinite(circle.radius) && circle.radius > 0 && circle.radius <= 0.3
      )
    );
  }

  function isValidQuestion(question, index) {
    if (!question || question.index !== index || !Number.isInteger(question.circleCount) ||
        question.circleCount < 4 || question.circleCount > 9 ||
        !LETTERS.includes(question.答案)) {
      return false;
    }

    const choices = LETTERS.map(letter => Number.parseInt(question[letter], 10));
    return choices.every(value => Number.isInteger(value) && value >= 3 && value <= 9) &&
      new Set(choices).size === LETTERS.length &&
      choices[LETTERS.indexOf(question.答案)] === question.circleCount;
  }

  function isValidAnswerRecord(record) {
    if (
      !record ||
      !Number.isInteger(record.questionIndex) ||
      record.questionIndex < 0 ||
      record.questionIndex >= QUESTION_COUNT ||
      (record.source !== 'selected' && record.source !== 'solution') ||
      !Number.isFinite(Date.parse(record.recordedAt))
    ) {
      return false;
    }

    if (record.source === 'solution') {
      return record.selectedAnswerIndex === null &&
        record.selectedCount === null &&
        record.isCorrect === null;
    }

    return (
      (record.selectedAnswerIndex === null ||
        (Number.isInteger(record.selectedAnswerIndex) &&
          record.selectedAnswerIndex >= 0 &&
          record.selectedAnswerIndex < LETTERS.length)) &&
      (record.selectedCount === null ||
        (Number.isInteger(record.selectedCount) &&
          record.selectedCount >= 3 && record.selectedCount <= 9)) &&
      typeof record.isCorrect === 'boolean'
    );
  }

  function loadSavedQuizState() {
    try {
      const value = localStorage.getItem(QUIZ_STATE_KEY);
      if (!value) return null;

      const state = JSON.parse(value);
      const validQuestions = Array.isArray(state.questions) &&
        state.questions.length === QUESTION_COUNT &&
        state.questions.every(isValidQuestion);
      const validSelection = state.selectedAnswerIndex === null ||
        (Number.isInteger(state.selectedAnswerIndex) &&
          state.selectedAnswerIndex >= 0 && state.selectedAnswerIndex < LETTERS.length);
      const currentCircleCount = validQuestions &&
        Number.isInteger(state.questionIndex) &&
        state.questionIndex >= 0 && state.questionIndex < QUESTION_COUNT
        ? state.questions[state.questionIndex].circleCount
        : 0;
      const validSource = state.answerSource === null ||
        state.answerSource === 'selected' || state.answerSource === 'solution';
      const validAnswerState = typeof state.answerLocked === 'boolean' &&
        (state.answerLocked
          ? validSource && state.answerSource !== null &&
            (state.answerSource === 'selected'
              ? Number.isInteger(state.selectedAnswerIndex) &&
                typeof state.answerIsCorrect === 'boolean'
              : state.selectedAnswerIndex === null && state.answerIsCorrect === true)
          : state.answerSource === null && state.selectedAnswerIndex === null &&
            state.answerIsCorrect === null);
      const validAnswerRecords = state.answerRecords === undefined ||
        (Array.isArray(state.answerRecords) && state.answerRecords.every(isValidAnswerRecord));

      if (
        state.version !== 1 ||
        !validQuestions ||
        !Number.isInteger(state.questionIndex) ||
        state.questionIndex < 0 ||
        state.questionIndex >= QUESTION_COUNT ||
        !isValidCircleLayout(state.circles, currentCircleCount) ||
        !validSelection ||
        !validAnswerState ||
        !validAnswerRecords ||
        typeof state.numberingComplete !== 'boolean' ||
        !Number.isInteger(state.revealedCircleCount) ||
        state.revealedCircleCount < 0 ||
        state.revealedCircleCount > currentCircleCount ||
        !Number.isInteger(state.deficientCircleCount) ||
        state.deficientCircleCount < 0 ||
        state.deficientCircleCount > currentCircleCount ||
        (state.numberingComplete &&
          (!state.answerLocked || state.revealedCircleCount !== currentCircleCount)) ||
        typeof state.quizComplete !== 'boolean' ||
        (state.quizComplete && state.questionIndex !== QUESTION_COUNT - 1) ||
        typeof state.autoNext !== 'boolean'
      ) {
        throw new Error('保存的作答資料格式不完整。');
      }

      if (!Array.isArray(state.answerRecords)) {
        state.answerRecords = [];
      }
      return state;
    } catch (error) {
      console.warn('無法還原上次的作答紀錄，將開始新題目。', error);
      try {
        localStorage.removeItem(QUIZ_STATE_KEY);
      } catch (removeError) {
        console.warn('無法清除損壞的作答紀錄。', removeError);
      }
      return null;
    }
  }

  const restoredState = loadSavedQuizState();
  const previousCount = getPreviousCount();
  function makeQuestions(excludedCount) {
    return Array.from({ length: QUESTION_COUNT }, (_, index) =>
      makeQuestion(index, index === 0 ? excludedCount : null)
    );
  }

  let questions = restoredState?.questions || makeQuestions(previousCount);
  if (restoredState) {
    questionIndex = restoredState.questionIndex;
    answerLocked = restoredState.answerLocked;
    numberingComplete = restoredState.numberingComplete;
    quizComplete = restoredState.quizComplete;
    selectedAnswerIndex = restoredState.selectedAnswerIndex;
    answerIsCorrect = restoredState.answerIsCorrect;
    answerSource = restoredState.answerSource;
    answerRecords = restoredState.answerRecords;
    deficientCircleCount = restoredState.deficientCircleCount;
    revealedCircleCount = restoredState.revealedCircleCount;
    savedCircleLayout = restoredState.circles;
    isRestoringSession = true;
    shouldRestoreH5PState = true;
    document.getElementById('auto-next-toggle').checked = restoredState.autoNext;
  }

  function saveLastCount(count) {
    try {
      localStorage.setItem(LAST_COUNT_KEY, String(count));
    } catch (error) {
      console.warn('無法儲存圓圈數量；這次仍可正常作答。', error);
    }
  }

  function currentQuestion() {
    return questions[questionIndex];
  }

  function getAnswerFeedback() {
    const question = currentQuestion();
    const correctAnswer = `${question.答案}. ${question[question.答案]}`;
    if (answerSource === 'solution') {
      return `看解答：正確答案是 ${correctAnswer}。`;
    }
    return answerIsCorrect
      ? `答對了！正確答案是 ${correctAnswer}。`
      : `答錯了，正確答案是 ${correctAnswer}。看著紅色圓圈。`;
  }

  function saveQuizState() {
    try {
      localStorage.setItem(QUIZ_STATE_KEY, JSON.stringify({
        version: 1,
        questions,
        questionIndex,
        circles: savedCircleLayout,
        answerLocked,
        selectedAnswerIndex,
        answerIsCorrect,
        answerSource,
        answerRecords,
        deficientCircleCount,
        revealedCircleCount,
        numberingComplete,
        quizComplete,
        autoNext: document.getElementById('auto-next-toggle').checked
      }));
    } catch (error) {
      console.warn('無法儲存作答紀錄；重新整理後可能無法還原。', error);
    }
  }

  function updateExportControl() {
    document.getElementById('export-records-button').disabled = answerRecords.length === 0;
  }

  function recordAnswer(source, selectedIndex = null, selectedCount = null, isCorrect = null) {
    answerRecords.push({
      questionIndex,
      selectedAnswerIndex: selectedIndex,
      selectedCount,
      isCorrect,
      source,
      recordedAt: new Date().toISOString()
    });
    updateExportControl();
    saveQuizState();
  }

  function csvCell(value) {
    return `"${String(value ?? '').replace(/"/g, '""')}"`;
  }

  function exportAnswerRecords() {
    if (answerRecords.length === 0) return;

    const rows = [[
      '作答時間',
      '題號',
      '圓圈數',
      '題目',
      '選項 A',
      '選項 B',
      '選項 C',
      '選項 D',
      '選擇答案',
      '選擇數量',
      '正確答案',
      '結果',
      '作答方式'
    ]];

    for (const record of answerRecords) {
      const question = questions[record.questionIndex];
      const selectedAnswer = record.selectedAnswerIndex === null
        ? (record.source === 'solution' ? '看解答' : '')
        : `${LETTERS[record.selectedAnswerIndex]}. ${question[LETTERS[record.selectedAnswerIndex]]}`;
      const result = record.source === 'solution'
        ? '看解答'
        : record.isCorrect
          ? '答對'
          : '答錯';

      rows.push([
        record.recordedAt,
        record.questionIndex + 1,
        question.circleCount,
        question.題目,
        question.A,
        question.B,
        question.C,
        question.D,
        selectedAnswer,
        record.selectedCount === null ? '' : `${record.selectedCount} 個`,
        `${question.答案}. ${question[question.答案]}`,
        result,
        record.source === 'solution' ? '看解答' : '選擇作答'
      ]);
    }

    const csv = `\uFEFF${rows.map(row => row.map(csvCell).join(',')).join('\r\n')}`;
    let downloadUrl;
    const link = document.createElement('a');
    try {
      downloadUrl = URL.createObjectURL(new Blob([csv], {
        type: 'text/csv;charset=utf-8'
      }));
      link.href = downloadUrl;
      link.download = `數圓圈-作答紀錄-${new Date().toISOString().replace(/[:.]/g, '-')}.csv`;
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
      document.getElementById('export-status').textContent =
        `已匯出 ${answerRecords.length} 筆作答紀錄。`;
    } catch (error) {
      link.remove();
      if (downloadUrl) URL.revokeObjectURL(downloadUrl);
      console.error('作答紀錄匯出失敗。', error);
      document.getElementById('export-status').textContent =
        '匯出失敗，請確認瀏覽器允許下載檔案後再試。';
    }
  }

  function publishQuestion() {
    const question = currentQuestion();
    const restoring = isRestoringSession;
    if (!restoring) {
      numberingComplete = false;
      quizComplete = false;
      answerLocked = false;
      selectedAnswerIndex = null;
      answerIsCorrect = null;
      answerSource = null;
      deficientCircleCount = 0;
      revealedCircleCount = 0;
      savedCircleLayout = null;
      currentAnswerFeedback = '';
    } else if (answerLocked) {
      currentAnswerFeedback = getAnswerFeedback();
    }

    window.circleQuizState = {
      question,
      index: questionIndex,
      total: QUESTION_COUNT,
      savedCircles: restoring ? savedCircleLayout : null,
      restoreProgress: restoring,
      revealedCircleCount,
      deficientCircleCount,
      answerLocked
    };
    saveLastCount(question.circleCount);
    document.getElementById('question-progress').textContent =
      `第 ${questionIndex + 1} / ${QUESTION_COUNT} 題`;
    const feedback = document.getElementById('quiz-feedback');
    if (quizComplete) {
      feedback.className = 'feedback-complete';
      feedback.textContent = COMPLETION_MESSAGE;
    } else if (answerLocked) {
      feedback.className = answerSource === 'solution' || answerIsCorrect
        ? 'feedback-correct'
        : 'feedback-wrong';
      feedback.textContent = numberingComplete
        ? currentAnswerFeedback
        : `${currentAnswerFeedback}跟著數字由左至右數一數。`;
    } else {
      feedback.className = '';
      feedback.textContent = '';
    }
    updateCanvasControls();
    updateExportControl();
    document.dispatchEvent(new CustomEvent('circle-quiz-question'));
    saveQuizState();
    isRestoringSession = false;
  }

  function h5pQuestionContent() {
    const question = currentQuestion();
    return {
      question: `<p>${question.題目}</p>`,
      answers: LETTERS.map(letter => ({
        text: `${letter}. ${question[letter]}`,
        correct: question.答案 === letter
      })),
      overallFeedback: [],
      behaviour: {
        enableRetry: false,
        enableSolutionsButton: false,
        enableCheckButton: false,
        type: 'single',
        singlePoint: false,
        randomAnswers: false,
        showSolutionsRequiresInput: false,
        autoCheck: true,
        passPercentage: 100,
        showScorePoints: true
      },
      UI: {
        scoreBarLabel: '得分 :num / :total',
        correctAnswer: '正確答案',
        wrongAnswer: '答錯了',
        a11yCheck: '選取答案後會自動檢查',
        a11yShowSolution: '顯示正確答案',
        a11yRetry: '重新作答'
      }
    };
  }

  function jsonResponse(data) {
    return new Response(JSON.stringify(data), {
      status: 200,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }

  window.fetch = async (input, init) => {
    const requestUrl = typeof input === 'string' ? input : input.url;
    const path = new URL(requestUrl, window.location.href).pathname;

    if (path.endsWith(`/${H5P_PATH}/h5p.json`)) {
      const response = await originalFetch(input, init);
      if (!response.ok) return response;
      const manifest = await response.json();
      return jsonResponse({
        ...manifest,
        mainLibrary: 'H5P.MultiChoice',
        preloadedDependencies: dependencies
      });
    }

    if (path.endsWith(`/${H5P_PATH}/content/content.json`)) {
      return jsonResponse(h5pQuestionContent());
    }

    return originalFetch(input, init);
  };

  function getStatement(event) {
    return event?.data?.statement || event?.statement || null;
  }

  function handleXapi(event) {
    const statement = getStatement(event);
    const verb = statement?.verb?.id || '';
    if (!verb.endsWith('/answered') || answerLocked) return;

    answerLocked = true;
    numberingComplete = false;
    const question = currentQuestion();
    const isCorrect = statement.result?.success === true;
    const responseId = String(statement.result?.response ?? '').split('[,]')[0];
    const selectedIndex = Number.parseInt(responseId, 10);
    const selectedLetter = Number.isInteger(selectedIndex) ? LETTERS[selectedIndex] : null;
    const selectedCount = selectedLetter
      ? Number.parseInt(question[selectedLetter], 10)
      : null;
    selectedAnswerIndex = Number.isInteger(selectedIndex) &&
      selectedIndex >= 0 && selectedIndex < LETTERS.length
      ? selectedIndex
      : null;
    answerIsCorrect = isCorrect;
    answerSource = 'selected';
    recordAnswer(
      'selected',
      selectedAnswerIndex,
      Number.isInteger(selectedCount) ? selectedCount : null,
      isCorrect
    );
    const deficientCount = !isCorrect && Number.isInteger(selectedCount)
      ? Math.max(0, question.circleCount - selectedCount)
      : 0;
    deficientCircleCount = deficientCount;
    revealedCircleCount = 0;
    const feedback = document.getElementById('quiz-feedback');
    const correctAnswer = `${question.答案}. ${question[question.答案]}`;

    feedback.className = isCorrect ? 'feedback-correct' : 'feedback-wrong';
    document.getElementById('h5p-container').inert = true;
    currentAnswerFeedback = isCorrect
      ? `答對了！正確答案是 ${correctAnswer}。`
      : `答錯了，正確答案是 ${correctAnswer}。看著紅色圓圈。`;
    feedback.textContent = `${currentAnswerFeedback}跟著數字由左至右數一數。`;

    document.dispatchEvent(new CustomEvent('circle-quiz-answered', {
      detail: { isCorrect, question, selectedCount, deficientCount }
    }));

    updateCanvasControls();
    saveQuizState();
  }

  function updateCanvasControls() {
    const finished = quizComplete;
    document.getElementById('show-answer-button').hidden = finished;
    document.getElementById('retry-question-button').hidden = finished;
    document.getElementById('next-question-button').hidden = finished;
    document.getElementById('restart-quiz-button').hidden = !finished;
    document.getElementById('show-answer-button').disabled = answerLocked;
    document.getElementById('retry-question-button').disabled = !answerLocked;
    document.getElementById('next-question-button').disabled =
      !answerLocked || !numberingComplete || quizComplete;
  }

  function showAnswer() {
    if (answerLocked) return;

    answerLocked = true;
    numberingComplete = false;
    selectedAnswerIndex = null;
    answerIsCorrect = true;
    answerSource = 'solution';
    recordAnswer('solution');
    deficientCircleCount = 0;
    revealedCircleCount = 0;
    const question = currentQuestion();
    const correctAnswer = `${question.答案}. ${question[question.答案]}`;
    const feedback = document.getElementById('quiz-feedback');
    currentAnswerFeedback = `看解答：正確答案是 ${correctAnswer}。`;
    feedback.className = 'feedback-correct';
    feedback.textContent = `${currentAnswerFeedback}跟著數字由左至右數一數。`;
    document.getElementById('h5p-container').inert = true;
    updateCanvasControls();
    document.dispatchEvent(new CustomEvent('circle-quiz-answered', {
      detail: {
        isCorrect: true,
        question,
        selectedCount: question.circleCount,
        deficientCount: 0
      }
    }));
    saveQuizState();
  }

  function retryQuestion() {
    if (!answerLocked) return;
    if (answerTimer !== null) {
      window.clearTimeout(answerTimer);
      answerTimer = null;
    }

    answerLocked = false;
    numberingComplete = false;
    quizComplete = false;
    selectedAnswerIndex = null;
    answerIsCorrect = null;
    answerSource = null;
    answerRecords = [];
    deficientCircleCount = 0;
    revealedCircleCount = 0;
    savedCircleLayout = null;
    currentAnswerFeedback = '';
    const feedback = document.getElementById('quiz-feedback');
    feedback.className = '';
    feedback.textContent = '';
    document.getElementById('h5p-container').inert = false;
    updateCanvasControls();
    document.dispatchEvent(new CustomEvent('circle-quiz-question'));
    saveQuizState();
    window.h5pReady = loadH5PQuestion();
  }

  function updateAdvanceControl() {
    if (answerTimer !== null) {
      window.clearTimeout(answerTimer);
      answerTimer = null;
    }

    updateCanvasControls();
    if (!answerLocked || !numberingComplete || quizComplete) return;

    const feedback = document.getElementById('quiz-feedback');
    if (document.getElementById('auto-next-toggle').checked) {
      feedback.textContent = `${currentAnswerFeedback}數數完成，兩秒後自動進入下一題。`;
      if (!shouldRestoreH5PState) {
        answerTimer = window.setTimeout(advanceToNextQuestion, 2000);
      }
    } else {
      feedback.textContent = `${currentAnswerFeedback}數數完成，按「下一題」繼續。`;
    }
    saveQuizState();
  }

  function advanceToNextQuestion() {
    if (!answerLocked || !numberingComplete) return;
    if (answerTimer !== null) {
      window.clearTimeout(answerTimer);
      answerTimer = null;
    }
    if (questionIndex + 1 >= QUESTION_COUNT) {
      quizComplete = true;
      const feedback = document.getElementById('quiz-feedback');
      feedback.className = 'feedback-complete';
      feedback.textContent = COMPLETION_MESSAGE;
      updateCanvasControls();
      saveQuizState();
      return;
    }

    questionIndex += 1;
    answerLocked = false;
    publishQuestion();
    window.h5pReady = loadH5PQuestion();
  }

  function restartQuiz() {
    const previousCount = currentQuestion().circleCount;
    try {
      localStorage.removeItem(QUIZ_STATE_KEY);
      localStorage.removeItem(LAST_COUNT_KEY);
    } catch (error) {
      console.error('無法清除作答紀錄，遊戲尚未重新開始。', error);
      const feedback = document.getElementById('quiz-feedback');
      feedback.className = 'feedback-wrong';
      feedback.textContent = '無法清除作答紀錄，請檢查瀏覽器儲存設定後再試。';
      return;
    }

    if (answerTimer !== null) {
      window.clearTimeout(answerTimer);
      answerTimer = null;
    }
    questions = makeQuestions(previousCount);
    questionIndex = 0;
    answerLocked = false;
    numberingComplete = false;
    currentAnswerFeedback = '';
    quizComplete = false;
    selectedAnswerIndex = null;
    answerIsCorrect = null;
    answerSource = null;
    deficientCircleCount = 0;
    revealedCircleCount = 0;
    savedCircleLayout = null;
    isRestoringSession = false;
    shouldRestoreH5PState = false;
    document.getElementById('h5p-container').inert = false;
    publishQuestion();
    window.h5pReady = loadH5PQuestion();
  }

  function handleNumberingComplete() {
    numberingComplete = true;
    updateAdvanceControl();
  }

  function handleCircleStateChanged(event) {
    savedCircleLayout = event.detail.circles;
    revealedCircleCount = event.detail.revealedCircleCount;
    deficientCircleCount = event.detail.deficientCircleCount;
    if (window.circleQuizState) {
      window.circleQuizState.savedCircles = savedCircleLayout;
      window.circleQuizState.restoreProgress = false;
      window.circleQuizState.revealedCircleCount = revealedCircleCount;
      window.circleQuizState.deficientCircleCount = deficientCircleCount;
      window.circleQuizState.answerLocked = answerLocked;
    }
    saveQuizState();
  }

  function waitForDispatcher(iframe) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const timer = window.setInterval(() => {
        const dispatcher = iframe.contentWindow?.H5P?.externalDispatcher;
        if (dispatcher && typeof dispatcher.on === 'function') {
          window.clearInterval(timer);
          resolve(dispatcher);
        } else if (Date.now() - startedAt > 10000) {
          window.clearInterval(timer);
          reject(new Error('H5P iframe 未提供 externalDispatcher，無法同步作答結果。'));
        }
      }, 50);
    });
  }

  function waitForAnswerOptions(iframe) {
    return new Promise((resolve, reject) => {
      const startedAt = Date.now();
      const timer = window.setInterval(() => {
        const answers = iframe.contentDocument?.querySelectorAll('[role="radio"]');
        if (answers?.length === LETTERS.length) {
          window.clearInterval(timer);
          resolve(answers);
        } else if (Date.now() - startedAt > 10000) {
          window.clearInterval(timer);
          reject(new Error('H5P 選項載入逾時，無法還原上次選取的答案。'));
        }
      }, 50);
    });
  }

  async function loadH5PQuestion() {
    const container = document.getElementById('h5p-container');

    if (answerTimer !== null) {
      window.clearTimeout(answerTimer);
      answerTimer = null;
    }
    container.inert = false;
    container.replaceChildren();

    try {
      const available = await originalFetch(`${H5P_PATH}/h5p.json`);
      if (!available.ok) {
        throw new Error(`找不到 ${H5P_PATH}/h5p.json，請確認專案檔案完整。`);
      }
      if (!H5PPlayer) {
        throw new Error('找不到本機 h5p-player，請確認 h5p-player/main.bundle.js 已載入。');
      }

      await new H5PPlayer(container, {
        h5pJsonPath: H5P_PATH,
        frameJs: 'h5p-player/frame.bundle.js',
        frameCss: 'h5p-player/styles/h5p.css',
        customCss: 'style.css'
      });

      const currentFrame = container.querySelector('iframe');
      if (!currentFrame) {
        throw new Error('H5P 播放器載入完成，但找不到題目 iframe。');
      }
      const dispatcher = await waitForDispatcher(currentFrame);
      dispatcher.on('xAPI', handleXapi);
      if (shouldRestoreH5PState) {
        if (answerSource === 'selected') {
          const answers = await waitForAnswerOptions(currentFrame);
          const selectedAnswer = answers?.[selectedAnswerIndex];
          if (!selectedAnswer) {
            throw new Error('無法還原 H5P 上次選取的答案。');
          }
          selectedAnswer.click();
        }
        container.inert = answerLocked;
        shouldRestoreH5PState = false;
        updateAdvanceControl();
      }
    } catch (error) {
      console.error('H5P 題目載入失敗。', error);
      container.innerHTML = '';
      const message = document.createElement('p');
      message.className = 'warn';
      message.textContent = `H5P 載入失敗：${error.message}`;
      container.append(message);
      throw error;
    }
  }

  window.initializeCircleQuiz = async () => {
    publishQuestion();
    return loadH5PQuestion();
  };

  document.getElementById('auto-next-toggle')
    .addEventListener('change', () => {
      updateAdvanceControl();
      saveQuizState();
    });
  document.getElementById('show-answer-button')
    .addEventListener('click', showAnswer);
  document.getElementById('retry-question-button')
    .addEventListener('click', retryQuestion);
  document.getElementById('next-question-button')
    .addEventListener('click', advanceToNextQuestion);
  document.getElementById('restart-quiz-button')
    .addEventListener('click', restartQuiz);
  document.getElementById('export-records-button')
    .addEventListener('click', exportAnswerRecords);
  document.addEventListener('circle-quiz-numbering-complete', handleNumberingComplete);
  document.addEventListener('circle-quiz-state-change', handleCircleStateChanged);
})();
