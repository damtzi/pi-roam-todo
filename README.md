# To do

A to-do list in the sidebar of [Pi Roam](https://pi.dev)'s coding app, whose notes can start sessions.

![Notes under Today, Yesterday and Earlier](docs/screenshot.png)

- **To do** sits below New, and in ⌘K. Type a note and press Enter; check it off, edit or delete it. A deleted note can be
  brought back for a few seconds.
- Notes are grouped into **Today**, **Yesterday** and **Earlier** by the day they were added, on this device's clock.
  Done notes go last in their group.
- **▶** on a note starts a session with it: pick the project and model, edit the message and send. The note then links to
  its latest session. Starting one doesn't check the note off.
- One list per Pi, at Global, kept in the Pi's own store. People at Editor there read and change it; agents don't see it.
  It holds up to 2000 notes.

## Install

On your Pi's **Plugins** page choose **Add plugin** and enter the line below, or run it in a terminal:

```sh
pi-roam plugin install git:github.com/damtzi/pi-roam-todo
```

Turn it off on the Plugins page at any time.

## Keyboard

`⌘G` then `T` (or `G T` while not typing) opens the list. In it, while not typing:

| Key | Does |
| --- | --- |
| `J` `K`, `↓` `↑` | next, previous note |
| `N` | new note |
| `X` or Space | check or uncheck |
| `E` | edit |
| `S` | start a session |
| Enter | open its session, or start one |
| `⌫` | delete, `⌘Z` brings it back |

Each is a command: find it in ⌘K, change its key under Your settings → Keyboard shortcuts.

## Compatibility

Made on Pi Roam 1.10 and tested on 1.11 and 1.12.

## Development

```sh
npm install --ignore-scripts
npm run check
npm test
```

## Goes well with

- [Ink Meridian](https://github.com/damtzi/pi-roam-ink-meridian): a dark theme with an inset chat panel and Paper Mono
- [Themes](https://github.com/damtzi/pi-roam-themes): pick between Pi's own look and installed themes
- [Sidebar with a little taste](https://github.com/damtzi/pi-roam-sidebar-with-a-little-taste): a sidebar of sections that fold, Inbox at the top, ⌘B and ⌘,
- [Projects](https://github.com/damtzi/pi-roam-projects): a page to manage your projects, with icons of your own
- [Usage](https://github.com/damtzi/pi-roam-usage): how much of your Claude and ChatGPT plans is used
- [About Pi Roam](https://github.com/damtzi/pi-roam-about): your version of Pi Roam, and whether there is a newer one

## License

[MIT](LICENSE)
