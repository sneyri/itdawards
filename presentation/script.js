'use strict';

const stage = document.querySelector('#stage');
const waiting = stage.querySelector('.waiting');
const waitingVideo = waiting.querySelector('video');
const title = stage.querySelector('.composition');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const motion = createMotionLayer(stage,stage.querySelector('.motion-layer'),reducedMotion);
const progressKey = 'itd-awards:ceremony:v1';
function readLocalState(key) {
  try { return JSON.parse(localStorage.getItem(key)); }
  catch { return null; }
}
function writeLocalState(key,value) {
  try { localStorage.setItem(key,JSON.stringify(value)); }
  catch { /* Показ остаётся доступен, если хранилище браузера отключено. */ }
}
const savedProgress = readLocalState(progressKey);
const orderingSeed = Number.isInteger(savedProgress?.seed) ? savedProgress.seed : Math.floor(Math.random()*4294967296);
const year = opening.title.match(/\b\d{4}$/)?.[0] ?? '';
const orbit = stage.querySelector('.petal-orbit');
// Лепестки лежат на двух витках спирали и вращаются одним общим слоем.
for (let index = 0; index < 36; index++) {
  const petal = document.createElement('i');
  const depth = 14 + 8*Math.sin(index*1.73);
  petal.style.transform = 'rotateY('+(index*21)+'deg) translateZ('+depth+'cqw) translateY('+((index/35-.5)*24)+'cqw) rotateZ('+(index*57)+'deg) rotateX('+(index*31)+'deg)';
  petal.style.opacity = .35+(index%6)*.11;
  orbit.append(petal);
}
const nameplate = year ? opening.title.slice(0, -year.length).trim() : opening.title;

document.title = opening.title;
const inscription = title.querySelector('.inscription');
if (nameplate === 'ITD AWARDS') {
  inscription.setAttribute('aria-label',nameplate);
} else {
  inscription.textContent = nameplate;
}
// Разные скорости и глубина дают мягкие передние планы в паузах ведущего.
const embers = stage.querySelector('.embers');
for (let index = 0; index < 58; index++) {
  const mote = document.createElement('i');
  const depth = Math.random() ** 3;
  const seconds = 22 - depth * 14 + Math.random() * 6;
  mote.style.left = (Math.random()*106-3)+'%';
  mote.style.setProperty('--diameter',(1.4+depth*7)+'px');
  mote.style.setProperty('--drift',(Math.random()*24-12)+'cqw');
  mote.style.setProperty('--glow',(.26+Math.random()*.54)*(1-depth*.48));
  mote.style.animationDuration = seconds+'s';
  mote.style.animationDelay = -Math.random()*seconds+'s';
  embers.append(mote);
}
const credits = stage.querySelector('.credits');
const seal = credits.querySelector('.seal');
if (nameplate === 'ITD AWARDS') {
  seal.setAttribute('aria-label',nameplate);
} else {
  const heading = document.createElement('h2');
  heading.className = 'seal';
  heading.textContent = nameplate;
  seal.replaceWith(heading);
}
const closingLine = credits.querySelector('p');
closingLine.textContent = opening.closing;

const constellation = stage.querySelector('.constellation');
function buildConstellation() {
  const illustrations = categories.filter(category => category.art);
  const perSide = Math.ceil(illustrations.length / 2);
  illustrations.forEach((category,index) => {
    const icon = document.createElement('button');
    icon.type = 'button';
    icon.disabled = true;
    icon.setAttribute('aria-label',category.title);
    const side = index < perSide ? -1 : 1;
    const orbitSize = side < 0 ? perSide : illustrations.length - perSide;
    const angle = side * ((index % perSide) / Math.max(1,orbitSize - 1) - .5) * 2.45;
    // Над пьедесталом отмечаем вручённые награды. В финале эта же дуга окружает печать.
    const arc = (index / Math.max(1,illustrations.length - 1) - .5) * 2.2;
    const artwork = new Image();
    artwork.src = category.art;
    artwork.alt = '';
    artwork.draggable = false;
    icon.append(artwork);
    icon.dataset.index = categories.indexOf(category);
    icon.style.setProperty('--arc-x',(50 + 47 * Math.sin(arc)) + 'cqw');
    icon.style.setProperty('--arc-y',(23.4 - 47 * Math.cos(arc)) + 'cqw');
    icon.style.setProperty('--arc-width',Math.min(5.6,100/illustrations.length) + 'cqw');
    icon.style.setProperty('--end-x',(50 + side * 41 * Math.cos(angle)) + 'cqw');
    icon.style.setProperty('--end-y',(50 + 41 * Math.sin(angle)) + 'cqh');
    icon.style.setProperty('--delay',(95 + Math.min(index,illustrations.length-index-1) * 40) + 'ms');
    icon.style.setProperty('--span', Math.min(7.5, 65 / perSide) + '%');
    constellation.append(icon);
  });
}
buildConstellation();

function illuminateChapter(step) {
  const completed = categories.findIndex(category=>category.title === step?.chapter);
  for (const icon of constellation.children) {
    const index = Number(icon.dataset.index);
    icon.disabled = true;
    icon.hidden = index > completed;
    icon.classList.toggle('latest',index === completed);
  }
}
function ease(start, end, time) {
  const value = Math.max(0, Math.min(1, (time - start) / (end - start)));
  return value * value * (3 - 2 * value);
}

let frame = 0;
let startedAt = 0;
let returnTrip = null;
let sceneTime = 0;
function render(now) {
  cancelAnimationFrame(frame);
  if (document.hidden) { return; }
  if (stage.dataset.scene === 'waiting' || stage.dataset.scene === 'break') { return; }
  if (stage.dataset.scene !== 'title') {
    const effectsRunning = motion.draw(now);
    if (!reducedMotion.matches && effectsRunning) { frame = requestAnimationFrame(render); }
    return;
  }
  const elapsed = Math.max(0, (now - startedAt) / 1000);
  let time = elapsed;
  if (reducedMotion.matches) {
    time = logoRevealTime + 2;
  }
  if (returnTrip) {
    const progress = ease(0, returnTrip.duration, (now - returnTrip.start) / 1000);
    time = 2.6 + (returnTrip.from - 2.6) * (1 - progress);
    if (progress >= 1 || reducedMotion.matches) {
      returnTrip = null;
      setTitle(false);
      return;
    }
  }
  sceneTime = time;
  if (pendingStep !== null) {
    motion.draw(now);
  } else {
    renderTitleFrame(time);
    motion.drawOpening(time);
  }
  if (!reducedMotion.matches && (time < logoRevealTime+2 || returnTrip || pendingStep !== null)) { frame = requestAnimationFrame(render); }
}
function renderTitleFrame(time) {
  const reveal = ease(4.16,logoRevealTime+.14,time);
  stage.style.setProperty('--settle',1-ease(3.66,6.6,time));
  stage.style.setProperty('--wipe',(-16+reveal*134)+'%');
  stage.style.setProperty('--sweep',(-12+ease(4.38,6.8,time)*134)+'%');
  stage.style.setProperty('--opening-light',ease(3.49,4.87,time));
  if (waiting.classList.contains('igniting')) {
    waiting.style.setProperty('--ignite',ease(2.6,3.8,time));
    waiting.style.setProperty('--vanish',ease(3.38,3.93,time));
    if (time >= 3.93 || returnTrip) { finishCountdown(); }
  }
}

function finishCountdown() {
  waiting.classList.remove('igniting');
  waitingVideo.pause();
}

document.addEventListener('visibilitychange', () => render(performance.now()));
reducedMotion.addEventListener('change', () => render(performance.now()));
new ResizeObserver(() => render(performance.now())).observe(stage);

function setTitle(visible, offset=0) {
  motion.cancel();
  stage.dataset.scene = visible ? 'title' : 'waiting';
  illuminateChapter(steps[stepIndex]);
  title.setAttribute('aria-hidden', String(!visible));
  waiting.inert = visible;
  const launching = visible && offset === 2.6 && !reducedMotion.matches;
  waiting.classList.toggle('igniting',launching);
  if (visible && !launching) { finishCountdown(); }
  if (!visible) { waitingVideo.play().catch(()=>{}); }
  showControls.update(steps[stepIndex]);
  const now = performance.now();
  startedAt = now-offset*1000;
  if (stepIndex < 0) { saveCeremonyProgress(visible ? 'opening' : 'waiting'); }
  render(now);
}
function start() {
  if (pendingStep !== null) { return; }
  if (stage.dataset.scene === 'finale') { return; }
  if (stage.dataset.scene === 'award' || stage.dataset.scene === 'break' || (stage.dataset.scene === 'title' && stepIndex >= 0)) {
    showStep(stepIndex + 1);
    return;
  }
  if (returnTrip) {
    returnTrip = null;
    startedAt = performance.now() - sceneTime * 1000;
    return;
  }
  if (stage.dataset.scene === 'title') {
    if (steps.length) { showStep(0); }
    return;
  }
  setTitle(true,2.6);
}

function rewind() {
  if (closeEncore()) { return; }
  // Отмена перехода возвращает исходный кадр, даже при прыжке через программу.
  if (pendingStep !== null) { showStep(stepIndex); return; }
  if (stage.dataset.scene === 'finale') { showStep(steps.length-1); return; }
  if (stage.dataset.scene === 'award' || stage.dataset.scene === 'break' || (stage.dataset.scene === 'title' && stepIndex >= 0)) { showStep(stepIndex - 1); return; }
  if (stage.dataset.scene === 'waiting' || returnTrip) { return; }
  if (reducedMotion.matches || sceneTime <= 2.6) {
    setTitle(false);
    return;
  }
  // После долгой паузы возвращаемся от точки фиксации титра.
  const from = Math.min(sceneTime, logoRevealTime + 1.3);
  returnTrip = { from, start: performance.now(), duration: Math.min(1.35, (from - 2.6) * .68) };
  render(returnTrip.start);
}

const panel = stage.querySelector('.award');
const heading = panel.querySelector('h2');
const names = panel.querySelector('.contenders');
const laureate = panel.querySelector('.laureate');
const steps = [];
let stepIndex = -1;

for (const category of categories) {
  const scored = ceremonyResults.data.filter(row => row.title === category.title && !row.archived)
    .sort((left,right) => Number(right.weighted_score)-Number(left.weighted_score)
      || Number(right.vote_count)-Number(left.vote_count) || left.id-right.id);
  const ranked = scored.map(row => ({...row,score:Number(row.weighted_score)}));
  let winner = category.winner;
  if (!winner && ranked.length && ranked[0].score > (ranked[1]?.score ?? 0)) { winner = ranked[0].name; }

  const finalistLimit = 4;
  let finalists = ranked.filter(row => row.name !== winner).slice(0,finalistLimit).map(row => row.name);
  const manualFinalists = [...new Set(category.finalists.filter(name => name !== winner))];
  if (manualFinalists.length === finalistLimit) { finalists = manualFinalists; }
  const isRehearsal = !ceremonyResults.data.length && !category.finalists.length && !winner;
  if (isRehearsal) {
    finalists = [...rehearsal.finalists];
    winner = rehearsal.winner;
  }
  let shuffleSeed = orderingSeed;
  for (const letter of category.title) {
    shuffleSeed = Math.imul(shuffleSeed ^ letter.codePointAt(0),16777619);
  }
  for (let index = finalists.length - 1; index > 0; index--) {
    shuffleSeed = (Math.imul(shuffleSeed,1664525)+1013904223) >>> 0;
    const other = shuffleSeed % (index + 1);
    [finalists[index], finalists[other]] = [finalists[other], finalists[index]];
  }
  const show = {category, finalists, winner, isRehearsal, ranked, catIndex: categories.indexOf(category), chapter:category.title};
  steps.push({...show, phase:'category', count:0});
  finalists.forEach((_, index) => steps.push({...show, phase:'names', count:index + 1}));
  if (testCards.enabled || winner) {
    steps.push({...show, phase:'winner', count:finalists.length, winner});
  }
  steps.push({phase:'home',chapter:category.title});
  if (category.intermissionAfter) { steps.push({phase:'break',chapter:category.title}); }
}

function saveCeremonyProgress(scene) {
  const step = steps[stepIndex];
  writeLocalState(progressKey,{
    seed:orderingSeed,
    phase:step?.phase ?? scene,
    chapter:step?.chapter,
    count:step?.count,
  });
}

function restoreCeremonyProgress() {
  // При новом показе встречаем зрителей, при обновлении продолжаем церемонию.
  if (!savedProgress || performance.getEntriesByType('navigation')[0]?.type !== 'reload') { return; }
  if (savedProgress.phase === 'waiting') { return; }
  waitingVideo.pause();
  if (savedProgress.phase === 'opening') { setTitle(true,logoRevealTime+2.25); return; }
  if (savedProgress.phase === 'finale') { enterStep(steps.length); return; }
  const index = steps.findIndex(step => step.phase === savedProgress.phase
    && step.chapter === savedProgress.chapter && step.count === savedProgress.count);
  if (index >= 0) { enterStep(index); }
}
