# Tour

One React codebase on iPhone, Mac and web. Filmed on the iPhone simulator; not tried on a real phone yet.

![Three iPhones: ink behind a glass menu, a turning numeral 1, a ball on a spring](../../docs/assets/tour.webp)

Run `one dev` here with One 3.26.3 and open the printed URL. No install step.

| Open | Try |
| --- | --- |
| `/` | Drag through the WGSL ink behind the glass menu. Without WebGPU, drag the moving gradient. |
| `/solid` | Spin the extruded 1. One Canvas projects the mesh, bevels and reflection. |
| `/springs` | Choose a spring and throw the ball. Values drive the ball and trail outside React renders. |
| `/rows` | Jump to row 5,000 in a virtual list of 10,000 sample days. |
| `/parts` | Pick a train, then tap **View ticket** for a sheet and haptic feedback on supported hardware. |

Append `?demo=1` to play a scene on repeat. Reduce Motion turns autoplay off.

## Apple builds

Use an Apple Silicon Mac with Xcode and a booted iPhone simulator.

```sh
one build --target ios-simulator --outdir ./build-ios
xcrun simctl install booted ./build-ios/Tour.app
xcrun simctl openurl booted 'tour://solid?demo=1'

one build --target macos --outdir ./build-macos
open ./build-macos/Tour.app
```

For live edits, run `one dev --target ios-simulator` or `one dev --target macos`.
For production web, run `one build` and `one serve`. Run `one check` to check the app and `one test --target web` to test it in a real browser. The tests need one: the default headless target has no canvas and no layout.
