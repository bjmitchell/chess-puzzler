# Chess Puzzles

Offline chess puzzles for Android, Windows, macOS and Linux. Written in JavaScript and packaged with [Tauri](https://tauri.app).

## Run it

You need Node 22 or newer.

```sh
npm install
npm run dev        # open http://localhost:5173
npm test
```

A new checkout uses 40 generated demo puzzles. To get the real ones, install `zstd` and run:

```sh
npm run puzzles
```

This streams the [Lichess puzzle database](https://database.lichess.org) and keeps up to 2,000 popular puzzles for each 200-point rating band. Set `PER_BAND` to change that number.

To run the desktop app, install the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/), then run `npm run tauri dev`.

## Pipeline

| Workflow | Runs on | Result |
| --- | --- | --- |
| `ci.yml` | Pull requests and the main branch | Tests, plus Linux, Windows and Android test builds |
| `release.yml` | Tags such as `v0.1.0` | A draft GitHub release with installers |
| `puzzles.yml` | Called by the other two | Puzzle files, cached for a month |

To release, set the version in `src-tauri/tauri.conf.json`, merge, then push a matching tag.

Android release builds need three repository secrets: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD` and `ANDROID_KEY_ALIAS`. Without them, the release skips Android. Keep a backup of the keystore, because app updates must be signed with the same key.

Desktop installers are unsigned, so Windows and macOS will show a warning.

## License

The code is under the [MIT License](LICENSE). Puzzles come from the Lichess open database, released under [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), so they stay in the public domain. Notices for bundled code are in `public/third-party-licenses.txt`.

This app is not affiliated with Lichess.
