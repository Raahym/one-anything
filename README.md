<p align="center">
  <img src="docs/assets/one.png" width="760" alt="Two identical app windows, one blue and one orange. Where they overlap they form a white numeral 1.">
</p>

<h1 align="center">one-anything</h1>

<p align="center"><b>Move your React app to One. Check that it is still the same app.</b></p>

<p align="center">
<a href="https://github.com/fatihuzuntas/one-anything/releases/latest"><img src="https://img.shields.io/github/v/release/fatihuzuntas/one-anything?style=flat&colorA=111111&colorB=2456c5&label=release" alt="Latest release"></a>
<a href="https://github.com/fatihuzuntas/one-anything/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/fatihuzuntas/one-anything/ci.yml?branch=main&style=flat&colorA=111111&colorB=2456c5&label=tests" alt="Test status on macOS and Linux"></a>
<a href="package.json"><img src="https://img.shields.io/badge/dependencies-0-2456c5?style=flat&colorA=111111&colorB=2456c5" alt="No dependencies"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111111?style=flat&colorA=111111&colorB=2456c5" alt="MIT license"></a>
</p>

<p align="center"><sub>Unofficial. Not affiliated with the One project.</sub></p>

[One](https://github.com/onejs/one) runs one React codebase on the web, iOS, macOS, Android and Linux from a single binary. Moving an Expo, Next.js or Vite app to it means replacing the router, the components and most native packages. You, or a coding agent, can write that port. The hard question comes after: **does it still do what the original did?**

one-anything plays both apps the same way in headless Chrome and shows every place they differ. It does not translate code.

[Check a port](#check-a-port) · [Results](#what-it-found-so-far) · [Benchmark](docs/benchmark.md) · [Coding agents](#let-a-coding-agent-do-it) · [Scan an app](#scan-an-app) · [How it works](docs/how-it-works.md) · [Contributing](CONTRIBUTING.md)

![The report: the original and the port side by side. After clicking Active, the port still lists a finished todo.](docs/assets/report.png)

<p align="center"><sub>TodoMVC's React app and its port to One, with a fault planted in the port: it ignores the filter in the address.</sub></p>

## What it found so far

| Original | Port | Screens compared | Result |
| --- | --- | ---: | --- |
| [TodoMVC React](https://github.com/tastejs/todomvc/tree/master/examples/react), written by the TodoMVC team | [examples/todomvc](examples/todomvc) | 138 | all the same, one accepted difference: a request for a missing file |
| Notes, an Expo Router app of ours | [examples/notes](examples/notes) | 54 | all the same, after fixing what it found |

- **It found real mistakes.** The first Notes port kept the cursor in the field after Enter, where React Native's `TextInput` leaves it. We had not noticed.
- **Planted mistakes.** We put 12 faults in the TodoMVC port, one at a time. The first run caught 10. One got through because no flow finished only some of the todos first; with that flow added it is caught. The other marks the wrong filter as selected, which only changes how it looks, and **looks are not compared**.

Measured on 2026-12-27 with One 3.26.3 on an Apple silicon Mac. A pass covers the routes and steps you list and the web build, nothing else: [what a pass does not show](docs/how-it-works.md#what-a-pass-does-not-show).

## The same app in four frameworks

Notes, written in One, React Router, Next.js and Expo, checked against one recording and then measured. One is far ahead on the server. In the browser React Router is lighter and usable sooner.

![Pages rendered per second and JavaScript sent, by framework](docs/assets/benchmark.png)

[All numbers, the method and what was not measured](docs/benchmark.md)

## Check a port

You need Node 22.13 or later, git, and Chrome, Chromium or Edge. `npx` runs it straight from GitHub; it is not on npm yet.

Serve the original and the port, and write down what to do in `one-anything.json`. Targets are the names people see, so one step works in both apps:

```json
{
  "original": "http://localhost:3000",
  "port": "http://localhost:3001",
  "routes": ["/", "/about", "/missing"],
  "flows": {
    "add a note": ["open /", "type New note = Buy milk", "click Add", "click link \"Buy milk\""]
  }
}
```

```sh
npx github:fatihuzuntas/one-anything record   # play the original
npx github:fatihuzuntas/one-anything check    # play the port and compare; exits 1 on a difference
npx github:fatihuzuntas/one-anything report   # one HTML file with everything
```

```text
add with the keyboard › 3. press Enter (390x844 light)
  focus: "" → "textbox \"New note\""

38 screens the same, 6 different, 0 accepted, 0 not judged.
```

It compares status codes, redirects, titles, visible text, headings, links, controls with their names and states, focus, errors, failed requests and sideways scrolling. The original is played twice, and what differs between those two runs is not held against the port. A difference you want can be accepted in the config, with a reason that the report shows. [How it works](docs/how-it-works.md)

## Let a coding agent do it

An agent can write the port and hold itself to the original. `setup` registers an MCP server (`scan`, `record`, `check`, `differences`) and a skill for Claude Code and Cursor, and prints the lines for Codex. Without `--write` it only lists what it would change.

```sh
npx github:fatihuzuntas/one-anything setup -C path/to/project --write
```

The agent has no tool to edit the recording or to accept a difference: that stays your decision. [Agent guide](docs/agents.md)

## Scan an app

Before you port, see what is ahead. `scan` reads the app without running any of its code.

```sh
npx github:fatihuzuntas/one-anything scan path/to/your/app
```

Part of what it says about [Next.js Commerce](https://github.com/vercel/commerce):

```text
Source: Next.js app router (package.json depends on "next"; app/ has page or route files). 66 source files read.

Routes: 16 from app/
  /[page]                app/[page]/page.tsx -> routes/[page]/index.tsx
  /api/revalidate        app/api/revalidate/route.ts -> routes/api/revalidate+api.ts
  loading                app/search/loading.tsx -> ?  [needs a person]
```

Every mapping comes from One's own docs at one commit. Where they say nothing, `scan` says "not covered in One's docs" and does not guess. [What it reads and what it cannot see](docs/scan.md)

## Principles

- **The original decides.** Its behaviour is recorded first, and the port is held to that.
- **Not a pixel diff.** A port may look different. Words, links, controls, navigation and errors may not change without you saying so.
- **A pass says what it did not cover.** Routes and steps that were never played can still differ.
- **Local.** No account, no telemetry, no dependencies.

Next: [native builds](https://github.com/fatihuzuntas/one-anything/issues/6) and [pages behind a login](https://github.com/fatihuzuntas/one-anything/issues/7).

## License

[MIT](LICENSE)
