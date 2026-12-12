'use strict';

const winnerOrbitDuration = 3180;
const winnerOrbitCenter = {x:640,y:334};

function winnerOrbitAngle(index, count) {
  return -Math.PI*.78 + index*2*Math.PI/count;
}

function winnerOrbitPose(progress, startAngle) {
  const spin = Math.min(1,Math.max(0,(progress-.12)/.82));
  const collapse = ease(.70,.945,progress);
  const radius = 1-collapse;
  const angle = startAngle + 2*Math.PI*(.28*spin + 2.45*spin**2.5);
  const depth = Math.sin(angle);
  return {
    x: winnerOrbitCenter.x + Math.cos(angle)*360*radius,
    y: winnerOrbitCenter.y + depth*164*radius,
    scale: .46 + (.27+depth*.095)*radius,
    tilt: Math.cos(angle)*13*radius,
  };
}

// Все координаты эффектов заданы в системе 1280 × 720, независимо от DPI экрана.
function createMotionLayer(stage, surface, reducedMotion) {
  const ink = surface.getContext('2d');
  let shot = null;
  let dirty = false;
  let lastFrame = -Infinity;
  const clamp = value => Math.max(0, Math.min(1, value));
  const out = value => 1 - (1 - clamp(value)) ** 3;
  const atlas = document.createElement('canvas');
  atlas.width = 640;
  atlas.height = 360;
  const brush = atlas.getContext('2d',{willReadFrequently:true});

  // Атлас содержит только штрихи реальных букв, включая кириллицу и переносы.
  function glyphDust(labels) {
    if (!ink || reducedMotion.matches || !labels.length) { return []; }
    brush.resetTransform();
    brush.clearRect(0,0,atlas.width,atlas.height);
    const bounds = stage.getBoundingClientRect();
    const ratio = atlas.width / bounds.width;
    const verticalRatio = atlas.height / bounds.height;
    brush.scale(ratio,verticalRatio);
    brush.fillStyle = 'white';
    let left = atlas.width, top = atlas.height, right = 0, bottom = 0;
    for (const label of labels) {
      // Искры повторяют контуры логотипа, включая звёзды и росчерк R.
      const letters = label.querySelector('#title-letters');
      if (letters) {
        const box = label.getBoundingClientRect();
        left = Math.floor((box.left-bounds.left)*ratio);
        top = Math.floor((box.top-bounds.top)*verticalRatio);
        right = Math.ceil((box.right-bounds.left)*ratio);
        bottom = Math.ceil((box.bottom-bounds.top)*verticalRatio);
        for (const letter of letters.children) {
          const path = letter.href ? document.querySelector(letter.href.baseVal) : letter;
          const matrix = letter.getScreenCTM();
          brush.save();
          brush.translate(-bounds.left,-bounds.top);
          brush.transform(matrix.a,matrix.b,matrix.c,matrix.d,matrix.e,matrix.f);
          brush.fill(new Path2D(path.getAttribute('d')),'evenodd');
          brush.restore();
        }
        continue;
      }
      const style = getComputedStyle(label);
      brush.font = style.fontWeight + ' ' + style.fontSize + ' ' + style.fontFamily;
      const walker = document.createTreeWalker(label,NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        let offset = 0;
        for (const letter of node.data) {
          range.setStart(node,offset);
          offset += letter.length;
          range.setEnd(node,offset);
          if (!letter.trim()) { continue; }
          const box = range.getBoundingClientRect();
          left = Math.min(left,Math.floor((box.left-bounds.left)*ratio)-2);
          right = Math.max(right,Math.ceil((box.right-bounds.left)*ratio)+2);
          top = Math.min(top,Math.floor((box.top-bounds.top)*verticalRatio)-2);
          bottom = Math.max(bottom,Math.ceil((box.bottom-bounds.top)*verticalRatio)+2);
          const metrics = brush.measureText(letter);
          const baseline = (box.height + metrics.fontBoundingBoxAscent - metrics.fontBoundingBoxDescent) / 2;
          brush.fillText(letter,box.left-bounds.left,box.top-bounds.top+baseline);
        }
      }
    }
    const x0 = Math.max(0,left), y0 = Math.max(0,top);
    const width = Math.min(atlas.width,right)-x0;
    const height = Math.min(atlas.height,bottom)-y0;
    if (width <= 0 || height <= 0) { return []; }
    const rgba = brush.getImageData(x0,y0,width,height).data;
    const points = [];
    for (let y=0; y<height; y++) {
      for (let x=0; x<width; x++) {
        if (rgba[(y*width+x)*4+3] > 45) {
          points.push({
            x:(x0+x)*2+1,y:(y0+y)*2+1,
            along:x/width,seed:Math.random(),spin:Math.random()-.5,
          });
        }
      }
    }
    return points;
  }

  // Спрайт блика готовится один раз: одни и те же ореолы растягиваются оптикой.
  const bloom = document.createElement('canvas');
  bloom.width = bloom.height = 192;
  const lens = bloom.getContext('2d');
  const falloff = lens.createRadialGradient(96,96,0,96,96,96);
  for (const [stop,color] of [[0,'#fff9dc'],[.045,'#fff0cc'],[.16,'#e7b773c9'],[.46,'#ae754e36'],[1,'#95674a00']]) {
    falloff.addColorStop(stop,color);
  }
  lens.fillStyle = falloff;
  lens.fillRect(0,0,192,192);
  const speckGlow = document.createElement('canvas');
  speckGlow.width = speckGlow.height = 24;
  speckGlow.getContext('2d').drawImage(bloom,0,0,24,24);
  const atmosphere = new Image();
  atmosphere.src = 'assets/winner-ejecta.webp';
  atmosphere.decode().catch(() => {});
  const foilAtlas = new Image();
  foilAtlas.src = 'assets/winner-foil.webp';
  foilAtlas.decode().catch(() => {});
  const foilTileSize = 80;
  const foilDissolveFrames = 9;
  const debris = Array.from({length:128}, () => ({
    angle:Math.random()*Math.PI*2, velocity:160+Math.random()**1.4*960,
    spread:Math.random(), delay:Math.random()*.07
  }));

  function clear() {
    if (dirty && ink) {
      ink.resetTransform();
      ink.clearRect(0,0,surface.width,surface.height);
    }
    dirty = false;
  }
  function cancel() {
    shot = null;
    lastFrame = -Infinity;
    clear();
  }
  function begin(kind, point={x:640,y:374}, fragments=[]) {
    cancel();
    if (!ink || reducedMotion.matches) { return; }
    shot = {kind,point,fragments,start:performance.now()};
  }
  function flare(x,y,energy,power) {
    if (energy<=.008) { return; }
    ink.save();
    ink.globalCompositeOperation = 'screen';
    ink.globalAlpha = Math.min(.97,energy);
    const width = (110+910*power)*(.62+.38*energy);
    ink.drawImage(bloom,x-width/2,y-4,width,8);
    ink.drawImage(bloom,x-94*power,y-56*power,188*power,112*power);
    ink.globalAlpha *= .45;
    ink.drawImage(bloom,x-width*.63,y-13*power,width*1.26,26*power);
    ink.restore();
  }
  // Используем одни и те же зёрна на протяжении всего взрыва: каждое движется по своей дуге.
  const burstDust = Array.from({length:336},(_,index) => ({
    angle:Math.random()*2*Math.PI,
    speed:190+Math.random()**.85*770,
    spread:Math.random(),
    lift:Math.random()-.5,
    delay:index%6 < 2 ? .26+Math.random()*.21 : Math.random()*.08,
    lifetime:1.04+Math.random()*1.97,
  }));
  function drawWinnerOrbit(time, cardCount) {
    const progress = time*1000/winnerOrbitDuration;
    const trails = ease(.16,.56,progress)*(1-ease(.84,.97,progress));
    const compress = ease(.74,.945,progress);
    ink.save();
    for (let lane=0; lane<cardCount; lane++) {
      const startAngle = winnerOrbitAngle(lane,cardCount);
      for (let index=0; index<26; index++) {
        const grain = debris[(index*7+lane*19)%debris.length];
        const tail = (index+grain.spread)*.0042;
        const point = winnerOrbitPose(Math.max(.16,progress-tail),startAngle);
        const scatter = 8+tail*150;
        ink.globalAlpha = trails*(1-tail*5)*(.41+grain.spread*.59);
        ink.fillStyle = index%3 === 0 ? '#fff1c8' : '#dc9f4d';
        const size = 1.15+grain.spread*3.1;
        ink.fillRect(point.x+Math.cos(grain.angle)*scatter,point.y+Math.sin(grain.angle)*scatter,size,size*.78);
      }
    }
    ink.fillStyle = '#ffdb91';
    for (let index=0; index<56; index++) {
      const grain = debris[index];
      const point = winnerOrbitPose(Math.max(.16,progress-grain.spread*.13),grain.angle);
      const spread = (1-compress)*87*grain.spread;
      ink.globalAlpha = trails*(.2+grain.spread*.53);
      ink.fillRect(point.x+spread*Math.cos(grain.angle),point.y+spread*Math.sin(grain.angle),1.8,1.35);
    }
    const {x,y} = winnerOrbitCenter;
    const charge = compress*(1-ease(.945,.982,progress));
    const radius = 72*(1-compress)+20;
    ink.globalAlpha = .85*charge;
    ink.drawImage(bloom,x-radius*1.6,y-radius*1.27,radius*3.2,radius*2.54);
    ink.restore();
  }

  function winnerBurst(time, point) {
    ink.save();
    const dark = .93*(1-ease(0,.61,time));
    if (dark > 0) {
      ink.globalAlpha = dark;
      ink.fillStyle = '#090509';
      ink.fillRect(0,0,1280,720);
    }

    // Направленный свет проявляет пыль без покадрового пересчёта освещения.
    const core = 190+230*out(time/.58);
    ink.globalAlpha = .88*Math.exp(-6*time);
    ink.drawImage(bloom,point.x-core,point.y-core*.72,core*2,core*1.44);
    if (atmosphere.complete && atmosphere.naturalWidth && time < 2.95) {
      const spread = 655+240*out(time/1.8);
      ink.globalAlpha = ease(0,.12,time)*(1-ease(.34,2.95,time));
      ink.drawImage(atmosphere,point.x-spread,point.y-spread*.69+18*time,spread*2,spread*1.38);
    }

    const smallStage = surface.width < 720;
    const stride = smallStage ? 2 : 1;
    for (let index=0; index<burstDust.length; index+=stride) {
      const grain = burstDust[index];
      const age = time-grain.delay;
      if (age <= 0 || age >= grain.lifetime) { continue; }
      const front = index%5 < 3;
      const travel = 1-Math.exp(-(front ? 4.1 : 2.5)*age);
      const reach = front ? 530+grain.speed*.38 : grain.speed*.81;
      const radius = reach*travel*(.76+.33*grain.spread);
      const angle = grain.angle+(.18+grain.spread*.72)*age;
      const x = point.x+Math.cos(angle)*radius;
      const y = point.y+Math.sin(angle)*radius*.62+grain.lift*(15+age*102);
      const edgeFade = clamp(Math.min(x+15,1295-x,y+15,735-y)/58);
      if (edgeFade === 0) { continue; }
      const shimmer = .75+.25*Math.sin(grain.angle+age*(5+grain.spread*12));
      const dissolve = ease(.29,1,age/grain.lifetime);
      const light = Math.min(1,age*24)*(1-dissolve)*shimmer*edgeFade;
      ink.globalAlpha = light;
      if (index%7 === 0 && foilAtlas.complete && foilAtlas.naturalWidth) {
        const row = Math.floor(index/7)%3;
        const frame = Math.min(foilDissolveFrames-1,Math.floor(dissolve*foilDissolveFrames));
        const turn = grain.angle+age*(2.5+grain.spread*2.9);
        const face = .18+.82*Math.abs(Math.sin(turn));
        const size = (19+38*grain.spread)*(.92+.20*travel);
        const span = size*face;
        ink.save();
        ink.translate(x,y);
        ink.rotate(angle+turn*.7);
        ink.drawImage(foilAtlas,frame*foilTileSize,row*foilTileSize,foilTileSize,foilTileSize,
          -span*.5,-size*.5,span,size);
        ink.restore();
        continue;
      }

      const size = (1.1+grain.spread*(front ? 3.1 : 4.75))*(1-.82*dissolve);
      if (index%16 === 0) {
        const halo = size*4.4;
        ink.drawImage(speckGlow,x-halo*.5,y-halo*.5,halo,halo);
      }
      ink.fillStyle = index%3 === 0 ? '#fff4d9' : index%3 === 1 ? '#e5c688' : '#b78c52';
      ink.fillRect(x,y,size,size*(.50+grain.spread*.5));
    }
    ink.restore();
  }

  // Пыль оседает на штрихах букв. Несколько кадров она держит форму,
  // пока на том же месте набирает яркость чистый шрифт.
  function gatherLetters(points, progress, welding = false) {
    if (progress <= 0 || progress >= 1) { return; }
    ink.save();
    ink.globalCompositeOperation = 'lighter';
    const stride = Math.max(1,Math.ceil(points.length/11000));
    for (let index=0;index<points.length;index+=stride) {
      const grain = points[index];
      const delay = grain.along*(welding ? .59 : .22)+grain.seed*.12;
      const phase = (progress-delay)/(welding ? .29 : .66);
      if (phase<=0 || phase>=1) { continue; }
      const drift = 1-ease(.03,.61,phase);
      const arc = Math.sin(drift*Math.PI)*grain.spin;
      const x = grain.x+drift*(grain.spin*285-56)+arc*71;
      const y = grain.y+drift*(grain.seed-.5)*410-arc*110;
      const size = 1.15+grain.seed*1.35;
      ink.globalAlpha = ease(0,.35,phase)*(1-ease(.71,1,phase));
      ink.fillStyle = grain.seed>.64 ? '#fff1be' : '#da8d3d';
      ink.fillRect(x-size*.5,y-size*.5,size,size);
      if (grain.seed>.94) { ink.drawImage(speckGlow,x-5,y-5,10,10); }
    }
    ink.restore();
  }

  // Дуга движется по буквам. Искры отстают от неё и падают под действием тяжести.
  function weldingArc(time, left, width, baseline) {
    const progress = ease(4.16,logoRevealTime+.14,time);
    const strength = ease(0,.15,progress)*(1-ease(.83,1,progress));
    const front = left+width*(progress*1.34-.23);
    const y = baseline+Math.sin(time*29)*12+Math.sin(time*17)*21;
    const power = strength*(.84+.16*Math.sin(time*82));
    flare(front,y,power,.44);
    ink.save();
    ink.globalCompositeOperation = 'lighter';
    ink.globalAlpha = power;
    ink.drawImage(bloom,front-92,y-92,184,184);
    ink.strokeStyle = '#ffd485';
    for (const grain of debris) {
      const age = (time+grain.spread*.47)%.47;
      const born = time-age;
      const origin = left+width*(ease(4.16,logoRevealTime+.14,born)*1.34-.23);
      const vx = Math.cos(grain.angle)*grain.velocity*.57;
      const vy = Math.sin(grain.angle)*grain.velocity*.52;
      const x = origin+vx*age;
      const height = baseline+Math.sin(born*29)*12+Math.sin(born*17)*21+vy*age+460*age*age;
      ink.globalAlpha = strength*(1-age/.47)**2;
      ink.lineWidth = .55+grain.spread*1.35;
      ink.beginPath();
      ink.moveTo(x,height);
      ink.lineTo(x-vx*.026,height-(vy+920*age)*.026);
      ink.stroke();
    }
    ink.restore();
  }

  function sizeSurface() {
    const width = Math.min(1920,Math.round(stage.clientWidth*devicePixelRatio));
    const height = Math.min(1440,Math.round(stage.clientHeight*devicePixelRatio));
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }
    ink.setTransform(width/1280,0,0,surface.height/720,0,0);
    dirty = true;
    return width;
  }

  function draw(now) {
    if (!ink || reducedMotion.matches || !shot) {
      clear();
      return false;
    }
    const time = Math.max(0,(now-shot.start)/1000);
    const winner = shot.kind === 'winner';
    const orbit = shot.kind === 'orbit';
    const duration = {orbit:winnerOrbitDuration/1000+.12,winner:3.55,category:1.86,nominee:1.51}[shot.kind];
    if (time > duration) {
      cancel();
      return false;
    }
    if (now-lastFrame < 12) { return true; }
    lastFrame = now;
    clear();
    sizeSurface();
    if (orbit) {
      drawWinnerOrbit(time,shot.point.cardCount);
    } else if (winner) {
      winnerBurst(time,shot.point);
      gatherLetters(shot.fragments,clamp((time-.54)/1.27));
    } else if (shot.kind === 'category') {
      const progress = ease(.12,1.42,time);
      flare(shot.point.x,shot.point.y,.26 * Math.sin(progress * Math.PI),.56);
      gatherLetters(shot.fragments,clamp((time-.13)/1.56));
    } else {
      gatherLetters(shot.fragments,clamp((time-.24)/1.14));
    }
    return true;
  }

  let titleDust = [];
  let titleDustSize = '';
  let titleBox;
  function drawOpening(time) {
    clear();
    if (!ink || reducedMotion.matches || time < 2.8 || time > 7.3) { return; }
    sizeSurface();
    const bounds = stage.getBoundingClientRect();
    const size = bounds.width + 'x' + bounds.height;
    // Одна вспышка в центре. Свет расходится раньше золотой пыли.
    const build = ease(2.8,3.83,time);
    const flash = ease(3.65,3.94,time)*(1-ease(3.94,4.92,time));
    const radius = 1.4*build+3*Math.pow(build,9);
    ink.save();
    ink.globalCompositeOperation = 'lighter';
    ink.globalAlpha = build*(1-ease(3.94,4.35,time));
    ink.fillStyle = '#fff9df';
    ink.beginPath();
    ink.arc(640,360,radius,0,Math.PI*2);
    ink.fill();
    const spread = 80+910*build**2+980*flash**2;
    ink.drawImage(bloom,640-spread/2,360-spread/2,spread,spread);
    if (flash > 0) {
      ink.globalAlpha = flash;
      ink.drawImage(bloom,-270,300,1820,120);
    }
    ink.restore();
    flare(640,360,flash+.67*build**3*(1-ease(3.94,4.6,time)),.16+flash);
    if (time < 3.02) { return; }
    if (time > 3.98 && time < 5.96) {
      if (titleDustSize !== size) {
        const label = stage.querySelector('.inscription');
        titleDust = glyphDust([label]);
        titleBox = label.getBoundingClientRect();
        titleDustSize = size;
      }
      gatherLetters(titleDust,clamp((time-3.98)/1.98),true);
      weldingArc(time,(titleBox.left-bounds.left)*1280/bounds.width,
        titleBox.width*1280/bounds.width,350);
    }
    ink.save();
    ink.globalCompositeOperation = 'lighter';
    for (const grain of burstDust) {
      const age = Math.max(0,time-3.12-grain.delay*1.46);
      const distance = grain.speed*(1-Math.exp(-age*1.6));
      const x = Math.cos(grain.angle);
      const y = Math.sin(grain.angle)*.75;
      const tail = Math.min(distance,grain.speed*.09*Math.exp(-age*4));
      ink.globalAlpha = ease(0,.12,age)*(1-ease(.15,grain.lifetime,age))*.83;
      ink.strokeStyle = '#ffdb95';
      ink.lineWidth = .55+grain.spread;
      ink.beginPath();
      ink.moveTo(640+x*(distance-tail),360+y*(distance-tail));
      ink.lineTo(640+x*distance,360+y*distance);
      ink.stroke();
      ink.drawImage(speckGlow,636+x*distance,356+y*distance,8,8);
    }
    ink.restore();
  }
  return {begin,cancel,draw,drawOpening,glyphDust};
}
