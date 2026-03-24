# Team Ops Plugin for OpenClaw

`Team Ops` is an OpenClaw plugin that turns messy working conversations into clear execution outputs.

It is built for high-frequency team workflows:

- chat thread to status update
- meeting transcript to action register
- incident room to executive brief
- planning notes to PM digest

The plugin ships with:

- `team_ops_digest`: an agent tool that extracts summary bullets, decisions, action items, blockers, risks, open questions, and ready-to-send updates
- `team-ops-digest`: a CLI command that generates the same digest from a local text file

## Why this plugin

Many plugin ecosystems start with connectors. `Team Ops` starts with an outcome people can immediately feel:

- less manual note cleanup
- faster follow-through after meetings
- clearer reporting for leads and execs
- a useful artifact even without deep third-party integrations

That makes it easy to demo, easy to adopt, and easy to judge.

## Install

```bash
openclaw plugins install /absolute/path/to/plugins/openclaw-team-ops
```

From npm:

```bash
openclaw plugins install npm:team-ops
```

Then enable it in your OpenClaw config if needed:

```json
{
  "plugins": {
    "entries": {
      "team-ops": {
        "enabled": true
      }
    }
  }
}
```

## Tool usage

The main tool is `team_ops_digest`.

Parameters:

- `transcript` required raw multi-line transcript
- `audience` optional `team`, `exec`, or `pm`
- `max_items` optional cap for decisions/actions/risks/questions
- `include_timeline` optional boolean
- `output_format` optional `markdown` or `json`

Example prompt:

```text
Use team_ops_digest on this transcript and give me the markdown output for execs.
```

## Output shape

The markdown output is designed to be paste-ready. It can include:

- summary
- decisions
- action items with owners when detectable
- blockers and risks
- open questions
- timeline
- status update
- exec brief

## CLI usage

```bash
openclaw team-ops-digest --file ./examples/standup-transcript.txt
openclaw team-ops-digest --file ./examples/standup-transcript.txt --audience exec --json
```

## Config

Example plugin config:

```json
{
  "plugins": {
    "entries": {
      "team-ops": {
        "enabled": true,
        "config": {
          "defaultAudience": "team",
          "defaultMaxItems": 6,
          "defaultTimezone": "Asia/Shanghai"
        }
      }
    }
  }
}
```

## Local verification

```bash
cd plugins/openclaw-team-ops
npm test
npm run lint:quick
npm publish --dry-run
```

The plugin has also been exercised inside a live OpenClaw install by loading the plugin, allowing the tool, and executing a real `team_ops_digest` tool call against a sample transcript.

## Publishing notes

This package is now published to npm and submitted to the OpenClaw community listing PR flow.

See [PUBLISHING.md](/Users/jimmy/Github/OpenClawSkill/plugins/openclaw-team-ops/PUBLISHING.md) for the full checklist and release process.
