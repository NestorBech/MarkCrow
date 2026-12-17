# Markcrow

[Español](README.es.md)

English Markdown viewer and editor that opens in its own window. It needs no browser extensions and no particular browser installed: it starts a minimal local server, renders the document and lets you edit it with a toolbar, find and replace, tabs and a light or dark theme.

![Markcrow showing a Markdown document](docs/screenshot.png)

## Features

### Interface

- Multiple tabs, with your session restored the next time you open the app.
- Three view modes: rendered view, split view (editor and preview) and editor only.
- Markdown toolbar: bold, italic, strikethrough, headings, lists (including task lists), quotes, inline and block code, links, images, tables and horizontal rules.
- Search with highlighting, navigation between matches and single or global replace.
- Light and dark themes, zoom with the mouse wheel and `Ctrl+`/`Ctrl-`.
- Live word and character count, plus the cursor position.
- Recent files list and a welcome screen with quick actions.
- Confirmation before closing tabs or the window when there are unsaved changes.

### Desktop app

- Native window with system dialogs when pywebview is installed; otherwise Chrome, Edge, Brave or Chromium in app mode; as a last resort, a browser tab.
- Single instance: if Markcrow is already open, files you open are added as new tabs to that window, without starting another process or window.
- Registers itself as an app for `.md` files on Windows, without administrator rights, with its own icon for documents.
- Opens `http(s)` links in the system browser, not inside the window.
- Can be packaged as a single executable with PyInstaller.

### Security and privacy

- The server only listens on `127.0.0.1` and rejects any request whose origin is not the app itself (protection against CSRF and DNS rebinding).
- Generated HTML is sanitized before rendering: scripts, embedded styles, iframes and dangerous attributes are removed.
- Everything is processed on your machine. No telemetry, no external connections, no accounts.

## Requirements

- Python 3.10 or newer to run it from source.
- pywebview (optional) for the native window: `pip install pywebview`.
  - On Linux you also need a backend: GTK (`python3-gi` + `gir1.2-webkit2-4.1`) or Qt (`PyQt6` + `PyQt6-WebEngine`).
- Without pywebview the app works the same: it uses your installed browser in app mode.

## Usage

```bash
python app.py                 # opens the app with no file
python app.py notes.md        # opens one or several .md files
```

If an instance is already open, the files are added as tabs to that window.

Formats supported when opening and saving: `.md`, `.markdown`, `.mdown` and `.txt`.

### Make Markcrow the default app for `.md` (Windows)

Only with the compiled executable:

```bat
rem Adds it to the Windows "Open with" list:
Markcrow.exe --register
rem Undoes the registration:
Markcrow.exe --unregister
```

Windows still requires the user to pick the default app: right-click a `.md` file → *Open with* → *Choose another app* → Markcrow → *Always use this app*.

## Keyboard shortcuts

| Action | Shortcut |
| --- | --- |
| New | `Alt+N` |
| Open | `Ctrl+O` |
| Save | `Ctrl+S` |
| Save as | `Ctrl+Shift+S` |
| Find | `Ctrl+F` |
| Replace | `Ctrl+H` |
| Next / previous match | `F3` / `Shift+F3` |
| Print | `Ctrl+P` |
| Close tab | `Alt+W` |
| Bold / Italic / Link | `Ctrl+B` / `Ctrl+I` / `Ctrl+K` |
| Zoom | `Ctrl+0`, `Ctrl++`, `Ctrl+-` or `Ctrl+wheel` |

## Command-line options

```text
python app.py [files...] [options]

  --port N                        port for the local server (default 10501)
  --host HOST                     interface to listen on (default 127.0.0.1)
  --mode {auto,webview,app,browser}
                                  window type (default: auto)
  --browser-path PATH             path to Chrome, Edge or Brave for app mode
  --no-window                     start the server only, without a window
  --register / --unregister       registration of the .md association
                                  (Windows only, executable only)
```

If port 10501 is taken, the following ones are tried automatically.

## Architecture

Markcrow starts a local HTTP server (Python's `http.server`, no dependencies) that serves the interface and exposes a minimal API:

| Route | Method | Purpose |
| --- | --- | --- |
| `/` | GET | Interface (HTML/CSS/JS served from `static/`) |
| `/api/initial` | GET | Files opened at startup and environment capabilities |
| `/api/open` | POST | Reads a file from disk |
| `/api/save` | POST | Saves the content of a file |
| `/api/external` | POST | Opens an `http(s)` URL in the system browser |
| `/api/files` | POST | Receives paths from another instance (single instance) |
| `/api/pending` | GET | List of paths sent by another instance |
| `/api/associate` | POST | Registration of the `.md` association |

All API routes check the `Origin` header of requests, and only `http` and `https` are accepted as external destinations. The interface is rendered with `marked` and sanitized on the client before being inserted into the DOM.

The window choice, in order of preference:

1. **pywebview** — native window with system dialogs (`Open`, `Save as`, confirmation on close).
2. **App mode** — Chrome, Edge, Brave or Chromium with its own profile.
3. **Browser** — a normal tab, as a last resort.

The persistent profile (theme, recents, tab session, WebView data) lives in `~/.markcrow`.

## Repository layout

```text
app.py             local server, window management and association registration
static/            user interface (HTML, CSS, JavaScript and marked.js)
imgs/              app and document icons
docs/              screenshots
ejemplo.md         sample document with Markdown elements
```

## Troubleshooting

**No window opens.** Force the browser with `python app.py --mode browser`, or check that you have Chrome, Edge or Brave installed.

**The icon for `.md` files does not change after registering.** Markcrow tells Explorer to reload the icons; if you don't see the change, wait a few seconds or restart Windows Explorer.

**The window opens as a tab instead of an app.** This happens when pywebview and any compatible browser are missing; install pywebview to get the native window.

**The default port is taken by something else.** Not a problem: Markcrow tries the next twenty ports automatically.

## License

© Nestor. Distributed under the [MIT license](LICENSE).