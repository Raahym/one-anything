# The same app in four frameworks

The Notes example, written in [One](../examples/notes/one), [React Router](../examples/notes/react-router), [Next.js](../examples/notes/next) and [Expo](../examples/notes/expo). one-anything first checked that they behave the same; then we measured them. One app is one data point: a small list, with no data fetching, images or CSS framework. What it mostly shows is each framework's fixed cost.

**In short.** On the server One is far ahead: 2.3 times the pages per second of React Router and 8.2 times those of Next.js, with the least memory. In the browser it is not: React Router sends less JavaScript and is usable sooner, and Next.js opens the next page faster on a slow connection.

![Pages rendered per second and JavaScript sent, by framework](assets/benchmark.png)

## Do they behave the same?

Each was checked against the recording of the Expo app, 54 screens.

| | Same | Different | Why |
| --- | ---: | ---: | --- |
| One | 54 | 0 | |
| React Router | 52 | 2 | its server redirects `/about` to `/about/`, because the page is prerendered as a folder |
| Next.js | 44 | 10 | it adds a hidden line that reads the new page's title to screen readers |

Both differences come from the framework, not from the app, so we left them in.

## Server

Every request asks for a different `/note/<id>`, so nothing is answered from a cache, and every answer is checked. One server process, 48 connections for 6 seconds after a warm-up, median of 3 runs. Higher is better in the first row, lower in the rest. The start is measured on its own, median of 10.

| | One | React Router | Next.js | Expo |
| --- | ---: | ---: | ---: | ---: |
| Pages per second | 11,797 | 5,034 | 1,444 | – |
| Median answer, ms | 3.8 | 9.1 | 33.7 | – |
| 99th percentile, ms | 8.1 | 16.4 | 49.1 | – |
| Start to first page, ms | 95 | 188 | 292 | – |
| CPU per page, ms | 0.09 | 0.25 | 0.99 | – |
| Memory at rest, MB | 44 | 91 | 103 | – |
| Memory after the load, MB | 155 | 346 | 436 | – |

Expo is left out: `expo serve` is meant for trying a build locally. Next.js renders this page with React Server Components, which is more work per request.

## Browser

First visit to `/` with an empty cache, median of 15 visits per app in random order. All four are served through the same HTTP/2 front with brotli, so their own local servers do not count. Lower is better.

Slow phone: CPU 4 times slower, 1.6 Mbit/s, 150 ms delay.

| | One | React Router | Next.js | Expo |
| --- | ---: | ---: | ---: | ---: |
| First paint, ms | 224 | 232 | 224 | 248 |
| List usable, ms | 1,114 | 914 | 1,076 | 1,796 |
| Click to the About page, ms | 167 | 187 | 23 | 323 |
| JavaScript sent, KB | 122.9 | 97.7 | 120.4 | 240.9 |
| Memory used by the page, MB | 1.95 | 1.97 | 2.44 | 4.40 |

No limits: this Mac, local connection.

| | One | React Router | Next.js | Expo |
| --- | ---: | ---: | ---: | ---: |
| First paint, ms | 32 | 36 | 36 | 36 |
| List usable, ms | 71 | 34 | 48 | 81 |
| Click to the About page, ms | 6 | 23 | 23 | 318 |

- One starts its JavaScript only after the page is painted, so its list is usable later than its size suggests.
- Next.js fetches linked pages ahead of the click. That is why its About page opens at once on a slow connection.
- Expo ships React Native Web, because the same source also builds native apps. The One port here uses web elements, so this is not a like-for-like comparison of the two.

## Build

Production build with the output and caches deleted first, median of 3.

| | One | React Router | Next.js | Expo |
| --- | ---: | ---: | ---: | ---: |
| Build, seconds | 0.54 | 0.60 | 1.80 | 9.68 |
| Tools on disk, MB | 150 | 118 | 400 | 420 |

`next build` also checks types; the others do not. For One the tools are a single program, for the rest `node_modules`.

## Development

From starting the development server, with no cache, to its first page: median of 3. From saving a file to seeing the change in Chrome: median of 10 saves after two to warm up. Text typed into the page survived every save in all four.

| | One | React Router | Next.js | Expo |
| --- | ---: | ---: | ---: | ---: |
| Start to first page, ms | 721 | 674 | 1,418 | 1,434 |
| Save to screen, ms | 36 | 104 | 41 | 161 |
| Packages in `node_modules` | 0 | 215 | 93 | 593 |

## A native window

One also builds Mac apps. [Blood](https://github.com/anomalyco/blood) is a new compiled language with its own UI toolkit, so it is a hard opponent: no JavaScript at all. We wrote [Blood's own checklist example](https://github.com/anomalyco/blood/tree/v0.0.25) again [in One](../examples/checklist/one), with the same window, rows, switches and button. This is one tiny window, and Blood is pre-alpha.

Started in turn; medians of 10 rounds on the M1 and 15 on the virtual Mac, after one to warm up. Idle CPU is read for 2 seconds on the M1 and 5 on the virtual Mac. Lower is better.

| | One | Blood |
| --- | ---: | ---: |
| **M1, screen locked, window behind the lock** | | |
| Start to window, ms | 163 | 169 |
| CPU while idle | 0.11% | 1.38% |
| Wakeups per second while idle | 2.5 | 58 |
| Memory, MB | 29.2 | 33.3 |
| **GitHub's virtual M1, window in front** | | |
| Start to window, ms | 423 | 649 |
| CPU while idle | 0.91% | 1.71% |
| Memory, MB | 29.6 | 26.4 |
| **Build and size** | | |
| Release build from nothing, seconds | 12.1 | 2.8 |
| App on disk, MB | 77 | 1.4 |
| Download, zipped, MB | 33.6 | 0.6 |

- One rests better: it does less while nothing happens, on both machines.
- The start is a tie on the M1. Memory goes one way on one machine and the other way on the other, so call that a tie too.
- Blood builds four times faster and its app is over 50 times smaller. One's app carries a JavaScript engine and React.
- Blood builds a bare program; we put it in an `.app` so macOS treats both alike.

## Not measured

Phones, large apps, a native window while it is used, data loading, streaming, and more than one server process.

## Run it yourself

Measured on 2026-12-27: Apple M1, macOS, Node 24.13.1, Chrome 159.0.8154.113, One 3.26.3, React Router 8.5.5, Next.js 16.5.3, Expo 58.1. Ranges for every number: [bench/results.json](../bench/results.json).

```sh
for app in expo next react-router; do (cd examples/notes/$app && npm ci); done
node bench/notes.js   # needs the One CLI on the PATH; about 10 minutes, leave the computer alone
```

The native window: run the [native-bench](../.github/workflows/native-bench.yml) workflow, or `bench/native/run.sh One=<program> Blood=<program>` on a Mac. Every round: [bench/native/results](../bench/native/results).

Something unfair to a framework? [Open an issue](https://github.com/fatihuzuntas/one-anything/issues) or send a fix.
