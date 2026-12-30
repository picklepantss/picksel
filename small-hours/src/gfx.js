// Materials, shared light, and the post pipeline. Everything renders into a float target whose alpha holds view depth.
import * as T from 'three';
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), u = value => ({ value });
export const U = {
  uTime: u(0), uSunDir: u(v3(0, 1, 0)), uMoonDir: u(v3(0, 1, 0)), uSun: u(v3()), uSky: u(v3()), uMoon: u(v3()), uBulb: u(v3()), uFairy: u(0), uBulbPos: u(v3(0, 6, -8.5)),
  uEnvD: u(null), uEnvN: u(null), uNight: u(0), uFogD: u(.006), uFogTint: u(v3(1, 1, 1)), uSoilC: u(null), uSoilN: u(null), uSh: u(null), uShM: u(new T.Matrix4()), uShDir: u(v3(0, 1, 0)), uR1: u(v3(1, .15, 1)), uR2: u(v3(.9, .8, 1)),
  uPush: u(Array.from({ length: 10 }, () => new T.Vector4(0, -99, 0, 0))), uSee: u(new T.Vector4(0, 0, 5, 1)), uFoc: u(new T.Vector4(0, 0, 0, 2)), uFill: u(new T.Vector3(.2, .18, .16)), uLmG: u(null), uLmNG: u(null), uBeat: u(0),
};
const COMMON = /* glsl */`
precision highp float;
uniform float uTime, uFairy, uNight, uFogD, uBeat; uniform vec3 uSunDir, uMoonDir, uSun, uSky, uMoon, uBulb, uBulbPos, uFogTint, uShDir, uR1, uR2;
uniform sampler2D uEnvD, uEnvN, uSoilC, uSoilN, uSh; uniform mat4 uShM;
const float PI = 3.14159265;
vec3 env(vec3 d, float lod) { vec2 q = vec2(atan(d.x, -d.z) / (2. * PI) + .5, asin(clamp(d.y, -1., 1.)) / PI + .5); vec3 a = textureLod(uEnvD, q, lod).rgb * .82, b = textureLod(uEnvN, q, lod).rgb * .42; return mix(a, b, uNight); }
// each stretch of the fairy lights throws its own colour
vec3 fairyCol(vec3 p) { float a = atan(p.x, -p.z); vec3 c = mix(vec3(1., .42, .2), vec3(1., .72, .3), smoothstep(-1.3, -.5, a)); c = mix(c, vec3(.35, .9, .75), smoothstep(-.5, .1, a) * .75); c = mix(c, vec3(1., .5, .6), smoothstep(.1, .7, a)); return mix(c, vec3(1., .75, .42), smoothstep(.8, 1.5, a)); }
float shadow(vec3 p, vec3 n) {
  vec4 s = uShM * vec4(p + n * .05, 1.); vec3 q = s.xyz * .5 + .5; if (q.x < .01 || q.x > .99 || q.y < .01 || q.y > .99) return 1.;
  float a = 0.; const float t = 1. / 1024.; for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i % 3) - 1., float(i / 3) - 1.) * 1.25 * t; a += step(q.z - .0022, texture2D(uSh, q.xy + o).r); }
  vec2 e = smoothstep(.5, .42, abs(q.xy - .5)); return mix(1., a / 9., e.x * e.y);
}
float ggx(float nh, float r) { float a = r * r; a *= a; float d = nh * nh * (a - 1.) + 1.; return a / (PI * d * d + 1e-5); }
vec3 fogged(vec3 c, vec3 w, float extra) { vec3 v = w - cameraPosition; float d = length(v); float f = 1. - exp(-pow(d * uFogD, 1.35)); f = clamp(f + extra, 0., 1.); vec3 e = env(normalize(v * vec3(1., .35, 1.) + vec3(0., .1 * d, 0.)), 6.); return mix(c, e * uFogTint, f); }
`;
const mat = (vs, fs, extra = {}, opt = {}) => new T.ShaderMaterial({ uniforms: { ...U, ...extra }, vertexShader: vs, fragmentShader: COMMON + fs, ...opt });
const DEPTHOUT = 'gl_FragColor = vec4(c, vZ);';
// transparent things must not disturb the depth kept in alpha
export const BLEND = { transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.SrcAlphaFactor, blendDst: T.OneMinusSrcAlphaFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor };
export const ADD = { ...BLEND, blendDst: T.OneFactor };

export const staticMat = (alb, lmD, lmN, ground) => mat(/* glsl */`
attribute vec4 k; varying vec2 vUv; varying vec3 vW, vN; varying vec4 vK; varying float vZ;
void main() { vUv = uv; vK = k; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normal; vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`, /* glsl */`
uniform sampler2D tAlb, tD, tN; varying vec2 vUv; varying vec3 vW, vN; varying vec4 vK; varying float vZ;
void main() {
  vec3 G = normalize(vN), N = G, V = normalize(cameraPosition - vW); vec3 a = texture2D(tAlb, vUv).rgb; float rough = vK.x, metal = vK.y;
  vec3 d = texture2D(tD, vUv).rgb, n = texture2D(tN, vUv).rgb; d = d * d * uR1; n = n * n * uR2;
  if (vK.w > .02) {
    vec3 q = abs(G); vec2 s; vec3 X, Y; if (q.y > max(q.x, q.z)) { s = vec2(vW.x, -vW.z); X = vec3(1., 0., 0.); Y = vec3(0., 0., -1.); } else if (q.x > q.z) { s = vW.zy; X = vec3(0., 0., 1.); Y = vec3(0., 1., 0.); } else { s = vW.xy; X = vec3(1., 0., 0.); Y = vec3(0., 1., 0.); }
    vec3 c1 = texture2D(uSoilC, s / 5.6).rgb, n1 = texture2D(uSoilN, s / 5.6).rgb * 2. - 1.; ${ground ? `vec2 s2 = vec2(s.x * .8 - s.y * .6, s.x * .6 + s.y * .8) / 17.; float m = .45; vec3 n2 = texture2D(uSoilN, s2).rgb * 2. - 1.; n2.xy = vec2(n2.x * .8 + n2.y * .6, -n2.x * .6 + n2.y * .8); c1 = mix(c1, texture2D(uSoilC, s2).rgb, m); n1 = mix(n1, n2, m);` : ''}
    a *= mix(vec3(1.), c1 * 2.05, vK.w * .92); N = normalize(G + (X * n1.x + Y * n1.y) * vK.w * ${ground ? '1.0' : '.6'}); rough = mix(rough, min(1., rough + .25 - c1.r * .3), vK.w);
  }
  float gl = max(dot(G, uSunDir), .06), nl = max(dot(N, uSunDir), 0.), sh = shadow(vW, G), on = 1. - uNight; float sun = d.b * min(nl / gl, 1.9);
  float gm = max(dot(G, uMoonDir), .08); float moon = n.b * min(max(dot(N, uMoonDir), 0.) / gm, 1.7); float shS = mix(1., sh, step(.5, 1. - uNight)), shM = mix(sh, 1., step(.5, 1. - uNight));
  vec3 Lb = uBulbPos - vW; float bl = clamp(.55 + .6 * dot(N, normalize(Lb)) - .1, 0., 1.6);
  vec3 E = uSky * d.r * (.8 + .2 * N.y) + uSun * (sun * shS + d.g * 1.6) + uMoon * moon * shM + uBulb * n.r * bl + fairyCol(vW) * uFairy * n.g;
  E += uSun * max(dot(-N, uSunDir), 0.) * vK.z * .85 + uSun * vK.z * nl * .12;                                    // light coming through leaves, petals, sugar
  E += uBulb * vK.z * n.r * .5;
  vec3 c = a * (1. - metal) * E; vec3 F0 = mix(vec3(.04), a, metal); float nv = max(dot(N, V), 0.); vec3 F = F0 + (max(vec3(1. - rough), F0) - F0) * pow(1. - nv, 5.);
  float occ = smoothstep(.0, .55, d.r); c += env(reflect(-V, N), rough * 7.5) * F * occ * (1. - rough * .55);
  vec3 H = normalize(V + uSunDir); c += uSun * F * ggx(max(dot(N, H), 0.), max(rough, .12)) * sun * shS * .22; H = normalize(V + uMoonDir); c += uMoon * F * ggx(max(dot(N, H), 0.), max(rough, .15)) * moon * shM * .3;
  H = normalize(V + normalize(Lb)); c += uBulb * F * ggx(max(dot(N, H), 0.), max(rough, .2)) * n.r * .2;
  float mx = max(c.r, max(c.g, c.b)); if (mx > .70) c *= (.70 + .75 * (1. - exp(-(mx - .70) / .75))) / mx;   // pale things in full sun keep their colour
  c = fogged(c, vW, 0.); ${DEPTHOUT}
}`, { tAlb: u(alb), tD: u(lmD), tN: u(lmN) });

export const clutterMat = (sway, tr, rough) => mat(/* glsl */`
attribute vec4 iAt; attribute vec3 iRot; attribute vec3 iTint; attribute vec2 iLuv; attribute vec3 c; uniform float uTime; uniform sampler2D uLmG, uLmNG; uniform vec4 uPush[10], uFoc; uniform vec3 uR1, uR2; uniform float sway, uK, uWide;
varying vec3 vC, vW, vN; varying vec3 vD, vM; varying float vZ, vH;
mat3 R(vec3 r) { float a = cos(r.x), b = sin(r.x), d = cos(r.y), e = sin(r.y), f = cos(r.z), g = sin(r.z); mat3 Z = mat3(a, 0., -b, 0., 1., 0., b, 0., a), X = mat3(1., 0., 0., 0., d, e, 0., -e, d), Y = mat3(f, -g, 0., g, f, 0., 0., 0., 1.); return Z * X * Y; }
void main() {
  mat3 m = R(iRot); vec3 p = m * (position * uK) * iAt.w; vN = m * normal; 
  // plants duck out of the line between the lens and whoever it is looking at
  if (sway > .01) { vec3 a = cameraPosition, d = uFoc.xyz - a; vec2 e = iAt.xz - a.xz; float tu = dot(e, d.xz) / max(dot(d.xz, d.xz), .01), nr = iAt.w * uWide * 1.3 / max(length(d.xz), 1.) * smoothstep(2., 3., uFoc.w), t = clamp(tu, 0., 1.), l = length(e - d.xz * t), up = smoothstep(16., 9., a.y + d.y * t - iAt.y); p *= 1. - up * (1. - smoothstep(uFoc.w * 1.15 + iAt.w * uWide, uFoc.w * 2.1 + iAt.w * uWide * 1.35, l)) * smoothstep(1.02 + nr, .9 + nr, tu) * .97; }
  float h = max(p.y, 0.); vec3 w = p + iAt.xyz; vH = clamp(position.y, 0., 1.);
  float ph = dot(iAt.xz, vec2(.21, .17)); vec2 wd = vec2(sin(uTime * 1.1 + ph) + .45 * sin(uTime * 2.7 + ph * 3.1), .6 * cos(uTime * .9 + ph * 1.3)); w.xz += wd * sway * pow(h, 1.4) * .012; 
  if (sway > .01) for (int i = 0; i < 10; i++) { vec4 q = uPush[i]; if (q.w <= 0.) continue; vec2 e = w.xz - q.xz; float l = length(e) + 1e-3, hh = smoothstep(q.y + q.w * 3.5, q.y - 1., w.y); float k = smoothstep(q.w * 1.25, 0., l) * smoothstep(.0, 1., h) * hh; w.xz += e / l * k * q.w * .9; w.y -= k * h * .16; }
  vec3 d = textureLod(uLmG, iLuv, 1.5).rgb, n = textureLod(uLmNG, iLuv, 1.5).rgb; vD = d * d * uR1; vM = n * n * uR2; vD.b = min(vD.b / .46, 1.); vD = mix(vD, vec3(1., .02, .92), smoothstep(1., 13., h) * .85); vD.r = max(vD.r, .3 + .5 * vH);
  vC = c * iTint * 2.; vC *= vC; vW = w; vec4 v = viewMatrix * vec4(w, 1.); vZ = -v.z; gl_Position = projectionMatrix * v; }`, /* glsl */`
uniform float tr, ro; uniform vec4 uSee; varying vec3 vC, vW, vN, vD, vM; varying float vZ, vH;
float hash(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(.06711056, .00583715)))); }
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0. && tr > .1) N = -N; float h = hash(gl_FragCoord.xy);
  if (tr > .1 && h > smoothstep(.5, 1.6, vZ)) discard;
  float nl = dot(N, uSunDir), sh = shadow(vW, vec3(0., 1., 0.)); float on = step(.5, 1. - uNight); float sS = mix(1., sh, on), sM = mix(sh, 1., on);
  vec3 E = uSky * vD.r * (.72 + .28 * N.y) + uSun * (vD.b * sS * (max(nl, 0.) * (1. - tr * .3) + tr * .62 * max(-nl, 0.)) + vD.g * 1.5) + uMoon * vM.b * sM * (max(dot(N, uMoonDir), 0.) + tr * .6 * max(-dot(N, uMoonDir), 0.)) + uBulb * vM.r * (.7 + .5 * tr) + fairyCol(vW) * uFairy * vM.g;
  vec3 c = vC * E; c *= mix(1., .45 + .55 * smoothstep(0., .5, vH), step(.4, tr)); vec3 H = normalize(V + uSunDir); float nh = max(dot(N, H), 0.); c += uSun * .04 * ggx(nh, ro) * vD.b * sS * .5; c += env(reflect(-V, N), 5.) * .05 * vD.r;
  c = fogged(c, vW, 0.); ${DEPTHOUT}
}`, { uWide: u(0), sway: u(sway), tr: u(tr), ro: u(rough), uK: u(1) }, { side: T.DoubleSide });

const SKIN_V = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
attribute vec4 k; uniform float uS; varying vec3 vB; varying vec2 vUv; varying vec3 vW, vN; varying vec4 vK; varying float vZ;
void main() { vUv = uv; vK = k; vB = position * uS; vec3 objectNormal = normal; vec3 transformed = position;
#include <skinbase_vertex>
#include <skinnormal_vertex>
#include <skinning_vertex>
vN = normalize(mat3(modelMatrix) * objectNormal); vec4 w = modelMatrix * vec4(transformed, 1.); vW = w.xyz; vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`;
// Faces are drawn here, live, on top of the painted skin: gaze, pupils, lids and mouth are all just numbers the actors change.
const FACE = /* glsl */`
uniform vec3 uEc, uEr, uIris, uLid, uWhite, uMc, uLip; uniform vec2 uMn; uniform mat3 uEm; uniform vec4 uGaze, uLids, uMo; uniform float uMw, uBlush, uEyes, uIr;
vec4 eye(inout vec3 N) { // rgb, roughness
  float sd = vB.x < 0. ? -1. : 1.; vec3 q = uEm * (vB * vec3(sd, 1., 1.) - uEc) / uEr; q = normalize(q);
  vec3 g = normalize(vec3(uGaze.x * sd - uGaze.w, uGaze.y, 1.)); float a = acos(clamp(dot(q, g), -1., 1.)), aa = fwidth(a) + .004, R = .65 * uIr, P = .355 * uIr * uGaze.z; P = min(P, R * .92);
  float el = atan(q.y + uLids.w * q.x * .9, max(q.z, -.999) + .0001), up = mix(1.30, -.42, sd > 0. ? uLids.x : uLids.y), lo = mix(-1.42, -.40, uLids.z), e2 = fwidth(el) + .006; if (q.z < -.2) el = 3.;
  vec3 c = uWhite * mix(.80, 1., smoothstep(1.25, .5, a)); c = mix(c, c * vec3(.93, .80, .78), smoothstep(.9, 1.4, a) * .5);
  float d = (q.y - g.y) / R; vec3 ir = mix(uIris * .50, uIris * 1.45 + .06, smoothstep(.55, -.85, d)); ir *= mix(1., .52, smoothstep(R * .74, R * .98, a)); ir = mix(ir, ir * .7, smoothstep(P + .10, P, a)); c = mix(c, ir, smoothstep(R + aa, R - aa, a)); c = mix(c, vec3(.018, .012, .02), smoothstep(P + aa, P - aa, a));
  c *= mix(.52, 1., smoothstep(.0, .42, up - el)) * mix(.8, 1., smoothstep(.0, .2, el - lo)); float r = .05;
  float u = smoothstep(up - e2, up + e2, el), l = smoothstep(lo + e2, lo - e2, el), k = max(u, l); vec3 L = uLid * mix(1.08, .86, u) * mix(.55, 1., smoothstep(.0, .11, max(el - up, lo - el))); return vec4(mix(c, L, k), k > .5 ? .42 : r); }
void mouth(inout vec3 a, inout float r) {
  vec3 X = vec3(1., 0., 0.), Z = vec3(0., uMn), Y = cross(Z, X); vec3 d = vB - uMc; if (abs(dot(d, Z)) > uMw * 1.6) return; vec2 p = vec2(dot(d, X), dot(d, Y)) / uMw; if (abs(p.x) > 2.6 || abs(p.y) > 2.2) return;
  float bl = smoothstep(.62, .1, length((vec2(abs(p.x) - 1.62, p.y - .42)) * vec2(1., 1.25))); a = mix(a, vec3(.98, .30, .26), bl * uBlush * .55);
  float w = mix(1., .52, uMo.z) * uMo.w, t = p.x / w, k = 1. - t * t; if (k < -.35) return; float s = uMo.x, o = uMo.y, m = s * .46 * (t * t - .42), kk = sqrt(max(k, 0.)); float hi = m + o * mix(.10, .52, uMo.z) * kk + .035 * kk, lo2 = m - o * mix(.95, .62, uMo.z) * (mix(k, kk, .55)) - .045 * kk - .02;
  float aa = fwidth(p.y) + .012, in_ = smoothstep(-aa, aa, hi - p.y) * smoothstep(-aa, aa, p.y - lo2) * smoothstep(1.03, .97, abs(t)); float H = max(hi - lo2, .01), v = (p.y - lo2) / H;
  vec3 c = vec3(.17, .025, .035); float big = smoothstep(.16, .42, H); c = mix(c, vec3(.93, .36, .35), smoothstep(aa, -aa, length(vec2(t * .95, (p.y - lo2 + .02) / (.16 + .42 * o))) - .72) * big); c = mix(c, vec3(1., .97, .90), smoothstep(-aa, aa, p.y - (hi - min(.24, H * .30))) * smoothstep(.93, .8, abs(t)) * big * (1. - uMo.z) * smoothstep(-.1, .3, s)); c *= mix(.62, 1., smoothstep(0., .22, hi - p.y) * .6 + .4);
  float rim = smoothstep(.13, .0, max(p.y - hi, lo2 - p.y)) * smoothstep(1.16, 1., abs(t)); a = mix(a, mix(a * .74, uLip, step(.001, uLip.r)), rim * (uLip.r > .001 ? .95 : .75)); a = mix(a, c, in_); r = mix(r, .32, in_); float dim = smoothstep(.12, .02, length(vec2(abs(p.x) - w * 1.04, p.y - s * .46 * .58))); a = mix(a, a * .62, dim * max(s, 0.)); }
`;
export const bugMat = tex => mat(SKIN_V, /* glsl */`
varying vec3 vB; varying vec2 vUv; varying vec3 vW, vN; varying vec4 vK; varying float vZ; ${FACE}
uniform sampler2D tAlb; uniform vec3 uFill; uniform vec3 uL1, uL2, uTint; uniform float uGlow;
void main() {
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW); vec3 a = texture2D(tAlb, vUv).rgb * uTint; float r = vK.x, fz = vK.y, ir = vK.z; bool ey = r < .085 && uEyes > .5; if (ey) { vec4 e = eye(N); a = e.rgb * mix(vec3(1.), uTint, step(.1, e.a)); r = e.a; } else if (uMw > 0. && r < .86) mouth(a, r); a *= ey ? .66 : .62; float nv = clamp(dot(N, V), 0., 1.), rim = pow(1. - nv, 3.);
  float on = step(.5, 1. - uNight), sh = shadow(vW, N), sS = mix(1., sh, on) * uL1.z, sM = mix(sh, 1., on) * uL2.z; float nl = dot(N, uSunDir), nm = dot(N, uMoonDir); vec3 Lb = uBulbPos - vW; float lb = length(Lb); Lb /= lb; float nb = dot(N, Lb);
  // soft skin: light wraps, shadows go warm rather than black
  float w = ey ? .5 : .34 + fz * .25; vec3 up = uSky * uL1.x, dn = vec3(.44, .27, .20) * (uSky * uL1.x * .45 + uSun * uL1.z * .42 + uSun * uL1.y * 2. + uBulb * uL2.x * .8 + uMoon * uL2.z * .3 + uFairy * uL2.y); float wl = clamp((nl + w) / (1. + w), 0., 1.); vec3 sss = vec3(1.10, .92, .86) * wl + vec3(.16, .035, .02) * smoothstep(0., .4, wl) * smoothstep(.9, .4, wl) * (1. - float(ey)); sss *= .80;
  vec3 E = mix(dn, up, smoothstep(-1., 1., N.y)) + uSun * sS * sss + uSun * uL1.y * 1.5 + uMoon * sM * max((nm + .3) / 1.3, 0.) + uBulb * uL2.x * max((nb + .5) / 1.5, 0.) * 1.5 + fairyCol(vW) * uFairy * uL2.y * 1.1 + uFill * (.3 + .7 * nv) * (1. - .65 * sS * on); if (ey) E = mix(E, vec3(dot(E, vec3(.3, .5, .2))), .55) * 1.1;
  vec3 c = a * E; float f0 = .04; vec3 F = vec3(f0 + (1. - f0) * pow(1. - nv, 5.) * (1. - r * .8)); vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .62) + nv * 1.25 + .1)); F += ir * film * (.10 + .32 * a) * (.45 + .55 * nv);
  c += env(reflect(-V, N), r * 7.) * F * (.25 + .75 * smoothstep(.0, .6, uL1.x)) * (1. - r * .5) * (ey ? .55 : 1.1);
  float gr = max(r, .14); c += uSun * sS * F * ggx(max(dot(N, normalize(V + uSunDir)), 0.), gr) * max(nl, 0.) * .3; c += uMoon * sM * F * ggx(max(dot(N, normalize(V + uMoonDir)), 0.), gr) * max(nm, 0.) * .5; c += uBulb * uL2.x * F * ggx(max(dot(N, normalize(V + Lb)), 0.), max(gr, .16)) * max(nb, 0.) * .5;
  float back = pow(clamp(dot(-V, uSunDir) * .5 + .5, 0., 1.), 2.); c += (a * .6 + .12) * uSun * uL1.z * rim * back * (.22 + fz * 1.0) * .24; c += (a * .6 + .12) * (uSky * uL1.x + uMoon * uL2.z) * rim * (.26 + fz * .8);
  if (r < .085) { vec3 n2 = normalize((viewMatrix * vec4(N, 0.)).xyz); float s = smoothstep(.950, .962, dot(n2, normalize(vec3(-.34, .44, .8)))) + .22 * smoothstep(.980, .988, dot(n2, normalize(vec3(.30, -.30, .9)))); c = mix(c, vec3(1., .97, .92) * max(dot(E, vec3(.26)), .5), min(s, 1.) * .92); }
  float mx = max(c.r, max(c.g, c.b)); if (mx > .62) c *= (.62 + .62 * (1. - exp(-(mx - .62) / .62))) / mx; c += a * vK.w * uGlow * 3.2; c = fogged(c, vW, 0.); ${DEPTHOUT}
}`, { tAlb: u(tex), uL1: u(v3(1, 0, 1)), uL2: u(v3()), uTint: u(v3(1, 1, 1)), uGlow: u(1), uS: u(1), uEc: u(v3()), uEr: u(v3(1, 1, 1)), uEm: u(new T.Matrix3()), uIris: u(v3()), uLid: u(v3()), uWhite: u(v3(1, 1, 1)), uMc: u(v3()), uMn: u(new T.Vector2(0, 1)), uLip: u(v3()), uGaze: u(new T.Vector4(0, 0, 1, 0)), uLids: u(new T.Vector4()), uMo: u(new T.Vector4(0, 0, 0, 1)), uMw: u(0), uBlush: u(0), uEyes: u(0), uIr: u(1) }, { side: T.DoubleSide });
export const wingMat = (tex, clear) => mat(SKIN_V.replace('attribute vec4 k;', '').replace('vK = k;', 'vK = vec4(0.);').replace('uniform float uS; varying vec3 vB;', '').replace('vB = position * uS;', ''), /* glsl */`
uniform sampler2D tW; uniform vec3 uL1, uL2; varying vec2 vUv; varying vec3 vW, vN; varying vec4 vK; varying float vZ;
void main() {
  vec4 t = texture2D(tW, vUv); vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) N = -N; float nv = clamp(dot(N, V), 0., 1.); ${clear ? '' : 'if (t.a < .5) discard;'}
  float nl = dot(N, uSunDir); vec3 E = uSky * uL1.x + uSun * uL1.z * (max(nl, 0.) + ${clear ? '.8' : '.85'} * max(-nl, 0.)) + uSun * uL1.y + uMoon * uL2.z * .6 + uBulb * uL2.x * 1.1 + fairyCol(vW) * uFairy * uL2.y; vec3 c = t.rgb * E;
  ${clear ? `float al = t.a; vec3 film = .5 + .5 * cos(6.2832 * (vec3(0., .33, .67) + nv * 1.8 + vUv.x * 1.6)); vec3 s = env(reflect(-V, N), 2.) * (.10 + .8 * pow(1. - nv, 3.)) * mix(vec3(1.), film * 1.8, .65) + uSun * uL1.z * film * pow(max(dot(N, normalize(V + uSunDir)), 0.), 60.) * 1.5; c = fogged(c, vW, 0.); float ea = clamp(al + dot(s, vec3(.3)) * step(.02, t.a), 0., 1.); gl_FragColor = vec4((c * al + s * step(.02, t.a)) / max(ea, .01), ea);` : `c = fogged(c, vW, 0.); ${DEPTHOUT}`}
}`, { tW: u(tex), uL1: u(v3(1, 0, 1)), uL2: u(v3()) }, clear ? { ...BLEND, side: T.DoubleSide } : { side: T.DoubleSide });
export const depthMat = new T.ShaderMaterial({ side: T.DoubleSide, vertexShader: `#include <common>\n#include <skinning_pars_vertex>\nvoid main() { vec3 transformed = position;\n#include <skinbase_vertex>\n#include <skinning_vertex>\ngl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(transformed, 1.); }`, fragmentShader: `void main() { gl_FragColor = vec4(gl_FragCoord.z, 0., 0., 1.); }` });

const PLAIN_V = /* glsl */`varying vec3 vW, vN; varying vec2 vUv; varying float vZ; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(modelMatrix) * normal); vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`;
export const plainMat = (col, rough = .5, extra = '') => mat(PLAIN_V, /* glsl */`uniform vec3 col, uL1, uL2; uniform float ro, em; varying vec3 vW, vN; varying vec2 vUv; varying float vZ;
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); if (dot(N, V) < 0.) N = -N; vec3 a = col; ${extra} vec3 E = uSky * uL1.x * (.7 + .3 * N.y) + uSun * uL1.z * max(dot(N, uSunDir) + .15, 0.) + uMoon * uL2.z * max(dot(N, uMoonDir), 0.) + uBulb * uL2.x * .9 + fairyCol(vW) * uFairy * uL2.y; vec3 c = a * E + env(reflect(-V, N), ro * 7.) * (.05 + .5 * pow(1. - max(dot(N, V), 0.), 5.)) ; float mx = max(c.r, max(c.g, c.b)); if (mx > .62) c *= (.62 + .62 * (1. - exp(-(mx - .62) / .62))) / mx; c += a * em; c = fogged(c, vW, 0.); ${DEPTHOUT} }`, { col: u(new T.Color(col)), ro: u(rough), em: u(0), uL1: u(v3(1, 0, 1)), uL2: u(v3()) }, { side: T.DoubleSide });
export const glassMat = (tint, isBulb) => mat(PLAIN_V, /* glsl */`uniform vec3 tint; varying vec3 vW, vN; varying vec2 vUv; varying float vZ;
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float s = 1.; if (dot(N, V) < 0.) { N = -N; s = .45; } float nv = max(dot(N, V), 0.), f = .05 + .95 * pow(1. - nv, 4.); vec3 r = env(reflect(-V, N), .6) * f * 1.15 * s; float h = pow(max(dot(N, normalize(V + uSunDir)), 0.), 380.) * 7.; r += uSun * h * (1. - uNight) * s + uMoon * h * uNight * .6;
  vec3 b = tint * env(-V + N * .35, 3.) * .5; float al = ${isBulb ? '.05 + .30 * pow(1. - nv, 2.)' : '.44 + .4 * pow(1. - nv, 2.)'}; vec3 c = b * al + r; ${isBulb ? 'c += uBulb * vec3(1., .72, .38) * (.10 + .5 * pow(nv, 2.)) * .22; al *= 1. - .5 * min(uBulb.r * .2, 1.);' : 'c += uSun * tint * .22 * (1. - uNight) * pow(1. - nv, 1.5) + uFairy * fairyCol(vW) * tint * .06;'} float ea = clamp(al + dot(r, vec3(.33)), 0., 1.); c = fogged(c / max(ea, .01), vW, 0.); gl_FragColor = vec4(c, ea); }`, { tint: u(v3(...tint)) }, { ...BLEND, side: T.DoubleSide });
export const dropMat = () => mat(PLAIN_V, /* glsl */`varying vec3 vW, vN; varying vec2 vUv; varying float vZ;
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float nv = max(dot(N, V), 0.); vec3 r = env(refract(-V, N, .72), 1.) * vec3(.92, 1., 1.02) * (.55 + .5 * nv) + env(reflect(-V, N), 0.) * (.04 + .9 * pow(1. - nv, 4.)); vec3 n2 = normalize((viewMatrix * vec4(N, 0.)).xyz); r += smoothstep(.95, .97, dot(n2, normalize(vec3(-.4, .5, .75)))) * 1.6 * (1. - uNight * .5) + uSun * pow(max(dot(-N, uSunDir), 0.), 6.) * .25 + uBulb * .06; vec3 c = fogged(r, vW, 0.); ${DEPTHOUT} }`);
export const fairyMat = () => mat(/* glsl */`attribute vec3 iCol; attribute float iOn; varying vec3 vC, vW, vN; varying float vO, vZ; void main() { vC = iCol; vO = iOn; vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); vec4 v = viewMatrix * w; vZ = -v.z; gl_Position = projectionMatrix * v; }`, /* glsl */`varying vec3 vC, vW, vN; varying float vO, vZ;
void main() { vec3 N = normalize(vN), V = normalize(cameraPosition - vW); float nv = max(dot(N, V), 0.); vec3 c = vC * (uSky * .7 + uSun * (max(dot(N, uSunDir), 0.) + .5 * max(-dot(N, uSunDir), 0.)) * .8 + uMoon * .5) + env(reflect(-V, N), 1.) * (.06 + .6 * pow(1. - nv, 4.)); c += vO * (vC * 2.6 + vC * vC * 5. * pow(nv, 1.5) + pow(nv, 5.) * 1.6); c = fogged(c, vW, 0.); ${DEPTHOUT} }`);
export const domeMat = () => mat(/* glsl */`varying vec3 vD; void main() { vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; }`, /* glsl */`varying vec3 vD; void main() { vec3 d = normalize(vD); vec3 c = env(d, 0.) * mix(vec3(1.), uFogTint, smoothstep(.35, .0, d.y)); gl_FragColor = vec4(c, 400.); }`, {}, { side: T.BackSide, depthWrite: false });
export const waterMat = () => mat(PLAIN_V, /* glsl */`uniform vec4 rings[12]; varying vec3 vW, vN; varying vec2 vUv; varying float vZ;
void main() { vec2 g = vec2(0.); for (int i = 0; i < 12; i++) { vec4 r = rings[i]; float t = uTime - r.z; if (t > 3.2 || t < 0. || r.w <= 0.) continue; vec2 d = vW.xz - r.xy; float l = length(d) + 1e-3, w = l - t * 3.1; g += d / l * cos(w * 7.) * exp(-w * w * 5.) * exp(-t * 1.3) * r.w * .5; } g += .016 * vec2(sin(vW.x * 2.1 + uTime * .8 + sin(vW.z * 1.3)), cos(vW.z * 2.4 - uTime * .7 + vW.x));
  vec3 N = normalize(vec3(-g.x, 1., -g.y)), V = normalize(cameraPosition - vW); float nv = max(dot(N, V), 0.), f = .03 + .97 * pow(1. - nv, 4.); vec3 R = reflect(-V, N); R.y = abs(R.y) + .02; vec3 r = env(R, .8); float e = smoothstep(1., .86, vUv.x); vec3 b = vec3(.10, .065, .035) * (uSky + uSun * .25 + uMoon + uBulb * .05); float al = mix(.38, .97, f) * e; vec3 c = mix(b, r * 1.1, clamp(f * 1.25, 0., 1.)) + (uSun * (1. - uNight) * pow(max(dot(N, normalize(V + uSunDir)), 0.), 700.) * 5. + uMoon * pow(max(dot(N, normalize(V + uMoonDir)), 0.), 400.) * 4.); c = fogged(c, vW, 0.); gl_FragColor = vec4(c, al); }`, { rings: u(Array.from({ length: 12 }, () => new T.Vector4(0, 0, -99, 0))) }, BLEND);
export const moteMat = () => mat(/* glsl */`attribute vec4 s; uniform float uTime, uPx, uNight; uniform vec3 uC; varying float vA; varying vec3 vW; void main() { vec3 p = s.xyz * vec3(44., 20., 44.); p += vec3(uTime * .35 + sin(uTime * .3 + s.w * 40.) * 1.2, sin(uTime * .23 + s.w * 70.) * 1.4 - uTime * .08, cos(uTime * .27 + s.w * 55.) * 1.2); vec3 b = vec3(44., 20., 44.); p = mod(p - uC + b * .5, b) - b * .5 + uC; vW = p; vec4 v = viewMatrix * vec4(p, 1.); float d = -v.z; float foc = abs(d - 9.) / max(d, .5); float r = .035 + .10 * foc; gl_PointSize = clamp(uPx * r * 2. / max(d, .3), 1., 60. * uPx / 900.); vA = (.030 / r) * smoothstep(.8, 3., d) * smoothstep(24., 14., d) * (.5 + .5 * sin(uTime * (.5 + s.w) + s.w * 90.)); vA *= vA; gl_Position = projectionMatrix * v; }`, /* glsl */`varying float vA; varying vec3 vW; void main() { float r = length(gl_PointCoord - .5) * 2.; if (r > 1.) discard; float a = smoothstep(1., .75, r) * (.7 + .5 * r); vec3 V = normalize(vW - cameraPosition); float k = .25 + 1.6 * pow(max(dot(V, uSunDir), 0.), 3.); gl_FragColor = vec4((uSun * k * .55 + uMoon * .5 + uBulb * .1) * a, vA * 1.6); }`, { uPx: u(900), uC: u(v3()) }, ADD);
export const glowMat = () => mat(/* glsl */`attribute vec4 g; uniform float uPx; varying vec4 vG; void main() { vG = g; vec4 v = viewMatrix * vec4(position, 1.); gl_PointSize = min(uPx * .9 * g.w / max(-v.z, .5), 420.); gl_Position = projectionMatrix * v; }`, /* glsl */`varying vec4 vG; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 5.) * .55 + exp(-r * r * 90.) * 3.; a *= smoothstep(1., .6, r); gl_FragColor = vec4(vG.rgb * a, 1.); }`, { uPx: u(900) }, ADD);
export const decalMat = () => new T.ShaderMaterial({ ...BLEND, uniforms: {}, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, vertexShader: `attribute float iA; varying float vA; varying vec2 vUv; void main() { vA = iA; vUv = uv * 2. - 1.; gl_Position = projectionMatrix * viewMatrix * instanceMatrix * vec4(position, 1.); }`, fragmentShader: `varying float vA; varying vec2 vUv; void main() { float r = length(vUv); gl_FragColor = vec4(.045, .02, .012, vA * pow(max(1. - r, 0.), 1.4)); }` });
export const trailMat = () => mat(/* glsl */`attribute float t; uniform float uPx, uHead; varying float vA; varying vec3 vW; void main() { float k = fract(t * 4. - uTime * .38); vA = smoothstep(0., .06, t) * smoothstep(1., .8, t) * (.10 + .75 * pow(1. - k, 5.)) * uHead; vW = position + vec3(0., .30 + .16 * sin(uTime * 1.6 + t * 90.), 0.); vec4 v = viewMatrix * vec4(vW, 1.); gl_PointSize = clamp(uPx * (.22 + .34 * pow(1. - k, 5.)) / max(-v.z, 1.), 2., 40.); gl_Position = projectionMatrix * v; }`.replace('attribute', 'uniform float uTime; attribute'), /* glsl */`varying float vA; varying vec3 vW; void main() { float r = length(gl_PointCoord - .5) * 2.; float a = exp(-r * r * 5.) * smoothstep(1., .7, r); vec3 c = mix(vec3(1., .86, .42), vec3(.55, .95, 1.), uNight * .6); gl_FragColor = vec4(c * a * 2.4, vA); }`, { uPx: u(900), uHead: u(0) }, ADD);
export const slimeMat = () => mat(PLAIN_V, /* glsl */`varying vec3 vW, vN; varying vec2 vUv; varying float vZ; void main() { vec3 V = normalize(cameraPosition - vW); vec3 N = normalize(vec3(sin(vW.x * 9.) * .06, 1., cos(vW.z * 8.) * .06)); float nv = max(dot(N, V), 0.); vec3 c = env(reflect(-V, N), 2.) * (.16 + .8 * pow(1. - nv, 3.)); float e = smoothstep(1., .5, abs(vUv.x * 2. - 1.)); gl_FragColor = vec4(c, e * .55 * vUv.y); }`, {}, { ...ADD, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
export const webMat = () => mat(PLAIN_V, /* glsl */`uniform float uShow; varying vec3 vW, vN; varying vec2 vUv; varying float vZ; void main() { float g = .5 + .9 * pow(abs(sin(vW.x * 1.1 + vW.y * 1.7 + uTime * .5)), 24.); vec3 c = (uSky * .9 + uSun * .8 + uMoon * 1.4 + uBulb * .30 + fairyCol(vW) * uFairy * .7) * g; gl_FragColor = vec4(c, uShow * .5); }`, { uShow: u(0) }, { ...BLEND, side: T.DoubleSide });

// ---------- post ----------
const FS = 'varying vec2 v; void main() { v = position.xy * .5 + .5; gl_Position = vec4(position.xy, 0., 1.); }';
export class Post {
  constructor(r) {
    this.r = r; this.cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); this.sc = new T.Scene(); const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)); this.q = new T.Mesh(g); this.q.frustumCulled = false; this.sc.add(this.q);
    const m = (fs, uni) => new T.ShaderMaterial({ uniforms: uni, vertexShader: FS, fragmentShader: 'precision highp float; varying vec2 v;' + fs, depthTest: false, depthWrite: false, blending: T.NoBlending });
    this.focus = u(8); this.half = m(`uniform sampler2D t; uniform vec2 p; uniform float focus; float coc(float d) { float f = max(d - focus * 1.25, 0.) / (d + focus * .6); float n = max(focus * .55 - d, 0.) / (focus * .5); return clamp(f * 1.15 + n * .9, 0., 1.); }
      void main() { vec4 a = texture2D(t, v + p * vec2(-.5, -.5)), b = texture2D(t, v + p * vec2(1.5, -.5)), c = texture2D(t, v + p * vec2(-.5, 1.5)), d = texture2D(t, v + p * vec2(1.5, 1.5)); vec4 w = vec4(1.) / (1. + vec4(dot(a.rgb, vec3(.3)), dot(b.rgb, vec3(.3)), dot(c.rgb, vec3(.3)), dot(d.rgb, vec3(.3)))); vec3 s = (a.rgb * w.x + b.rgb * w.y + c.rgb * w.z + d.rgb * w.w) / dot(w, vec4(1.)); gl_FragColor = vec4(min(s, vec3(30.)), coc(min(min(a.a, b.a), min(c.a, d.a)))); }`, { t: u(null), p: u(new T.Vector2()), focus: this.focus });
    this.dof = m(`uniform sampler2D t; uniform vec2 p; void main() { vec4 c = texture2D(t, v); vec3 s = c.rgb; float w = 1.; float R = 9.5; for (int i = 1; i < 27; i++) { float f = float(i), r = sqrt(f / 26.) * R, a = f * 2.39996; vec4 q = texture2D(t, v + vec2(cos(a), sin(a)) * r * p); float k = smoothstep(r - 2., r + 1., q.a * R) * (.35 + q.a); k = max(k, smoothstep(r - 2., r + 1., c.a * R) * step(c.a - .15, q.a) * .5); s += q.rgb * k; w += k; } gl_FragColor = vec4(s / w, c.a); }`, { t: u(null), p: u(new T.Vector2()) });
    this.down = m(`uniform sampler2D t; uniform vec2 p; uniform float th; void main() { vec3 s = texture2D(t, v).rgb * 4.; s += texture2D(t, v + p).rgb + texture2D(t, v - p).rgb + texture2D(t, v + vec2(p.x, -p.y)).rgb + texture2D(t, v + vec2(-p.x, p.y)).rgb; s /= 8.; if (th > 0.) { float l = max(s.r, max(s.g, s.b)); s *= max(l - th, 0.) / max(l, .001); } gl_FragColor = vec4(s, 1.); }`, { t: u(null), p: u(new T.Vector2()), th: u(0) });
    this.up = m(`uniform sampler2D t, b; uniform vec2 p; void main() { vec3 s = vec3(0.); s += texture2D(t, v + vec2(-p.x, 0.) * 2.).rgb + texture2D(t, v + vec2(p.x, 0.) * 2.).rgb + texture2D(t, v + vec2(0., p.y) * 2.).rgb + texture2D(t, v - vec2(0., p.y) * 2.).rgb; s += 2. * (texture2D(t, v + p).rgb + texture2D(t, v - p).rgb + texture2D(t, v + vec2(p.x, -p.y)).rgb + texture2D(t, v + vec2(-p.x, p.y)).rgb); gl_FragColor = vec4(s / 12. * .85 + texture2D(b, v).rgb, 1.); }`, { t: u(null), b: u(null), p: u(new T.Vector2()) });
    this.fin = m(`uniform sampler2D t, h, d, bl; uniform float night, fade, bloom, asp, time; uniform vec3 lift; 
      vec3 film(vec3 x) { x *= .92; return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
      void main() { vec4 s = texture2D(t, v); float c = max(texture2D(h, v).a, 0.); vec4 b = texture2D(d, v); vec3 x = mix(s.rgb, b.rgb, smoothstep(.06, .32, c)); x += texture2D(bl, v).rgb * bloom; vec2 q = (v - .5) * vec2(min(asp, 1.35), 1.); x *= 1. - .42 * smoothstep(.32, .95, length(q)); x = film(x); float l = dot(x, vec3(.299, .587, .114)); x = mix(vec3(l), x, 1.02 + .10 * night); x = mix(x, x * x * (3. - 2. * x), .22); x += lift * (1. - l) * .035;
      x = pow(max(x, 0.), vec3(1. / 2.2)); float n = fract(52.9829189 * fract(dot(gl_FragCoord.xy + fract(time) * 61., vec2(.06711056, .00583715)))); gl_FragColor = vec4(mix(x, vec3(.055, .032, .025), fade) + (n - .5) / 190., 1.); }`, { t: u(null), h: u(null), d: u(null), bl: u(null), night: U.uNight, fade: u(0), bloom: u(.36), asp: u(1), time: U.uTime, lift: u(v3(.5, .3, .9)) });
  }
  size(w, h) {
    if (this.w === w && this.h === h) return; this.w = w; this.h = h; for (const k of ['A', 'H', 'D']) this[k]?.dispose(); this.B?.forEach(x => x.dispose()); this.C?.forEach(x => x.dispose());
    const o = { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthBuffer: false, generateMipmaps: false }; this.A = new T.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, samples: this.msaa ?? 4 }); const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2); this.H = new T.WebGLRenderTarget(hw, hh, o); this.D = new T.WebGLRenderTarget(hw, hh, o); this.B = []; this.C = []; let a = hw, b = hh;
    for (let i = 0; i < 5; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.B.push(new T.WebGLRenderTarget(a, b, o)); if (i < 4) this.C.push(new T.WebGLRenderTarget(a, b, o)); }
  }
  pass(m, out) { this.q.material = m; this.r.setRenderTarget(out); this.r.render(this.sc, this.cam); }
  render(scene, camera) {
    const r = this.r; r.setRenderTarget(this.A); r.clear(); r.render(scene, camera); const px = t => new T.Vector2(1 / t.width, 1 / t.height); let m = this.half.uniforms; m.t.value = this.A.texture; m.p.value = px(this.A); this.pass(this.half, this.H); m = this.dof.uniforms; m.t.value = this.H.texture; m.p.value = px(this.H).multiplyScalar(this.h / 900); this.pass(this.dof, this.D);
    m = this.down.uniforms; let s = this.H; this.B.forEach((b, i) => { m.t.value = s.texture; m.p.value = px(s); m.th.value = i ? 0 : .85; this.pass(this.down, b); s = b; }); m = this.up.uniforms; for (let i = 3; i >= 0; i--) { m.t.value = s.texture; m.b.value = this.B[i].texture; m.p.value = px(s); this.pass(this.up, this.C[i]); s = this.C[i]; }
    m = this.fin.uniforms; m.t.value = this.A.texture; m.h.value = this.H.texture; m.d.value = this.D.texture; m.bl.value = s.texture; m.asp.value = this.w / this.h; this.pass(this.fin, null);
  }
}
