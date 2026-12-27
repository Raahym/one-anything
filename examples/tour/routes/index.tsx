import { Link, useFocusEffect } from 'one'
import { Gestures, useGesture } from 'one/gestures'
import { Values, useValue } from 'one/values'
import * as UI from 'one/ui'
import { Chevron, column, row, Tight, useTour } from '../tour'

const pages = [
  ['/solid', 'Solid'], ['/springs', 'Springs'], ['/rows', 'Ten thousand'], ['/parts', 'Native parts'],
] as const

// Fold the interface between the two inks, then light both lips of the fold.
const ink = `
fn shade(uv: vec2f) -> vec4f {
  let t = uniforms.time * uniforms.speed;
  var p = uv;
  if (uniforms.pointer.x >= 0.0) {
    let r = uv - uniforms.pointer;
    p += vec2f(r.y, -r.x) * exp(-19.0 * dot(r,r)) * 1.7;
  }
  let x = p.x + 0.22 * sin(p.y * 8.0 + t);
  let y = p.y + 0.13 * sin(x * 5.7 - t) + 0.08 * sin(x * 3.0 + t);
  let wave = sin(7.0 * x + 4.0 * y + t);
  let d = y - 0.58 + 0.19 * p.x + 0.055 * wave + 0.05 * sin(16.0 * y + x * 4.0 - t)
    - 0.36 * (1.0 - smoothstep(0.2, 0.44, uv.y)); // Keep the fire below the words.
  let blue = mix(vec3f(0.014,0.06,0.28), vec3f(0.12,0.36,0.95), smoothstep(-0.52,0.0,d));
  let fire = mix(vec3f(1.0,0.53,0.16),vec3f(0.84,0.24,0.065),smoothstep(0.0,0.28,d));
  let glow = exp(-abs(d + 0.045) * 17.0);
  let light = glow * vec3f(0.31,0.48,0.54) + vec3f(0.36 * exp(-abs(d - 0.032) * 33.0));
  let grain = fract(52.982 * fract(dot(uv * uniforms.resolution, vec2f(0.0671,0.00584))));
  let color = mix(blue, fire, smoothstep(-0.003,0.003,d)) + light;
  return vec4f(color * (0.92 + 0.08 * wave) + vec3f((grain - 0.5) * 0.025), 1.0);
}`

function InkFallback() {
  const { reduced } = useTour()
  const drift = useValue(0), pull = useValue(0)
  const ref = useGesture(Gestures.pan({
    outputs: { translationY: pull },
    onEnd() {
      if (reduced) pull.set(0)
      else pull.setSource(Values.spring(0))
    },
  }))
  useFocusEffect(() => {
    if (reduced) return
    drift.setSource(Values.timeline([{ at: 0, value: 0 }, { at: 4600, value: -0.22 }],
      { iterations: Infinity, direction: 'alternate' }))
    return () => drift.stopAnimation()
  }, [drift, reduced])
  return (
    <div ref={ref} style={{ position: 'absolute', inset: 0, overflow: 'hidden', touchAction: 'none' }}>
      <div motion={{ rotate: drift, translateY: pull }} style={{ position: 'absolute', inset: '-25%',
        backgroundImage: 'radial-gradient(ellipse 96% 51% at 86% 100%, #BA3413 34%, #E8762C 75%, #FFD18D 97%, #ACE7FF 100%, #417DF6 109%, #2456C5 123%, #081D59 164%)' }} />
    </div>
  )
}

export default function Home() {
  const { demo, reduced, width, top, bottom, inset, height } = useTour()
  const fill = { position: 'absolute', inset: 0, width: '100%', height: '100%' } as const
  const title = width * 0.32
  return (
    <main style={{ ...column, position: 'relative', minHeight: top + height + bottom,
      alignItems: 'center', justifyContent: 'space-between', gap: 64,
      fontFamily: 'system-ui', color: 'white', backgroundColor: '#123B99' }}>
      <UI.Shader source={ink} animated={!reduced} uniforms={{ speed: reduced ? 0 : demo ? 0.76 : 0.36 }}
        style={{ ...fill, touchAction: 'none' }}
        fallback={<InkFallback />} />
      <div style={{ width: width - 44, position: 'relative', pointerEvents: 'none',
        marginTop: top + 14, marginLeft: inset.left, marginRight: inset.right }}>
        <h1 style={{ margin: 0, fontSize: title, lineHeight: 1, fontWeight: 900,
          letterSpacing: -title * 0.06 }}><Tight>One</Tight></h1>
        <div style={{ fontSize: 19, fontWeight: 550, letterSpacing: -0.5, marginTop: 10 }}>
          Drag the ink, then pick a scene.
        </div>
      </div>
      <div style={{ position: 'relative', width: width - 44, marginLeft: inset.left,
        marginRight: inset.right, marginBottom: bottom }}>
        <UI.Glass variant="clear" tint="rgba(12,20,48,0.3)" style={{ borderRadius: 32, pointerEvents: 'auto' }}>
          <div style={{ ...column, padding: '4px 22px', borderRadius: 32,
            // AppKit's glass can turn light. White text needs a darker one.
            backgroundColor: process.env.ONE_PLATFORM === 'macos' ? 'rgba(8,16,44,0.82)' : 'transparent' }}>
            {pages.map(([path, label], i) => (
              <Link key={path} href={path} searchParams={demo ? { demo: 1 } : {}} asChild>
                <button style={{ ...row, padding: '0 5px 0 0', height: 72, gap: 18, fontFamily: 'system-ui',
                  border: 0, borderTop: i ? '1px solid rgba(255,255,255,0.24)' : 0,
                  backgroundColor: 'transparent', color: 'white' }}>
                  <span style={{ fontSize: 14, fontWeight: 650, opacity: 0.8 }}>0{i + 1}</span>
                  <span style={{ flex: 1, textAlign: 'left', fontSize: 24, letterSpacing: -0.9, fontWeight: 700 }}>{label}</span>
                  <Chevron />
                </button>
              </Link>
            ))}
          </div>
        </UI.Glass>
      </div>
    </main>
  )
}
