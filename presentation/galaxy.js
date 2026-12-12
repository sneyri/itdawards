'use strict';

function createObservatory(orbit, preference, notify) {
  const canvas = orbit.querySelector('.universe');
  const quality = orbit.querySelector('.space-quality');
  const world = createUniverse();
  const saved = readLocalState('itd-awards:graphics');
  if (['auto','eco','max'].includes(saved)) { quality.value = saved; }

  const camera = {
    origin:[0,0,0],yaw:.075,tilt:0,
    basis:new Float32Array(9),focal:1.75,quality:1,width:1,height:1,time:0,exposure:1,
  };
  let pointer = null;
  let journey = null;
  let targetYaw = camera.yaw;
  let targetTilt = camera.tilt;

  let renderer = null;
  let running = false;
  let flight = null;
  let markers = [];
  let frame = 0;
  let lastTime = 0;
  let baseFocal = 1.75;
  let entryTime = 0;
  let slowFrames = 0;
  let fastFrames = 0;
  let scale = 1;
  let lowMemory = false;
  let gazeTime = 0;

  function updateBasis() {
    const cy = Math.cos(camera.yaw), sy = Math.sin(camera.yaw);
    const cp = Math.cos(camera.tilt), sp = Math.sin(camera.tilt);
    camera.basis.set([cy,0,sy, -sy*sp,cp,cy*sp, sy*cp,sp,-cy*cp]);
  }
  function resize() {
    const maxPixels = {auto:2350000,eco:840000,max:8294400}[quality.value];
    const area = Math.max(1,orbit.clientWidth*orbit.clientHeight);
    const limit = lowMemory ? 480000 : maxPixels;
    const density = Math.min(devicePixelRatio,Math.sqrt(limit/area),8192/Math.max(1,orbit.clientWidth,orbit.clientHeight))*scale;
    camera.width = Math.max(1,Math.round(orbit.clientWidth*density));
    camera.height = Math.max(1,Math.round(orbit.clientHeight*density));
    baseFocal = Math.min(1.75,1.12+camera.width/camera.height*.5);
    camera.focal = baseFocal;
    camera.quality = quality.value === 'max' ? 2 : 1;
    if (quality.value === 'eco' || scale < .72 || lowMemory) { camera.quality = 0; }
  }

  function adapt(elapsed) {
    if (quality.value !== 'auto' || lowMemory) { return; }
    slowFrames = elapsed > 31 ? slowFrames+1 : Math.max(0,slowFrames-1);
    fastFrames = elapsed < 20 ? fastFrames+1 : 0;
    if (slowFrames >= 12 && scale > .5) {
      scale = Math.max(.5,scale-.14);
    } else if (fastFrames >= 180 && scale < 1) {
      scale = Math.min(1,scale+.07);
    } else { return; }
    slowFrames = fastFrames = 0;
    resize();
  }

  function flyTo(index,done) {
    const {center,radius,axis} = targets[index];
    const distance = Math.hypot(...center);
    const direction = center.map(value=>value/distance);
    const yaw = Math.atan2(direction[0],-direction[2]);
    const pitch = Math.asin(direction[1]);
    const shortest = delta=>Math.atan2(Math.sin(delta),Math.cos(delta));
    // В галактике пересекаем рукав, в чёрную дыру летим прямо по лучу.
    const capture = index === world.galaxies.length;
    let offset = [0,0,0];
    if (!capture && axis) {
      const projection = direction.reduce((sum,v,i)=>sum+v*axis[i],0)/Math.hypot(...axis)**2;
      const tangent = axis.map((v,i)=>v*projection-direction[i]);
      const reach = .55*radius/Math.hypot(...tangent);
      offset = tangent.map(v=>v*reach);
    }
    journey = {
      index,capture,center,offset,yaw:camera.yaw,turn:shortest(yaw-camera.yaw),
      tilt:camera.tilt,rise:shortest(pitch-camera.tilt),
    };
    beginFlight(false,done);
  }

  function beginFlight(reverse,done) {
    clearInput();
    const galaxyDuration = reverse ? 2900 : 4300;
    const duration = journey.capture ? 2150 : galaxyDuration;
    flight = {start:performance.now(),duration,reverse,done};
    orbit.classList.add('flying');
    if (preference.matches || !renderer) {
      advanceFlight(1);
      if (renderer) { render(); }
      completeFlight();
    } else { wake(); }
  }

  function advanceFlight(fraction) {
    const t = flight.reverse ? 1-fraction : fraction;
    const turn = ease(0,journey.capture ? .43 : .51,t);
    const move = Math.pow(Math.max(0,(t-.24)/.76),2.5);
    // Непрерывное ускорение до горизонта без торможения и обратного зума.
    const approach = journey.capture ? t**1.55 : Math.min(1,move/.78);
    const bend = journey.capture ? 0 : approach**5*(1-ease(.78,1,move));
    camera.target = journey.index;
    camera.vortex = journey.capture ? 0 : ease(.36,1,t);
    camera.capture = journey.capture ? approach : 0;
    camera.yaw = journey.yaw+journey.turn*turn;
    camera.tilt = journey.tilt+journey.rise*turn;
    targetYaw = camera.yaw;
    targetTilt = camera.tilt;
    for (let i=0;i<3;i++) {
      camera.origin[i] = journey.center[i]*approach+journey.offset[i]*bend;
    }
    camera.warp = journey.capture ? .85*approach**3 : ease(.48,1,t)*(1-.83*camera.vortex);
    camera.focal = journey.capture ? baseFocal : baseFocal*(1-.18*camera.warp);
  }

  function completeFlight() {
    const done = flight.done;
    flight = null;
    done();
  }

  function rotate(dt) {
    const turn = preference.matches ? 1 : 1-Math.exp(-dt*12);
    camera.yaw += (targetYaw-camera.yaw)*turn;
    camera.tilt += (targetTilt-camera.tilt)*turn;
  }

  const targets = [...world.galaxies,...world.holes];
  let cursor = null;
  let hovered = -1;
  const dot = (a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];

  // Пересекаем луч мыши с объёмом наклонного диска в мировых координатах.
  function hitTest() {
    if (!cursor || flight || pointer) { return -1; }
    const {basis,focal} = camera;
    const x = (2*cursor.x-canvas.clientWidth)/canvas.clientHeight;
    const y = 1-2*cursor.y/canvas.clientHeight;
    const ray = [0,1,2].map(i=>basis[i]*x+basis[i+3]*y+basis[i+6]*focal);
    return targets.findIndex(({center,axis,radius},index)=>{
      const hole = index === world.galaxies.length;
      const weight = (hole ? 3 : 20)/dot(axis,axis);
      const metric = (a,b)=>dot(a,b)+weight*dot(a,axis)*dot(b,axis);
      const t = metric(center,ray)/metric(ray,ray);
      const delta = center.map((v,i)=>v-t*ray[i]);
      return t>0 && metric(delta,delta)<radius*radius*(hole ? 8 : .88);
    });
  }

  function updateHover() {
    hovered = hitTest();
    targets.forEach((target,index)=>{
      const current = target.highlight || 0;
      const goal = Number(index === hovered);
      target.highlight = preference.matches ? goal : current+(goal-current)*.15;
    });
    canvas.classList.toggle('selectable',hovered >= 0);
  }

  function render(dt = 0) {
    updateBasis();
    updateHover();
    updateVisitor(dt);
    try {
      renderer.draw(camera);
    } catch (reason) {
      // Нехватка видеопамяти возможна и после входа, например при переходе
      // на большой внешний дисплей. Не оставляем плеер ждать сорванный полёт.
      if (!lowMemory) {
        lowMemory = true;
        resize();
        notify('Снижено разрешение космоса из-за нехватки ресурсов');
        render();
        return;
      }
      console.error(reason);
      renderer.dispose();
      renderer = null;
      canvas.classList.add('unsupported');

      notify('Не удалось отрисовать космос. Видео доступны внизу.');
      return;
    }

  }

  // Пилот замечает наблюдателя, если тот задержал взгляд на диске.
  function updateVisitor(dt) {
    // При погружении пролетаем мимо тарелки, не увлекая её за камерой.
    if (flight && journey.capture && !flight.reverse) { return; }
    const hole = world.holes[0];
    const facing = dot(hole.center,camera.basis.subarray(6))/Math.hypot(...hole.center);
    const watching = !flight && (hovered === world.galaxies.length || facing > .988);
    gazeTime = Math.min(3.2,Math.max(0,gazeTime + dt*(watching ? 1 : -2)));
    camera.visitor = preference.matches ? Number(watching) : ease(1.35,3.2,gazeTime);
  }

  function tick(now) {
    frame = 0;
    if (!running || document.hidden || !renderer) { return; }
    const elapsed = Math.max(0,now-lastTime);
    const dt = Math.min(.065,elapsed/1000);
    lastTime = now;
    adapt(elapsed);
    if (!preference.matches) { camera.time += dt; }
    let arrived = false;
    if (flight) {
      const fraction = Math.max(0,Math.min(1,(now-flight.start)/flight.duration));
      advanceFlight(fraction);
      arrived = fraction === 1;
    } else {
      rotate(dt);
    }
    const exposure = .16+.84*ease(0,2100,now-entryTime);
    camera.exposure = preference.matches ? 1 : exposure*(1-ease(.953,1,Math.max(camera.vortex || 0,camera.capture || 0)));
    render(elapsed/1000);
    if (flight && (arrived || !renderer)) { completeFlight(); }
    if (running && (!preference.matches || flight)) { frame = requestAnimationFrame(tick); }
  }

  function wake() {

    if (running && !document.hidden && !frame && renderer) {
      lastTime = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function clearInput() {
    pointer = null;
    orbit.classList.remove('is-dragging');
  }
  canvas.addEventListener('pointerdown',event=>{
    if (event.button !== 0 || flight || pointer) { return; }
    canvas.setPointerCapture(event.pointerId);
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY,travel:0};
    orbit.classList.add('is-dragging');
  });
  canvas.addEventListener('pointermove',event=>{
    cursor = {x:event.offsetX,y:event.offsetY};
    if (event.pointerId !== pointer?.id) { wake(); return; }
    pointer.travel += Math.hypot(event.clientX-pointer.x,event.clientY-pointer.y);
    const radians = 2.85/Math.max(300,Math.min(orbit.clientWidth,orbit.clientHeight));
    targetYaw -= (event.clientX-pointer.x)*radians;
    targetTilt += (event.clientY-pointer.y)*radians;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    wake();
  });
  canvas.addEventListener('pointerleave',()=>{ cursor = null; wake(); });
  canvas.addEventListener('pointerup',event=>{
    if (pointer?.id !== event.pointerId || pointer.travel>5) { return; }
    clearInput();
    cursor = {x:event.offsetX,y:event.offsetY};
    const index = hitTest();
    if (!orbit.classList.contains('immersive')) {
      markers.find(item=>item.index===index)?.activate();
    }
  });
  canvas.addEventListener('lostpointercapture',clearInput);
  window.addEventListener('blur',clearInput);
  document.addEventListener('visibilitychange',()=>{
    if (document.hidden) {
      cancelAnimationFrame(frame);
      frame = 0;
      clearInput();
    } else { wake(); }
  });

  function prepare() {
    if (renderer || canvas.classList.contains('unsupported')) { return; }
    try {
      renderer = createSpaceRenderer(canvas,world);
    } catch (reason) {
      console.error(reason);
      canvas.classList.add('unsupported');
    }
  }
  canvas.addEventListener('webglcontextlost',event=>{
    event.preventDefault();
    renderer = null;
    if (running) { notify('WebGL приостановлен. Видео доступны внизу.'); }

    if (flight) { completeFlight(); }
  });
  canvas.addEventListener('webglcontextrestored',()=>{
    if (running) { prepare(); wake(); }
  });
  quality.addEventListener('change',()=>{
    writeLocalState('itd-awards:graphics',quality.value);
    scale = 1;
    lowMemory = false;
    slowFrames = fastFrames = 0;
    resize();
    wake();
  });
  preference.addEventListener('change',wake);
  new ResizeObserver(()=>{
    if (running) { resize(); wake(); }
  }).observe(orbit);

  function pause() {
    running = false;
    clearInput();
    cancelAnimationFrame(frame);
    frame = 0;
  }
  function resume() {
    prepare();
    running = true;
    orbit.classList.remove('flying');
    resize();
    wake();
  }
  return {
    prepare,flyTo,pause,
    returnHome() {
      resume();
      beginFlight(true,()=>{
        journey = null;
        orbit.classList.remove('flying');
      });
    },
    enter() {
      entryTime = performance.now();
      resume();
      if (renderer) { tickFirstFrame(); }
      return Boolean(renderer);
    },
    setMarkers(next) { markers = next; wake(); },
    cancelFlight() {
      advanceFlight(0);
      journey = flight = null;
      orbit.classList.remove('flying');
      wake();
    },
    leave() {
      pause();
      gazeTime = 0;
      camera.visitor = 0;
      camera.origin.fill(0);
      camera.warp = camera.capture = camera.vortex = 0;
      journey = flight = null;
      renderer?.dispose();
      renderer = null;
      orbit.classList.remove('flying');
    },
  };

  function tickFirstFrame() {
    camera.exposure = preference.matches ? 1 : .16;
    render();
  }
}
