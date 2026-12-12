'use strict';

const planetsGLSL = `
float pbHash(vec3 p) {
    p = fract(p * vec3(.1031, .11369, .13787));
    p += dot(p, p.yzx + 19.19);
    return fract((p.x + p.y) * p.z);
}

float pbNoise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    vec4 corners = vec4(pbHash(i), pbHash(i + vec3(0,1,0)),
                        pbHash(i + vec3(0,0,1)), pbHash(i + vec3(0,1,1)));
    vec3 ix = i + vec3(1,0,0);
    vec4 row = mix(corners, vec4(pbHash(ix), pbHash(ix + vec3(0,1,0)),
                                pbHash(ix + vec3(0,0,1)), pbHash(ix + vec3(0,1,1))), f.x);
    return mix(mix(row.x, row.y, f.y), mix(row.z, row.w, f.y), f.z);
}

const mat3 pbOctave = mat3(.00,.80,.60, -.80,.36,-.48, -.60,-.48,.64);

float pbTerrain(vec3 p, float footprint) {
    float result = .5;
    float amplitude = .54;
    for (int i = 0; i < 5; i++) {
        if (footprint > .6 || i > 2 + uQuality) { break; }
        result += amplitude * (pbNoise(p) - .5) * (1.0 - smoothstep(.27,.60,footprint));
        p = pbOctave * p * 2.13 + vec3(17.3, 5.2, 1.8);
        amplitude *= .5;
        footprint *= 2.13;
    }
    return result;
}

vec3 pbToLocal(vec3 n, vec3 axis, float spin) {
    vec3 pole = normalize(axis);
    vec3 meridian = normalize(cross(abs(pole.y) > .92 ? vec3(1,0,0) : vec3(0,1,0), pole));
    vec3 east = cross(pole, meridian);
    vec2 eq = vec2(dot(n,meridian), dot(n,east));
    float c = cos(spin);
    float s = sin(spin);
    eq = mat2(c,s,-s,c) * eq;
    return vec3(eq.x, dot(n,pole), eq.y);
}

float pbFilteredWave(float phase, float frequency, float pixel) {
    return sin(phase) * (1.0 - smoothstep(.45,2.7,frequency*pixel));
}

vec3 pbCloudBands(vec3 p, float pixel) {
    // Широтные потоки вращаются с разными скоростями; разрыв на меридиане отсутствует.
    float lat = p.y;
    float spin = .024 * uTime * (.33 + .40*cos(lat*11.7));
    p.xz = mat2(cos(spin),sin(spin),-sin(spin),cos(spin)) * p.xz;
    float broad = pbTerrain(p*3.1 + 8.0, pixel*3.1);
    float swirls = pbTerrain(p*10.0 + vec3(broad*4.4, broad*.9, -broad*3.2), pixel*10.0);
    float distorted = lat + .074*(broad-.5) + .036*(swirls-.5);
    float belts = .44 + .22*sin(distorted*20.8+1.6*sin(lat*4.3)) + .16*sin(distorted*39.4-1.6)
        + .105*pbFilteredWave(distorted*83.0 + broad*2.,83.,pixel);
    float striae = pbFilteredWave(distorted*247.+swirls*8.,247.,pixel);
    float tendrils = pbTerrain(p * vec3(25.,57.,25.) + vec3(swirls*7.), pixel*45.);
    float ink = clamp(belts + .067*striae + (tendrils-.5)*.51, 0., 1.);
    vec3 color = mix(vec3(.131,.102,.089), vec3(.336,.231,.151), smoothstep(.05,.46,ink));
    color = mix(color, vec3(.625,.548,.426), smoothstep(.38,.77,ink));
    float polar = smoothstep(.48,.98,abs(lat));
    color = mix(color, vec3(.228,.288,.311), polar*(.25+.43*(1.-ink)));
    float cloudVeins = 1.0-smoothstep(.003,.060+pixel*.7,abs(tendrils-.515));
    color += vec3(.050,.047,.039)*cloudVeins*(1.-smoothstep(.007,.03,pixel));
    // Один овальный вихрь в южном умеренном поясе.
    vec3 eye = normalize(vec3(.96,-.27,.20));
    vec3 across = normalize(cross(vec3(0,1,0), eye));
    vec3 up = cross(eye, across);
    vec2 storm = vec2(dot(p,across)*5.1, dot(p,up)*12.8);
    float radial = length(storm);
    if (radial < 1.25 && dot(p,eye) > .8) {
        float filaments = sin(radial*19.0 - atan(storm.y,storm.x)*2.0 + tendrils*8.0);
        vec3 stormColor = mix(vec3(.34,.18,.091), vec3(.76,.55,.348), .49+.32*filaments);
        color = mix(color, stormColor, (1.0-smoothstep(.65,1.20,radial))*.8);
    }
    return color;
}

// Соседние участки коры несут ударные чаши разных размеров. Ширина ободка зависит от размера пикселя.
float pbCrater(vec3 p, float frequency, float pixel) {
    vec3 pos = p * frequency;
    vec3 cell = floor(pos);
    vec3 center = cell + .5 + .27*(vec3(pbHash(cell),pbHash(cell+7.13),pbHash(cell+3.89))-.5);
    float bowl = length(pos-center);
    float radius = mix(.16,.33,pbHash(cell+9.68));
    float width = .042 + min(.12,pixel*frequency);
    float rim = 1.0 - smoothstep(.0,width,abs(bowl-radius));
    float floorMask = 1.0-smoothstep(radius-width, radius, bowl);
    return (.46*rim - .32*floorMask)*(1.0-smoothstep(.12,.45,pixel*frequency));
}

vec3 pbCrust(vec3 p, float pixel, bool icy) {
    float plates = pbTerrain(p * 3.7 + 7.87, 3.7*pixel);
    vec3 drift = p*12.7 + vec3(5.*plates, 1.+plates, 2.-plates*4.);
    float strata = pbTerrain(drift, pixel*12.7);
    float grit = pbTerrain(p*74.+4.,pixel*74.);
    float cuts = pbCrater(p+1.12,12.0,pixel);
    if (uQuality > 0) { cuts += .60*pbCrater(p-3.54,39.,pixel); }
    if (icy) {
        float ridges = abs(strata-.495);
        float cracks = (1.0-smoothstep(.002+.05*pixel,.020+.52*pixel,ridges))
            *(1.0-smoothstep(.012,.065,pixel));
        float dust = clamp((plates-.30)*1.62 + (strata-.5)*.64,0.,1.);
        vec3 ice = mix(vec3(.158,.24,.28), vec3(.85,.89,.87),dust);
        ice = mix(ice,vec3(.11,.215,.255),cracks*.72);
        return max(vec3(.015),ice*(.82+grit*.38+cuts*.52));
    }
    float geology = plates*1.14 + (strata-.5)*.81 + (grit-.5)*.33;
    vec3 rock = mix(vec3(.076,.070,.067),vec3(.29,.145,.081),smoothstep(.24,.59,geology));
    rock = mix(rock,vec3(.53,.381,.258),smoothstep(.52,.73,geology));
    float frost = smoothstep(.76,.95,abs(p.y)+.11*(strata-.5));
    return max(vec3(.009),mix(rock,vec3(.54,.54,.48),frost*.80)*(1.0+cuts*.82));
}

float pbRingOpacity(float r, float pixel) {
    float inner = .045+.055*pbNoise(vec3(r*32.,4.,.7));
    float broad = .34 + .35*smoothstep(1.54,1.88,r);
    float optical = mix(inner,broad,smoothstep(1.47,1.56,r));
    optical *= 1.0-.51*(smoothstep(1.639,1.655,r)-smoothstep(1.745,1.763,r));
    // Разные профили плотности внутреннего пылевого, B- и внешнего A-колец.
    optical *= 1.0-.95*smoothstep(1.896,1.918,r);
    optical += .235*(smoothstep(1.948,1.989,r)-smoothstep(2.157,2.192,r));
    optical *= 1.0-.75*(smoothstep(2.083,2.09,r)-smoothstep(2.099,2.107,r));
    optical += .072*(smoothstep(2.20,2.206,r)-smoothstep(2.217,2.224,r));
    float strands = .80 + .17*pbFilteredWave(r*178.+5.*sin(24.*r),178.,pixel)
                        + .125*pbFilteredWave(r*469.+4.*sin(52.*r),469.,pixel)
                        + .105*pbFilteredWave(r*817.+5.*sin(79.*r),817.,pixel);
    strands *= mix(.64,1.18,pbNoise(vec3(r*69.,1.4,9.3)));
    return clamp(optical*strands*smoothstep(1.235,1.334,r),0.,.86);
}

float pbRingShadow(vec3 n, vec3 axis, vec3 light, float pixel) {
    float angle = dot(axis, light);
    if (abs(angle) < .001) { return 1.; }
    float distanceToPlane = -dot(n,axis)/angle;
    if (distanceToPlane <= .0) { return 1.; }
    float r = length(n+light*distanceToPlane);
    return 1.0 - .88*pbRingOpacity(r,max(.007,pixel));
}

vec3 pbSurface(vec3 n, vec3 ray, vec3 axis, vec3 light, float pixel, int kind) {
    vec3 p = pbToLocal(n,axis,uTime*(kind==0 ? .010 : .006));
    vec3 albedo;
    if (kind == 0) { albedo = pbCloudBands(p,pixel); }
    else { albedo = pbCrust(p,pixel,kind == 2); }
    vec3 litNormal = n;
    if (kind != 0 && pixel < .02 && uQuality > 0) {
        float relief = pbNoise(p * 57. + 2.7);
        // Локальный градиент мелкого рельефа влияет на блик и границу тени.
        vec3 gradient = vec3(pbNoise(p*57.+vec3(.13,0,0)+2.7),pbNoise(p*57.+vec3(0,.13,0)+2.7),
                             pbNoise(p*57.+vec3(0,0,.13)+2.7))-relief;
        vec3 worldGradient = vec3(dot(gradient,pbToLocal(vec3(1,0,0),axis,uTime*.006)),
                                  dot(gradient,pbToLocal(vec3(0,1,0),axis,uTime*.006)),
                                  dot(gradient,pbToLocal(vec3(0,0,1),axis,uTime*.006)));
        litNormal = normalize(n - 1.05*(worldGradient - n*dot(n,worldGradient)));
    }
    float mu = max(0.,dot(litNormal,light));
    float facing = max(dot(n,-ray),0.);
    float shadow = kind==0 ? pbRingShadow(n,axis,light,pixel) : 1.;
    vec3 halfVector = normalize(light-ray+vec3(1e-6));
    float gloss = kind==2 ? .26 : .48;
    float alpha2 = gloss*gloss*gloss*gloss;
    float nh = max(.0,dot(litNormal,halfVector));
    float denominator = nh*nh*(alpha2-1.)+1.;
    float specular = alpha2 / (3.14159*denominator*denominator+.0001);
    vec3 color = albedo * (vec3(.012,.017,.024) + vec3(1.67,1.59,1.48)*mu*shadow);
    color += vec3(kind == 0 ? .006 : .028)*specular*mu*shadow / max(.21,4.*facing*mu);
    float limb = pow(1.0-facing,3.8)*smoothstep(-.15,.42,dot(n,light));
    if (kind != 2) {
        color += limb*(kind==0 ? vec3(.17,.28,.40) : vec3(.21,.16,.12)) * shadow;
    }
    return color;
}

vec3 pbPhotosphere(vec3 n, vec3 ray, vec3 axis, float pixel) {
    vec3 p = pbToLocal(n,axis,.020*uTime);
    float granules = pbTerrain(p*61.+vec3(.027*uTime,0,0),pixel*61.);
    float convection = pbTerrain(p*9.+vec3(0,.017*uTime,0),pixel*9.);
    float magnetic = pbTerrain(p*15.+convection*2.7,pixel*15.);
    float spots = smoothstep(.605,.708,magnetic)*smoothstep(.30,.54,convection);
    float heat = smoothstep(.37,.69,granules);
    vec3 photosphere = mix(vec3(2.15,.66,.17),vec3(4.6,2.55,.97),heat);
    photosphere *= mix(.72,1.18,convection) * mix(1.,.16,spots);
    return photosphere*(.31+.69*pow(max(dot(n,-ray),0.),.55));
}

vec3 pbStarlight(vec3 energy, vec3 center) {
    float coolTint = 1.0-smoothstep(.09,.31,pbHash(floor(center)));
    vec3 blueWhite = vec3(.73,.92,1.30)*dot(energy,vec3(.36,.56,.08));
    return mix(energy,blueWhite,coolTint);
}

float pbSegmentDistance(vec3 ray, vec3 fromCamera, vec3 segment, out float t) {
    vec3 perp = segment-ray*dot(ray,segment);
    vec3 offset = fromCamera-ray*dot(ray,fromCamera);
    float f = clamp(-dot(offset,perp)/max(dot(perp,perp),1e-8),0.,1.);
    vec3 point = fromCamera + segment*f;
    t = dot(point,ray);
    return length(point-ray*t);
}

// Протуберанцы — арки в касательных плоскостях хромосферы. Видимость проверяется вдоль луча.
vec3 pbProminences(vec3 localOrigin, vec3 ray, float nearest, float pixel) {
    float intensity = 0.;
    for (int i=0; i<10; i++) {
        if (i>=5+2*uQuality) { break; }
        float id = float(i);
        float longitude = 2.4000*id + .008*uTime + .31;
        float latitude = .91*sin(id*3.08+1.7);
        vec3 anchor = vec3(cos(latitude)*cos(longitude),sin(latitude),cos(latitude)*sin(longitude));
        vec3 tangent = normalize(cross(anchor,vec3(.27,.89,.37)));
        float span = .091+.091*pbHash(vec3(id,1,2));
        float height = .052+.103*pbHash(vec3(id,3,7));
        vec3 prev = anchor*cos(span)-tangent*sin(span);
        for (int j=1; j<=7; j++) {
            float f = float(j)/7.;
            float phase=(2.*f-1.)*span;
            vec3 next = (anchor*cos(phase)+tangent*sin(phase))*
                (1.+height*sin(3.141593*f)*(.95+.05*sin(.60*uTime+id+f*6.)));
            float t;
            float d=pbSegmentDistance(ray,prev-localOrigin,next-prev,t);
            if(t>0. && t<nearest){
                float w=.004+.65*pixel;
                intensity=max(intensity,exp(-d*d/(w*w))*min(1.,.006/w));
            }
            prev=next;
        }
    }
    return vec3(2.74,.345,.034)*intensity;
}

void shadeBody(inout vec3 color, inout float nearest, vec3 origin, vec3 ray,
               vec3 center, float radius, vec3 axis, vec3 light, int kind) {
    // В единицах радиуса пересечения устойчивы и на близком подлёте, и вдали.
    vec3 local = (origin-center)/radius;
    float along = -dot(local,ray);
    float d = length(local + ray*along);
    float bound = kind==0 ? 2.235 : kind==3 ? 1.61 : 1.066;
    if (d>=bound || along+bound<0. || (along-bound)*radius>nearest) { return; }
    float pixel = max(.00012,abs(along)/max(1.,uSize.y));
    bool hit = false;
    if (d < 1.) {
        float halfChord = sqrt(max(1.-d*d,0.));
        float t = along - halfChord;
        if(t<=0.) { t=along+halfChord; }
        if(t>0. && t*radius<nearest){
            vec3 n=normalize(local+ray*t);
            if (kind==3) { color = pbStarlight(pbPhotosphere(n,ray,axis,pixel),center); }
            else { color = pbSurface(n,ray,axis,light,pixel,kind); }
            nearest=t*radius;
            hit=true;
        }
    }
    if (kind==3) {
        if (along>0. && along*radius<=nearest && d>=1.) {
            vec3 limbNormal = normalize(local+ray*along);
            float lat = dot(limbNormal,axis);
            float field = pbTerrain(limbNormal*8.+vec3(0,uTime*.026,0),pixel*8.);
            float streamer = .61 + .51*(1.-abs(lat)) + .61*(field-.5);
            float altitude=d-1.;
            float halo=(.64*exp(-altitude*33.)+.21*exp(-altitude*8.))*streamer;
            color += pbStarlight(vec3(3.1,1.24,.39),center)*halo*(1.-smoothstep(1.42,1.61,d));
        }
        if(d>.88 && d<1.17 && along>0.) {
            color += pbStarlight(pbProminences(local,ray,nearest/radius,pixel),center);
        }
        return;
    }
    if (!hit && d>=1. && along>0. && along*radius<nearest && kind!=2) {
        vec3 limbNormal = normalize(local+ray*along);
        float thickness=kind==0 ? .010 : .004;
        float optical=exp(-(d-1.)/thickness)*smoothstep(-.16,.60,dot(limbNormal,light));
        color += optical*(kind==0 ? vec3(.16,.30,.48) : vec3(.20,.15,.11));
    }
    if(kind!=0) { return; }
    float normalView=dot(ray,axis);
    if(abs(normalView)<.00015){ return; }
    float ringT=-dot(local,axis)/normalView;
    if(ringT<=0. || ringT*radius>=nearest) { return; }
    vec3 onRing=local+ray*ringT;
    float ringRadius=length(onRing);
    if(ringRadius<1.235 || ringRadius>2.235){return;}
    float footprint=max(pixel,pixel*abs(dot(normalize(onRing),ray))/max(.02,abs(normalView)));
    float opacity=pbRingOpacity(ringRadius,footprint);
    float opticalDepth=-log(max(.03,1.-opacity));
    float transmission=exp(-opticalDepth/max(.21,abs(normalView)));
    float behindPlanet= -dot(onRing,light);
    float day=behindPlanet>0. ? smoothstep(.98,1.06,length(onRing+light*behindPlanet)) : 1.;
    float warmGrain=pbFilteredWave(ringRadius*92.+2.8*sin(ringRadius*32.),92.,footprint);
    vec3 albedo=mix(vec3(.185,.146,.119),vec3(.369,.328,.271),smoothstep(1.39,1.77,ringRadius));
    albedo=mix(albedo,vec3(.267,.299,.318),smoothstep(1.93,2.12,ringRadius)*.82);
    albedo *= .89 + .21*warmGrain;
    float sunlight=.31+.55*abs(dot(axis,light));
    float backscatter=.13*pow(max(dot(light,-ray),0.),5.);
    vec3 ringLight=albedo*(vec3(.021,.027,.039)+(sunlight+backscatter)*day);
    color=mix(ringLight,color,transmission);
}
`;
