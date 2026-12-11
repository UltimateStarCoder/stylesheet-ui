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

Know the name? Run `npx stylesheet-ui view <name> --usage` for one typechecked example, its project import, and any missing or incompatible peer declarations. Before init it uses the default alias. If it lists a local source file, check that file for project-specific changes. In Expo, install needed peers with `npx expo install <packages>`. Use `npx stylesheet-ui list` to discover names and plain `view <name>` for files and requirements.

## Add components

Copy the requested components with `npx stylesheet-ui add <names> --yes`. To preview the changes first, use `npx stylesheet-ui add <names> --dry-run`. Render the component using the import from `view <name> --usage` and edit the copied TypeScript and React Native `StyleSheet` files directly.

## Update components

Review incoming changes with `npx stylesheet-ui update <names> --diff`. Run `npx stylesheet-ui update <names> --yes` to refresh recorded files that still match the previous copy and preserve edits and unknown older files. Commit `stylesheet-ui.lock.json` with the copied files so other checkouts can identify which files are safe to refresh. Use `--force` only when intentionally replacing local source.

## Reference

For component props and platform requirements, use the [Markdown docs index](https://www.stylesheet-ui.dev/llms.txt). For screen composition, use the [settings screen recipe](https://www.stylesheet-ui.dev/markdown/recipes/settings-screen.md).
