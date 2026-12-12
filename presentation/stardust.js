'use strict';

function createStardust(gl, program, world) {
  const tau = Math.PI * 2;
  const buffers = [];
  const arrays = [];
  let seed = 0x7d31ec25;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  function normal() {
    return Math.sqrt(-2 * Math.log(Math.max(.0000001, random()))) * Math.cos(tau * random());
  }
  function unit(vector) {
    const length = Math.hypot(...vector);
    return vector.map(value => value / length);
  }
  function cross(a, b) {
    return [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]];
  }
  function diskFrame(axis) {
    const up = unit(axis);
    const right = unit(cross(Math.abs(up[1]) < .9 ? [0,1,0] : [1,0,0], up));
    return new Float32Array([...right, ...up, ...cross(right, up)]);
  }

  const camera = `
    uniform mat3 basis;
    uniform vec3 origin;
    uniform vec2 projection;
    uniform mat3 disk;
    uniform vec3 center;
    uniform float radius;
    uniform float phase;
    vec3 rotateDisk(vec3 p) {
      float c = cos(phase), s = sin(phase);
      return vec3(c*p.x-s*p.z, p.y, s*p.x+c*p.z);
    }
    vec4 clipPosition(vec3 p) {
      vec3 view = transpose(basis) * (p-origin);
      return vec4(view.xy*projection, view.z-.2, view.z);
    }`;
  const spriteProgram = program(`#version 300 es
    precision highp float;
    layout(location=0) in vec4 pointSize;
    layout(location=1) in vec3 flux;
    ${camera}
    uniform vec2 viewport;
    uniform float densityGain;
    uniform float vortex;
    uniform bool galaxy;
    uniform vec3 morphology;
    out vec2 uv;
    out vec3 radiance;
    flat out float mist;
    void main() {
      vec3 local = rotateDisk(pointSize.xyz);
      vec3 worldPoint = center + disk * local * radius;
      // Те же звёзды рукавов переходят на винтовые траектории перед камерой.
      float seed = fract(float(gl_InstanceID)*.618034);
      float spin = vortex*(.65+.35*vortex);
      if (vortex > 0.) {
        float r = length(local.xz);
        float angle = atan(local.z,local.x)+spin*(2.25+1.6/(.72+r))+seed*.23;
        float depth = radius*(.21+.84*seed);
        float orbit = (.08+1.6*r)*(1.-smoothstep(.38,1.,vortex));
        vec3 stream = vec3(cos(angle)*orbit,sin(angle)*orbit,1.)*depth;
        worldPoint = mix(worldPoint,origin+basis*stream,smoothstep(.0,.68,vortex));
      }
      vec4 clip = clipPosition(worldPoint);
      mist = float(pointSize.w < 0.);
      float physicalSize = abs(pointSize.w) * radius;
      float pixels = physicalSize * projection.y * viewport.y / max(.1, clip.w);
      float diameter = clamp(pixels, mix(2.2, 1., mist), mix(64., viewport.y*1.6, mist));
      uv = vec2((gl_VertexID & 1)*2-1, (gl_VertexID >> 1)*2-1);
      vec2 extent = uv*diameter;
      if (vortex > 0.) {
        float blend = smoothstep(.02,.53,vortex);
        diameter = mix(diameter,1.8+3.*seed,blend);
        vec2 radial = normalize(clip.xy*viewport+vec2(.0001));
        vec2 tangent = vec2(-radial.y,radial.x);
        extent = diameter*(uv.x*radial+uv.y*tangent*(1.+spin*3.5*seed));
      }
      gl_Position = clip + vec4(extent / viewport * clip.w, 0., 0.);
      float coverage = min(1., pixels*pixels / (diameter*diameter));
      radiance = flux * coverage * densityGain;
      if (vortex > 0.) {
        float blend = smoothstep(.02,.53,vortex);
        radiance = mix(radiance,normalize(flux+.001)*(.06+.86*pow(seed,7.)),blend);
        radiance *= (1.-mist*blend)*(1.-smoothstep(.42+.21*seed,.93+.06*seed,vortex));
      }
      if (galaxy) {
        // Плотная холодная пыль лежит на внутренней кромке рукава.
        // Луч к наблюдателю может пересечь этот слой, в том числе при взгляде с ребра.
        vec3 eye = transpose(disk)*(origin-center)/radius;
        vec3 direction = normalize(eye-local);
        float travel = clamp(-local.y / (sign(direction.y+.00001)*max(.035,abs(direction.y))), 0., .35);
        vec2 crossing = local.xz + direction.xz*travel;
        float r = length(crossing);
        float arm = morphology.x*(atan(crossing.y,crossing.x)-phase-morphology.y*log(1.+r*3.1)+.22);
        float lane = exp(-8.*(1.-cos(arm)));
        float sheet = exp(-37.*abs(local.y+direction.y*travel));
        float density = smoothstep(.08,.27,r)*(1.-smoothstep(.72,1.12,r));
        radiance *= exp(-vec3(1.,1.4,1.85)*lane*density*sheet*1.9);
      }
    }`, `#version 300 es
    precision highp float;
    in vec2 uv;
    in vec3 radiance;
    flat in float mist;
    out vec4 color;
    void main() {
      float r2 = dot(uv, uv);
      if (r2 >= 1.) { discard; }
      float light = mist > .5 ? exp(-4.5*r2)*(1.-r2)*(1.-r2) :
        exp(-9.*r2) + .065*exp(-2.8*r2)*(1.-r2);
      color = vec4(radiance*light, 0.);
    }`);

  const gasProgram = program(`#version 300 es
    precision highp float;
    ${camera}
    void main() {
      vec2 corner = vec2((gl_VertexID & 1)*2-1, (gl_VertexID >> 1)*2-1);
      vec3 p = transpose(basis)*(center-origin);
      // Проецируем ограничивающий объём с запасом на перспективу у края экрана.
      vec2 bounds = projection*radius*1.22*(1.+abs(p.xy)/max(radius,p.z))/max(.05,p.z-radius*1.22);
      vec2 ndc = p.z <= radius*1.22 ? corner : p.xy*projection/p.z + corner*bounds;
      gl_Position = vec4(ndc,0.,1.);
    }`, `#version 300 es
    precision highp float;
    ${camera}
    uniform vec2 viewport;
    uniform int samples;
    uniform float variant;
    uniform float highlight;
    uniform float vortex;
    uniform vec3 morphology;
    out vec4 color;
    float hash(vec2 p) {
      vec3 v = fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
      v += dot(v,v.yzx+33.33);
      return fract((v.x+v.y)*v.z);
    }
    float noise(vec2 p) {
      vec2 cell = floor(p), f = fract(p);
      f = f*f*(3.-2.*f);
      return mix(mix(hash(cell),hash(cell+vec2(1.,0.)),f.x),
                 mix(hash(cell+vec2(0.,1.)),hash(cell+1.),f.x),f.y);
    }
    void main() {
      vec3 ray = normalize(basis*vec3((gl_FragCoord.xy/viewport*2.-1.)/projection,1.));
      vec3 eye = transpose(disk)*(origin-center)/radius;
      vec3 dir = transpose(disk)*ray;
      vec3 axes = vec3(.91,4.7,.91);
      vec3 o = eye*axes, d = dir*axes;
      float a = dot(d,d), b = dot(d,o), c = dot(o,o)-1.;
      float discriminant = b*b-a*c;
      if (discriminant <= 0.) { discard; }
      float halfChord = sqrt(discriminant);
      float nearT = max(.001,(-b-halfChord)/a), farT = (-b+halfChord)/a;
      if (farT <= nearT) { discard; }
      float stepSize = (farT-nearT)/float(samples);
      float cs = cos(phase), sn = sin(phase);
      mat2 spin = mat2(cs,-sn,sn,cs);
      float transmission = 1.;
      vec3 emitted = vec3(0.);
      for (int i=0; i<32; ++i) {
        if (i>=samples) { break; }
        vec3 p = eye+dir*(nearT+(float(i)+.5)*stepSize);
        vec2 st = spin*p.xz;
        float r = length(st);
        float h = abs(p.y);
        float fade = 1.-smoothstep(.72,1.1,r);
        float diffuseDisk = exp(-2.8*r-22.*h)*fade;
        float bulge = exp(-16.*length(vec3(st.x,p.y*1.65,st.y)));
        float clumps = noise(st*10.+variant);
        float wisps = noise(st*33.+1.9*clumps+variant);
        float grit = noise(st*88.+wisps*2.7+variant);
        float azimuth = atan(st.y,st.x)-morphology.y*log(1.+r*3.1);
        float shift = .48*(clumps-.5)+.19*(wisps-.5)+.105*sin(r*22.4+variant);
        float arm = morphology.x*(azimuth-shift);
        float branches = exp(-4.3*(1.-cos(arm)));
        float strand = exp(-15.*(1.-cos(2.*arm+.48+clumps)));
        float diskLight = exp(-2.05*r-39.*h)*fade*smoothstep(.04,.19,r);
        float young = diskLight*(branches+.17*strand)*(.18+1.7*clumps)*(.56+.78*wisps);
        float lane = exp(-13.*(1.-cos(arm+.51+wisps*.34)));
        float dust = diskLight*(1.9*branches+8.*lane)*(.25+1.7*wisps)*(.45+1.1*grit);
        vec3 source = vec3(1.,.72,.44)*(bulge*21.*morphology.z+diffuseDisk*.47)
                    + vec3(.61,.71,.90)*young*4.9
                    + vec3(.85,.51,.43)*young*pow(grit,5.)*1.6;
        transmission *= exp(-dust*stepSize*2.4);
        emitted += transmission*source*stepSize;
      }
      float forward = dot(ray,basis[2])*radius*nearT;
      gl_FragDepth = clamp(1.-.1/max(.1,forward),0.,1.);
      vec3 tint = variant < .5 ? vec3(.91,.97,1.14) : vec3(1.13,.91,.72);
      if (variant > 1.5) tint = variant < 2.5 ? vec3(1.07,.77,.94) : vec3(.64,.94,1.21);
      color = (1.-smoothstep(.04,.54,vortex))*vec4(emitted*tint*(1.+.42*highlight),1.-transmission);
    }`);

  const rockProgram = program(`#version 300 es
    precision highp float;
    layout(location=0) in vec3 vertex;
    layout(location=1) in vec4 orbit;
    layout(location=2) in vec4 shape;
    ${camera}
    uniform float age;
    out vec3 worldPoint;
    out vec3 bodyPoint;
    out vec3 bodyNormal;
    flat out float mineral;
    void main() {
      float angle = orbit.y + phase*(1.4-.48*orbit.x);
      vec3 orbitPoint = vec3(cos(angle)*orbit.x, orbit.z, sin(angle)*orbit.x);
      float spin = mod(age*(.013+.018*shape.z)+shape.w,6.283185);
      float c = cos(spin), s = sin(spin);
      mat3 rotation = mat3(c,0.,s, 0.,1.,0., -s,0.,c);
      float seam = dot(vertex, vec3(3.1,-2.5,4.2)) + shape.w;
      float split = dot(vertex, vec3(5.3,1.9,-2.7)) - shape.w;
      float stone = 1.+.13*sin(seam)+.08*cos(split)+.06*sin(3.*split);
      vec3 gradient = .13*cos(seam)*vec3(3.1,-2.5,4.2)
                    + (-.08*sin(split)+.18*cos(3.*split))*vec3(5.3,1.9,-2.7);
      bodyPoint = vertex * stone;
      vec3 n = vertex - (gradient-vertex*dot(vertex,gradient))/stone;
      bodyNormal = disk * rotation * (n/shape.xyz);
      worldPoint = center + disk*(orbitPoint*radius + rotation*(bodyPoint*shape.xyz*orbit.w));
      mineral = fract(shape.w*8.1791);
      gl_Position = clipPosition(worldPoint);
    }`, `#version 300 es
    precision highp float;
    in vec3 worldPoint;
    in vec3 bodyPoint;
    in vec3 bodyNormal;
    flat in float mineral;
    uniform vec3 lamp;
    out vec4 color;
    float grain(vec3 p) {
      vec3 cell = fract(floor(p)*vec3(.1031,.11369,.13787));
      cell += dot(cell,cell.yxz+19.19);
      return fract((cell.x+cell.y)*cell.z);
    }
    void main() {
      vec3 slope = normalize(bodyNormal);
      vec3 facet = normalize(cross(dFdx(worldPoint), dFdy(worldPoint)));
      facet *= sign(dot(facet,slope));
      vec3 n = normalize(mix(slope, facet, .49));
      vec3 l = normalize(lamp-worldPoint);
      float diffuse = max(dot(n,l),0.);
      float grit = grain(bodyPoint*46.);
      float vein = .5+.5*sin(dot(bodyPoint,vec3(12.,9.,-4.))+2.*sin(bodyPoint.z*8.));
      float roughness = .51+.23*vein+.26*grit;
      vec3 rock = mix(vec3(.135,.15,.167), vec3(.32,.23,.17), mineral);
      color = vec4(rock*roughness*(vec3(.14,.19,.25) + vec3(2.6,2.38,1.98)*diffuse),1.);
    }`);

  function locations(shader, names) {
    return Object.fromEntries(names.map(name => [name, gl.getUniformLocation(shader, name)]));
  }
  const shared = ['basis','origin','projection','disk','center','radius','phase'];
  const sprites = locations(spriteProgram, [...shared, 'viewport','densityGain','vortex','galaxy','morphology']);
  const gas = locations(gasProgram, [...shared, 'viewport','samples','variant','morphology','highlight','vortex']);
  const rocks = locations(rockProgram, [...shared, 'age','lamp']);
  function newArray() {
    const array = gl.createVertexArray();
    arrays.push(array);
    gl.bindVertexArray(array);
    return array;
  }
  function upload(values) {
    const buffer = gl.createBuffer();
    buffers.push(buffer);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(values), gl.STATIC_DRAW);
    return buffer;
  }
  function attribute(index, count, stride, offset, divisor) {
    gl.enableVertexAttribArray(index);
    gl.vertexAttribPointer(index, count, gl.FLOAT, false, 4*stride, 4*offset);
    gl.vertexAttribDivisor(index, divisor);
  }
  function spritesBatch(data, center, axis, radius, galactic = false) {
    const array = newArray();
    upload(data);
    attribute(0,4,7,0,1);
    attribute(1,3,7,4,1);
    return {array, count:data.length/7, center, disk:diskFrame(axis), radius, galactic};
  }
  const background = [];
  const spectral = [[.59,.78,1.14],[.83,.93,1.12],[1.04,1.,.92],[1.10,.85,.66],[1.14,.67,.40]];
  for (let i=0; i<33000; i++) {
    const longitude = tau*random();
    const distance = 4600 + 10100*random();
    let vertical = random()*2-1;
    if (i%3 === 0) { vertical = .48*Math.sin(longitude+.3)+.135*normal(); }
    const horizontal = Math.sqrt(Math.max(0, 1-vertical*vertical));
    const energy = .16 + .98*random()**3 + 2.5*random()**26;
    const hue = spectral[Math.floor(random()*spectral.length)];
    background.push(distance*horizontal*Math.cos(longitude), distance*vertical, distance*horizontal*Math.sin(longitude),
      distance*(.00032 + .0013*random()**3), ...hue.map(v=>v*energy));
  }
  const fallbackAxis = [0,1,0];
  // Для фоновых звёзд оставляем мировые оси без поворота.
  const starField = spritesBatch(background, [0,0,0], fallbackAxis, 1);
  starField.disk = new Float32Array([1,0,0, 0,1,0, 0,0,1]);
  // Число рукавов, направление закрутки и вклад старого звёздного балджа.
  const spiralTypes = [[2,3.85,1.],[3,-3.15,.59],[2,5.25,1.19],[4,-4.32,.42],[2,-3.47,.80],[3,4.76,.73]];
  function buildGalaxy(source, index) {
    const stars = [];
    const shape = spiralTypes[index % spiralTypes.length];
    for (let i=0; i<31000; i++) {
      const bulge = random() < .18*shape[2];
      const cloud = random() < .016;
      const r = bulge ? .22*random()**1.45 : .06+1.01*Math.sqrt(random()*random());
      const trail = random();
      const arm = (i%shape[0])*tau/shape[0] + shape[1]*Math.log(1.+3.1*r);
      const angle = bulge || trail < .24 ? tau*random() : arm+normal()*(.09+.10*r)+.105*Math.sin(r*22.4+index);
      const y = normal()*(bulge ? .045*(1.-r) : .014+.014*r);
      let size, hue, energy;
      if (cloud) {
        size = -(.007+.012*random());
        hue = [.97,.48,.41];
        energy = bulge ? .06 : .26*(1.-.45*r);
      } else {
        size = .00065+.0028*random()**2;
        hue = bulge ? [1.,.82,.62] : spectral[Math.floor(random()*4)];
        energy = .17+1.6*random()**3;
      }
      stars.push(r*Math.cos(angle), y, r*Math.sin(angle), size, ...hue.map(v=>v*energy));
    }
    const batch = spritesBatch(stars, source.center, source.axis || fallbackAxis, source.radius, true);
    batch.morphology = shape;
    return batch;
  }
  const galaxies = world.galaxies.map(buildGalaxy);

  // Икосфера даёт равномерные треугольники при обеих детализациях камня.
  function stoneMesh(subdivisions) {
    const golden = (1+Math.sqrt(5))/2;
    const points = [[-1,golden,0],[1,golden,0],[-1,-golden,0],[1,-golden,0],[0,-1,golden],[0,1,golden],
      [0,-1,-golden],[0,1,-golden],[golden,0,-1],[golden,0,1],[-golden,0,-1],[-golden,0,1]].map(unit);
    const faces = [[0,11,5],[0,5,1],[0,1,7],[0,7,10],[0,10,11],[1,5,9],[5,11,4],[11,10,2],[10,7,6],
      [7,1,8],[3,9,4],[3,4,2],[3,2,6],[3,6,8],[3,8,9],[4,9,5],[2,4,11],[6,2,10],[8,6,7],[9,8,1]];
    const data = [];
    function midpoint(a,b) { return unit(a.map((value,i)=>(value+b[i])*.5)); }
    function split(a,b,c,level) {
      if (!level) { data.push(...a,...b,...c); return; }
      const ab = midpoint(a,b), bc = midpoint(b,c), ca = midpoint(c,a);
      split(a,ab,ca,level-1); split(b,bc,ab,level-1); split(c,ca,bc,level-1); split(ab,bc,ca,level-1);
    }
    for (const [a,b,c] of faces) { split(points[a],points[b],points[c],subdivisions); }
    return {buffer:upload(data), vertices:data.length/3};
  }
  const meshes = [stoneMesh(1), stoneMesh(2)];
  const belts = world.belts.map(source => {
    const data = [];
    const count = 430;
    for (let i=0; i<count; i++) {
      const lane = random() < .64 ? .93 : 1.13;
      data.push(lane+.062*normal(), tau*random(), .046*normal(),
        source.radius*(.003+.026*random()**5), .7+.65*random(), .42+.5*random(), .69+.54*random(), tau*random());
    }
    const instances = upload(data);
    const levels = meshes.map(mesh => {
      const array = newArray();
      gl.bindBuffer(gl.ARRAY_BUFFER, mesh.buffer);
      attribute(0,3,3,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER, instances);
      attribute(1,4,8,0,1); attribute(2,4,8,4,1);
      return {array, vertices:mesh.vertices};
    });
    return {...source, disk:diskFrame(source.axis || fallbackAxis), levels, count};
  });
  gl.bindVertexArray(null);
  gl.bindBuffer(gl.ARRAY_BUFFER, null);

  function setCamera(uniforms, frame) {
    gl.uniformMatrix3fv(uniforms.basis,false,frame.basis);
    gl.uniform3fv(uniforms.origin,frame.origin);
    gl.uniform2f(uniforms.projection,frame.focal*frame.height/frame.width,frame.focal);
  }
  function setDisk(uniforms, batch, angle) {
    gl.uniform3fv(uniforms.center,batch.center);
    gl.uniformMatrix3fv(uniforms.disk,false,batch.disk);
    gl.uniform1f(uniforms.radius,batch.radius);
    gl.uniform1f(uniforms.phase,angle);
  }
  function outsideView(batch, frame) {
    const dx = batch.center[0]-frame.origin[0];
    const dy = batch.center[1]-frame.origin[1];
    const dz = batch.center[2]-frame.origin[2];
    const view = frame.basis;
    const depth = dx*view[6]+dy*view[7]+dz*view[8];
    const bounds = batch.radius*1.55;
    if (depth < -bounds) { return true; }
    const horizontal = frame.focal*frame.height/frame.width;
    const x = Math.abs(dx*view[0]+dy*view[1]+dz*view[2]);
    const y = Math.abs(dx*view[3]+dy*view[4]+dz*view[5]);
    return x*horizontal-depth > bounds*Math.hypot(1,horizontal)
        || y*frame.focal-depth > bounds*Math.hypot(1,frame.focal);
  }
  const particleLevels = [.46,.73,1.];
  const beltLevels = [.42,.74,1.];
  const volumeSamples = [10,18,28];
  const fields = [starField];
  return {
    draw(frame) {
      const lod = frame.quality;
      gl.enable(gl.DEPTH_TEST);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      gl.disable(gl.BLEND);
      gl.useProgram(rockProgram);
      setCamera(rocks,frame);
      gl.uniform1f(rocks.age,frame.time);
      gl.uniform3fv(rocks.lamp,world.lightPosition || [0,0,0]);
      for (const belt of belts) {
        if (outsideView(belt,frame)) { continue; }
        const distance = Math.hypot(...belt.center.map((v,i)=>v-frame.origin[i]));
        const mesh = belt.levels[lod > 0 && distance < belt.radius*2.7 ? 1 : 0];
        setDisk(rocks,belt,frame.time*.0035);
        gl.bindVertexArray(mesh.array);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, mesh.vertices, Math.floor(belt.count*beltLevels[lod]));
      }
      gl.depthMask(false);
      gl.enable(gl.BLEND);
      gl.blendEquation(gl.FUNC_ADD);
      gl.blendFunc(gl.ONE,gl.ONE);
      gl.useProgram(spriteProgram);
      setCamera(sprites,frame);
      gl.uniform2f(sprites.viewport,frame.width,frame.height);
      function drawSprites(batch, angle, gain = 1, vortex = 0) {
        setDisk(sprites,batch,angle);
        gl.uniform1f(sprites.vortex,vortex);
        gl.uniform1i(sprites.galaxy,batch.galactic ? 1 : 0);
        if (batch.galactic) { gl.uniform3fv(sprites.morphology,batch.morphology); }
        gl.uniform1f(sprites.densityGain,batch.galactic ? gain/particleLevels[lod] : .78);
        gl.bindVertexArray(batch.array);
        gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.floor(batch.count*particleLevels[lod]));
      }
      for (const field of fields) { drawSprites(field,0); }
      for (const [index,batch] of galaxies.entries()) {
        if (outsideView(batch,frame)) { continue; }
        const angle = frame.time*.0028;
        gl.useProgram(gasProgram);
        setCamera(gas,frame);
        setDisk(gas,batch,angle);
        gl.uniform2f(gas.viewport,frame.width,frame.height);
        gl.uniform1i(gas.samples,volumeSamples[lod]);
        gl.uniform1f(gas.variant,index);
        const highlight = world.galaxies[index].highlight || 0;
        const vortex = frame.target === index ? frame.vortex : 0;
        gl.uniform1f(gas.highlight,highlight);
        gl.uniform1f(gas.vortex,vortex);
        gl.uniform3fv(gas.morphology,batch.morphology);
        gl.bindVertexArray(null);
        gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
        gl.blendFunc(gl.ONE,gl.ONE);
        gl.useProgram(spriteProgram);
        drawSprites(batch,angle,1+.42*highlight,vortex);
      }
      gl.bindVertexArray(null);
      gl.useProgram(null);
      gl.disable(gl.BLEND);
      gl.blendFunc(gl.ONE,gl.ZERO);
      gl.depthMask(true);
      gl.depthFunc(gl.LESS);
    },
    dispose() {
      for (const array of arrays) { gl.deleteVertexArray(array); }
      for (const buffer of buffers) { gl.deleteBuffer(buffer); }
      gl.deleteProgram(spriteProgram);
      gl.deleteProgram(gasProgram);
      gl.deleteProgram(rockProgram);
    },
  };
}
