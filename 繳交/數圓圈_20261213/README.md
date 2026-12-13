---
title: H5P × p5.js：數圓圈　作業筆記

---


# H5P × p5.js：數圓圈　作業筆記

## 詢問AI_1

> 需求卡：學習1：p5.js 畫圓，H5P 是非題出現｜結果：成功｜2026/12/13 14:30:07

:::success
```tex!
【角色】你是熟悉 p5.js、H5P 與 h5p-standalone 的網頁工程師，請用國中老師聽得懂的說法解釋你改了什麼
【目標】範例已經載入 H5P 是非題，請在上方加 p5.js 畫布，隨機畫 4～9 個圓
【使用對象】國中生，電腦與手機都會使用
【內容】CSV 欄位：題目、A、B、C、D、答案；共 10 題
【版面】畫布在上、H5P 在下；圓不要互相重疊
【互動】按下選項後顯示對錯與正確答案，2 秒後換下一題
【限制】執行環境：本機用 Live Server（或提示教練的網頁預覽）開啟，最後放 GitHub Pages。H5P 播放器用資料夾內的 h5p-player/（h5p-standalone 3.x），不要改用 CDN，也不要嵌入別人網站的 iframe。H5P 內容在 h5p/ 資料夾，不要修改 h5p/ 裡的程式庫。H5P 會放在 iframe 裡：要監聽 iframe 裡的 H5P.externalDispatcher；外面網頁的 CSS 管不到 iframe，改樣式要用 customCss。只修改 index.html、sketch.js、bridge.js、style.css，請給我完整的檔案內容並註明檔名
【驗收條件】
1. 當我重新整理，應該看到圓的數量改變

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_1
::::spoiler 按下顯示_程式碼_1
:::info
**bridge.js**
```javascript=
(() => {
  const H5P_PATH = 'h5p/count-tf';
  const QUESTION_COUNT = 10;
  const LETTERS = ['A', 'B', 'C', 'D'];
  const LAST_COUNT_KEY = 'circle-quiz-last-count';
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

    const choices = [circleCount];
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

  const previousCount = getPreviousCount();
  const questions = Array.from({ length: QUESTION_COUNT }, (_, index) =>
    makeQuestion(index, index === 0 ? previousCount : null)
  );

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

  function publishQuestion() {
    const question = currentQuestion();
    window.circleQuizState = {
      question,
      index: questionIndex,
      total: QUESTION_COUNT
    };
    saveLastCount(question.circleCount);
    document.getElementById('question-progress').textContent =
      `第 ${questionIndex + 1} / ${QUESTION_COUNT} 題`;
    document.getElementById('quiz-feedback').textContent = '';
    document.dispatchEvent(new CustomEvent('circle-quiz-question'));
  }

  function h5pQuestionContent() {
    const question = currentQuestion();
    return {
      question: `<p>${question.題目}</p>`,
      answers: LETTERS.map(letter => ({
        text: `${letter}. ${question[letter]}`,
        correct: question.答案 === letter
      })),
      overallFeedback: [
        { from: 0, to: 0, feedback: '再看一次畫面上的圓圈。' },
        { from: 100, to: 100, feedback: '答對了！' }
      ],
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
    const question = currentQuestion();
    const isCorrect = statement.result?.success === true;
    const feedback = document.getElementById('quiz-feedback');
    const correctAnswer = `${question.答案}. ${question[question.答案]}`;

    feedback.className = isCorrect ? 'feedback-correct' : 'feedback-wrong';
    feedback.textContent = isCorrect
      ? `答對了！正確答案是 ${correctAnswer}。2 秒後進入下一題。`
      : `答錯了，正確答案是 ${correctAnswer}。2 秒後進入下一題。`;

    document.dispatchEvent(new CustomEvent('circle-quiz-answered', {
      detail: { isCorrect, question }
    }));

    answerTimer = window.setTimeout(() => {
      if (questionIndex + 1 >= QUESTION_COUNT) {
        feedback.className = 'feedback-complete';
        feedback.textContent = '完成 10 題，太棒了！重新整理可以再玩一次。';
        return;
      }

      questionIndex += 1;
      answerLocked = false;
      publishQuestion();
      window.h5pReady = loadH5PQuestion();
    }, 2000);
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

  async function loadH5PQuestion() {
    const container = document.getElementById('h5p-container');

    if (answerTimer !== null) {
      window.clearTimeout(answerTimer);
      answerTimer = null;
    }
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
})();
```
:::
:::info
**index.html**
```html=
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>數圓圈</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <h1>數圓圈</h1>
    <p>數一數畫面上的圓，選出正確答案！</p>
  </header>

  <main id="app">
    <section id="p5-area" class="card" aria-labelledby="p5-title">
      <h2 id="p5-title">數一數有幾個圓</h2>
      <p id="question-progress" class="question-progress" aria-live="polite"></p>
      <div id="p5-canvas" aria-label="數圓圈畫布"></div>
    </section>

    <p id="quiz-feedback" role="status" aria-live="polite"></p>

    <section id="h5p-area" class="card" aria-labelledby="h5p-title">
      <h2 id="h5p-title">選擇答案</h2>
      <div id="h5p-container">
        <p>H5P 題目載入中……</p>
      </div>
    </section>
  </main>

  <script src="lib/p5.min.js"></script>
  <script src="h5p-player/main.bundle.js"></script>
  <script src="bridge.js"></script>
  <script>
    window.h5pReady = window.initializeCircleQuiz();
  </script>
  <script src="sketch.js"></script>
</body>
</html>
```
:::
:::info
**sketch.js**
```javascript=
let circlePositions = [];
let canvasWidth = 0;
let canvasHeight = 0;

function setup() {
  const holder = document.getElementById('p5-canvas');
  canvasWidth = Math.max(280, Math.floor(holder.getBoundingClientRect().width));
  canvasHeight = Math.min(360, Math.max(220, Math.round(canvasWidth * 0.48)));

  const canvas = createCanvas(canvasWidth, canvasHeight);
  canvas.parent(holder);
  canvas.elt.setAttribute('role', 'img');
  canvas.elt.setAttribute('aria-label', '數一數畫面中有幾個圓');
  placeCircles();
}

function draw() {
  background('#f3f0e7');
  noStroke();

  const state = window.circleQuizState;
  const question = state && state.question;
  if (!question) {
    fill('#34424d');
    textAlign(CENTER, CENTER);
    textSize(18);
    text('題目載入中……', width / 2, height / 2);
    return;
  }

  fill('#34424d');
  textAlign(LEFT, TOP);
  textSize(width < 420 ? 15 : 18);
  text(`第 ${state.index + 1} / ${state.total} 題`, 18, 14);

  fill('#3f6db8');
  for (const circle of circlePositions) {
    circle.x = constrain(circle.x, circle.radius + 8, width - circle.radius - 8);
    circle.y = constrain(circle.y, 62 + circle.radius, height - circle.radius - 14);
    ellipse(circle.x, circle.y, circle.radius * 2);
  }
}

function placeCircles() {
  const state = window.circleQuizState;
  const count = state?.question?.circleCount || 4;
  const circles = [];
  const minRadius = Math.max(15, Math.min(23, width / 19));
  const maxRadius = Math.max(minRadius + 2, Math.min(34, width / 13));
  const top = 62;
  const bottom = height - 14;

  for (let i = 0; i < count; i += 1) {
    let placed = false;
    for (let attempt = 0; attempt < 1200 && !placed; attempt += 1) {
      const radius = random(minRadius, maxRadius);
      const candidate = {
        x: random(radius + 8, width - radius - 8),
        y: random(top + radius, bottom - radius),
        radius
      };
      const hasOverlap = circles.some(circle => {
        const distance = dist(candidate.x, candidate.y, circle.x, circle.y);
        return distance < candidate.radius + circle.radius + 8;
      });
      if (!hasOverlap) {
        circles.push(candidate);
        placed = true;
      }
    }
  }

  if (circles.length !== count) {
    const columns = Math.ceil(Math.sqrt(count));
    const rows = Math.ceil(count / columns);
    const cellWidth = width / columns;
    const cellHeight = (bottom - top) / rows;
    const radius = Math.max(
      12,
      Math.min(28, cellWidth * 0.3, cellHeight * 0.3)
    );
    circles.length = 0;
    for (let i = 0; i < count; i += 1) {
      const column = i % columns;
      const row = Math.floor(i / columns);
      circles.push({
        x: cellWidth * (column + 0.5),
        y: top + cellHeight * (row + 0.5),
        radius
      });
    }
  }

  circlePositions = circles;
}

function windowResized() {
  const holder = document.getElementById('p5-canvas');
  if (!holder) return;

  const nextWidth = Math.max(280, Math.floor(holder.getBoundingClientRect().width));
  const nextHeight = Math.min(360, Math.max(220, Math.round(nextWidth * 0.48)));
  if (nextWidth === canvasWidth && nextHeight === canvasHeight) return;

  canvasWidth = nextWidth;
  canvasHeight = nextHeight;
  resizeCanvas(canvasWidth, canvasHeight);
  placeCircles();
}

document.addEventListener('circle-quiz-question', placeCircles);
```
:::
:::info
**style.css**
```css=
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  color: #263746;
  background: #f5f7fa;
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
}

header {
  padding: 12px 18px;
  color: #fff;
  background: #1f3b57;
}

header h1 {
  display: inline;
  margin: 0;
  font-size: 1.25rem;
}

header p {
  display: inline;
  margin: 0 0 0 12px;
  font-size: 0.95rem;
}

main {
  width: min(100% - 24px, 900px);
  margin: 16px auto;
}

.card {
  margin-bottom: 14px;
  padding: 14px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 6%);
}

h2 {
  margin: 0 0 10px;
  font-size: 1.1rem;
}

.question-progress {
  margin: 0 0 8px;
  color: #53636e;
  font-size: 0.95rem;
}

#p5-canvas {
  width: 100%;
  overflow: hidden;
  border-radius: 10px;
}

#p5-canvas canvas {
  display: block;
  width: 100% !important;
  height: auto !important;
}

#quiz-feedback {
  min-height: 1.5em;
  margin: 0 4px 12px;
  font-size: 1rem;
  font-weight: 700;
}

.feedback-correct {
  color: #21834f;
}

.feedback-wrong,
.warn {
  color: #b42332;
}

.feedback-complete {
  color: #1f3b57;
}

#h5p-container {
  min-height: 180px;
}

#h5p-container iframe {
  display: block;
  width: 100%;
  max-width: 100%;
  border: 0;
}

.h5p-content {
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
}

.h5p-question-introduction {
  font-size: 1.1rem;
  line-height: 1.6;
}

.h5p-multichoice .h5p-alternative-container {
  margin: 0.65rem 0;
}

.h5p-multichoice .h5p-alternative-container .h5p-alternative {
  padding: 0.75rem;
  border-radius: 8px;
}

.warn {
  line-height: 1.6;
}

@media (max-width: 520px) {
  header {
    padding: 12px;
  }

  header h1,
  header p {
    display: block;
  }

  header p {
    margin: 4px 0 0;
    font-size: 0.85rem;
  }

  main {
    width: calc(100% - 16px);
    margin: 8px auto;
  }

  .card {
    padding: 10px;
  }

}
```
:::
::::

![貼圖_1]()

---

## 詢問AI_2

> 需求卡：學習1：p5.js 畫圓，H5P 是非題出現｜結果：成功｜2026/12/13 14:56:00

:::success
```tex!
【接續修改】延續上一次的程式，這次只修改下面的內容，其他已完成的功能保持不變。
【角色】你是熟悉原生 HTML/CSS/JavaScript、p5.js 與 H5P 的資深前端工程師。請直接在目前工作區完成一個可操作、可重新整理還原狀態的「數圓圈」教材，盡可能忠實復刻參考頁：

<https://cfchen58.synology.me/115%E7%B6%B2%E7%A2%A9%E7%8F%AD%E8%AA%B2%E7%A8%8B/h5p_ex_2/>

先檢查工作區現有檔案和程式庫，再開始修改。這是現有的學生練習專案，不要另起一套框架或刪除老師提供的程式庫。
【目標】選擇答案後，由左至右，依序將圓圈加上數字，引導小朋友逐一練習數數字。然後才進入下一題。
【使用對象】國中生，電腦與手機都會使用
【版面】畫布在上、H5P 在下；圓不要互相重疊
【互動】按下選項後顯示對錯與正確答案，2 秒後換下一題
【限制】執行環境：本機用 Live Server（或提示教練的網頁預覽）開啟，最後放 GitHub Pages。H5P 播放器用資料夾內的 h5p-player/（h5p-standalone 3.x），不要改用 CDN，也不要嵌入別人網站的 iframe。H5P 內容在 h5p/ 資料夾，不要修改 h5p/ 裡的程式庫。H5P 會放在 iframe 裡：要監聽 iframe 裡的 H5P.externalDispatcher；外面網頁的 CSS 管不到 iframe，改樣式要用 customCss。只修改 index.html、sketch.js、bridge.js、style.css，請給我完整的檔案內容並註明檔名
【驗收條件】
1. 當我重新整理，應該看到圓的數量改變

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_2
::::spoiler 按下顯示_程式碼_2
:::info
（這次沒有修改程式檔）
:::
::::

![貼圖_2]()

---

## 詢問AI_3

> 需求卡：學習2：p5.js 出題，交給 H5P｜結果：成功｜2026/12/13 15:07:33

:::success
```tex!
【接續修改】延續上一次的程式，這次只修改下面的內容，其他已完成的功能保持不變。
【目標】數數的速度放慢一點，如果答錯，不足的圓圈要顯示紅色，並且放慢數字顯示的時間間隔，例如：正確6個，選擇錯誤答案為3個，則會有三個圓圈（由右至左）變成紅色，並且由左只右逐一標上數字的時候，到了紅色圈圈會變慢

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_3
::::spoiler 按下顯示_程式碼_3
:::info
（這次沒有修改程式檔）
:::
::::

![貼圖_3]()

---

## 詢問AI_4

> 需求卡：學習2：p5.js 出題，交給 H5P｜結果：成功｜2026/12/13 15:29:29

:::success
```tex!
【接續修改】延續上一次的程式，這次只修改下面的內容，其他已完成的功能保持不變。
【目標】修正：
1. 小螢幕上，自動下一題的開關，保持與 #p5-title 同一列
2. 保留畫布上的 progress，隱藏 #question-progress

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_4
::::spoiler 按下顯示_程式碼_4
:::info
```css=
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  color: #263746;
  background: #f5f7fa;
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
}

header {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 12px 18px;
  color: #fff;
  background: #1f3b57;
}

header h1 {
  margin: 0;
  font-size: 1.25rem;
}

header p {
  margin: 0;
  font-size: 0.95rem;
}

main {
  width: min(calc(100% - 24px), 900px);
  margin: 16px auto;
}

.card {
  min-width: 0;
  margin-bottom: 14px;
  padding: 14px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 6%);
}

h2 {
  margin: 0 0 10px;
  font-size: 1.1rem;
}

.canvas-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 10px;
}

.canvas-title-row h2 {
  margin: 0;
}

#quiz-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.auto-next-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #34424d;
  font-size: 0.9rem;
  cursor: pointer;
  white-space: nowrap;
}

#auto-next-toggle {
  appearance: none;
  width: 42px;
  height: 24px;
  margin: 0;
  border: 0;
  border-radius: 999px;
  background: #aeb8c1;
  cursor: pointer;
  position: relative;
  transition: background-color 160ms ease;
}

#auto-next-toggle::before {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transition: transform 160ms ease;
}

#auto-next-toggle:checked {
  background: #3775c4;
}

#auto-next-toggle:checked::before {
  transform: translateX(18px);
}

#auto-next-toggle:focus-visible,
#next-question-button:focus-visible {
  outline: 3px solid #f0b429;
  outline-offset: 3px;
}

#next-question-button {
  padding: 8px 14px;
  border: 0;
  border-radius: 8px;
  color: #fff;
  background: #1f3b57;
  font: inherit;
  font-weight: 700;
  cursor: pointer;
}

#next-question-button:hover {
  background: #2b5278;
}

#next-question-button[hidden] {
  display: none;
}

.question-progress {
  display: none;
  margin: 0 0 8px;
  color: #53636e;
  font-size: clamp(0.85rem, 3vw, 0.95rem);
}

#p5-canvas {
  width: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: 10px;
}

#p5-canvas canvas {
  display: block;
  width: 100% !important;
  height: auto !important;
}

#quiz-feedback {
  min-height: 1.5em;
  margin: 0 4px 12px;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.feedback-correct {
  color: #21834f;
}

.feedback-wrong,
.warn {
  color: #b42332;
}

.feedback-complete {
  color: #1f3b57;
}

#h5p-container {
  min-width: 0;
  min-height: 180px;
}

#h5p-container iframe {
  display: block;
  width: 100%;
  max-width: 100%;
  border: 0;
}

.h5p-content {
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
}

.h5p-question-introduction {
  font-size: 1.1rem;
  line-height: 1.6;
}

.h5p-multichoice .h5p-alternative-container {
  margin: 0.65rem 0;
}

.h5p-multichoice .h5p-alternative-container .h5p-alternative {
  min-height: 44px;
  padding: 0.75rem;
  border-radius: 8px;
  overflow-wrap: anywhere;
}

.warn {
  line-height: 1.6;
}

@media (max-width: 600px) {
  header {
    padding: 12px 14px;
  }

  header h1 {
    font-size: 1.2rem;
  }

  header p {
    font-size: 0.9rem;
  }

  main {
    width: calc(100% - 20px);
    margin: 10px auto;
  }

  .card {
    padding: clamp(10px, 3vw, 14px);
  }

  .canvas-title-row {
    align-items: center;
    flex-wrap: nowrap;
    gap: 8px;
  }

  #quiz-controls {
    width: auto;
    flex: 0 1 auto;
    justify-content: flex-end;
    gap: 8px;
    margin-left: auto;
  }

  .auto-next-control {
    min-height: 44px;
  }

  #next-question-button {
    min-height: 44px;
    padding: 8px 14px;
  }

  #quiz-feedback {
    margin: 0 0 10px;
    font-size: 0.95rem;
  }

}

@media (max-width: 360px) {
  header {
    padding-right: 10px;
    padding-left: 10px;
  }

  main {
    width: calc(100% - 12px);
  }

  .canvas-title-row h2,
  #h5p-title {
    font-size: 1rem;
  }
}
```
:::
::::

![貼圖_4]()

---

## 詢問AI_5

> 需求卡：學習2：p5.js 出題，交給 H5P｜結果：成功｜2026/12/13 15:35:54

:::success
```tex!
【接續修改】延續上一次的程式，這次只修改下面的內容，其他已完成的功能保持不變。
【目標】修正：調整版面，"手動「下一題」按鈕"，顯示時不要排到下一列，可以考慮改變按鈕的樣式

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_5
::::spoiler 按下顯示_程式碼_5
:::info
（這次沒有修改程式檔）
:::
::::

![貼圖_5]()

---

## 詢問AI_6

> 需求卡：學習3：答題回饋與 p5.js 控制 H5P｜結果：成功｜2026/12/13 15:38:41

:::success
```tex!
【目標】調整：畫布上增加「看解答」「重答」「下一題」按鈕。原本的下一題按鈕取消

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_6
::::spoiler 按下顯示_程式碼_6
:::info
**bridge.js**
```javascript=
(() => {
  const H5P_PATH = 'h5p/count-tf';
  const QUESTION_COUNT = 10;
  const LETTERS = ['A', 'B', 'C', 'D'];
  const LAST_COUNT_KEY = 'circle-quiz-last-count';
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

  const previousCount = getPreviousCount();
  const questions = Array.from({ length: QUESTION_COUNT }, (_, index) =>
    makeQuestion(index, index === 0 ? previousCount : null)
  );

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

  function publishQuestion() {
    const question = currentQuestion();
    numberingComplete = false;
    quizComplete = false;
    window.circleQuizState = {
      question,
      index: questionIndex,
      total: QUESTION_COUNT
    };
    saveLastCount(question.circleCount);
    document.getElementById('question-progress').textContent =
      `第 ${questionIndex + 1} / ${QUESTION_COUNT} 題`;
    document.getElementById('quiz-feedback').textContent = '';
    currentAnswerFeedback = '';
    updateCanvasControls();
    document.dispatchEvent(new CustomEvent('circle-quiz-question'));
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
    const deficientCount = !isCorrect && Number.isInteger(selectedCount)
      ? Math.max(0, question.circleCount - selectedCount)
      : 0;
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
  }

  function updateCanvasControls() {
    document.getElementById('show-answer-button').disabled = answerLocked;
    document.getElementById('retry-question-button').disabled = !answerLocked;
    document.getElementById('next-question-button').disabled =
      !answerLocked || !numberingComplete || quizComplete;
  }

  function showAnswer() {
    if (answerLocked) return;

    answerLocked = true;
    numberingComplete = false;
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
    currentAnswerFeedback = '';
    const feedback = document.getElementById('quiz-feedback');
    feedback.className = '';
    feedback.textContent = '';
    document.getElementById('h5p-container').inert = false;
    updateCanvasControls();
    document.dispatchEvent(new CustomEvent('circle-quiz-question'));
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
      answerTimer = window.setTimeout(advanceToNextQuestion, 2000);
    } else {
      feedback.textContent = `${currentAnswerFeedback}數數完成，按「下一題」繼續。`;
    }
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
      feedback.textContent = '完成 10 題，太棒了！重新整理可以再玩一次。';
      updateCanvasControls();
      return;
    }

    questionIndex += 1;
    answerLocked = false;
    publishQuestion();
    window.h5pReady = loadH5PQuestion();
  }

  function handleNumberingComplete() {
    numberingComplete = true;
    updateAdvanceControl();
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
    .addEventListener('change', updateAdvanceControl);
  document.getElementById('show-answer-button')
    .addEventListener('click', showAnswer);
  document.getElementById('retry-question-button')
    .addEventListener('click', retryQuestion);
  document.getElementById('next-question-button')
    .addEventListener('click', advanceToNextQuestion);
  document.addEventListener('circle-quiz-numbering-complete', handleNumberingComplete);
})();
```
:::
:::info
**index.html**
```html=
<!DOCTYPE html>
<html lang="zh-Hant">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>數圓圈</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <header>
    <h1>數圓圈</h1>
    <p>數一數畫面上的圓，選出正確答案！</p>
  </header>

  <main id="app">
    <section id="p5-area" class="card" aria-labelledby="p5-title">
      <div class="canvas-title-row">
        <h2 id="p5-title">數一數有幾個圓</h2>
        <div id="quiz-controls">
          <label class="auto-next-control" for="auto-next-toggle">
            <input id="auto-next-toggle" type="checkbox" role="switch" checked>
            <span>自動下一題</span>
          </label>
        </div>
      </div>
      <p id="question-progress" class="question-progress" aria-live="polite"></p>
      <div id="canvas-stage">
        <div id="p5-canvas" aria-label="數圓圈畫布"></div>
        <div id="canvas-controls" aria-label="題目操作">
          <button id="show-answer-button" class="canvas-action-button" type="button">看解答</button>
          <button id="retry-question-button" class="canvas-action-button" type="button" disabled>重答</button>
          <button id="next-question-button" class="canvas-action-button" type="button" disabled>下一題</button>
        </div>
      </div>
    </section>

    <p id="quiz-feedback" role="status" aria-live="polite"></p>

    <section id="h5p-area" class="card" aria-labelledby="h5p-title">
      <h2 id="h5p-title">選擇答案</h2>
      <div id="h5p-container">
        <p>H5P 題目載入中……</p>
      </div>
    </section>
  </main>

  <script src="lib/p5.min.js"></script>
  <script src="h5p-player/main.bundle.js"></script>
  <script src="bridge.js"></script>
  <script>
    window.h5pReady = window.initializeCircleQuiz();
  </script>
  <script src="sketch.js"></script>
</body>
</html>
```
:::
:::info
**style.css**
```css=
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  color: #263746;
  background: #f5f7fa;
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
}

header {
  display: flex;
  align-items: baseline;
  flex-wrap: wrap;
  gap: 4px 12px;
  padding: 12px 18px;
  color: #fff;
  background: #1f3b57;
}

header h1 {
  margin: 0;
  font-size: 1.25rem;
}

header p {
  margin: 0;
  font-size: 0.95rem;
}

main {
  width: min(calc(100% - 24px), 900px);
  margin: 16px auto;
}

.card {
  min-width: 0;
  margin-bottom: 14px;
  padding: 14px;
  background: #fff;
  border-radius: 12px;
  box-shadow: 0 2px 10px rgb(0 0 0 / 6%);
}

h2 {
  margin: 0 0 10px;
  font-size: 1.1rem;
}

.canvas-title-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  margin-bottom: 10px;
}

.canvas-title-row h2 {
  margin: 0;
}

#quiz-controls {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 12px;
}

.auto-next-control {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: #34424d;
  font-size: 0.9rem;
  cursor: pointer;
  white-space: nowrap;
}

#auto-next-toggle {
  appearance: none;
  width: 42px;
  height: 24px;
  margin: 0;
  border: 0;
  border-radius: 999px;
  background: #aeb8c1;
  cursor: pointer;
  position: relative;
  transition: background-color 160ms ease;
}

#auto-next-toggle::before {
  content: "";
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  transition: transform 160ms ease;
}

#auto-next-toggle:checked {
  background: #3775c4;
}

#auto-next-toggle:checked::before {
  transform: translateX(18px);
}

#auto-next-toggle:focus-visible,
.canvas-action-button:focus-visible {
  outline: 3px solid #f0b429;
  outline-offset: 3px;
}

#canvas-stage {
  position: relative;
}

#canvas-controls {
  position: absolute;
  top: 6px;
  right: 8px;
  z-index: 1;
  display: flex;
  align-items: center;
  gap: 5px;
}

.canvas-action-button {
  min-height: 30px;
  padding: 4px 7px;
  border: 0;
  border-radius: 7px;
  color: #fff;
  background: #3775c4;
  font: inherit;
  font-size: 0.78rem;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
}

.canvas-action-button:hover:not(:disabled) {
  background: #2b5278;
}

.canvas-action-button:disabled {
  color: #53636e;
  background: #e1e6eb;
  cursor: not-allowed;
}

.question-progress {
  display: none;
  margin: 0 0 8px;
  color: #53636e;
  font-size: clamp(0.85rem, 3vw, 0.95rem);
}

#p5-canvas {
  width: 100%;
  min-width: 0;
  overflow: hidden;
  border-radius: 10px;
}

#p5-canvas canvas {
  display: block;
  width: 100% !important;
  height: auto !important;
}

#quiz-feedback {
  min-height: 1.5em;
  margin: 0 4px 12px;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.5;
  overflow-wrap: anywhere;
}

.feedback-correct {
  color: #21834f;
}

.feedback-wrong,
.warn {
  color: #b42332;
}

.feedback-complete {
  color: #1f3b57;
}

#h5p-container {
  min-width: 0;
  min-height: 180px;
}

#h5p-container iframe {
  display: block;
  width: 100%;
  max-width: 100%;
  border: 0;
}

.h5p-content {
  font-family: "Noto Sans TC", "Microsoft JhengHei", sans-serif;
}

.h5p-question-introduction {
  font-size: 1.1rem;
  line-height: 1.6;
}

.h5p-multichoice .h5p-alternative-container {
  margin: 0.65rem 0;
}

.h5p-multichoice .h5p-alternative-container .h5p-alternative {
  min-height: 44px;
  padding: 0.75rem;
  border-radius: 8px;
  overflow-wrap: anywhere;
}

.warn {
  line-height: 1.6;
}

@media (max-width: 600px) {
  header {
    padding: 12px 14px;
  }

  header h1 {
    font-size: 1.2rem;
  }

  header p {
    font-size: 0.9rem;
  }

  main {
    width: calc(100% - 20px);
    margin: 10px auto;
  }

  .card {
    padding: clamp(10px, 3vw, 14px);
  }

  .canvas-title-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    align-items: center;
    gap: 6px;
  }

  .canvas-title-row h2 {
    grid-column: 1;
    grid-row: 1;
    font-size: 0.9rem;
    white-space: nowrap;
  }

  #quiz-controls {
    display: flex;
    grid-column: 2;
    grid-row: 1;
    align-items: center;
    flex-wrap: nowrap;
    gap: 6px;
  }

  .auto-next-control {
    min-height: 36px;
    gap: 5px;
    font-size: 0.75rem;
  }

  #auto-next-toggle {
    width: 36px;
    height: 22px;
  }

  #auto-next-toggle::before {
    width: 16px;
    height: 16px;
  }

  #auto-next-toggle:checked::before {
    transform: translateX(14px);
  }

  #canvas-controls {
    right: 6px;
    gap: 4px;
  }

  .canvas-action-button {
    min-height: 28px;
    padding: 4px 6px;
    font-size: 0.7rem;
  }

  #quiz-feedback {
    margin: 0 0 10px;
    font-size: 0.95rem;
  }

}

@media (max-width: 360px) {
  header {
    padding-right: 10px;
    padding-left: 10px;
  }

  main {
    width: calc(100% - 12px);
  }

  .canvas-title-row h2,
  #h5p-title {
    font-size: 0.9rem;
  }

  #canvas-controls {
    right: 4px;
    gap: 3px;
  }

  .canvas-action-button {
    padding-right: 4px;
    padding-left: 4px;
    font-size: 0.65rem;
  }
}
```
:::
::::

![貼圖_6]()

---

## 詢問AI_7

> 需求卡：學習4：重新整理後還原作答｜結果：成功｜2026/12/13 16:50:09

:::success
```tex!
【目標】增加功能：重新整理網頁後，畫面還是同一組圓，H5P 也還原上次的選擇
【使用對象】國中生，電腦與手機都會使用

【回覆方式】
請提供修改後「完整」的檔案內容（不要只給片段），並註明檔名；最後用繁體中文三行以內說明你改了什麼。
```
:::

## 詢問後_程式碼_7
::::spoiler 按下顯示_程式碼_7
:::info
（這次沒有修改程式檔）
:::
::::

![貼圖_7]()

---


## 作業檢核清單

> 完成 9 / 11 項（打包時間：2026/12/13 23:43:40）

- [x] 學習1：p5.js 畫圓，H5P 是非題出現：已詢問 AI 並記錄結果（2 次，2 次成功）
- [x] 學習2：p5.js 出題，交給 H5P：已詢問 AI 並記錄結果（3 次，3 次成功）
- [x] 學習3：答題回饋與 p5.js 控制 H5P：已詢問 AI 並記錄結果（1 次，1 次成功）
- [x] 學習4：重新整理後還原作答：已詢問 AI 並記錄結果（1 次，1 次成功）
- [x] 驗收條件全部通過（5 / 5）
- [ ] 筆記有網頁截圖（0 張）
- [x] 反思三題都寫了（3 / 3）
- [x] correct 寫成字串 "true"/"false"　*自行勾選*
- [x] 按「下一題」會出現新的圓與新題目　*自行勾選*
- [x] 重新整理可還原　*自行勾選*
- [ ] 作答紀錄可匯出　*自行勾選*
