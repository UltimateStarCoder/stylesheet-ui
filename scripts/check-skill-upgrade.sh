#!/usr/bin/env bash
# Run after installing the packed CLI in CI so its runtime dependencies are cached.
set -euo pipefail

scratch=$(mktemp -d)
trap 'rm -rf "$scratch"' EXIT
cp "${1:?pass the packed CLI tarball}" "$scratch/current.tgz"
cd "$scratch"
export npm_config_offline=true

# Make two distinguishable package versions without contacting a registry.
tar -xzf current.tgz
skill=skills/stylesheet-ui/SKILL.md
cp "package/$skill" current-skill.md
(
  cd package
  npm pkg set version=0.0.0-skill-fixture.0
  printf '\nPrevious version fixture guidance.\n' >> "$skill"
)
# Repack the already-built files in npm's package/ layout. The consumer
# tarball has no build tools for running the CLI's prepare script again.
tar -czf stylesheet-ui-0.0.0-skill-fixture.0.tgz package

mkdir original checkout
cd original
printf '{"name":"skill-consumer","version":"1.0.0","private":true}\n' > package.json
npm install --save-dev --ignore-scripts --no-fund --no-audit ../stylesheet-ui-0.0.0-skill-fixture.0.tgz
npm exec --offline --no -- stylesheet-ui init --yes
agents=.agents/skills/stylesheet-ui/SKILL.md
claude=.claude/skills/stylesheet-ui/SKILL.md
grep -Fq 'npm exec --offline --no -- stylesheet-ui skill' "$agents"
cmp "$agents" "$claude"

# A teammate starts with manifests and checked-in skill entries, then restores dependencies.
cp -R package.json package-lock.json .agents .claude ../checkout/
cd ../checkout
npm ci --ignore-scripts --no-fund --no-audit
npm_config_cache="$scratch/empty-cache" npm exec --offline --no -- stylesheet-ui skill | cmp - "../package/$skill"

npm install --save-dev --ignore-scripts --no-fund --no-audit ../current.tgz
npm_config_cache="$scratch/empty-cache" npm exec --offline --no -- stylesheet-ui skill | cmp - ../current-skill.md
cmp "$agents" "../original/$agents"
cmp "$claude" "../original/$claude"
echo "The checked-in skill entries resolved the installed guidance before and after the upgrade."
