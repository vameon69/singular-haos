# Singular Voice

A standalone local Russian dictation tool for current desktop Chrome and Edge. No HAOS account, server, telemetry, extension or native bridge. A user can edit and copy the transcript into any application. Audio is processed locally. The browser may ask for microphone permission.

## Build

From the checkout root, with Node.js 22 or newer, run `node voice/build.cjs`. The build downloads the three upstream binary artifacts once and checks pinned SHA-256 digests. For an offline build, use `node voice/build.cjs PATH_TO_ASSETS` with tinyasr.wasm, en-ru-uk.tzf.gz and silero_vad.onnx.gz in that directory. Open the generated Singular-Voice.html locally. Do not commit the generated file.

Record up to one minute at a time. Stop to finalize, Escape to cancel, Copy to export. The capture worklet is shared with the open renderer in ui/speech-worklet.js. The worker starts accepting samples while the model loads. Finishing a recording terminates the worker.

## Sources and licensing

Singular Voice is released under [GPLv3](../LICENSE). The upstream TinyASR code and models are GPLv3 or later. See the [runtime source at the pinned revision](https://github.com/dkaraush/tinyasr/tree/39021c5372df3d311c9968583c60331e03ab097b), the [model repository](https://huggingface.co/TelegramMessenger/TinyASR) and [Silero VAD](https://github.com/snakers4/silero-vad) under [MIT](SILERO-LICENSE.txt). No model weights or runtime binaries are hosted in this repository. 
