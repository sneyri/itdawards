'use strict';

// Одна система координат для геометрии, газа, гравитации и навигации.
function createUniverse() {
  const galaxies = [
    {center:[24,-6,-252],radius:82,axis:[.27,.64,.78]},
    {center:[267,72,-12],radius:74,axis:[.2,.92,.35]},
    {center:[48,-78,285],radius:86,axis:[-.7,.32,.65]},
    {center:[-197,123,136],radius:72,axis:[-.85,.41,.19]},
  ];
  return {
    galaxies,stops:galaxies,
    holes:[{center:[-162,-37,-94],radius:16,axis:[.02,.98,-.20]}],
    belts:[],lightPosition:[-310,180,-25],
  };
}

const spaceVertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID<<1)&2,gl_VertexID&2);
  uv = p;
  gl_Position = vec4(p*2.-1.,0.,1.);
}`;

const spaceUniforms = `#version 300 es
precision highp float;
precision highp int;
in vec2 uv;
out vec4 outColor;
uniform mat3 uBasis;
uniform vec3 uOrigin;
uniform vec2 uSize;
uniform float uTime;
uniform float uFocal;
uniform int uQuality;
vec3 cameraRay(){
  vec2 p = uv*2.-1.;
  return normalize(uBasis*vec3(p.x*uSize.x/uSize.y,p.y,uFocal));
}
`;

function spaceLensShader() {
  return spaceUniforms + `
    uniform sampler2D uScene;
    uniform sampler2D uDepth;
    uniform float uHighlight;
    uniform vec4 uHole[1];
    uniform vec3 uPole[1];
  ` + gravityGLSL + `
    void main() {
      vec3 ray = cameraRay();
      vec3 color = texture(uScene,uv).rgb;
      for (int i=0;i<1;i++){
        vec3 relative = uHole[i].xyz-uOrigin;
        float projection = dot(relative,ray);
        float radius = uHole[i].w;
        vec3 diff = relative-ray*projection;
        if(projection>0. && dot(diff,diff)<radius*radius*64.) {
          color = lens(color,uOrigin,ray,uHole[i].xyz,radius,normalize(uPole[i]));
          color *= 1.+.38*uHighlight*(1.-smoothstep(2.,5.,length(diff)/radius));
        }
      }
      outColor = vec4(color,1.);
    }`;
}

const lightFragment = spaceUniforms + `
uniform sampler2D uScene;
uniform vec2 uStep;
uniform bool uExtract;
void main(){
  vec3 sum = vec3(0);
  for(int i=-5;i<=5;i++){
    vec3 c = texture(uScene,uv+float(i)*uStep).rgb;
    float peak = max(c.r,max(c.g,c.b));
    if(uExtract) c *= smoothstep(.55,1.9,peak);
    sum += min(c,vec3(16.))*exp(-float(i*i)*.105);
  }
  outColor = vec4(sum*.185,1.);
}`;

const gradeFragment = spaceUniforms + `
uniform sampler2D uScene;
uniform sampler2D uGlow;
uniform float uExposure;
uniform float uWarp;
void main(){
  vec3 linear = texture(uScene,uv).rgb;
  vec3 glow = texture(uGlow,uv).rgb;
  vec2 p = uv-.5;
  if (uWarp > .001) {
    vec3 streaks = vec3(0.);
    for(int i=0;i<14;i++){
      streaks += texture(uScene,uv-p*(float(i)/14.)*.48*uWarp).rgb;
    }
    linear = mix(linear,streaks/14.,.78*uWarp);
  }
  vec3 light = linear+.17*glow;
  light = mix(light,vec3(dot(light,vec3(.2126,.7152,.0722))),.22);
  vec3 x = max(vec3(0.),light*.82*uExposure*(1.-.48*dot(p,p)));
  vec3 film = x*(2.51*x+.03)/(x*(2.43*x+.59)+.14);
  float dither = fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5;
  outColor = vec4(pow(clamp(film,0.,1.),vec3(.4545))+dither/255.,1.);
}`;
