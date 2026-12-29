# Singular Voice

Локальная диктовка для русской речи. Звук обрабатывается на этом компьютере. Программа работает самостоятельно, без сервера HAOS. Для работы с командной строкой можно использовать Node.js 22 или новее. Версия 0.59.23 для Windows содержит готовый автономный комплект, включая веса, WASM и исходники Rust, в папке установки `resources/SingularVoice`. Чтобы запустить код из этого каталога GitHub, скопируйте `tinyasr.wasm`, `en-ru-uk.tzf.gz` и `silero_vad.onnx.gz` оттуда в эту папку. При запуске программа сверяет их контрольные суммы.

## Use

Run the filter from this folder with Node.js 22+ on a little-endian machine. Example with a POSIX shell or cmd.exe

    node singular-voice.cjs < recording.pcm > text.txt

Supply raw signed 16-bit PCM, little-endian, mono, 16 kHz, up to 63 seconds per invocation. Output is UTF-8. The optional --stream flag prints an empty line when ready, then provisional transcripts, and a final line at EOF. Trust the final result only after exit code zero. The program has no UI or network access. No package installation, account or HAOS libraries are required.

## Source and redistribution

Singular Voice is a standalone program under GNU GPL v3 or later. Its complete editable JavaScript source is singular-voice.cjs. The LICENSE file contains the GPL. This release adds a Node.js standard input and output interface on 2026-12-29. The upstream TinyASR engine sources and model bytes were not modified.

The corresponding Rust sources for tinyasr.wasm including the build scripts ship in resources/SingularVoice/tinyasr/ in the Windows 0.59.23 installer. The links below identify the upstream sources. Source revision https://github.com/dkaraush/tinyasr/tree/39021c5372df3d311c9968583c60331e03ab097b . To rebuild the single-thread SIMD engine, install Rust with Cargo and the wasm32-unknown-unknown target. From tinyasr/web/wasm run

    RUSTFLAGS="-C target-feature=+simd128" cargo build --release --target wasm32-unknown-unknown

Copy target/wasm32-unknown-unknown/release/tinyasr_web.wasm to tinyasr.wasm next to the script. See tinyasr/web/build.sh for the upstream commands. If rebuilding changes any artifact, update the corresponding SHA-256 in the editable sums table of singular-voice.cjs.

The supplied en-ru-uk.tzf.gz model is in its original upstream format under GPL v3 or later. See https://huggingface.co/TelegramMessenger/TinyASR and tinyasr/README.md for attribution including YODAS v3. The supplied Silero VAD file is distributed with its MIT license in SILERO-LICENSE.txt. See https://github.com/snakers4/silero-vad . No additional weights are required.
