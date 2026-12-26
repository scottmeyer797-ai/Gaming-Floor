// Shader pieces shared by the themed arenas. The sky pieces work in degrees: x = compass angle (-180..180), y = height above the horizon.
export const NOISE = /* glsl */`
#define PI 3.14159265
float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
vec2 h22(vec2 p){ float n = h21(p); return vec2(n, h21(p + n * 17.3 + 3.7)); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float v = 0., a = .5; for (int i = 0; i < 4; i++) { v += a * n2(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 7.1; a *= .5; } return v / .9375; }
float shatter(vec2 x){ vec2 n = floor(x), f = fract(x), mg, mr; float md = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), r = g + h22(n + g) * .9 - f; float d = dot(r, r); if (d < md) { md = d; mr = r; mg = g; } } md = 8.; for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 g = mg + vec2(i, j), r = g + h22(n + g) * .9 - f; if (dot(mr - r, mr - r) > 1e-5) md = min(md, dot(.5 * (mr + r), normalize(r - mr))); } return md; }   // distance to the nearest crack
float cells(vec2 x, float t){ vec2 n = floor(x), f = fract(x); float a = 8., b = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), o = h22(n + g); o = .5 + .42 * sin(t + 6.2831 * o); float d = length(g + o - f); if (d < a) { b = a; a = d; } else b = min(b, d); } return b - a; }   // moving cell pattern for lava and light on water
`;
// noise that closes on itself after a full turn, so painted skies have no seam behind the west
export const SKY_PAINT = /* glsl */`
float pn(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); float x0 = mod(i.x, per), x1 = mod(i.x + 1., per); return mix(mix(h21(vec2(x0, i.y)), h21(vec2(x1, i.y)), f.x), mix(h21(vec2(x0, i.y + 1.)), h21(vec2(x1, i.y + 1.)), f.x), f.y); }
float pfbm(vec2 p, float per){ float v = 0., a = .5; for (int i = 0; i < 5; i++) { v += a * pn(p, per); p = p * 2. + vec2(0., 13.7); per *= 2.; a *= .5; } return v / .96875; }
float pwor(vec2 p, float per){ vec2 n = floor(p), f = fract(p); float d = 8.; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(i, j), c = n + g; c.x = mod(c.x, per); vec2 r = g + h22(c) - f; d = min(d, dot(r, r)); } return sqrt(d); }
float bill(vec2 p, float per){ float v = 0., a = .55; for (int i = 0; i < 5; i++) { v += a * (1. - pwor(p, per)); p = p * 2. + vec2(0., 9.1); per *= 2.; a *= .47; } return v; }   // rounded, cauliflower-like
#define TURNS(x, n) (((x) + 180.) / 360. * (n))
// one bank of cumulus: q in degrees, base height, height, n lumps around the horizon. Returns coverage, light (0..1), closeness to the edge
vec3 bank(vec2 q, float base, float high, float n, float seed, vec2 toSun){
  float per = n, k = n / 360.; vec2 p = vec2(TURNS(q.x, n), q.y * k * 1.15 + seed);
  float crest = pfbm(vec2(TURNS(q.x, floor(n * .5)), seed), floor(n * .5)), top = base + high * (.25 + 1.1 * crest * crest);
  #define DENS(o) (bill(p + (o) * k, per) - mix(.24, .98, clamp((q.y + (o).y - base) / max(.1, top - base), 0., 1.6)) )
  float d = DENS(vec2(0.)), s = DENS(toSun * 1.3), l = DENS(toSun * 3.2);
  float cov = smoothstep(.0, .03, d); float lit = smoothstep(-.02, .05, d - s) * .55 + smoothstep(-.06, .14, d - l) * .45;
  return vec3(cov, lit, smoothstep(.16, .0, d));
}
float ridge(float az, float n, float seed, float rough){ float v = 0., a = .5, per = n; float x = TURNS(az, n); for (int i = 0; i < 6; i++) { float r = 1. - abs(pn(vec2(x, seed + float(i) * 3.1), per) * 2. - 1.); v += a * r; x *= 2.; per *= 2.; a *= rough; } return v; }
float stars(vec2 q, float n, float amount){ vec2 p = vec2(TURNS(q.x, n) , q.y * n / 360.), i = floor(p), f = fract(p) - .5; float c = max(.08, cos(radians(q.y))); vec2 o = (h22(i) - .5) * .7; float h = h21(i + 5.5); if (h > amount) return 0.; vec2 r = (f - o) * vec2(c, 1.); float s = .03 + .10 * pow(h21(i + 9.1), 7.); return smoothstep(s, s * .25, length(r)) * (.35 + .65 * h21(i + 2.2)); }
`;
