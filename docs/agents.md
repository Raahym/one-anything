# Let a coding agent run the loop

A coding agent can port an app to One and check its own work with one-anything. It gets two things:
an MCP server with the tools, and a skill that says how to use them.

## Set it up

```sh
npx github:fatihuzuntas/one-anything setup -C path/to/project           # list what would change
npx github:fatihuzuntas/one-anything setup -C path/to/project --write   # change it
```

| client | what setup does |
| --- | --- |
| Claude Code | adds the server to `.mcp.json` and copies the skill to `.claude/skills/one-anything/SKILL.md` |
| Cursor | adds the server to `.cursor/mcp.json` |
| Codex | prints a block for `~/.codex/config.toml`; setup never writes outside the project |

`--write` merges into existing JSON and keeps every other server and key. It refuses a file that is
not valid JSON, and then writes nothing at all. A skill file that differs from this version is kept
unless you pass `--force`. Running it again changes nothing.

Run through `npx`, setup registers `npx -y github:fatihuzuntas/one-anything#v<version> mcp`, with the
tag of the version that ran it. Run from a clone, it registers `node` with the absolute path of that
clone's `bin/one-anything.js`; move the clone, and run setup again. `npx` and `git`, or `node`, must
be on the PATH the client sees. Claude Code asks you to approve a server from `.mcp.json` the first time.

## The MCP server

`one-anything mcp` speaks MCP over stdin and stdout: newline-delimited JSON-RPC 2.0, protocol
versions 2025-06-18, 2025-03-26 and 2024-11-05. Only protocol messages go to stdout; anything
else goes to stderr.

| tool | arguments | result |
| --- | --- | --- |
| `scan` | `dir` | the scan as text, and the full result as `structuredContent` |
| `record` | `dir`, `url`, `only` | screens recorded and how many fields were unstable |
| `check` | `dir`, `url`, `only` | `passed`, `only` when given, the summary, and which screens differ |
| `differences` | `dir`, `route`, `what`, `offset`, `limit` | a page of differences from the last check |

`dir` is an absolute path: the app for `scan`, the folder with `one-anything.json` for the rest.
Arguments are checked strictly; an unknown one is an error that names the allowed ones.

- A pass reads "The port behaves like the recording." only when everything was checked and judged;
  with `only`, or with screens that had unstable lines, the text says what was left out.
- A failed check is a normal result: `isError` false, `passed: false`. A setup mistake (no
  recording, nothing at the URL, the port URL is the original's) is `isError` true with the message.
- `differences` reads `.one-anything/check.json`. `route` takes a route or a flow name, `what` a
  field. It returns at most `limit` (default 20, at most 100) and `next`, the offset of the next page.
  Accepted differences are left out.
- `record` and `check` send `notifications/progress` when the call has a `progressToken`: one
  for each route or flow played. One record or check runs at a time per server; a second one is refused.
- Chrome starts only when a record or check plays, and stops when it ends. When stdin ends the
  server stops Chrome and exits; a record or check cut off that way writes nothing.

There is no tool to edit the recording or to accept a difference. Accepting a difference is a
decision for a person, who adds an `accept` entry to `one-anything.json`.

## The skill

[`skills/one-anything/SKILL.md`](../skills/one-anything/SKILL.md) gives the agent the workflow:
scan, ask about what needs a person, write flows that cover each control and state, record, port one
route at a time, check, read differences, fix the port, and report what a pass does not show.
It also lists the flow steps and mistakes seen on real ports.
