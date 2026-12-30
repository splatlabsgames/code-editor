# Contributing

## Setup

You need Node 22.12 or newer. `corepack enable` gets you the right pnpm.

```bash
pnpm install
pnpm example  # shows the example page, and again after each change
pnpm proof    # builds the page that tries to get out of the closed frame
pnpm check    # format, lint, types, tests, and the package as it is published
```

## Good to know

- **The engine is on its own.** `packages/code-editor/src/engine` is the files,
  the addresses, the lessons and the closed frame, with no React. The rest
  draws it.
- **What a child types runs only in the closed frame.** That is
  `src/engine/frame.ts` and `src/engine/helper.ts`. `pnpm proof` builds a page
  of attempts to get out of it, and says where to open it. Try that page in
  Chrome, Firefox and Safari after a change to either file. Splat Labs also runs
  it in real browsers, with a listener for any request that gets out.
- **Every address in an example ends in `.example`**, so none is a real site.
- **It talks to kids.** Words are short and plain, and say what to do next.
- **Everyone can use it.** Whatever the mouse does, the keyboard does too, and
  a screen reader is told what happened. Nothing moves by itself in the Calm
  and High contrast looks.
- **The title bar, buttons, drawers and colors** are in
  [`@splatlabsgames/ui`](https://github.com/splatlabsgames/ui). If the
  editor needs a new one, it is added there.
- **The README runs.** Each `tsx` block in the package's README is a whole
  file, which the tests draw.
- **Changes are noted.** Add a line under `## Unreleased` in
  `packages/code-editor/CHANGELOG.md`.

Splat Labs uses this package, and it is developed in a private repository.
Changes made there are copied here, so some commits hold several changes at
once. Pull requests are welcome, and are copied back the same way.

## Releasing

For maintainers. Releases are made on GitHub:

1. Check that the changelog has notes under `## Unreleased`.
2. Go to **Actions**, then **Publish to npm**, then **Run workflow**.
3. Pick `patch`, `minor` or `major`. While the version starts with `0.`, use
   `minor` for a breaking change. `major` makes it 1.0.0.

To see what would happen first, tick **Dry run**.

If publishing fails after the version was committed, use **Re-run failed
jobs**. It publishes the same version, without raising it again.

npm trusts this repository's `publish.yml` workflow, so there is no token to
look after. If that file is renamed, change its name in the package's settings
on npm too.

### Publishing by hand

From an up-to-date `main`, signed in with `npm login`:

```bash
node scripts/release.mjs --bump patch
pnpm check
git commit -am "Release 0.1.1"
git tag v0.1.1
git push origin main v0.1.1
cd packages/code-editor
pnpm publish
```

The first line raises the version and dates the changelog. Use the version it
prints in the commit and the tag. `pnpm publish --dry-run` shows what would be
sent.

Use `pnpm publish`, not `npm publish`. In this repository the package points at
its TypeScript source. pnpm points it at the built `dist` folder, and npm
doesn't, so what npm sends can't be used.
