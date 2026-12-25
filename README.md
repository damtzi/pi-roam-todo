# To do

A to-do list in the sidebar of [Pi Roam](https://pi.dev)'s coding app, whose notes can start sessions.

![Notes under Today, Yesterday and Earlier](docs/screenshot.png)

- **To do** sits below New, and in ⌘K. Type a note and press Enter; check it off or delete it.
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

## Compatibility

Made on Pi Roam 1.10 and tested on 1.11.

## Development

```sh
npm install --ignore-scripts
npm run check
npm test
```

## Goes well with

- [Ink Meridian](https://github.com/damtzi/pi-roam-ink-meridian): a dark theme with an inset chat panel and Paper Mono
- [Sidebar tweaks](https://github.com/damtzi/pi-roam-sidebar-tweaks): sidebar headings and motion, Inbox at the top, ⌘, for Settings
- [Projects](https://github.com/damtzi/pi-roam-projects): a page to manage your projects

## License

[MIT](LICENSE)
