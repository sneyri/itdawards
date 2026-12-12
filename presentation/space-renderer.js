'use strict';

function createSpaceRenderer(canvas,world) {
  const gl = canvas.getContext('webgl2',{
    alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',
  });
  if (!gl) { throw new Error('Для полёта нужен WebGL 2'); }
  const hdr = gl.getExtension('EXT_color_buffer_float');
  const textures = [];
  const programs = [];
  const buffers = [];
  const locations = new Map();

  function program(vertex,fragment) {
    const handle = gl.createProgram();
    for (const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader,source);
      gl.compileShader(shader);
      gl.attachShader(handle,shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(handle);
    if (!gl.getProgramParameter(handle,gl.LINK_STATUS)) {
      const errors = gl.getAttachedShaders(handle).map(shader=>gl.getShaderInfoLog(shader));
      gl.deleteProgram(handle);
      throw new Error('Ошибка шейдера: ' + errors.join(' '));
    }
    return handle;
  }

  function pass(fragment) {
    const handle = program(spaceVertex,fragment);
    programs.push(handle);
    const uniforms = {};
    for (let i=0;i<gl.getProgramParameter(handle,gl.ACTIVE_UNIFORMS);i++) {
      const {name} = gl.getActiveUniform(handle,i);
      uniforms[name.replace('[0]','')] = gl.getUniformLocation(handle,name);
    }
    locations.set(handle,uniforms);
    return handle;
  }

  function texture(type,filter) {
    const handle = gl.createTexture();
    textures.push(handle);
    gl.bindTexture(type,handle);
    gl.texParameteri(type,gl.TEXTURE_MIN_FILTER,filter);
    gl.texParameteri(type,gl.TEXTURE_MAG_FILTER,filter);
    if (type === gl.TEXTURE_2D) {
      gl.texParameteri(type,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(type,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    }
    return handle;
  }

  function target(depth = false) {
    const buffer = gl.createFramebuffer();
    const color = texture(gl.TEXTURE_2D,gl.LINEAR);
    buffers.push(buffer);
    return {buffer,color,depth:depth ? texture(gl.TEXTURE_2D,gl.NEAREST) : null};
  }
  const scene = target(true);
  const lensed = target();
  const streak = target();
  const glow = target();
  const portrait = new Image();
  portrait.src = pilotPortrait;
  const pilot = texture(gl.TEXTURE_2D,gl.LINEAR);
  let uploaded = false;
  function allocate(layer,width,height) {
    layer.width = Math.max(1,Math.round(width));
    layer.height = Math.max(1,Math.round(height));
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.buffer);
    gl.bindTexture(gl.TEXTURE_2D,layer.color);
    gl.texImage2D(gl.TEXTURE_2D,0,hdr ? gl.RGBA16F : gl.RGBA8,layer.width,layer.height,0,
      gl.RGBA,hdr ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,layer.color,0);
    if (layer.depth) {
      gl.bindTexture(gl.TEXTURE_2D,layer.depth);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.DEPTH_COMPONENT24,layer.width,layer.height,0,
        gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
      gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.TEXTURE_2D,layer.depth,0);
    }
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) !== gl.FRAMEBUFFER_COMPLETE) {
      throw new Error('Недостаточно ресурсов для кадра');
    }
  }

  let stars;
  function dispose() {
    stars?.dispose();
    for (const buffer of buffers) { gl.deleteFramebuffer(buffer); }
    for (const handle of textures) { gl.deleteTexture(handle); }
    for (const handle of programs) { gl.deleteProgram(handle); }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.useProgram(null);
    canvas.width = canvas.height = 1;
  }
  let lens,blur,grade;
  try {
    lens = pass(spaceLensShader());
    blur = pass(lightFragment);
    grade = pass(gradeFragment);
    stars = createStardust(gl,program,world);
  } catch (reason) {
    dispose();
    throw reason;
  }

  let previousQuality = -1;
  function resize({width,height,quality}) {
    if (canvas.width === width && canvas.height === height && quality === previousQuality) { return; }
    previousQuality = quality;
    canvas.width = width;
    canvas.height = height;
    allocate(scene,width,height);
    allocate(lensed,width,height);
    allocate(streak,width*.25,height*.25);
    allocate(glow,width*.25,height*.25);
  }

  function bind(location,unit,source,type = gl.TEXTURE_2D) {
    gl.activeTexture(gl.TEXTURE0+unit);
    gl.bindTexture(type,source);
    gl.uniform1i(location,unit);
  }
  function use(shader,layer,frame) {
    const uniforms = locations.get(shader);
    gl.bindFramebuffer(gl.FRAMEBUFFER,layer.buffer);
    gl.viewport(0,0,layer.width,layer.height);
    gl.useProgram(shader);
    if (uniforms.uOrigin) { gl.uniform3fv(uniforms.uOrigin,frame.origin); }
    if (uniforms.uTime) { gl.uniform1f(uniforms.uTime,frame.time); }
    if (uniforms.uSize) { gl.uniform2f(uniforms.uSize,layer.width,layer.height); }
    if (uniforms.uBasis) { gl.uniformMatrix3fv(uniforms.uBasis,false,frame.basis); }
    if (uniforms.uFocal) { gl.uniform1f(uniforms.uFocal,frame.focal); }
    if (uniforms.uQuality) { gl.uniform1i(uniforms.uQuality,frame.quality); }
    return uniforms;
  }

  const holes = world.holes.flatMap(hole=>[...hole.center,hole.radius]);
  const poles = world.holes.flatMap(hole=>hole.axis);

  const quad = ()=>gl.drawArrays(gl.TRIANGLES,0,3);
  function draw(frame) {
    resize(frame);
    gl.disable(gl.BLEND);
    gl.bindFramebuffer(gl.FRAMEBUFFER,scene.buffer);
    gl.viewport(0,0,scene.width,scene.height);
    gl.depthMask(true);
    gl.clearColor(.0004,.0007,.0016,1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    stars.draw(frame);
    gl.bindVertexArray(null);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    let params = use(lens,lensed,frame);
    if (!uploaded && portrait.complete && portrait.naturalWidth) {
      gl.bindTexture(gl.TEXTURE_2D,pilot);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,portrait);
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
      uploaded = true;
    }
    gl.uniform1f(params.uVisitor,uploaded ? frame.visitor : 0);
    bind(params.uPilot,2,uploaded ? pilot : scene.color);
    gl.uniform1f(params.uHighlight,world.holes[0].highlight || 0);
    bind(params.uScene,0,scene.color);
    bind(params.uDepth,1,scene.depth);
    gl.uniform4fv(params.uHole,holes);
    gl.uniform3fv(params.uPole,poles);
    quad();

    params = use(blur,streak,frame);
    bind(params.uScene,0,lensed.color);
    gl.uniform2f(params.uStep,1/streak.width,0);
    gl.uniform1i(params.uExtract,1);
    quad();
    params = use(blur,glow,frame);
    bind(params.uScene,0,streak.color);
    gl.uniform2f(params.uStep,0,1/glow.height);
    gl.uniform1i(params.uExtract,0);
    quad();

    params = use(grade,{buffer:null,width:frame.width,height:frame.height},frame);
    bind(params.uScene,0,lensed.color);
    bind(params.uGlow,1,glow.color);
    gl.uniform1f(params.uWarp,frame.warp || 0);
    gl.uniform1f(params.uExposure,frame.exposure);
    quad();
  }
  return {draw,dispose};
}
