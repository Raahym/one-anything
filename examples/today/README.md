# Today: React to One

A day planner written for this repository: a list with filters, a page per task, a week view, dark mode and storage. [original](original) uses React, Vite and React Router. [one](one) is the port.

```sh
cd original && npm install && npm run build && npm start                  # port 4384
cd one && one build && HOST=127.0.0.1 one serve --port 4385                # needs the One CLI
node ../../bin/one-anything.js record && node ../../bin/one-anything.js check   # from this folder
```

228 screens: 4 routes and 13 flows, on a phone and a tablet size, in light and dark.

- `/task/[id]` is rendered per request (`+ssr`), because a task you add in the browser has an address that no build could know.
- The only accepted difference: One answers 404 for a page that does not exist. The original is one static page, so its server answers 200.
- Use the code of the next release for this check. This port found a mistake in one-anything itself. Server-rendered React puts a comment between two texts, Chrome then drops the space from the button's name, and `check` blamed the port for "All7". The next release reads the name as "All 7".
