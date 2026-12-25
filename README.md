# AutoRouter Beta 0.1.1

An unofficial custom frontend for T3 Code. It suggests a model and effort level from the models in your catalog as you type. You can keep your manual choice. Not affiliated with or endorsed by T3 Tools, Inc.

[Русская инструкция](README.ru.md)

## Install on Windows x64

1. You need **T3 Code Desktop v0.1.17**. On the [Releases page](../../releases), download **AutoRouter-Beta-0.1.1.zip** from Assets, not the automatically generated source archive. Extract the entire ZIP into a folder you plan to keep.
2. In T3, press **Ctrl+K → Custom Frontend → Configure**. Select the extracted **frontend** directory that directly contains **index.html**. This changes the interface; it doesn't install another desktop client.
3. Enable **Auto**. In Auto settings, turn on **Smart routing V3 (beta)** if you'd like to try the experimental classifier (off by default).
4. In a new chat, type “What is 18 × 7?” and pause without sending. Look for a low-effort suggestion. In an existing technical chat, try “Check edge cases, conflicts and recovery after a crash.” This should merit a stronger suggestion. The exact model depends on your catalog.

**To undo:** choose **View → Restore Bundled Frontend** before deleting the extracted folder.

## Privacy and feedback

The routing preview runs locally, without sending your draft to a model. Sending a chat message still uses your chosen provider and its normal quota. Rating a model after a reply updates counters on this device. You can export those counters as JSON and share the file yourself; this release does not send prompts or votes to the mod developer.

## Beta limitations

V3 can misjudge ambiguous follow-ups, particularly in English. A local estimate doesn't verify provider access. One live low-effort response and its rating UI were checked; installation on a clean PC and dispatch on every provider have not been verified. No accuracy or quota savings are guaranteed.

## Source and credits

Based on [T3 Code](https://github.com/pingdotgg/t3code) v0.1.17. See [source and build notes](SOURCE.md), [MIT license](LICENSE) and [upstream trademark notice](TRADEMARK.md). This repository includes the text source overlay, not the full upstream tree. The release ZIP also contains the overlay's raster icons and built frontend.