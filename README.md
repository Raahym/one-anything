<h1 align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg#still">
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/logo.svg#still">
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/logo-dark.svg">
    <img src="docs/assets/logo.svg" width="400" alt="Two identical app windows, one blue and one orange. Where they meet they form the numeral 1.">
  </picture>
  <br>
  one-anything
</h1>

<p align="center"><b>Move your React app to One. Check that it is still the same app.</b></p>

<p align="center">
<a href="https://github.com/fatihuzuntas/one-anything/releases/latest"><img src="https://img.shields.io/github/v/release/fatihuzuntas/one-anything?style=flat&colorA=111111&colorB=2456c5&label=release" alt="Latest release"></a>
<a href="https://github.com/fatihuzuntas/one-anything/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/fatihuzuntas/one-anything/ci.yml?branch=main&style=flat&colorA=111111&colorB=2456c5&label=tests" alt="Test status on macOS and Linux"></a>
<a href="package.json"><img src="https://img.shields.io/badge/dependencies-0-2456c5?style=flat&colorA=111111&colorB=2456c5" alt="No dependencies"></a>
<a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-111111?style=flat&colorA=111111&colorB=2456c5" alt="MIT license"></a>
</p>

<p align="center">
  <a href="examples/tour"><picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="docs/assets/tour-still.webp">
    <img src="docs/assets/tour.webp" width="880" alt="Three iPhones side by side. Blue and orange ink flows behind a glass menu, a solid numeral 1 turns above its reflection, and a ball is thrown and springs back along a dotted trail.">
  </picture></a>
</p>

<p align="center"><sub><a href="examples/tour">Tour</a>, an app in this repository: React on One, the same code on iPhone, Mac and web. Filmed on the iPhone simulator.</sub></p>

[One](https://github.com/onejs/one) runs one React codebase on the web, iOS, macOS, Android and Linux from a single binary. You, or a coding agent, can write the port from Expo, Next.js or Vite. The hard question comes after: **does it still do what the original did?**

one-anything plays both apps the same way in headless Chrome and shows every place they differ. It does not translate code.

<p align="center">
  <img src="docs/assets/check.gif" width="880" alt="The same three steps are played in the original and in the port. After a task is marked done, the original's list of open tasks drops it. The port says Open 3 but still shows the task, and the check marks that step.">
</p>

<p align="center"><sub>A mistake planted in the port of <a href="examples/today">Today</a>: a <code>useMemo</code> without all its dependencies. The counters are right and the list is old.</sub></p>

> Unofficial. Not affiliated with the One project.

[Start](#start) · [What it compares](#what-it-compares) · [Results](#results) · [Coding agents](#let-a-coding-agent-do-it) · [Scan an app](#scan-an-app) · [Speed](#speed) · [Tour](#what-a-port-can-grow-into) · [How it works](#how-it-works) · [Limits](#limits)

## Start

You need [Node](https://nodejs.org) 22.13 or later, git, and Chrome, Chromium or Edge. There is nothing to install: `npx` runs it from GitHub.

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

<details>
<summary>The report for the mistake above</summary>

![The report: a table of what only the port shows, above the original and the port side by side](docs/assets/report.png)

</details>

## What it compares

| | Compared on every screen |
| --- | --- |
| **What people read** | visible text, headings, image descriptions, titles, language |
| **What people use** | links and where they go, buttons, fields, their values and states, focus |
| **What is selected** | which tab or filter stands out, even when only its style says so |
| **What goes wrong** | errors, failed requests, wrong status codes, redirects, sideways scrolling |

The original is played twice, and what differs between those two runs is not held against the port. A difference you want is accepted in the config, with a reason that the report shows.

| Your question | Answer |
| --- | --- |
| Can the port look different? | Yes. Words, links, controls and navigation may not change without you saying so. |
| Can it sign in? | Yes. Write the steps under `login` and keep the password in an environment variable. It never reaches the recording or the report. [How](docs/how-it-works.md#pages-behind-a-login) |
| Does the original have to be React? | No. Anything Chrome can open works. |
| Does the port have to be One? | No. `scan` knows only One, but `check` compares any two web apps. |
| Does it send anything anywhere? | No. No account, no telemetry, no dependencies. |

## Results

| Original | Port | Screens | Result |
| --- | --- | ---: | --- |
| [TodoMVC React](https://github.com/tastejs/todomvc/tree/master/examples/react), by the TodoMVC team | [examples/todomvc](examples/todomvc) | 138 | the same, one accepted difference: a request for a missing file |
| [Today](examples/today), Vite and React Router | [examples/today](examples/today) | 228 | the same, one accepted difference: One answers 404 for a missing page, the original 200 |
| [Notes](examples/notes), Expo Router | [examples/notes](examples/notes) | 54 | the same, after fixing what it found |

- **It found real mistakes.** The first Notes port kept the cursor in the field after Enter, where React Native's `TextInput` leaves it. We had not noticed.
- **Planted mistakes.** We put 12 faults in the TodoMVC port, one at a time. The first run caught 10. One more needed a flow that finished only some of the todos. The last marked the wrong filter, which only changes how it looks; `check` now compares that too.

<table>
<tr>
<td width="33%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/assets/today-day-dark.png">
<img src="docs/assets/today-day-light.png" width="250" alt="Today on a phone: March 12, a ring that says 3 of 7 done, three filters and a list of tasks">
</picture><br>
<b>One page per task</b><br>
A task you add gets an address the build never saw. The server renders it.<br>
<a href="examples/today/one/routes/task/%5Bid%5D%2Bssr.web.tsx">See the code</a>
</td>
<td width="33%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/assets/today-week-dark.png">
<img src="docs/assets/today-week-light.png" width="250" alt="A page called This week: seven days with a bar each, Saturday marked as the best day">
</picture><br>
<b>Same words, any look</b><br>
Text, links and controls are compared. Pixels are not, so you may redesign.<br>
<a href="examples/today/one/routes/week.web.tsx">See the code</a>
</td>
<td width="33%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/assets/today-done-dark.png">
<img src="docs/assets/today-done-light.png" width="250" alt="The ring is closed at 7 of 7 and a card says All done for today">
</picture><br>
<b>13 flows, 228 screens</b><br>
Add, finish, filter, delete, come back. On a phone and a tablet, light and dark.<br>
<a href="examples/today/one-anything.json">See the flows</a>
</td>
</tr>
</table>

<p align="center"><sub>Three screens of <a href="examples/today">Today</a>, a React app and its port to One. The check says they are the same.</sub></p>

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
Routes: 16 from app/
  /[page]                app/[page]/page.tsx -> routes/[page]/index.tsx
  /api/revalidate        app/api/revalidate/route.ts -> routes/api/revalidate+api.ts
  loading                app/search/loading.tsx -> ?  [needs a person]
```

Every mapping comes from One's own docs at one commit. Where they say nothing, `scan` says so and does not guess. [What it reads and what it cannot see](docs/scan.md)

## Speed

Is One worth the move? We wrote the same app in One, React Router, Next.js and Expo, checked that they behave the same, and measured them.

![On the server: 11,797 pages per second in One, 5,034 in React Router, 1,444 in Next.js; first page 95, 188 and 292 ms after the start](docs/assets/speed.png)

| | One | The others |
| --- | ---: | --- |
| Pages rendered per second | **11,797** | React Router 5,034, Next.js 1,444 |
| Server memory at rest | **44 MB** | React Router 91 MB, Next.js 103 MB |
| Server start to first page | **95 ms** | React Router 188 ms, Next.js 292 ms |
| Save a file to see the change | **36 ms** | Next.js 41 ms, React Router 104 ms, Expo 161 ms |
| Production build | **0.54 s** | React Router 0.60 s, Next.js 1.80 s, Expo 9.68 s |
| Idle CPU of a small Mac window in the background | **0.11%** | the same window in [Blood](https://github.com/anomalyco/blood), a compiled language: 1.38% |

These are the rows One wins, on an M1 Mac. It does not win them all: React Router sends less JavaScript and is usable sooner on a slow phone, and Blood's app is over 50 times smaller. [All numbers, the method and what was not measured](docs/benchmark.md)

## What a port can grow into

The web is only one of the places One runs. Tour is not a port: we wrote it to see how far the same React code goes.

<table>
<tr>
<td width="33%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-rows-dark.webp">
<img src="docs/assets/tour-rows-light.webp" width="250" alt="A phone page called Ten thousand: one row per day, each with its number and a small bar chart">
</picture><br>
<b>Ten thousand rows</b><br>
A virtual list. Jump to row 5,000 and it is there.<br>
<a href="examples/tour/routes/rows.tsx">See the code</a>
</td>
<td width="33%" valign="top">
<picture>
<source media="(prefers-color-scheme: dark)" srcset="docs/assets/tour-parts-dark.webp">
<img src="docs/assets/tour-parts-light.webp" width="250" alt="A phone page called Native parts: a train ticket to Milan above a destination, a date, a window seat switch and a passenger slider">
</picture><br>
<b>The phone's own parts</b><br>
On an iPhone the switch and the slider are SwiftUI's. The rest is the same code everywhere.<br>
<a href="examples/tour/routes/parts.tsx">See the code</a>
</td>
<td width="33%" valign="top">
<img src="docs/assets/tour-mac.webp" width="250" alt="Tour in a Mac window: the word One over blue and orange ink, and a menu with four scenes"><br>
<b>A window on the Mac</b><br>
<code>one build --target macos</code> makes the app. The ink is one shader on all three.<br>
<a href="examples/tour/routes/index.tsx">See the code</a>
</td>
</tr>
</table>

## How it works

```mermaid
flowchart LR
  C[one-anything.json<br>routes and flows] --> R[record<br>plays the original twice]
  R --> L[(recording<br>locked with checksums)]
  C --> K[check<br>plays the port once]
  L --> K
  K --> D[report<br>every difference,<br>side by side]
```

Each route and flow runs in its own fresh browser context, with a fixed clock, time zone and language. A step waits until the page is quiet, then reads Chrome's accessibility tree and the visible text. [The whole story](docs/how-it-works.md)

## Limits

- **It plays only what you list.** Routes and steps that were never played can still differ. A pass says so.
- **It checks the web build.** iOS, Android and desktop builds are not run yet: [issue 6](https://github.com/fatihuzuntas/one-anything/issues/6).
- **It does not judge the look.** The report puts the screenshots side by side for you.
- **Tested on macOS and Linux,** with Node 22 and 24. Windows has not been tried: [issue 8](https://github.com/fatihuzuntas/one-anything/issues/8).

[Contributing](CONTRIBUTING.md) · [Changelog](CHANGELOG.md) · [MIT license](LICENSE)
