# TexMori

**纹理编码、预览与批处理桌面工具。**

**A desktop app for texture encoding, preview, and batch processing.**

[中文](#中文) · [English](#english) · [GitHub Releases](https://github.com/locus134/TexMori/releases)

## 中文

TexMori 面向游戏资源工作流，提供本地纹理编码与 TinyPNG 云端压缩。当前公开发布包面向 Apple Silicon Mac，要求 macOS 13 或更高版本。下载最新版：[GitHub Releases](https://github.com/locus134/TexMori/releases)。

### 功能

- **编码与解码：**支持 ASTC（14 种 2D 块尺寸）、PVRTC1/2、ETC1、ETC2/EAC，以及 BC1/3/4/5/7；可解码纹理为 PNG，也可在 PVR 与 CCZ 容器间转换。
- **预览与比较：**预览实际编码结果，可并排或滑动比较原图；支持通道查看、缩放和平移。
- **批处理：**导入文件、目录或拖放资源；查看任务进度、取消任务并重试失败项。输出可写回源目录或指定目录，目标重名时可跳过、覆盖或自动重命名。
- **尺寸与编码选项：**支持保持尺寸、边缘补齐、扩展到 2 的幂或缩放，可设置画布锚点、色彩空间、Mipmap、抖动和 Alpha 预乘。
- **容器与加密：**按编码提供 PKM、PVR、CCZ、KTX、KTX2、DDS 或原生 ASTC 容器。CCZ 支持密钥加密；输入解密密钥和输出加密密钥分别设置。
- **TinyPNG：**支持 PNG、JPEG、WebP、AVIF、JXL 和 HEIC/HEIF 输入，可选择输出格式、调整尺寸、填充透明背景及保留元数据。图片仅在确认批处理后上传；压缩质量由 TinyPNG 自动决定。
- **双语界面：**首次启动默认英文，可从窗口顶部切换 English / 中文；选择会保存在本机。
- **Finder 纹理信息：**macOS 可安装 Spotlight 导入器，在 Finder“显示简介”中查看支持纹理的格式、通道、尺寸和 Mipmap 信息。

### 使用与数据

导入图片或目录，选择操作、编码和输出位置；检查真实预览后开始批处理。输入和输出加密密钥默认只在当前会话保存。

TinyPNG API Key 保存在应用数据目录的 `tinify-keys-local.json`，以明文存储并设置为仅当前用户可读写；界面仅显示末四位。同一 TinyPNG 账户的多个 Key 共享账户额度。输入文件最大为 256 MiB。调整尺寸或转换格式可能额外消耗压缩计数，界面会提示。

### 格式说明

- PVR 与 CCZ 可用于各编码格式；ETC/EAC 还支持 PKM，BC 和 PVRTC1 支持 DDS，ASTC 支持 `.astc`。
- KTX 支持普通 2D 压缩纹理；KTX2 支持除 ETC1 外的编码。当前不支持数组、立方体、3D 或超压缩 KTX2 输入。
- `.astc` 保存单层纹理，不记录 sRGB / Linear 色彩空间。加载时需由使用方指定色彩空间。
- PVRTC 编码依赖 PowerVR Tools，并遵循随应用分发的 Imagination Technologies 许可与署名要求。

### 从源码构建

需要 Node.js 22.12 或更高版本（推荐 Node.js 24）、CMake、clang、pkg-config 和 libpng 开发文件。macOS 打包还需要 Xcode Command Line Tools。

```sh
npm ci
node scripts/engines/build-etcpak.mjs
node scripts/engines/probe-pvrtc.mjs
node scripts/engines/prepare-bc7-verifier.mjs
node scripts/engines/prepare-cocos-verifier.mjs
npm test
npm run typecheck
npm run dev
```

运行 `npm run package:mac` 可生成 macOS arm64 应用和 DMG。`etcpak/` 需匹配 `config/engines.lock.json` 记录的上游 commit。构建产物和打包文件写入 `build/` 与 `release/`。

### 工程文档

- [产品与工程设计规格](docs/superpowers/specs/2026-11-17-texmori-design.md)
- [实施计划](docs/superpowers/plans/2026-11-17-texmori-implementation.md)
- [开发阶段与验收清单](docs/engineering-roadmap.md)
- [验收记录](docs/validation/acceptance.md)

## English

TexMori supports game-asset workflows with local texture encoding and TinyPNG cloud compression. The current public build targets Apple Silicon Macs and requires macOS 13 or later. Download the latest build from [GitHub Releases](https://github.com/locus134/TexMori/releases).

### Features

- **Encoding and decoding:** ASTC (14 2D block sizes), PVRTC1/2, ETC1, ETC2/EAC, and BC1/3/4/5/7. Decode textures to PNG or rewrap between PVR and CCZ containers.
- **Preview and comparison:** Preview actual encoded output and compare it with the source side by side or with a swipe divider. Inspect channels, zoom, and pan.
- **Batch processing:** Import files or folders, or drag and drop assets. Track progress, cancel a batch, and retry failed items. Write outputs beside the source or to a chosen folder; skip, overwrite, or automatically rename existing targets.
- **Sizing and encoding options:** Keep dimensions, pad edges, extend to powers of two, or resize. Configure the canvas anchor, color space, mipmaps, dithering, and alpha premultiplication.
- **Containers and encryption:** Available containers depend on the codec and include PKM, PVR, CCZ, KTX, KTX2, DDS, and native ASTC. CCZ supports key-based encryption, with separate input and output keys.
- **TinyPNG:** Accept PNG, JPEG, WebP, AVIF, JXL, and HEIC/HEIF. Choose output formats, resize, fill transparent backgrounds, and preserve metadata. Images are uploaded only after the batch is confirmed; TinyPNG chooses compression quality automatically.
- **Bilingual interface:** The app starts in English. Use the language menu in the window header to switch between English and Chinese. The selection is saved locally.
- **Finder texture details:** On macOS, the Spotlight importer can show supported texture format, channels, dimensions, and mipmap information in Finder’s Get Info panel.

### Usage and data

Import images or folders, choose an operation, codec, and output location, then review the actual preview before starting a batch. Input and output encryption keys are kept for the current session by default.

TinyPNG API keys are stored in plaintext in `tinify-keys-local.json` under the app data directory, with access limited to the current user; the UI shows only the last four characters. Keys belonging to the same TinyPNG account share its quota. Input files are limited to 256 MiB. Resizing or format conversion may use additional compression counts, which the UI indicates.

### Format notes

- PVR and CCZ are available across codecs. ETC/EAC also support PKM; BC and PVRTC1 support DDS; ASTC supports `.astc`.
- KTX supports standard 2D compressed textures. KTX2 supports all listed codecs except ETC1. Texture arrays, cubemaps, 3D textures, and supercompressed KTX2 input are not currently supported.
- `.astc` stores a single texture layer and does not record sRGB / Linear color space. The loading application must specify the color space.
- PVRTC encoding uses PowerVR Tools and follows the Imagination Technologies license and attribution requirements bundled with the app.

### Build from source

Requires Node.js 22.12 or later (Node.js 24 recommended), CMake, clang, pkg-config, and libpng development files. macOS packaging also requires Xcode Command Line Tools.

```sh
npm ci
node scripts/engines/build-etcpak.mjs
node scripts/engines/probe-pvrtc.mjs
node scripts/engines/prepare-bc7-verifier.mjs
node scripts/engines/prepare-cocos-verifier.mjs
npm test
npm run typecheck
npm run dev
```

Run `npm run package:mac` to create the macOS arm64 app and DMG. `etcpak/` must match the upstream commit recorded in `config/engines.lock.json`. Build and package outputs are written to `build/` and `release/`.

### Engineering docs

- [Product and engineering design](docs/superpowers/specs/2026-11-17-texmori-design.md)
- [Implementation plan](docs/superpowers/plans/2026-11-17-texmori-implementation.md)
- [Engineering roadmap and acceptance checklist](docs/engineering-roadmap.md)
- [Acceptance record](docs/validation/acceptance.md)
