# Code editor

A small code editor for kids, for your own web page. A child makes HTML, CSS
and JavaScript files, and sees the page they make in a pretend browser beside
the code.

- **Real files and folders**, with tabs, links between pages, and a set of
  pictures to choose from.
- **Real HTML, CSS and JavaScript.** The page shows as it is typed, and its
  scripts start when the child presses **Run**.
- **Lessons**, with goals that are checked off as the page reaches them.
- **Print**, for the page alone.

What a child types runs in a closed frame. It can't read your page, and it
can't send anything anywhere. It was made for kids at
[Splat Labs](https://splatlabs.games).

```bash
npm install @splatlabsgames/code-editor @splatlabsgames/ui
```

- **[Put it on your page](./packages/code-editor/README.md)**, with React.
- **[What the closed frame stops, and its one gap](./packages/code-editor/README.md#the-closed-frame)**

To try it on your own computer:

```bash
pnpm install
pnpm example
```

It is early days: while the version starts with `0.`, any release may change
the API.

## Contributing

Bug reports and ideas are welcome in
[issues](https://github.com/splatlabsgames/code-editor/issues). See
[CONTRIBUTING.md](./CONTRIBUTING.md) to work on the code.

## License

[MIT](./LICENSE)
