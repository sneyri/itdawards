'use strict';

// Одна система координат для геометрии, газа, гравитации и навигации.
function createUniverse() {
  const galaxies = [
    {center:[24,-6,-252],radius:82,axis:[.27,.64,.78]},
    {center:[267,72,-12],radius:74,axis:[.2,.92,.35]},
    {center:[48,-78,285],radius:86,axis:[-.7,.32,.65]},
  ];
  return {
    galaxies,
    holes:[{center:[-162,-37,-94],radius:19,axis:[-.23,.94,.24]}],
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
    uniform sampler2D uPilot;
    uniform float uVisitor;
    uniform float uHighlight;
    uniform vec4 uHole[1];
    uniform vec3 uPole[1];
  ` + gravityGLSL + `
    // Ближняя точка пересечения луча с корпусом или стеклянным куполом.
    float intersectShell(vec3 origin, vec3 ray, vec3 radii) {
      vec3 o = origin/radii;
      vec3 d = ray/radii;
      float a = dot(d,d);
      float b = dot(o,d);
      float discriminant = b*b-a*(dot(o,o)-1.);
      if (discriminant <= 0.) return 1e5;
      return (-b-sqrt(discriminant))/a;
    }

    vec3 passingShip(vec3 sky, vec3 ray) {
      vec3 forward = normalize(uHole[0].xyz);
      vec3 right = normalize(cross(forward,vec3(0,1,0)));
      vec3 up = cross(right,forward);
      float drift = sin(.91*uTime);
      float altitude = .298+.018*cos(1.43*uTime);
      vec3 route = forward+right*(-.105+.024*drift)+up*altitude;
      vec3 center = route*(147./(1.+6.*uVisitor));
      vec3 delta = center-uOrigin;
      float depth = dot(delta,ray);
      if (depth <= 0. || length(delta-ray*depth)>3.4) return sky;

      vec3 front = -normalize(route);
      vec3 side = normalize(cross(up,front));
      vec3 vertical = cross(front,side);
      float bank = .11*drift;
      vec3 wing = cos(bank)*side+sin(bank)*vertical;
      vec3 upright = cross(front,wing);
      float pitch = .17+.04*cos(.7*uTime);
      vec3 normal = cos(pitch)*upright+sin(pitch)*front;
      mat3 local = transpose(mat3(wing,normal,cross(wing,normal)));
      vec3 origin = local*(-delta/3.25);
      vec3 direction = local*ray;
      vec3 cabin = vec3(0,.16,0);
      vec3 hull = vec3(1,.19,1);
      float body = intersectShell(origin,direction,hull);
      float glass = intersectShell(origin-cabin,direction,vec3(.54));
      if (origin.y + direction.y*glass < cabin.y) glass = 1e5;
      if (min(body,glass)>=1e5) return sky;
      vec3 point = origin+direction*min(body,glass);
      vec3 light = normalize(vec3(.68,-.46,.63));
      vec3 color;
      if (glass < body) {
        vec3 n = normalize(point-cabin);
        vec2 face = vec2(.56,.91)+vec2(.52,-.83)*n.xy;
        vec3 photo = textureLod(uPilot,face,log2(max(1.,420.*depth/(uSize.y*uFocal)))).rgb;
        float outline = length((face-vec2(.56,.49))/vec2(.31,.38));
        float fur = smoothstep(.075,.19,photo.g-photo.r)*(1.-smoothstep(.88,1.18,outline));
        float mask = max(1.-smoothstep(.74,.97,outline),fur);
        float rim = pow(1.-clamp(dot(n,-direction),0.,1.),2.);
        color = mix(vec3(.006,.019,.027),photo*photo*1.12,mask);
        color += vec3(.24,.55,.72)*rim+vec3(.10,.18,.23)*smoothstep(.74,.99,n.y);
        color += vec3(1.,.71,.39)*pow(max(0.,dot(n,normalize(vec3(.74,.53,.42)))),38.);
      } else {
        vec3 n = normalize(point/(hull*hull));
        float metal = .024+.21*max(0.,dot(n,light));
        metal += .75*pow(max(0.,dot(n,normalize(light-direction))),16.);
        color = vec3(.58,.68,.78)*metal;
        float seam = abs(point.y);
        color += vec3(.24,.32,.38)*smoothstep(.135,.16,point.y);
        color += vec3(.25,.19,.12)*exp(-180.*abs(point.y-.112));
        float lamps = smoothstep(.49,.95,cos(24.*atan(point.x,point.z)+2.*uTime));
        color += vec3(1.,.54,.18)*(.19+2.6*lamps)*(1.-smoothstep(.012,.036,seam));
        color += vec3(.25,.68,.92)*smoothstep(.138,.185,-point.y);
      }
      return mix(sky,color,smoothstep(0.,.16,uVisitor));
    }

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
      if (uVisitor > .001) color = passingShip(color,ray);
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
