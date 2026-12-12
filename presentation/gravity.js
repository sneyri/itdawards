'use strict';

// Сопутствующие текстуры содержат исходный линейный HDR-кадр и его глубину.
// Интегрирование идёт в локальных единицах GM/c², поэтому масштаб мира произволен.
const gravityGLSL = `
const float gravPi = 3.14159265359;
const float gravCritical = 5.196152423;

float gravHash(vec3 position) {
  position = fract(position * vec3(.1031, .11369, .13787));
  position += dot(position, position.yzx + 19.19);
  return fract((position.x + position.y) * position.z);
}

float gravNoise(vec3 position) {
  vec3 cell = floor(position);
  vec3 f = fract(position);
  f = f * f * (3.0 - 2.0 * f);
  vec3 stepX = vec3(1, 0, 0);
  vec3 stepY = vec3(0, 1, 0);
  vec3 stepZ = vec3(0, 0, 1);
  return mix(
    mix(mix(gravHash(cell), gravHash(cell + stepX), f.x),
        mix(gravHash(cell + stepY), gravHash(cell + stepX + stepY), f.x), f.y),
    mix(mix(gravHash(cell + stepZ), gravHash(cell + stepZ + stepX), f.x),
        mix(gravHash(cell + stepZ + stepY), gravHash(cell + 1.0), f.x), f.y), f.z);
}

float gravDepth(vec2 uv) {
  float z = textureLod(uDepth, uv, 0.0).r;
  return .1 / max(.000001, 1.0 - z);
}

// Луч, который вышел за поле камеры, не может обратиться к экранной текстуре.
// Дальний фон в этом случае привязан к направлению в мире и не тянет край кадра.
vec3 gravDistant(vec3 direction) {
  vec3 coord = direction * 390.0;
  vec3 cell = floor(coord);
  float strength = gravHash(cell);
  float distanceToStar = length(fract(coord) - .5);
  float star = max(0.0, 1.0 - distanceToStar * 5.8) * smoothstep(.67, .99, strength);
  return vec3(.002, .003, .006) + star * vec3(.21, .24, .29);
}

vec3 gravBackground(vec3 direction, float lensDepth, vec3 original, float impact) {
  // Кадр — ограниченное окно направлений. Убывает вклад выбранного пикселя,
  // а его координаты остаются на рассчитанном луче: сжатие координат к рамке
  // превращает дугу туманности в прямую и вытягивает звёзды вдоль границы.
  float skyMix = smoothstep(15.0, 25.0, impact);
  vec3 unavailable = mix(gravDistant(direction), original, skyMix);
  float forward = dot(direction, uBasis[2]);
  if (forward <= .001) { return unavailable; }
  vec2 slope = vec2(dot(direction, uBasis[0]), dot(direction, uBasis[1])) / forward;
  vec2 uv = .5 + .5 * uFocal * slope * vec2(uSize.y / uSize.x, 1);
  vec2 edge = min(uv, 1.0 - uv);
  if (min(edge.x, edge.y) <= 0.0) { return unavailable; }
  float sourceDepth = gravDepth(uv);
  if (sourceDepth < lensDepth) { return original; }
  vec2 coverage = smoothstep(vec2(0), vec2(.105), edge);
  vec3 resolved = textureLod(uScene, uv, 0.0).rgb;
  return mix(unavailable, resolved, coverage.x * coverage.y);
}

// Разные орбиты вращаются с разными периодами. Шум вычисляется на окружности,
// чтобы на плазме не появлялся шов при полном обороте камеры.
vec4 gravPlasma(vec3 radial, vec3 axis, vec3 toObserver, float r, float footprint) {
  float inner = smoothstep(5.85, 7.5, r);
  float outer = 1.0 - smoothstep(17.0, 22.0, r);
  vec3 reference = abs(axis.z) < .85 ? vec3(0, 0, 1) : vec3(0, 1, 0);
  vec3 equatorX = normalize(cross(axis, reference));
  vec3 equatorY = cross(axis, equatorX);
  vec2 longitude = normalize(vec2(dot(radial, equatorX), dot(radial, equatorY)) + 1e-8);
  float logRadius = log(r / 6.0);
  // Соседние слои обгоняют друг друга, не растягивая шум со временем.
  float speed = .68 * pow(7.0 / r, 1.5);
  float phase = logRadius * 4.3 - uTime * .29 - .64*sin(uTime*speed + logRadius*3.0);
  float cc = cos(phase), ss = sin(phase);
  vec2 orbitPoint = mat2(cc, ss, -ss, cc) * longitude;
  vec3 flow = vec3(2.2 * orbitPoint, 7.0 * logRadius);
  float eddy = gravNoise(flow);
  float curl = gravNoise(flow * 2.4 + vec3(eddy * 1.9, eddy, .8));
  float turbulent = .60 * eddy + .40 * curl;
  float streaks = logRadius * 142.0 + 8.2 * eddy + 3.2 * curl;
  float fine = 1.0 - smoothstep(.012, .075, footprint);
  float filament = sin(streaks) * .20 * fine;
  if (uQuality > 0) {
    float grain = gravNoise(flow * 8.4 + vec3(curl * 3.5, eddy, curl));
    turbulent += .24 * (grain - .5) * fine;
    filament += .14 * fine * sin(2.2 * streaks + 7.0 * grain);
  }
  float azimuth = atan(longitude.y,longitude.x);
  float wave = cos(3.*azimuth - 1.74*uTime + 11.*logRadius + 2.4*eddy);
  float wake = cos(5.*azimuth - 1.26*uTime - 8.*logRadius + 3.*curl);
  float turbulence = exp(3.55*(turbulent-.54) + filament + .48*wave + .29*wake);
  vec3 velocity = normalize(cross(axis, radial) + 1e-8);
  float shift = sqrt(max(.12, 1.0 - 3.0 / r)) /
    (1.0 - .88 * dot(velocity, toObserver) / sqrt(max(r - 2.0, 1.0)));
  float dissipated = inner * pow(7.0 / r, 2.8);
  float heat = clamp(.13 + dissipated * .85 + .21 * (shift - .82), 0.0, 1.0);
  vec3 spectrum = mix(vec3(1.0, .40, .15), vec3(1.0, .95, .86), heat);
  vec3 radiance = spectrum * (8.1 * dissipated * turbulence) *
                  vec3(shift * shift, pow(shift, 3.2), pow(shift, 4.1));
  float opacity = outer * inner * (.87 + .11 * turbulent);
  return vec4(radiance, opacity);
}

// Состояние луча — обратный радиус u и du/dφ. Уравнение Шварцшильда
// d²u/dφ² = 3u²-u изгибает сам луч и даёт повторные изображения обратной
// стороны одного и того же диска, в том числе при смене стороны наблюдения.
vec2 gravDerivative(vec2 state) {
  return vec2(state.y, state.x * (3.0 * state.x - 1.0));
}

vec2 gravStep(vec2 state, float stepSize) {
  vec2 first = gravDerivative(state);
  vec2 second = gravDerivative(state + .5 * stepSize * first);
  vec2 third = gravDerivative(state + .5 * stepSize * second);
  vec2 fourth = gravDerivative(state + stepSize * third);
  return state + (stepSize / 6.0) * (first + 2.0 * second + 2.0 * third + fourth);
}

vec3 lens(vec3 color, vec3 origin, vec3 ray, vec3 center, float radius, vec3 axis) {
  vec3 fromHole = origin - center;
  float observerRadius = max(length(fromHole), .001);
  float mass = radius / gravCritical;
  if (observerRadius < 2.02 * mass) { return vec3(0); }
  vec3 observer = fromHole / observerRadius;
  float facing = dot(ray, observer);
  if (facing >= 0.0 && observerRadius > 24.0 * mass) { return color; }
  float u0 = mass / observerRadius;
  float sinAngle = length(cross(ray, observer));
  float impact = sinAngle / (u0 * sqrt(max(.0001, 1.0 - 2.0 * u0)));
  if (impact >= 30.0) { return color; }
  float obstacleDepth = gravDepth(gl_FragCoord.xy / uSize);
  float centerDepth = dot(center - origin, uBasis[2]);
  if (obstacleDepth < centerDepth - 22.0 * mass) { return color; }
  vec3 tangent = ray - facing * observer;
  tangent = sinAngle > .00001 ? tangent / sinAngle : uBasis[0];
  vec3 weakDirection = ray;
  if (impact > 14.0 && obstacleDepth >= centerDepth) {
    // Вне диска достаточно слабополевого предела; на краю области усиление
    // линзы непрерывно падает до нуля, сохраняя исходные пиксели.
    float deflection = (1.0 - smoothstep(14.0, 30.0, impact)) * 2.0 * (1.0 - facing) / impact;
    vec3 inward = normalize(facing * ray - observer);
    weakDirection = normalize(ray + deflection * inward);
  }
  if (impact > 24.0) {
    if (obstacleDepth < centerDepth) { return color; }
    return gravBackground(weakDirection, centerDepth, color, impact);
  }

  axis = normalize(axis);
  float side = dot(observer, axis);
  float rise = dot(tangent, axis);
  float planeCrossing = atan(-side, rise + 1e-9);
  planeCrossing = mod(planeCrossing + gravPi, gravPi);
  // Тонкая фотосфера имеет конечную высоту. Спереди и сзади видны разные
  // её стороны; это особенно существенно при наблюдении почти вдоль диска.
  float thickness = .037;
  float amplitude = length(vec2(side, rise));
  if (amplitude > thickness) {
    float halfAngle = asin(thickness / amplitude);
    if (abs(side) < thickness) {
      float nearestMidplane = mod(planeCrossing + .5 * gravPi, gravPi) - .5 * gravPi;
      planeCrossing = max(.001, nearestMidplane + halfAngle);
    } else {
      planeCrossing = max(.001, planeCrossing - halfAngle);
    }
  }
  float grazing = 1.0 - smoothstep(.032, .10, abs(side));
  float pixelImpact = 2.0 * observerRadius / (max(1.0, uSize.y) * uFocal * mass);
  float stepSize = uQuality == 0 ? .225 : (uQuality == 1 ? .17 : .132);
  stepSize *= clamp(impact, .001, 1.0);
  vec2 state = vec2(u0, -facing * u0 * sqrt(1.0 - 2.0 * u0) / max(.00001, sinAngle));
  float angle = 0.0;
  vec3 emission = vec3(0);
  float transmission = 1.0;
  // При скользящем взгляде пройдём через ближнюю половину газового слоя.
  // Все точки лежат на непрерывном хордовом отрезке; столбчатых границ
  // отдельных орбит на тонком ребре диска при таком интегрировании нет.
  if (grazing > 0.0) {
    vec3 localOrigin = fromHole / mass;
    float closest = -dot(localOrigin, ray);
    float closestRadius = length(cross(localOrigin, ray));
    float chord = sqrt(max(0.0, 484.0 - closestRadius * closestRadius));
    float start = max(0.0, closest - chord);
    float stop = max(start, closest > 0.0 ? closest : closest + chord);
    int layers = uQuality == 0 ? 8 : 14;
    float lengthStep = (stop - start) / float(layers);
    for (int layer = 0; layer < 14; layer++) {
      if (layer >= layers || lengthStep <= 0.0) { break; }
      float travel = start + (float(layer) + .5) * lengthStep;
      vec3 point = localOrigin + ray * travel;
      float r = length(point);
      if (r <= 5.85 || r >= 22.0) { continue; }
      vec3 radial = point / r;
      float height = dot(radial, axis) / .026;
      float density = exp(-1.6 * height * height);
      if (density < .005 || mass * travel * dot(ray, uBasis[2]) >= obstacleDepth) { continue; }
      vec4 plasma = gravPlasma(radial, axis, observer, r, pixelImpact / r);
      float absorption = grazing * (1.0 - exp(-.32 * lengthStep * density)) * plasma.a;
      emission += transmission * plasma.rgb * absorption;
      transmission *= 1.0 - absorption;
    }
  }
  bool captured = false;
  bool escaped = false;
  for (int stepIndex = 0; stepIndex < 65; stepIndex++) {
    vec2 next = gravStep(state, stepSize);
    float nextAngle = angle + stepSize;
    if (planeCrossing >= angle && planeCrossing < nextAngle) {
      float weight = clamp((planeCrossing - angle) / stepSize, 0.0, 1.0);
      float slope = next.x - state.x;
      float correction = mix(stepSize * state.y - slope, slope - stepSize * next.y, weight);
      float invR = mix(state.x, next.x, weight) + weight * (1.0 - weight) * correction;
      float phase = angle + weight * stepSize;
      if (invR > 1.0 / 22.0 && invR < 1.0 / 5.85) {
        float r = 1.0 / invR;
        vec3 radial = cos(phase) * observer + sin(phase) * tangent;
        float depth = centerDepth + mass * r * dot(radial, uBasis[2]);
        if (depth < obstacleDepth) {
          vec4 plasma = gravPlasma(radial, axis, observer, r, pixelImpact / r);
          if (phase < 1.3) { plasma.a *= 1.0 - grazing; }
          emission += transmission * plasma.rgb * plasma.a;
          transmission *= 1.0 - plasma.a;
        }
      }
      planeCrossing += gravPi;
    }
    if (next.x >= .49) { captured = true; break; }
    if (next.x <= 0.0) {
      angle += stepSize * state.x / max(1e-12, state.x - next.x);
      escaped = true;
      break;
    }
    angle = nextAngle;
    state = next;
  }
  vec3 background = color;
  if (obstacleDepth > centerDepth - 2.0 * mass) {
    if (captured || !escaped) {
      background = vec3(.00016, .00019, .00027);
    } else {
      vec3 direction = cos(angle) * observer + sin(angle) * tangent;
      direction = normalize(mix(direction, weakDirection, smoothstep(14.0, 24.0, impact)));
      background = gravBackground(direction, centerDepth, color, impact);
    }
    float filterWidth = max(.018, .60 * pixelImpact);
    float photonBand = exp(-abs(impact - gravCritical) / filterWidth) * .043 / filterWidth;
    float gain = .6 + .4 * dot(cross(axis, observer), tangent);
    emission += transmission * photonBand * gain * vec3(1.5, .99, .61);
  }
  // Рассеянный свет над диском и мягкая кайма вокруг фотонного кольца.
  float b = impact/gravCritical;
  float height = abs(dot(fromHole-ray*dot(ray,fromHole),axis))/radius;
  float haze = exp(-.95*height-.45*b)*exp(-.28*height*height);
  float halo = exp(-2.8*abs(b-1.23));
  float visibility = smoothstep(.76,1.12,b)*(1.-smoothstep(3.1,4.55,b));
  emission += vec3(1.,.60,.31)*(.41*haze+.13*halo)*visibility;
  float veil = exp(-2.6*height)*exp(-.51*b*b);
  emission += vec3(.24,.21,.17)*veil*smoothstep(2.2,6.,observerRadius/radius*3.);
  return emission + transmission * background;
}
`;
