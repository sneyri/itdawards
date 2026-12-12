'use strict';

// Панель ведущего не перехватывает мышь, пока скрыта. В плеере клавиши остаются у видео.
const showControls = (() => {
  const bar = stage.querySelector('.transport');
  const program = stage.querySelector('#program');
  const list = program.querySelector('.chapters');
  const shortcuts = program.querySelector('footer');
  const progress = bar.querySelector('.program-toggle');
  const line = progress.querySelector('.hud-bar');
  const fullscreen = bar.querySelector('.fullscreen');
  const status = stage.querySelector('.show-status');
  const numbers = value => String(value).padStart(2,'0');
  const launchers = [];
  let hideTimer;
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
      const segment = document.createElement('i');
      if (step.category.intermissionAfter) { segment.className = 'interval'; }
      line.append(segment);
    }
    if (step.phase === 'break') { addChapter(shortcuts,index,'Перерыв'); }
  });
  addChapter(shortcuts,steps.length,'Финал');
  list.style.setProperty('--rows',Math.ceil(categories.length/2));

  function update(step) {
    const scene = stage.dataset.scene;
    bar.hidden = scene === 'waiting';
    const category = categories.findIndex(entry => entry.title === step?.chapter);
    bar.classList.toggle('has-progress',category >= 0);
    bar.classList.remove('awake');
    let fraction = 1;
    if (step?.category) {
      const chapterLength = steps.filter(part => part.category === step.category).length;
      fraction = (step.count + 1) / chapterLength;
      if (step.phase === 'winner') { fraction = 1; }
    }
    Array.from(line.children).forEach((section,index) => {
      const amount = index === category ? fraction : Number(index < category);
      section.style.setProperty('--fill',amount);
      section.classList.toggle('current',index === category);
    });
    let label = 'Программа';
    if (category >= 0) { label += ', номинация ' + (category + 1) + ' из ' + categories.length; }
    progress.setAttribute('aria-label',label);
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
    if (fullscreen.hidden) { return; }
    try {
      if (document.fullscreenElement) { await document.exitFullscreen(); }
      else { await document.documentElement.requestFullscreen(); }
    } catch {
      fullscreen.title = 'Браузер не разрешил полноэкранный режим';
      status.textContent = fullscreen.title;
    }
  }

  fullscreen.hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange',() => {
    const active = document.fullscreenElement === document.documentElement;
    const label = active ? 'Выйти из полноэкранного режима' : 'На весь экран';
    fullscreen.setAttribute('aria-label',label);
    fullscreen.title = label + ' (F)';
    fullscreen.classList.toggle('expanded',active);
  });

  function wake() {
    bar.classList.add('awake');
    clearTimeout(hideTimer);
    hideTimer = setTimeout(()=>bar.classList.remove('awake'),2400);
  }
  stage.addEventListener('pointermove',event => {
    if (event.buttons || bar.hidden || program.open || stage.dataset.scene === 'break') { return; }
    if (event.target.closest('.constellation')) { return; }
    const bounds = stage.getBoundingClientRect();
    if (bounds.bottom - event.clientY < Math.max(62,bounds.height*.13)) { wake(); }
  });
  stage.addEventListener('pointerdown',event => {
    if (event.pointerType === 'touch' && !bar.hidden) { wake(); }
  });

  function advance() {
    if (performance.now() - lastAdvance < 230 || pendingStep !== null) { return; }
    lastAdvance = performance.now();
    start();
  }

  fullscreen.addEventListener('click',toggleFullscreen);
  bar.querySelector('.contents').addEventListener('click',toggleProgram);
  progress.addEventListener('click',toggleProgram);
  program.querySelector('.dismiss').addEventListener('click',toggleProgram);
  program.addEventListener('keydown',event => {
    if (event.code !== 'KeyM') { event.stopPropagation(); }
  });
  program.addEventListener('click',event => {
    if (event.target === program) { program.close(); }
  });

  document.addEventListener('click',event => {
    if (program.open || event.target.closest('.transport,dialog,.intermission,.constellation')) { return; }
    if (closeEncore()) { return; }
    if (stage.dataset.scene === 'break' || event.detail > 1) { return; }
    advance();
  });
  document.addEventListener('contextmenu',event => {
    event.preventDefault();
    if (program.open) { program.close(); return; }
    if (event.target.closest('.transport')) { return; }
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

  return {update};
})();
