'use strict';

const intermission = (() => {
  const view = stage.querySelector('.intermission');
  const orbit = view.querySelector('.video-orbit');
  const galaxy = createObservatory(orbit,reducedMotion,showNotice);
  const input = view.querySelector('.galaxy-folder');
  const notice = view.querySelector('.galaxy-notice');
  const player = view.querySelector('.intermission-player');
  const video = player.querySelector('video');
  const closeButton = player.querySelector('.close-video');
  const error = player.querySelector('.player-error');
  const seek = player.querySelector('.player-seek');
  const toggle = player.querySelector('.player-toggle');
  const sound = player.querySelector('.player-sound');
  const volume = player.querySelector('.player-volume');
  const fullScreen = player.querySelector('.player-fullscreen');
  const playerTitle = player.querySelector('#player-title');
  const timeLabel = player.querySelector('.player-time');
  const storageKey = 'itd-awards:galaxy:v2';
  const saved = readLocalState(storageKey) ?? {};
  const audioKey = 'itd-awards:player-audio';
  const audio = readLocalState(audioKey) ?? {};
  if (Number.isFinite(audio.volume)) { video.volume = Math.max(0,Math.min(1,audio.volume)); }
  video.muted = audio.muted === true;
  let audibleVolume = video.volume || 1;
  let idleTimer = 0;
  let keyboardControls = false;
  let revealOnly = false;
  let inertSiblings = [];
  let watching = saved.watching ?? '';
  let watchTime = Number(saved.time) || 0;
  let lastSaved = watchTime;
  let catalog = intermissionRoutes.map(world => {
    const src = 'videos/' + world.video;
    return {name:world.video,title:world.title,src,id:'bundle:'+src};
  });
  let immersive = false;
  let hudTimer = 0;
  let introTimer = 0;
  let playing = null;
  let closing = null;
  let openingVideo = null;
  let directory = null;
  let importVersion = 0;
  let noticeTimer = 0;
  let poll = 0;
  let returnFocus = null;

  const picker = orbit.querySelector('.flight-routes');
  const targets = orbit.querySelector('.orbit-targets');
  const hud = orbit.querySelector('.space-hud');
  const settings = orbit.querySelector('#space-settings');
  const settingsButton = orbit.querySelector('.quality-button');
  const fullscreenButton = orbit.querySelector('.space-fullscreen');
  fullscreenButton.hidden = !document.fullscreenEnabled;
  document.addEventListener('fullscreenchange',()=>{
    fullscreenButton.textContent = document.fullscreenElement ? 'Выйти из полноэкранного режима' : 'На весь экран';
  });
  fullscreenButton.addEventListener('click',()=>{
    stage.querySelector('.transport .fullscreen').click();
    showSettings(false);
  });
  orbit.querySelector('.space-program').addEventListener('click',()=>{
    showSettings(false);
    stage.querySelector('.transport .contents').click();
  });

  function showSettings(open) {
    settings.hidden = !open;
    settingsButton.setAttribute('aria-expanded',String(open));
    wakeHud();
  }
  settingsButton.addEventListener('click',()=>showSettings(settings.hidden));
  settings.addEventListener('keydown',event=>event.stopPropagation());
  view.addEventListener('keydown',event=>{
    if (event.key === 'Escape' && !settings.hidden) {
      event.preventDefault();
      showSettings(false);
      settingsButton.focus();
    }
  },true);
  orbit.addEventListener('pointerdown',event=>{
    if (!settings.hidden && !event.target.closest('#space-settings,.quality-button')) { showSettings(false); }
  });
  orbit.querySelector('.pick-videos').addEventListener('click',()=>{
    showSettings(false);
    input.click();
  });
  orbit.querySelector('.continue-show').addEventListener('click',()=>{
    if (pendingStep === null) { start(); }
  });

  function setImmersive(on) {
    immersive = on;
    orbit.classList.toggle('immersive',on);
    hud.inert = on;
    showSettings(false);
  }
  orbit.querySelector('.immerse-button').addEventListener('click',()=>setImmersive(true));
  document.addEventListener('keydown',event=>{
    if (!active() || playing || openingVideo || event.repeat || event.defaultPrevented ||
        event.altKey || event.ctrlKey || event.metaKey || stage.querySelector('dialog[open]')) { return; }
    if (event.code === 'KeyH' || (immersive && event.key === 'Escape')) {
      event.preventDefault();
      setImmersive(!immersive);
    }
    wakeHud();
  });
  orbit.querySelector('canvas').addEventListener('dblclick',()=>{
    if (immersive) { setImmersive(false); }
    else if (pendingStep === null) { start(); }
  });

  function wakeHud() {
    clearTimeout(hudTimer);
    if (!active() || playing || openingVideo) { return; }
    if (orbit.classList.contains('hud-idle')) {
      orbit.classList.remove('hud-idle');
    }
    if (immersive || !settings.hidden || reducedMotion.matches) { return; }
    hudTimer = setTimeout(()=>{
      if (orbit.querySelector(':focus-visible') || playing || openingVideo) { return; }
      orbit.classList.add('hud-idle');
    },6500);
  }
  for (const event of ['pointermove','pointerdown','keydown','focusin']) {
    orbit.addEventListener(event,wakeHud);
  }
  reducedMotion.addEventListener('change',wakeHud);
  function active() { return stage.dataset.scene === 'break'; }
  function persist() { writeLocalState(storageKey,{watching,time:watchTime}); }
  function isVideo(file) {
    return file.type.startsWith('video/') || /\.(mp4|webm|mov|m4v|mkv|avi|ogv|mpeg|mpg|mts|m2ts|3gp|wmv)$/i.test(file.name);
  }

  function showNotice(message) {
    clearTimeout(noticeTimer);
    notice.textContent = message;
    notice.hidden = false;
    noticeTimer = setTimeout(()=>{ notice.hidden = true; },3800);
  }

  function clipName(entry) {
    return entry.title || entry.name.replace(/\.[^.]+$/,'');
  }

  function populatePicker() {
    // Сохраняем привязку штатных роликов и даём импортированным файлам
    // свободные точки. Дополнительные записи остаются в списке полётов.
    const available = [...catalog];
    const slots = intermissionRoutes.map((route,index)=>{
      const match = available.findIndex(entry=>entry.name.toLowerCase() === route.video.toLowerCase());
      return {index,route,entry:match < 0 ? null : available.splice(match,1)[0]};
    });
    for (const slot of slots) { slot.entry ??= available.shift(); }
    available.forEach((entry,offset)=>{
      const index = offset % intermissionRoutes.length;
      slots.push({index,route:intermissionRoutes[index],entry});
    });
    const markers = [];
    targets.replaceChildren();
    picker.replaceChildren();
    for (const [position,slot] of slots.entries()) {
      if (!slot.entry) { continue; }
      const {route,entry,index} = slot;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'flight-link';
      button.setAttribute('aria-label','Перелёт к видео «' + clipName(entry) + '», ' + route.name);
      const destination = document.createElement('small');
      destination.textContent = route.name;
      const author = document.createElement('span');
      author.textContent = clipName(entry);
      button.append(destination,author);
      button.addEventListener('click',()=>openVideo(entry,button,index));
      picker.append(button);
      if (position >= intermissionRoutes.length) { continue; }

      const node = document.createElement('button');
      node.type = 'button';
      node.className = 'flight-marker';
      node.hidden = true;
      node.tabIndex = -1;
      node.title = route.name + ' · ' + clipName(entry);
      node.setAttribute('aria-label',node.title);
      node.addEventListener('click',()=>openVideo(entry,button,index));
      for (const [source,other] of [[node,button],[button,node]]) {
        source.addEventListener('pointerenter',()=>other.classList.add('highlight'));
        source.addEventListener('pointerleave',()=>other.classList.remove('highlight'));
      }
      targets.append(node);
      markers.push({node,index});
    }
    galaxy.setMarkers(markers);
  }

  function replaceFiles(files, reportEmpty = true) {
    const matches = files.filter(isVideo);
    if (!matches.length && reportEmpty) {
      showNotice('В папке не нашлось видео');
      return;
    }
    const available = new Map(catalog.map(entry=>[entry.id,entry]));
    const next = matches.map(file => {
      const id = file.name+'/'+file.size+'/'+file.lastModified;
      return available.get(id) ?? {id,name:file.name,src:URL.createObjectURL(file),local:true};
    });
    if (next.length === catalog.length && next.every(entry=>available.has(entry.id))) { return; }
    for (let index=next.length-1; index>0; index--) {
      const other = Math.floor(Math.random()*(index+1));
      [next[index],next[other]] = [next[other],next[index]];
    }
    for (const entry of catalog) {
      if (entry.local && entry !== playing && entry !== openingVideo && !next.includes(entry)) {
        URL.revokeObjectURL(entry.src);
      }
    }
    catalog = next;
    populatePicker();
  }

  function directoryStore(value) {
    return new Promise((resolve,reject) => {
      const request = indexedDB.open('itd-awards-galaxy',1);
      request.onupgradeneeded = () => request.result.createObjectStore('folders');
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const database = request.result;
        const transaction = database.transaction('folders',value === undefined ? 'readonly' : 'readwrite');
        const folders = transaction.objectStore('folders');
        let operation;
        if (value === undefined) { operation = folders.get('videos'); }
        else if (value === null) { operation = folders.delete('videos'); }
        else { operation = folders.put(value,'videos'); }
        transaction.oncomplete = () => { database.close(); resolve(operation.result); };
        transaction.onabort = () => { database.close(); reject(transaction.error); };
      };
    });
  }

  async function scanDirectory(handle, reportEmpty = false) {
    const version = importVersion;
    try {
      if (await handle.queryPermission({mode:'read'}) !== 'granted') { return false; }
      const files = [];
      for await (const item of handle.values()) {
        if (item.kind === 'file') { files.push(await item.getFile().catch(()=>null)); }
      }
      if (version === importVersion && active()) { replaceFiles(files.filter(Boolean),reportEmpty); }
      return true;
    } catch { return false; }
  }

  async function scanEntry(folder) {
    const reader = folder.createReader();
    const files = [];
    for (;;) {
      const batch = await new Promise((resolve,reject)=>reader.readEntries(resolve,reject));
      if (!batch.length) { return files.filter(Boolean); }
      const entries = batch.filter(item=>item.isFile);
      files.push(...await Promise.all(entries.map(item=>new Promise(resolve=>item.file(resolve,()=>resolve(null))))));
    }
  }

  input.addEventListener('change',() => {
    importVersion++;
    directory = null;
    directoryStore(null).catch(() => {});
    replaceFiles([...input.files].filter(file=>file.webkitRelativePath.split('/').length <= 2));
    input.value = '';
  });
  view.addEventListener('dragover',event => {
    if (!event.dataTransfer.types.includes('Files') || playing || openingVideo) { return; }
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
    orbit.classList.add('receiving-videos');
  });
  view.addEventListener('dragleave',event => {
    if (!view.contains(event.relatedTarget)) { orbit.classList.remove('receiving-videos'); }
  });
  view.addEventListener('drop',async event => {
    event.preventDefault();
    orbit.classList.remove('receiving-videos');
    if (playing || openingVideo) { return; }
    const files = [...event.dataTransfer.files];
    const items = [...event.dataTransfer.items].filter(item=>item.kind === 'file');
    const entries = items.map(item=>item.webkitGetAsEntry?.()).filter(Boolean);
    const handles = items.map(item=>item.getAsFileSystemHandle?.().catch(()=>null));
    const version = ++importVersion;
    directory = null;
    directoryStore(null).catch(() => {});
    // Список файлов должен открываться даже там, где браузер не отдаёт постоянный дескриптор.
    Promise.all(handles).then(async results => {
      const folder = results.find(handle=>handle?.kind === 'directory');
      if (!folder || version !== importVersion || !active()) { return; }
      if (await scanDirectory(folder) && version === importVersion && active()) {
        directory = folder;
        directoryStore(folder).catch(() => {});
      }
    }).catch(() => {});
    try {
      const folders = entries.filter(entry=>entry.isDirectory);
      const nested = (await Promise.all(folders.map(scanEntry))).flat();
      if (version === importVersion && active()) { replaceFiles([...files,...nested]); }
    } catch {
      if (version === importVersion && active()) { showNotice('Не удалось прочитать папку. Нажми V, чтобы выбрать её.'); }
    }
  });

  function openVideo(entry,trigger,index) {
    if (orbit.classList.contains('flying') || playing || openingVideo || pendingStep !== null) { return; }
    clearTimeout(introTimer);
    clearTimeout(hudTimer);
    orbit.classList.remove('arriving');
    openingVideo = entry;
    returnFocus = trigger;
    orbit.inert = true;
    video.preload = 'auto';
    video.src = entry.src;
    galaxy.flyTo(index,showVideo);
  }

  function showVideo() {
    if (!openingVideo) { return; }
    const entry = openingVideo;
    openingVideo = null;
    playing = entry;
    if (watching !== entry.id) { watching = entry.id; watchTime = 0; lastSaved = 0; }
    playerTitle.textContent = clipName(entry);
    stage.classList.add('is-screening');
    inertSiblings = [...view.children].filter(element => element !== player && !element.inert);
    inertSiblings.forEach(element => { element.inert = true; });
    player.classList.remove('controls-idle');
    player.classList.add('controls-arriving');
    keyboardControls = false;
    revealOnly = false;
    player.hidden = false;
    error.hidden = true;
    orbit.inert = true;
    galaxy.pause();
    if (video.readyState) { restorePosition(); }
    updateControls();
    if (video.error) { reportVideoError(); }
    else { playVideo(); }
    persist();
    player.focus({preventScroll:true});
  }

  function playVideo() {
    const entry = playing;
    video.play().catch(reason => {
      if (reason.name === 'AbortError' || playing !== entry) { return; }
      error.textContent = reason.name === 'NotSupportedError'
        ? 'Браузер не поддерживает кодек этого ролика.'
        : 'Нажми «Воспроизвести», чтобы запустить ролик.';
      error.hidden = false;
      wakeControls();
    });
  }

  function formatTime(seconds) {
    const elapsed = Math.floor(seconds || 0);
    return Math.floor(elapsed/60)+':'+String(elapsed%60).padStart(2,'0');
  }
  function updateControls() {
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    seek.disabled = duration === 0;
    seek.max = duration || 1;
    seek.value = video.currentTime;
    seek.style.setProperty('--filled',(duration ? video.currentTime/duration*100 : 0)+'%');
    seek.setAttribute('aria-valuetext',formatTime(video.currentTime)+' из '+formatTime(duration));
    timeLabel.textContent = formatTime(video.currentTime)+' / '+formatTime(duration);
    toggle.setAttribute('aria-label',video.paused ? 'Воспроизвести' : 'Пауза');
    toggle.title = toggle.getAttribute('aria-label');
    toggle.classList.toggle('is-playing',!video.paused);
    const silent = video.muted || video.volume === 0;
    sound.classList.toggle('is-muted',silent);
    sound.setAttribute('aria-label',silent ? 'Включить звук' : 'Выключить звук');
    sound.title = sound.getAttribute('aria-label');
    const level = Math.round((video.muted ? 0 : video.volume)*100);
    volume.value = level;
    volume.setAttribute('aria-valuetext',level+' %');
    volume.style.setProperty('--filled',level+'%');
    const expanded = document.fullscreenElement === player || video.webkitDisplayingFullscreen;
    fullScreen.classList.toggle('is-fullscreen',Boolean(expanded));
    fullScreen.setAttribute('aria-label',expanded ? 'Выйти из полноэкранного режима' : 'На весь экран');
    fullScreen.title = fullScreen.getAttribute('aria-label');
  }
  fullScreen.hidden = !(document.fullscreenEnabled && player.requestFullscreen) && !video.webkitEnterFullscreen;
  fullScreen.addEventListener('click',async () => {
    try {
      if (document.fullscreenElement === player) { await document.exitFullscreen(); }
      else if (document.fullscreenEnabled && player.requestFullscreen) { await player.requestFullscreen(); }
      else if (video.webkitDisplayingFullscreen) { video.webkitExitFullscreen(); }
      else { video.webkitEnterFullscreen(); }
    } catch {
      if (!playing) { return; }
      error.textContent = 'Браузер не разрешил полноэкранный режим.';
      error.hidden = false;
      wakeControls();
    }
  });
  document.addEventListener('fullscreenchange',updateControls);
  video.addEventListener('webkitbeginfullscreen',updateControls);
  video.addEventListener('webkitendfullscreen',updateControls);

  function wakeControls() {
    clearTimeout(idleTimer);
    player.classList.remove('controls-idle');
    if (!playing || video.paused || video.ended || keyboardControls || !error.hidden) { return; }
    idleTimer = setTimeout(()=>{ player.classList.add('controls-idle'); },2700);
  }
  player.addEventListener('pointermove',()=>{
    keyboardControls = false;
    wakeControls();
  });
  player.addEventListener('pointerdown',event=>{
    revealOnly = event.pointerType !== 'mouse' && player.classList.contains('controls-idle');
    keyboardControls = false;
    wakeControls();
    clearTimeout(idleTimer);
  });
  player.addEventListener('pointerup',wakeControls);
  player.addEventListener('pointercancel',wakeControls);
  player.addEventListener('animationend',event=>{
    if (event.animationName === 'cinema-controls-in' && event.target.classList.contains('player-controls')) {
      player.classList.remove('controls-arriving');
    }
  });
  function togglePlayback() {
    if (video.paused) { playVideo(); }
    else { video.pause(); }
  }
  toggle.addEventListener('click',togglePlayback);
  video.addEventListener('click',()=>{
    if (!revealOnly) { togglePlayback(); }
    revealOnly = false;
    wakeControls();
  });
  sound.addEventListener('click',()=>{
    if (video.muted || video.volume === 0) {
      if (!video.volume) { video.volume = audibleVolume; }
      video.muted = false;
    } else {
      video.muted = true;
    }
  });
  volume.addEventListener('input',()=>{
    video.volume = Number(volume.value)/100;
    video.muted = video.volume === 0;
    updateControls();
  });
  video.addEventListener('volumechange',()=>{
    if (video.volume > 0) { audibleVolume = video.volume; }
    writeLocalState(audioKey,{volume:video.volume,muted:video.muted});
  });
  seek.addEventListener('input',()=>{
    video.currentTime = Number(seek.value);
    updateControls();
  });
  ['loadedmetadata','timeupdate','play','pause','ended','volumechange'].forEach(event=>{
    video.addEventListener(event,updateControls);
  });

  function reportVideoError() {
    if (!playing) { return; }
    error.textContent = 'Не удалось открыть ролик. Проверь файл и его формат.';
    error.hidden = false;
    wakeControls();
  }
  video.addEventListener('error',reportVideoError);
  video.addEventListener('playing',() => { error.hidden = true; wakeControls(); });
  video.addEventListener('pause',wakeControls);
  function restorePosition() {
    if (playing && watchTime > 0 && watchTime < video.duration-1) { video.currentTime = watchTime; }
  }
  video.addEventListener('loadedmetadata',restorePosition);
  video.addEventListener('timeupdate',() => {
    if (!playing || !video.readyState) { return; }
    watchTime = video.currentTime;
    if (Math.abs(watchTime-lastSaved) >= 1) { lastSaved = watchTime; persist(); }
  });
  window.addEventListener('pagehide',() => {
    if (playing && video.readyState) { watchTime = video.currentTime; }
    if (active()) { persist(); }
  });

  function closePlayer(resume = true) {
    if (openingVideo) {
      video.removeAttribute('src');
      video.load();
      if (openingVideo.local && !catalog.includes(openingVideo)) { URL.revokeObjectURL(openingVideo.src); }
      openingVideo = null;
      orbit.inert = false;
      galaxy.cancelFlight();
      if (resume) {
        returnFocus?.focus();
        wakeHud();
      }
      returnFocus = null;
      return true;
    }
    if (!playing) { return false; }
    if (resume && !reducedMotion.matches) {
      if (closing) { return true; }
      video.pause();
      player.inert = true;
      closing = player.animate([{opacity:getComputedStyle(player).opacity},{opacity:0}],{duration:320,fill:'forwards'});
      closing.onfinish = ()=>finishPlayer(true);
      return true;
    }
    return finishPlayer(resume);
  }

  function finishPlayer(resume) {
    if (closing) {
      closing.onfinish = null;
      closing.cancel();
      closing = null;
      player.inert = false;
    }
    const entry = playing;
    if (video.readyState) { watchTime = video.currentTime; }
    video.pause();
    playing = null;
    clearTimeout(idleTimer);
    if (document.fullscreenElement === player) { document.exitFullscreen().catch(()=>{}); }
    if (video.webkitDisplayingFullscreen) { video.webkitExitFullscreen(); }
    stage.classList.remove('is-screening');
    player.classList.remove('controls-arriving','controls-idle');
    player.hidden = true;
    inertSiblings.forEach(element => { element.inert = false; });
    inertSiblings = [];
    orbit.inert = false;
    video.removeAttribute('src');
    video.load();
    if (entry.local && !catalog.includes(entry)) { URL.revokeObjectURL(entry.src); }
    persist();
    if (resume) {
      galaxy.returnHome();
      wakeHud();
      returnFocus?.focus();
    }
    returnFocus = null;
    return true;
  }
  closeButton.addEventListener('click',() => closePlayer());
  player.addEventListener('click',event=>{ if (event.target === player) { closePlayer(); } });
  document.addEventListener('keydown',event => {
    if (active() && !playing && !openingVideo && event.code === 'KeyV' && !event.repeat && !event.ctrlKey && !event.altKey) {
      event.preventDefault();
      input.click();
    }
  });
  view.addEventListener('keydown',event => {
    if (!playing) { return; }
    keyboardControls = true;
    wakeControls();
    if (event.key === 'Escape') { event.preventDefault(); closePlayer(); }
    if (['ArrowLeft','ArrowRight'].includes(event.key)) {
      event.stopPropagation();
      if (event.target !== seek && event.target !== volume) {
        event.preventDefault();
        if (Number.isFinite(video.duration)) {
          video.currentTime = Math.max(0,Math.min(video.duration,video.currentTime+(event.key === 'ArrowLeft' ? -5 : 5)));
        }
      }
    }
    if (event.key === 'Tab') {
      const options = [...player.querySelectorAll('button:not([hidden]),input:not(:disabled)')];
      if (event.shiftKey && (event.target === options[0] || event.target === player)) { event.preventDefault(); options.at(-1).focus(); }
      if (!event.shiftKey && event.target === options.at(-1)) { event.preventDefault(); options[0].focus(); }
    }
    if (event.code === 'Space' && event.target === player) {
      event.preventDefault();
      if (!event.repeat) { togglePlayback(); }
    }
  });
  document.addEventListener('keydown',event => {
    if (event.key === 'Escape' && openingVideo) { event.preventDefault(); closePlayer(); }
  });

  directoryStore().then(handle => {
    if (!directory && importVersion === 0 && handle) {
      directory = handle;
      if (active()) { scanDirectory(directory); }
    }
  }).catch(() => {});
  window.addEventListener('focus',()=>{ if (active() && directory) { scanDirectory(directory); } });

  return {
    prepare:galaxy.prepare,
    enter() {
      clearInterval(poll);
      populatePicker();
      const available = galaxy.enter();
      orbit.classList.add('arrived','arriving');
      introTimer = setTimeout(()=>orbit.classList.remove('arriving'),2500);
      if (!available) { showNotice('Для полёта нужен WebGL 2. Видео доступны внизу.'); }
      wakeHud();
      if (directory) { scanDirectory(directory); }
      poll = setInterval(()=>{ if (directory && !document.hidden) { scanDirectory(directory); } },4000);
    },
    leave() {
      if (!active()) { return; }
      clearInterval(poll);
      clearTimeout(introTimer);
      clearTimeout(hudTimer);
      clearTimeout(noticeTimer);
      notice.hidden = true;
      settings.hidden = true;
      settingsButton.setAttribute('aria-expanded','false');
      immersive = false;
      hud.inert = false;
      orbit.classList.remove('is-dragging','receiving-videos','arrived','arriving','hud-idle','immersive');
      galaxy.leave();
      closePlayer(false);
    },
    closePlayer,
  };
})();
