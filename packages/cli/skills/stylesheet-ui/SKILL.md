---
name: stylesheet-ui
description: Add, customize, and update stylesheet-ui components in an Expo or React Native app. Use when choosing components, composing screens, or changing installed styles and themes.
license: MIT
---

# Work with stylesheet-ui

## Initialize

Run commands from the app directory with Node.js 20 or later. Check the React Native or Expo version and import aliases. If `stylesheet-ui.json` is missing, run `npx stylesheet-ui init --yes` when `@/*` maps to `./src/*`. Otherwise, run `npx stylesheet-ui init` to choose paths, then check that the config's aliases match your project. Wrap the existing navigator or app root in the copied `ThemeProvider`.

Install the CLI as a project dev dependency so fresh checkouts can use this workflow. For npm projects, use `npm install --save-dev stylesheet-ui` during setup and commit the package lockfile. After `npm ci`, the registered skill reads the installed version's guidance offline. Use `init --no-agent-skill` to skip registration if the project prefers to keep this guidance out of its checkout.

## Inspect components

Run `npx stylesheet-ui list --json` to find components. Use `npx stylesheet-ui view select --json` with the entries you plan to add. It lists transitive registry entries and peer requirements. For Expo projects, install peers with `npx expo install <packages>` to select SDK-compatible versions.

## Add components

Check the files and peers with `npx stylesheet-ui view <names>`. Preview paths in your project with `npx stylesheet-ui add <names> --dry-run`, then use `npx stylesheet-ui add <names> --yes` to copy the files. Import from the aliases in `stylesheet-ui.json` and edit the copied TypeScript and React Native `StyleSheet` files directly.

## Update components

Review incoming changes with `npx stylesheet-ui update <names> --diff`. Run `npx stylesheet-ui update <names> --yes` to refresh recorded files that still match the previous copy and preserve edits and unknown older files. Commit `stylesheet-ui.lock.json` with the copied files so other checkouts can identify which files are safe to refresh. Use `--force` only when intentionally replacing local source.

## Reference

For component props and platform requirements, use the [Markdown docs index](https://www.stylesheet-ui.dev/llms.txt). For screen composition, use the [settings screen recipe](https://www.stylesheet-ui.dev/markdown/recipes/settings-screen.md).
