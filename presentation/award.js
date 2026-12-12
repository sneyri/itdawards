'use strict';
// Сцены наград: титры, портреты и переходы по сценарию из data.js.

const EASE_OUT = 'cubic-bezier(.16,.8,.2,1)';
const categoryIndex = panel.querySelector('.category-index');
const brand = panel.querySelector('.hud-brand b');
const phaseLabel = panel.querySelector('.hud-phase');
const engravingSvg = panel.querySelector('.engraving');
const laureateName = laureate.querySelector('strong');
const laureateLabel = laureate.querySelector('small');
const winnerPortrait = laureate.querySelector('.winner-portrait');
const emblem = panel.querySelector('.theme-emblem img');
const traces = panel.querySelector('.theme-traces g');
const sceneStyles = {
  royal: {path:'M180 12 V46 M176 25 L180 20 L184 25 L180 31 Z', radial:true, count:32},
  silk:  {path:'M-70 265 C48 312 103 55 206 103 S320 248 444 59', count:18},
  ink:   {path:'M-35 254 Q28 279 99 180 T210 144 Q268 182 401 66', count:25},
  print: {path:'M12 40 H118 M132 40 H228 M235 40 H345 M12 44 H85', count:16},
  signal:{path:'M4 83 H50 V69 H85 L100 84 H180 V96 H215 L236 76 H362', count:11},
  draft: {path:'M-30 300 L178 195 L390 298 M178 195 V40', count:11},
  spark: {path:'M180 8 V24 M180 29 L181 67', radial:true, count:43},
  wave:  {path:'M-35 191 Q27 191 49 137 T95 207 T140 163 T203 209 T260 140 T314 194 H390', count:18},
  optic: {path:'M180 11 V28 M185 16 A164 164 0 0 1 217 20', radial:true, count:24},
};
let readyPortraits = new Map();
function dressCategory(step) {
  const {category} = step;
  const style = sceneStyles[category.theme];
  panel.dataset.motif = category.art?.split('/').pop().split('.')[0] ?? '';
  panel.style.setProperty('--fabric','url("assets/silk' + step.catIndex%5 + '.webp")');
  panel.dataset.theme = category.theme ?? '';
  panel.dataset.layout = category.art ? (category.layout ?? 'left') : '';
  panel.style.setProperty('--tint',category.tint ?? '#211c1a');
  emblem.hidden = !category.art;
  if (category.art) {
    emblem.src = category.art;
    panel.style.setProperty('--art','url("'+category.art+'")');
  }
  traces.replaceChildren();
  for (let lane=0; style && lane<style.count; lane++) {
    const path = document.createElementNS('http://www.w3.org/2000/svg','path');
    path.setAttribute('d',style.path);
    path.setAttribute('transform',style.radial
      ? 'rotate('+(lane*360/style.count)+' 180 180)'
      : 'translate(0 '+((lane-style.count/2)*(category.theme==='print' ? 16 : 4))+')');
    traces.append(path);
  }
  readyPortraits = new Map();
  for (const name of [...step.finalists,step.winner].filter(Boolean)) {
    readyPortraits.set(name,nomineeImage(name,step));
  }
}

brand.textContent = opening.title;

// Листья идут по касательной к ветке. Обе стороны венка используют один рисунок.
function buildLaurel() {
  const branch = panel.querySelector('#sprig');
  const svg = tag => document.createElementNS('http://www.w3.org/2000/svg',tag);
  const stem = svg('path');
  stem.setAttribute('d','M217 378 C82 346 27 188 131 67');
  stem.setAttribute('fill','none');
  stem.setAttribute('stroke','url(#leaf)');
  stem.setAttribute('stroke-width','2');
  branch.append(stem);
  const length = stem.getTotalLength();
  for (let index = 0; index < 17; index++) {
    const distance = length * index / 17;
    const point = stem.getPointAtLength(distance);
    const nextPoint = stem.getPointAtLength(distance + 1);
    const tangent = Math.atan2(nextPoint.y-point.y,nextPoint.x-point.x)*180/Math.PI;
    const size = .64 + .35 * Math.sin(Math.PI*index/17);
    for (const side of [-1,1]) {
      const leaf = svg('path');
      leaf.setAttribute('d','M0 0 Q17 -17 55 -4 Q22 10 0 0');
      leaf.setAttribute('fill','url(#leaf)');
      const angle = tangent + side * (index===16 ? 12 : 32);
      leaf.setAttribute('transform','translate('+point.x+' '+point.y+') rotate('+angle+') scale('+size+' '+side*size+')');
      branch.append(leaf);
    }
  }
}
buildLaurel();

function play(element, keyframes, options) {
  return reducedMotion.matches ? null : element.animate(keyframes, options);
}
const pad = (value) => String(value).padStart(2, '0');

function stageToLogical(element) {
  const box = element.getBoundingClientRect();
  const frameBox = stage.getBoundingClientRect();
  return {
    x: (box.left + box.width / 2 - frameBox.left) / frameBox.width * 1280,
    y: (box.top + box.height / 2 - frameBox.top) / frameBox.height * 720
  };
}

/* ───────── Текст ───────── */
// Слова остаются переносимыми, буквы — отдельные блоки для побуквенного входа.
function splitText(element, text) {
  element.replaceChildren();
  const chars = [];
  text.split(' ').forEach((word, index, all) => {
    const holder = document.createElement('span');
    holder.className = 'word';
    holder.setAttribute('aria-hidden', 'true');
    for (const symbol of Array.from(word)) {
      const char = document.createElement('span');
      char.className = 'ch';
      char.textContent = symbol;
      holder.append(char);
      chars.push(char);
    }
    element.append(holder);
    if (index < all.length - 1) { element.append(' '); }
  });
  return chars;
}
function animateChars(chars, from, {duration = 900, stagger = 38, delay = 0} = {}) {
  chars.forEach((char, index) => {
    play(char, [from, {transform: 'none', opacity: 1, filter: 'blur(0)'}],
      {duration, delay: delay + index * stagger, easing: EASE_OUT, fill: 'backwards'});
  });
}

function nomineeImage(name, step) {
  const picture = document.createElement('picture');
  const image = document.createElement('img');
  const id = step.ranked.find(row => row.name === name)?.id;
  const path = step.isRehearsal ? rehearsalPortraits[name] : (catalogPortraits[id] ?? portraits[name]);
  // Сохранить края афиш, скриншотов и обложек с надписями.
  image.addEventListener('load',() => {
    const ratio = image.naturalWidth/image.naturalHeight;
    image.classList.toggle('uncropped',ratio > 1.21 || ratio < .8);
    picture.classList.toggle('panorama',ratio > 1.21);
    if (image.classList.contains('uncropped')) {
      picture.style.setProperty('--poster','url("'+image.currentSrc+'")');
    }
  });
  image.src = testCards.enabled ? testCards.image : (path ?? defaultPortrait);
  image.alt = '';
  image.addEventListener('error', () => { image.src = defaultPortrait; }, {once:true});
  picture.append(image);
  return picture;
}

function makeCard(name, step) {
  const card = document.createElement('figure');
  card.className = 'nominee';
  card.dataset.name = name;
  const caption = document.createElement('figcaption');
  const label = document.createElement('span');
  label.className = 'nm';
  label.textContent = testCards.enabled ? testCards.text : name;
  label.style.setProperty('--length',Math.max(1,Array.from(label.textContent).length));
  caption.append(label);
  card.append(readyPortraits.get(name) ?? nomineeImage(name,step),caption);
  return card;
}

function revealNominee(card, first) {
  const label = card.querySelector('.nm');
  const image = card.querySelector('img');
  const delay = first ? 310 : 120;
  const entrance = {duration:1050,delay,easing:'cubic-bezier(.24,.08,.19,1)',fill:'backwards'};
  motion.begin('nominee',stageToLogical(image),motion.glyphDust([label]));
  play(card, [
    {opacity:0,transform:'translateY(4cqh) scale(.85)'},
    {opacity:.68,offset:.46},
    {opacity:1,transform:'none'},
  ],entrance);
  play(image.parentElement,[
    {clipPath:'inset(48% 5% 48% 5%)',filter:'brightness(.52)'},
    {clipPath:'inset(0% 0% 0% 0%)',filter:'brightness(1)'},
  ],entrance);
  play(label,[{opacity:0,translate:'0 .52em',filter:'blur(5px)'},
    {opacity:1,translate:'0 0',filter:'blur(0px)'}],
    {...entrance,duration:740,delay:delay+470});
}

// Новая расстановка считается один раз. Между позициями движутся только слои композитора.
function captureLayout() {
  const positions = new Map();
  if (reducedMotion.matches) { return positions; }
  for (const item of panel.querySelectorAll('h2 .word, .nominee')) {
    if (getComputedStyle(item).visibility === 'visible') {
      positions.set(item,item.getBoundingClientRect());
    }
  }
  return positions;
}

function moveRetainedElements(positions) {
  const poses = [];
  for (const [item,old] of positions) {
    if (!item.isConnected || !old.width) { continue; }
    const box = item.getBoundingClientRect();
    const x = old.left - box.left + (old.width-box.width)/2;
    const y = old.top - box.top;
    if (box.width && Math.abs(x)+Math.abs(y)+Math.abs(old.width-box.width) > 1) {
      poses.push({item,x,y,ratio:old.width/box.width,span:old.width});
    }
  }
  for (const {item,x,y,ratio,span} of poses) {
    const posesForItem = [
      {translate:x+'px '+y+'px',scale:String(ratio)},
      {translate:'0 0',scale:'1'},
    ];
    // Слова вначале расходятся по горизонтали, чтобы не слиться при переходе из двух строк в одну.
    if (item.classList.contains('word') && heading.children.length === 2) {
      const direction = item === heading.firstElementChild ? -1 : 1;
      const clearance = span * .12;
      posesForItem.splice(1,0,{
        translate:(x*.35 + direction*clearance)+'px '+y*.52+'px',
        scale:String(1+(ratio-1)*.23),offset:.54
      });
    }
    play(item,posesForItem,{duration:820,easing:'cubic-bezier(.27,.64,.18,1)'});
  }
}

function introduceCategory() {
  if (reducedMotion.matches) { return; }
  const object = panel.querySelector('.theme-emblem');
  const from = panel.dataset.layout === 'right' ? -1 : 1;
  const rising = panel.dataset.layout === 'crest';
  const tilt = panel.dataset.theme === 'print' ? 8 : 3.5;
  const words = heading.querySelectorAll('.word');
  const dust = motion.glyphDust(words);
  const stride = Math.max(1,Math.ceil(dust.length/580));
  motion.begin('category',stageToLogical(object),dust.filter((_,index)=>index%stride===0));
  const mask = {
    optic:'circle(0% at 50% 50%)',
    signal:'inset(48% 0)',
    ink:'circle(0% at 35% 65%)',
    print:'inset(0 95% 0 0)',
    wave:'inset(0 48%)',
    silk:'inset(0 0 95% 0)',
  }[panel.dataset.theme];
  if (mask) {
    const opened = mask.startsWith('circle') ? 'circle(100% at 50% 50%)' : 'inset(0%)';
    play(emblem,[{clipPath:mask},{clipPath:opened}],{duration:1260,easing:EASE_OUT});
  }
  play(object,[
    {translate:(rising ? 0 : from * 6)+'cqw '+(rising ? 5 : 1)+'cqw',scale:'.84',rotate:(-from*tilt)+'deg',opacity:0},
    {translate:'0 0',scale:'1',rotate:'0deg',opacity:1}
  ],{duration:1660,easing:EASE_OUT,fill:'backwards'});
  play(categoryIndex,[
    {opacity:0,letterSpacing:'.7em'},{opacity:1,letterSpacing:'.26em'}
  ],{duration:1100,easing:EASE_OUT,delay:180,fill:'backwards'});
  const chars = heading.querySelectorAll('.ch');
  animateChars(chars,{transform:'translateY(.58em) skewX(-5deg)',opacity:0},
    {duration:990,delay:180,stagger:Math.min(46,540/chars.length)});
  for (const [index,word] of words.entries()) {
    play(word,[{clipPath:'inset(-20% -16% 95%)'},{clipPath:'inset(-20% -16% -34%)'}],
      {duration:860,delay:180+index*215,easing:EASE_OUT,fill:'backwards'});
  }
}

/* ───────── Победитель ───────── */
function revealWinner(chars) {
  const incoming = motion.glyphDust([laureateName]);
  laureate.style.visibility = '';
  panel.classList.add('awarded');
  for (const element of [heading,panel.querySelector('.hud')]) {
    play(element,[{opacity:0,translate:'0 -1cqh'},{opacity:1,translate:'0 0'}],
      {duration:840,delay:260,fill:'backwards',easing:EASE_OUT});
  }
  play(laureate.querySelector('.laurel'),[
    {clipPath:'inset(100% -20% 0)',opacity:0},
    {clipPath:'inset(0 -20% 0)',opacity:1}
  ],{duration:1300,delay:310,easing:EASE_OUT,fill:'backwards'});
  motion.begin('winner',stageToLogical(winnerPortrait),incoming);
  play(winnerPortrait,[
    {opacity:0,transform:'scale(.68)',offset:0,easing:EASE_OUT},
    {opacity:1,transform:'scale(1.08)',offset:.49,easing:'ease-out'},
    {opacity:1,transform:'scale(1)'},
  ],{duration:990,delay:125,fill:'backwards'});
  play(laureateLabel,[{opacity:0},{opacity:1}],
    {duration:540,delay:670,easing:EASE_OUT,fill:'backwards'});
  const stagger = Math.min(24,240/Math.max(1,chars.length));
  animateChars(chars,{transform:'translateY(.12em)',opacity:0},
    {duration:630,stagger,delay:860});
}

let pendingStep = null;
let shutterTimer = 0;
const sceneVeil = stage.querySelector('.scene-veil');
const goldSweep = sceneVeil.querySelector('i');
const orbitShade = panel.querySelector('.orbit-shade');
let orbitAnimations = [];
let departingWinner = null;

function stopWinnerOrbit() {
  if (!orbitAnimations.length) { return; }
  orbitAnimations.forEach(animation=>animation.cancel());
  orbitAnimations = [];
  panel.classList.remove('winner-orbit');
  motion.cancel();
}

function startWinnerOrbit(index) {
  const cards = [...names.children];
  // Рассчитываем траекторию один раз. В кадре браузер меняет только transform и opacity.
  cards.forEach(card=>card.getAnimations({subtree:true}).forEach(animation=>animation.cancel()));
  const centers = cards.map(stageToLogical);
  const tracks = cards.map((card,cardIndex) => {
    const origin = centers[cardIndex];
    const angle = winnerOrbitAngle(cardIndex,cards.length);
    const frames = [];
    for (let frame=0; frame<=96; frame++) {
      const progress = frame/96;
      const pose = winnerOrbitPose(progress,angle);
      const join = ease(0,.225,progress);
      const dx = (pose.x-origin.x)*join/12.8;
      const dy = (pose.y-origin.y)*join/7.2;
      const scale = 1+(pose.scale-1)*join;
      const tilt = pose.tilt*join;
      frames.push({
        transform: 'translate3d('+dx+'cqw,'+dy+'cqh,0) rotate('+tilt+'deg) scale('+scale+')',
        opacity: cardIndex === 0 ? 1-ease(.955,.985,progress) : 1-ease(.87,.94,progress),
      });
    }
    return frames;
  });
  panel.classList.add('winner-orbit');
  orbitAnimations = cards.map((card,cardIndex)=>play(card,tracks[cardIndex],
    {duration:winnerOrbitDuration,fill:'both'}));
  orbitAnimations.push(play(orbitShade,[
    {opacity:0},{opacity:.57,offset:.46},{opacity:1,offset:.87},{opacity:1},
  ],{duration:winnerOrbitDuration,fill:'both'}));
  // Перед ударом на месте стопки остаётся только золото рамки.
  for (const content of cards[0].children) {
    orbitAnimations.push(play(content,[{opacity:1},{opacity:0}],
      {duration:winnerOrbitDuration*.09,delay:winnerOrbitDuration*.86,fill:'forwards'}));
  }
  pendingStep = index;
  motion.begin('orbit',{cardCount:cards.length});
  render(performance.now());
  shutterTimer = setTimeout(() => {
    pendingStep = null;
    stopWinnerOrbit();
    enterStep(index,true);
  },winnerOrbitDuration);
}

function showStep(index) {
  departingWinner?.cancel();
  departingWinner = null;
  const opacity = Number(getComputedStyle(sceneVeil).opacity);
  sceneVeil.getAnimations({subtree:true}).forEach(animation=>animation.cancel());
  clearTimeout(shutterTimer);
  stopWinnerOrbit();
  pendingStep = null;
  if (index === stepIndex && stage.dataset.scene !== 'waiting') {
    if (opacity > 0) { play(sceneVeil,[{opacity},{opacity:0}],{duration:280,easing:EASE_OUT}); }
    return;
  }

  const next = steps[index];
  const outgoing = steps[stepIndex];
  constellation.classList.toggle('carry',index === steps.length && stepIndex === steps.length - 1);
  const announce = next?.phase === 'winner' && index > stepIndex;
  if (announce && outgoing?.phase === 'names' && names.children.length && !reducedMotion.matches) {
    startWinnerOrbit(index);
    return;
  }
  const exitWinner = outgoing?.phase === 'winner' && next?.phase === 'home';
  const backwards = index < stepIndex && outgoing?.phase !== 'home';
  const fade = backwards || announce || !next || !outgoing || next.category !== outgoing.category
    || next.phase === 'break' || outgoing.phase === 'break';
  if (reducedMotion.matches || !fade) {
    enterStep(index,announce);
    return;
  }

  pendingStep = index;
  const crossing = next?.phase === 'break' || outgoing?.phase === 'break';
  let closeDuration = backwards ? 390 : 600;
  if (crossing) { closeDuration = 920; }
  if (exitWinner) { closeDuration = 800; }
  const closing = play(sceneVeil,[{opacity},{opacity:1}],
    {duration:closeDuration,easing:'cubic-bezier(.42,0,.58,1)',fill:'forwards'});
  // Компилируем шейдеры, когда браузер уже начал затемнение. Из темноты
  // проявляется сразу настоящий кадр с текущим положением камеры.
  if (next?.phase === 'break') {
    requestAnimationFrame(()=>{
      if (pendingStep === index) { intermission.prepare(); }
    });
  }
  if (exitWinner) {
    departingWinner = play(laureate,[
      {scale:'1',opacity:1},{scale:'.96',opacity:0}
    ],{duration:closeDuration,easing:'cubic-bezier(.48,0,.7,.5)',fill:'forwards'});
    play(goldSweep,[
      {transform:'translateX(-73%)',opacity:0,easing:'ease-in'},
      {transform:'translateX(-28%)',opacity:.73,offset:.32},
      {transform:'translateX(0)',opacity:1,offset:.54},
      {transform:'translateX(27%)',opacity:.75,offset:.73,easing:'ease-out'},
      {transform:'translateX(75%)',opacity:0},
    ],{duration:1530,easing:'cubic-bezier(.36,0,.4,1)'});
  }
  function finishFade() {
    pendingStep = null;
    enterStep(index,announce);
    closing.cancel();
    play(sceneVeil,[{opacity:1},{opacity:0}],
      {duration:crossing ? 1100 : 810,easing:'cubic-bezier(.37,0,.38,1)'});
  }
  // Меняем сцену после фактического завершения затемнения, даже если первый кадр запоздал.
  closing.finished.then(() => {
    if (pendingStep !== index || closing.playState !== 'finished') { return; }
    if (announce) { shutterTimer = setTimeout(finishFade,160); }
    else { finishFade(); }
  }).catch(reason => {
    if (reason.name !== 'AbortError') { throw reason; }
  });
}

function enterStep(index, announce = false) {
  closeEncore();
  motion.cancel();
  const previous = steps[stepIndex];
  const step = steps[index];
  const sameCategory = Boolean(step?.category && step.category === previous?.category);
  const positions = sameCategory && step.phase !== 'winner' ? captureLayout() : new Map();
  // Декоративные CSS-анимации остаются под управлением стилей.
  panel.getAnimations({subtree: true}).forEach(animation => {
    // Сохраняем проявление снимка при быстром переходе к следующему имени.
    if (animation instanceof CSSAnimation || animation instanceof CSSTransition) { return; }
    const target = animation.effect?.target;
    if (sameCategory && step.phase === 'names' && target?.closest('.nominee') &&
        !animation.effect.getKeyframes().some(frame=>'scale' in frame)) { return; }
    animation.cancel();
  });
  stepIndex = index;
  returnTrip = null;
  credits.hidden = index !== steps.length;
  title.setAttribute('aria-hidden','true');
  waiting.inert = true;
  if (stage.dataset.scene === 'break' && step?.phase !== 'break') { intermission.leave(); }
  if (index >= 0) { saveCeremonyProgress('finale'); }
  if (step?.phase === 'home' || step?.phase === 'break') {
    panel.hidden = true;
    if (step.phase === 'home') { setTitle(true,logoRevealTime+2.25); }
    else {
      stage.dataset.scene = 'break';
      title.setAttribute('aria-hidden','true');
      showControls.update(step);
      intermission.enter();
      render(performance.now());
    }
    return;
  }
  if (!step) {
    panel.hidden = true;
    if (index < 0) { setTitle(true,logoRevealTime+2.25); }
    else { showFinale(); }
    return;
  }
  const {category, phase, count} = step;
  panel.classList.remove('awarded');
  const newCategory = previous?.category !== category;
  if (previous?.phase === 'category' && phase === 'names' && !reducedMotion.matches) {
    play(categoryIndex,[{opacity:1},{opacity:0}],{duration:280,easing:'ease-out'});
  }
  stage.dataset.scene = 'award';
  panel.hidden = false;
  panel.dataset.phase = phase;
  panel.style.setProperty('--gold',category.gold);
  showControls.update(step);
  categoryIndex.textContent = 'Номинация ' + pad(step.catIndex+1);
  phaseLabel.textContent = phase === 'names' ? 'Номинанты   ' + pad(count) + ' / ' + pad(step.finalists.length) : '';

  if (heading.dataset.title !== category.title) {
    heading.dataset.title = category.title;
    heading.setAttribute('aria-label', category.title);
    const longest = Math.max(...category.title.split(' ').map(word=>Array.from(word).length));
    heading.style.setProperty('--longest',longest);
    splitText(heading, category.title);
  }
  if (newCategory) {
    dressCategory(step);
    const engraving = engravingSvg.querySelector('g');
    engraving.replaceChildren();
    for (let i = 0; i < 18; i++) {
      const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      path.setAttribute('d', category.line);
      path.setAttribute('transform', 'translate(0 ' + (i * 3.8) + ')');
      engraving.append(path);
    }
  }
  names.dataset.count = count;

  // Уже показанные карточки остаются в DOM, включая загруженные фото.
  const roster = step.finalists.slice(0,count);
  const added = [];
  while (names.children.length > count) { names.lastElementChild.remove(); }
  roster.forEach((name,index) => {
    const existing = names.children[index];
    if (existing?.dataset.name === name && !newCategory) { return; }
    const card = makeCard(name,step);
    added.push(card);
    if (existing) { existing.replaceWith(card); } else { names.append(card); }
  });
  moveRetainedElements(positions);
  if (phase === 'category') {
    introduceCategory();
  } else if (phase === 'names') {
    for (const card of added) { revealNominee(card,count === 1); }
    play(phaseLabel,[{opacity:0},{opacity:1}],{duration:480,easing:EASE_OUT});
  } else if (phase === 'winner') {
    winnerPortrait.replaceChildren(readyPortraits.get(step.winner) ?? nomineeImage(step.winner,step));
    const winnerLabel = testCards.enabled ? testCards.text : step.winner;
    const winnerChars = splitText(laureateName,winnerLabel);
    laureateName.setAttribute('aria-label',winnerLabel);
    laureateName.style.setProperty('--wlen',Array.from(winnerLabel).length);
    if (announce && !reducedMotion.matches) { revealWinner(winnerChars); }
    else { laureate.style.visibility = ''; }
  }
  render(performance.now());
}

const encore = credits.querySelector('.encore');
let chosenIcon = null;
function closeEncore() {
  if (!chosenIcon) { return false; }
  chosenIcon.setAttribute('aria-pressed','false');
  chosenIcon = null;
  encore.hidden = true;
  credits.classList.remove('inspecting');
  return true;
}

// Просмотр итогов не перематывает сценарий и использует тот же репетиционный режим.
function showEncore(icon,step) {
  const repeat = chosenIcon === icon;
  closeEncore();
  if (repeat) { return; }
  chosenIcon = icon;
  icon.setAttribute('aria-pressed','true');
  credits.classList.add('inspecting');
  encore.querySelector('h2').textContent = step.chapter;
  encore.querySelector('.encore-portrait').replaceChildren(nomineeImage(step.winner,step));
  const caption = encore.querySelector('figcaption');
  caption.textContent = testCards.enabled ? testCards.text : step.winner;
  caption.style.setProperty('--length',Math.max(1,Array.from(caption.textContent).length));
  encore.hidden = false;
  play(encore,[
    {opacity:.05,scale:'.93',clipPath:'inset(47% 0)'},
    {opacity:1,scale:'1',clipPath:'inset(-5% 0)'}
  ],{duration:740,easing:EASE_OUT});
}

for (const icon of constellation.children) {
  const step = steps.find(item=>item.phase === 'winner' && item.catIndex === Number(icon.dataset.index));
  if (step) {
    icon.setAttribute('aria-pressed','false');
    // Название можно прочесть перед выбором, имя остаётся за кликом.
    const preview = () => { closingLine.textContent = step.chapter; };
    const reset = () => { closingLine.textContent = opening.closing; };
    icon.addEventListener('pointerenter',event => {
      if (event.pointerType === 'mouse') { preview(); }
    });
    icon.addEventListener('pointerleave',reset);
    icon.addEventListener('focus',preview);
    icon.addEventListener('blur',reset);
    icon.addEventListener('click',()=>showEncore(icon,step));
  }
}

function showFinale() {
  motion.cancel();
  panel.hidden = true;
  closingLine.textContent = opening.closing;
  for (const icon of constellation.children) {
    icon.hidden = false;
    icon.disabled = !icon.hasAttribute('aria-pressed');
  }
  stage.dataset.scene = 'finale';
  play(credits,[{opacity:0,transform:'translateY(2cqh)'},{opacity:1,transform:'none'}],
    {duration:1450,easing:EASE_OUT});
  showControls.update();
  render(performance.now());
}

restoreCeremonyProgress();
