let circlePositions = [];
let canvasWidth = 0;
let canvasHeight = 0;
let revealedCircleCount = 0;
let numberingTimer = null;
let cancelNumberingDelay = null;
let activeNumberAudio = null;
let finishNumberAudio = null;
let numberingRunId = 0;
let deficientCircleCount = 0;

function setup() {
  const holder = document.getElementById('p5-canvas');
  canvasWidth = Math.max(1, Math.floor(holder.getBoundingClientRect().width));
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

  for (const circle of circlePositions) {
    circle.x = constrain(circle.x, circle.radius + 8, width - circle.radius - 8);
    circle.y = constrain(circle.y, 62 + circle.radius, height - circle.radius - 14);
    fill(circle.isDeficient ? '#d94b4b' : '#3f6db8');
    ellipse(circle.x, circle.y, circle.radius * 2);
  }

  const orderedCircles = getCirclesLeftToRight();
  fill('#fff');
  textAlign(CENTER, CENTER);
  textStyle(BOLD);
  for (let i = 0; i < revealedCircleCount; i += 1) {
    textSize(Math.max(14, Math.min(20, orderedCircles[i].radius * 0.9)));
    text(String(i + 1), orderedCircles[i].x, orderedCircles[i].y);
  }
  textStyle(NORMAL);
}

function getCirclesLeftToRight() {
  return [...circlePositions].sort((a, b) => a.x - b.x || a.y - b.y);
}

function markRightmostDeficientCircles() {
  const orderedCircles = getCirclesLeftToRight();
  for (const circle of orderedCircles) {
    circle.isDeficient = false;
  }
  for (let i = 0; i < Math.min(deficientCircleCount, orderedCircles.length); i += 1) {
    orderedCircles[orderedCircles.length - 1 - i].isDeficient = true;
  }
}

function cancelNumbering() {
  numberingRunId += 1;
  if (numberingTimer !== null) {
    window.clearTimeout(numberingTimer);
    numberingTimer = null;
  }
  if (cancelNumberingDelay) {
    cancelNumberingDelay();
  }
  if (activeNumberAudio) {
    activeNumberAudio.pause();
    activeNumberAudio = null;
  }
  if (finishNumberAudio) {
    finishNumberAudio();
  }
}

function playNumberSound(number) {
  return new Promise(resolve => {
    const audio = new Audio(`assets/Sound_${String(number).padStart(2, '0')}.mp3`);
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (activeNumberAudio === audio) activeNumberAudio = null;
      if (finishNumberAudio === finish) finishNumberAudio = null;
      resolve();
    };

    activeNumberAudio = audio;
    finishNumberAudio = finish;
    audio.preload = 'auto';
    audio.playbackRate = 1.5;
    audio.addEventListener('ended', finish, { once: true });
    audio.addEventListener('error', () => {
      console.warn(`無法載入數字 ${number} 的語音。`, audio.error);
      finish();
    }, { once: true });

    try {
      const playback = audio.play();
      if (playback && typeof playback.catch === 'function') {
        playback.catch(error => {
          console.warn(`數字 ${number} 的語音播放失敗。`, error);
          finish();
        });
      }
    } catch (error) {
      console.warn(`數字 ${number} 的語音播放失敗。`, error);
      finish();
    }
  });
}

function dispatchCircleState() {
  const scale = Math.min(width, height);
  document.dispatchEvent(new CustomEvent('circle-quiz-state-change', {
    detail: {
      circles: circlePositions.map(circle => ({
        x: circle.x / width,
        y: circle.y / height,
        radius: circle.radius / scale
      })),
      revealedCircleCount,
      deficientCircleCount
    }
  }));
}

function placeCircles(resetNumbering = true) {
  const state = window.circleQuizState;
  const count = state?.question?.circleCount || 4;
  const circles = [];
  const restoring = resetNumbering && state?.restoreProgress === true;
  if (resetNumbering) {
    cancelNumbering();
    revealedCircleCount = restoring ? state.revealedCircleCount : 0;
    deficientCircleCount = restoring ? state.deficientCircleCount : 0;
  }

  const savedCircles = state?.savedCircles;
  if (Array.isArray(savedCircles) && savedCircles.length === count) {
    const scale = Math.min(width, height);
    for (const savedCircle of savedCircles) {
      const radius = Math.max(12, Math.min(34, savedCircle.radius * scale));
      circles.push({
        x: constrain(savedCircle.x * width, radius + 8, width - radius - 8),
        y: constrain(savedCircle.y * height, 62 + radius, height - radius - 14),
        radius,
        isDeficient: false
      });
    }
    const hasOverlap = circles.some((circle, index) =>
      circles.slice(index + 1).some(other =>
        dist(circle.x, circle.y, other.x, other.y) < circle.radius + other.radius + 8
      )
    );
    if (hasOverlap) circles.length = 0;
  }

  const minRadius = Math.max(15, Math.min(23, width / 19));
  const maxRadius = Math.max(minRadius + 2, Math.min(34, width / 13));
  const top = 62;
  const bottom = height - 14;

  if (circles.length !== count) {
    for (let i = 0; i < count; i += 1) {
      let placed = false;
      for (let attempt = 0; attempt < 1200 && !placed; attempt += 1) {
        const radius = random(minRadius, maxRadius);
        const candidate = {
          x: random(radius + 8, width - radius - 8),
          y: random(top + radius, bottom - radius),
          radius,
          isDeficient: false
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
        radius,
        isDeficient: false
      });
    }
  }

  circlePositions = circles;
  markRightmostDeficientCircles();
  dispatchCircleState();
  if (restoring && state.answerLocked && !state.numberingComplete) {
    void continueNumbering(numberingRunId);
  }
}

function waitForNumberingDelay(delay) {
  return new Promise(resolve => {
    const finish = () => {
      numberingTimer = null;
      cancelNumberingDelay = null;
      resolve();
    };
    cancelNumberingDelay = () => {
      window.clearTimeout(numberingTimer);
      finish();
    };
    numberingTimer = window.setTimeout(finish, delay);
  });
}

async function continueNumbering(runId) {
  if (revealedCircleCount > 0) {
    await playNumberSound(revealedCircleCount);
  }

  while (runId === numberingRunId) {
    const orderedCircles = getCirclesLeftToRight();
    if (revealedCircleCount >= orderedCircles.length) break;

    const nextCircle = orderedCircles[revealedCircleCount];
    await waitForNumberingDelay(nextCircle.isDeficient ? 350 : 80);
    if (runId !== numberingRunId) return;

    revealedCircleCount += 1;
    dispatchCircleState();
    await playNumberSound(revealedCircleCount);
  }

  if (runId !== numberingRunId) return;
  dispatchCircleState();
  document.dispatchEvent(new CustomEvent('circle-quiz-numbering-complete'));
}

function startCircleNumbering(event) {
  cancelNumbering();

  deficientCircleCount = event.detail?.deficientCount || 0;
  markRightmostDeficientCircles();
  const total = circlePositions.length;
  revealedCircleCount = total > 0 ? 1 : 0;
  dispatchCircleState();

  if (revealedCircleCount >= total) {
    document.dispatchEvent(new CustomEvent('circle-quiz-numbering-complete'));
    return;
  }
  void continueNumbering(numberingRunId);
}

function windowResized() {
  const holder = document.getElementById('p5-canvas');
  if (!holder) return;

  const nextWidth = Math.max(1, Math.floor(holder.getBoundingClientRect().width));
  const nextHeight = Math.min(360, Math.max(220, Math.round(nextWidth * 0.48)));
  if (nextWidth === canvasWidth && nextHeight === canvasHeight) return;

  canvasWidth = nextWidth;
  canvasHeight = nextHeight;
  resizeCanvas(canvasWidth, canvasHeight);
  placeCircles(false);
}

document.addEventListener('circle-quiz-question', () => placeCircles());
document.addEventListener('circle-quiz-answered', startCircleNumbering);
