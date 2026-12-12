'use strict';

// Во время показа программа доступна с клавиатуры или долгим касанием.
const showControls = (() => {
  const program = stage.querySelector('#program');
  const list = program.querySelector('.chapters');
  const shortcuts = program.querySelector('footer');
  const trigger = stage.querySelector('.program-toggle');
  const status = stage.querySelector('.show-status');
  const numbers = value => String(value).padStart(2,'0');
  const launchers = [];
  let lastAdvance = -Infinity;

  function movieActive() {
    return stage.classList.contains('is-screening') || stage.querySelector('.video-orbit').inert;
  }

  function addChapter(container, index, label, order) {
    const item = document.createElement('button');
    item.type = 'button';
    if (order) {
      const prefix = document.createElement('span');
      prefix.textContent = numbers(order);
      item.append(prefix);
      const artwork = steps[index].category.art;
      if (artwork) {
        const emblem = new Image();
        emblem.src = artwork;
        emblem.alt = '';
        item.append(emblem);
      }
      item.style.setProperty('--delay', ((order-1)%9)*26+'ms');
    }
    item.append(label);
    item.addEventListener('click',() => {
      program.close();
      showStep(index);
    });
    container.append(item);
    launchers.push({item,index});
  }

  addChapter(shortcuts,-1,'Заставка');
  steps.forEach((step,index) => {
    if (step.phase === 'category') {
      addChapter(list,index,step.chapter,step.catIndex+1);
    }
    if (step.phase === 'break') { addChapter(shortcuts,index,'Перерыв'); }
  });
  addChapter(shortcuts,steps.length,'Финал');
  list.style.setProperty('--rows',Math.ceil(categories.length/2));

  function update(step) {
    for (const {item,index} of launchers) {
      const sameChapter = steps[index]?.phase === 'category' && steps[index].chapter === step?.chapter;
      const active = stepIndex === index || (sameChapter && step.phase !== 'break');
      if (active) { item.setAttribute('aria-current','step'); }
      else { item.removeAttribute('aria-current'); }
    }
    status.textContent = step?.chapter ?? opening.title;
    if (step?.phase === 'winner') { status.textContent += ', победитель'; }
    if (step?.phase === 'break') { status.textContent = 'Перерыв'; }
  }

  function toggleProgram() {
    if (program.open) {
      program.close();
    } else if (pendingStep === null && !movieActive()) {
      program.showModal();
      program.querySelector('[aria-current]')?.focus();
    }
  }

  async function toggleFullscreen() {
    if (!document.fullscreenEnabled) { return; }
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); }
      else { await document.documentElement.requestFullscreen(); }
    } catch {
      status.textContent = 'Браузер не разрешил полноэкранный режим';
    }
  }

  let holdTimer;
  let holdOrigin;
  let heldPointer = null;
  stage.addEventListener('pointerdown',event=>{
    heldPointer = null;
    if (event.pointerType !== 'touch' || !event.isPrimary || movieActive() || program.open ||
        event.target.closest('.intermission,.constellation')) { return; }
    holdOrigin = {x:event.clientX,y:event.clientY};
    holdTimer = setTimeout(()=>{
      toggleProgram();
      if (program.open) { heldPointer = event.pointerId; }
    },650);
  });
  // Отпускание после долгого касания может нажать пункт только что открытого меню.
  stage.addEventListener('click',event=>{
    if (heldPointer !== null && event.pointerId === heldPointer) {
      heldPointer = null;
      event.preventDefault();
      event.stopPropagation();
    }
  },true);
  function cancelHold() {
    holdOrigin = null;
    clearTimeout(holdTimer);
  }
  stage.addEventListener('pointermove',event=>{
    if (holdOrigin && Math.hypot(event.clientX-holdOrigin.x,event.clientY-holdOrigin.y)>12) {
      cancelHold();
    }
  });
  for (const type of ['pointerup','pointercancel']) {
    stage.addEventListener(type,cancelHold);
  }

  function advance() {
    if (performance.now() - lastAdvance < 230 || pendingStep !== null) { return; }
    lastAdvance = performance.now();
    start();
  }

  trigger.addEventListener('click',toggleProgram);
  program.querySelector('.dismiss').addEventListener('click',toggleProgram);
  program.addEventListener('keydown',event => {
    if (event.code !== 'KeyM') { event.stopPropagation(); }
  });
  program.addEventListener('click',event => {
    if (event.target === program) { program.close(); }
  });

  document.addEventListener('click',event => {
    if (program.open || event.target.closest('.program-toggle,dialog,.intermission,.constellation')) { return; }
    if (closeEncore()) { return; }
    if (stage.dataset.scene === 'break' || event.detail > 1) { return; }
    advance();
  });
  document.addEventListener('contextmenu',event => {
    event.preventDefault();
    if (event.pointerType === 'touch' || holdOrigin) { return; }
    if (program.open) { program.close(); return; }
    if (event.target.closest('.program-toggle')) { return; }
    if (stage.dataset.scene === 'break' && intermission.closePlayer()) { return; }
    rewind();
  });
  document.addEventListener('keydown',event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || movieActive()) { return; }
    if (program.open && event.code !== 'KeyM') { return; }
    if (event.key === 'Escape' && closeEncore()) { return; }
    const interactive = event.target.closest('button,input,select,video');
    if (interactive && (event.code === 'Space' || event.key === 'Enter')) { return; }
    const action = {
      ArrowRight:start, PageDown:start, ArrowLeft:rewind, PageUp:rewind,
      Space:start, Enter:start, KeyF:toggleFullscreen, KeyM:toggleProgram
    }[event.code];
    if (action) {
      event.preventDefault();
      if (!event.repeat) { action(); }
    }
  });

  return {update,toggleFullscreen,toggleProgram};
})();
