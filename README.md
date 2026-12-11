# stylesheet-ui

Add editable React Native components to an existing Expo app. The CLI copies TypeScript source, and the components use React Native’s `StyleSheet.create` and shared theme tokens.

```sh
npm install --save-dev stylesheet-ui
npx stylesheet-ui init
npx stylesheet-ui add button
```

Follow the [getting started guide](https://stylesheet-ui.dev/getting-started/) or build a [settings screen](https://stylesheet-ui.dev/recipes/settings-screen/) with light, dark, and system appearance controls.

## What's included

40 components grouped by purpose:

- **Layout:** Screen, Stack (+ HStack / VStack), Divider
- **Display:** Text, Avatar, Badge, Card, ListItem, List, Section, SettingsRow, Skeleton, Table
- **Inputs:** Button, Input, Switch, Checkbox, Radio, Slider, Select
- **Feedback:** Spinner, Progress, Alert, Toast
- **Overlays:** Modal, AlertDialog, Tabs, Accordion, BottomSheet, Menu, Tooltip
- **Auth:** AuthScreen, SignInForm, SignUpForm, ForgotPasswordForm, OtpInput, SocialAuthButtons, SocialIcons, NewPasswordForm, UserCard — backend-agnostic; wire each to your auth provider

Plus theme tokens (colors light + dark, spacing, radius, typography, shadows) and a `useThemeMode()` hook for in-app Light / Dark / System toggles.

Run `npx stylesheet-ui list` to see them in your terminal.

## See how to use a component

```sh
npx stylesheet-ui view select --usage
```

Get a typechecked Select example with your project's import alias and see which required peer packages are missing or declared with incompatible versions. Before `init`, the example uses the default import path. Use plain `view select` for the file and dependency list, or `add select --dry-run` to preview an install in your project.

## Built-in guidance for coding agents

Commit the skill entries created by `init` along with `package.json` and `package-lock.json`. In a fresh checkout, run `npm ci` to restore the project's CLI. When a supported agent selects the skill, it reads the installed version's workflow, including after a CLI upgrade.

```sh
npx stylesheet-ui skill
```

You can also read the bundled workflow directly. Root help shows the full guide. Commands such as `npx stylesheet-ui add --help` and `npx stylesheet-ui skill add` show the relevant steps. Use the [Markdown documentation index](https://www.stylesheet-ui.dev/llms.txt) for component details and examples.

## Repository layout

This is a monorepo. The published package lives in `packages/cli`; everything else exists to develop, document, and showcase it.

| Path | Description |
| --- | --- |
| [packages/cli](packages/cli) | The `stylesheet-ui` CLI published to npm. Owns the component registry. |
| [packages/ui](packages/ui) | Source of truth for component code and theme tokens. Synced into the CLI registry at build time. |
| [apps/docs-app](apps/docs-app) | Expo Router showcase app that consumes `@stylesheet-ui/ui` directly. |
| [apps/docs-site](apps/docs-site) | Astro + Starlight documentation site, including standalone Markdown pages. |

Component sources live in `packages/ui/src`. Running `npm run registry:sync` copies them into `packages/cli/registry/files` and validates that every hand-authored `<name>.json` manifest declares its imports correctly.

## Development

CI builds the workspace on Node 22. Use version 22.23.4 or a later 22.x release to match it. The published CLI supports Node 20 and newer.

```sh
npm install            # install workspace deps
npm run dev            # start the Expo docs app
npm run cli:dev        # watch-build the CLI
npm run registry:sync  # sync ui/ -> cli/registry
npm run typecheck      # typecheck all workspaces
```

The optional `dev:mcp` command uses `expo-mcp` 0.3.1 for its updated dependencies. The showcase excludes SDK 58’s older `~0.2.1` recommendation from Expo’s version check. The root override updates `minimatch` only for Expo’s fingerprint generator.

To preview a CLI change end-to-end:

```sh
npm run cli:build
node packages/cli/dist/index.js add button   # run against a test project
```

## Publishing

CI publishes automatically when you push a `v*.*.*` tag (see [.github/workflows/publish-cli.yml](.github/workflows/publish-cli.yml)):

```sh
# bump packages/cli/package.json version, commit, then:
git tag v0.0.4
git push origin v0.0.4
```

The workflow verifies the tag matches `package.json`, runs typecheck + registry sync + build, and publishes with provenance through [npm Trusted Publishing](https://docs.npmjs.com/trusted-publishers/). Run the workflow manually on `main` to check authentication without publishing. A new trusted publisher connection must complete its first publish within 48 hours to stay active.

To publish manually instead:

```sh
npm publish --workspace stylesheet-ui
```

The `prepublishOnly` hook in `packages/cli` runs `sync` then `build`, so either path ships a fresh registry.

## License

[MIT](LICENSE)
