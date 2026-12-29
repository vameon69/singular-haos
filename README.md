# singular-haos
Singular HAOS — Human-AI Operating System. A unified intelligent workspace for your devices with AI agents, productivity tools and on-device intelligence.

## Windows frontend preview

The current preview adds a cash flow overview, account and device controls, shortcuts for Today and a local command parser. [The previous snapshot](https://github.com/vameon69/singular-haos/tree/ae1c8153e98ad6f3ea3c42fc8ff36f41052bbe44) tracks version 0.59.22.

This repository contains selected HTML, CSS and JavaScript sources from the Singular HAOS desktop renderer. They include company cards, Singular ID, the application library, Today, and the dictation interface. The modules under `ui/` expect the HAOS host and cannot start the desktop client on their own.

Open `index.html` in a modern browser for an offline example. Choose a month to recalculate the cash flow of a fictional business using the actual ledger module. No installation or account is required.

The snapshot excludes the desktop host, mobile application, server, credentials, and user data. It is a partial UI release, not the corresponding source for an installer containing TinyASR. The Windows 0.59.22 installer uses Vosk.

See [LICENSE](LICENSE) for GNU GPL version 3.

## [Singular Voice](voice/README.md)

Build the independent local TinyASR dictation tool with Node.js. Its source is included under `voice/`.
