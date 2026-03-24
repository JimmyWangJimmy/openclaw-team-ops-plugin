# Publishing Checklist

This package is structured to satisfy the current OpenClaw community plugin flow documented on `docs.openclaw.ai` as of `2026-03-24`.

## 1. Publish the package

Choose a final package name and publish it publicly to npm.
The current package name is `team-ops` so the package hint matches the plugin id:

```bash
npm publish --access public
```

Recommended before publishing:

```bash
npm test
npm run lint:quick
npm pack
npm publish --dry-run
```

## 2. Push source to a public GitHub repository

The community listing expects:

- public source
- install instructions
- issue tracker
- one-line description

## 3. Submit to the OpenClaw community plugins list

Prepare these fields for the official PR/submission:

- Plugin name: `Team Ops`
- npm package name: final published name
- GitHub repository URL
- One-line description: `Turns chat transcripts into decisions, action items, blockers, and ready-to-send status updates.`
- Install command: `openclaw plugins install npm:<package-name>`

## Notes

- Native OpenClaw plugins are currently distributed as installable plugin packages, typically through npm.
- ClawHub publishing documentation is primarily for skills; this plugin package follows the native plugin path.
