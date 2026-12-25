# AutoRouter Beta 0.1.1

An unofficial custom frontend for T3 Code. It suggests a model and effort level from the models in your catalog as you type. You can keep your manual choice. Not affiliated with or endorsed by T3 Tools, Inc.

[Русская инструкция](README.ru.md)

**[Download Beta 0.1.1 (Windows x64)](https://github.com/11cytujdbr-commits/autorouter-for-t3/releases/download/v0.1.1/AutoRouter-Beta-0.1.1.zip)** · [Installation](#install-on-windows-x64) · [Release notes](https://github.com/11cytujdbr-commits/autorouter-for-t3/releases/tag/v0.1.1)

Requires T3 Code Desktop v0.1.17. Routing previews run locally; sending messages still uses normal provider quotas.

## See AutoRouter in action

Real routing previews in the English interface. No prompt needs to be sent to see a recommendation. Available models and quota displays depend on your provider catalog.

### Light tasks

A simple translation receives a low-effort recommendation. Expand the explanation to see why.

![AutoRouter recommends GPT-6 Luna Low for a translation, with an explanation of the routing decision.](docs/images/simple-route.png)

### Complex tasks

A more demanding system-design request triggers confirmation, with a recommended model and alternative options.

![AutoRouter recommends GPT-6.3 Astra High for a complex request and offers stronger or more economical alternatives.](docs/images/complex-route.png)

### Stay in control

Configure model tiers, permission mode, the economy profile, and experimental V3 routing. Existing restrictions and confirmations remain.

![AutoRouter settings showing permissions, model tiers, economy profiles and Smart routing V3.](docs/images/settings.png)

## Install on Windows x64

1. You need **T3 Code Desktop v0.1.17**. On the [Releases page](../../releases), download **AutoRouter-Beta-0.1.1.zip** from Assets, not the automatically generated source archive. Extract the entire ZIP into a folder you plan to keep.
2. In T3, press **Ctrl+K → Custom Frontend → Configure**. Select the extracted **frontend** directory that directly contains **index.html**. This changes the interface; it doesn't install another desktop client.
3. Enable **Auto**. In Auto settings, turn on **Smart routing V3 (beta)** if you'd like to try the experimental classifier (off by default).
4. In a new chat, type “What is 18 × 7?” and pause without sending. Look for a low-effort suggestion. In an existing technical chat, try “Check edge cases, conflicts and recovery after a crash.” This should merit a stronger suggestion. The exact model depends on your catalog.

**To undo:** choose **View → Restore Bundled Frontend** before deleting the extracted folder.

## Privacy and feedback

The routing preview runs locally, without sending your draft to a model. Sending a chat message still uses your chosen provider and its normal quota. Rating a model after a reply updates counters on this device. You can export those counters as JSON and share the file yourself; this release does not send prompts or votes to the mod developer.

Want to help improve the beta? [Report a routing suggestion](https://github.com/11cytujdbr-commits/autorouter-for-t3/issues/new/choose). GitHub issues are public, so use a fictional or redacted example. Reporting is optional.

## Beta limitations

V3 can misjudge ambiguous follow-ups, particularly in English. A local estimate doesn't verify provider access. One live low-effort response and its rating UI were checked; installation on a clean PC and dispatch on every provider have not been verified. No accuracy or quota savings are guaranteed.

## Source and credits

Based on [T3 Code](https://github.com/pingdotgg/t3code) v0.1.17. See [source and build notes](SOURCE.md), [MIT license](LICENSE) and [upstream trademark notice](TRADEMARK.md). This repository includes the text source overlay, not the full upstream tree. The release ZIP also contains the overlay's raster icons and built frontend.

Thanks to T3 Tools, Inc. and the [T3 Code contributors](https://github.com/pingdotgg/t3code/graphs/contributors) for building and maintaining the original project.
