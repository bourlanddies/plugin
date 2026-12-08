<!-- markdownlint-disable MD033 MD041 -->
<div align="center">
	<h1>小电视空降助手</h1>
	<p><a href="https://github.com/BilibiliSponsorBlock/plugin"><img src="public/icons/LogoSponsorBlocker.svg" alt="小电视空降助手 Logo"></a></p>
	<p>
		<a href="LICENSE"><img src="https://img.shields.io/github/license/BilibiliSponsorBlock/plugin" alt="GPL-3.0"></a>
		<a href="https://github.com/BilibiliSponsorBlock/plugin/actions/workflows/ci.yml"><img src="https://img.shields.io/github/actions/workflow/status/BilibiliSponsorBlock/plugin/ci.yml" alt="构建状态"></a>
		<a href="https://github.com/BilibiliSponsorBlock/plugin/releases/latest"><img src="https://img.shields.io/github/v/release/BilibiliSponsorBlock/plugin" alt="最新版本"></a>
		<a href="https://t.me/ReBiliSponsorBlock"><img src="https://img.shields.io/badge/Telegram-@ReBiliSponsorBlock-2CA5E0?style=flat-square&amp;logo=telegram&amp;logoColor=white" alt="Telegram"></a>
	</p>
	<p><a href="#-安装">下载安装</a> · <a href="CONTRIBUTING.md">参与开发</a> · <a href="https://github.com/BilibiliSponsorBlock/plugin/issues">反馈问题</a></p>
</div>
<!-- markdownlint-enable MD033 MD041 -->

## 📺 关于项目

小电视空降助手是一款适配 Bilibili 的浏览器扩展。它根据社区提交的标注，自动跳过赞助广告、开场片尾和互动提示等片段，也支持手动跳过、静音与片段提交。

感谢项目原上游 [Bilibili Sponsor Block](https://github.com/hanydd/BilibiliSponsorBlock) 及其上游 [SponsorBlock](https://github.com/ajayyy/SponsorBlock)。

本项目由 **[BilibiliSponsorBlock 社区](https://github.com/BilibiliSponsorBlock)** 维护，与原 [Bilibili Sponsor Block](https://github.com/hanydd/BilibiliSponsorBlock) 及其开发者 [`Hanydd`](https://github.com/hanydd) 无任何关联。

## 📦 安装

| 浏览器 | 安装入口 |
| --- | --- |
| Chrome / Chromium | 下载 `ChromeExtension.zip`，解压后加载扩展；内核版本需为 102 或以上 |
| Microsoft Edge | [Edge 扩展商店](https://microsoftedge.microsoft.com/addons/detail/cijfppphclkccmodoeibogbfdmheojae)，或下载 `EdgeExtension.zip` |
| Firefox | 下载 `FirefoxExtension.zip`，使用 Firefox 的临时扩展加载功能 |
| macOS Safari | 下载 `Safari-macOS-universal.zip`，内含扩展应用，支持 Intel 与 Apple Silicon |

<details>
<summary>展开手动安装步骤</summary>

**Chrome / Edge / Chromium**

1. 解压对应的 ZIP 文件。
2. 打开 `chrome://extensions` 或 `edge://extensions`，启用「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择包含 `manifest.json` 的文件夹。

**Firefox**

解压后打开 `about:debugging#/runtime/this-firefox`，点击「临时载入附加组件」，选择 `manifest.json`。此方式加载的扩展需在浏览器重启后重新载入。

**macOS Safari**

解压并运行 `.app`，在 Safari「设置 → 扩展」中启用插件并授予网站权限。当前测试包使用 ad-hoc 签名，需在 Safari 开发设置中启用「允许未签名的扩展」。`SafariExtension.zip` 仅包含网页扩展资源；自行生成 Xcode 工程的步骤见[开发说明](CONTRIBUTING.md)。

</details>

## ✨ 功能与使用

- **社区片段**：跳过广告、片头片尾、一键三连提示等内容，按类别选择处理方式。
- **参与标注**：在播放器中标记片段，提交标注或为已有片段投票。
- **播放偏好**：配置自动跳过、手动跳过、静音及按 UP 主跳过片头等行为。
- **搬运视频适配**：绑定原视频，从 SponsorBlock 获取对应片段信息。
- **多服务器**：从[公共服务器列表](https://github.com/BilibiliSponsorBlock/server_list)获取节点，支持自定义远程列表源、首选节点和备用切换。

安装后打开 Bilibili 视频即可使用。点击播放器中的空降助手按钮参与标注，点击扩展图标查看当前视频的片段，在设置页调整跳过类别、外观和服务器列表源。

可以先用[示例视频](https://www.bilibili.com/video/BV1bY4y1v7Mb/)体验。

## 🛠️ 开发与文档

| 入口 | 内容 |
| --- | --- |
| [贡献指南](CONTRIBUTING.md) | 环境准备、本地构建与开发 |
| [远程服务器列表](docs/server-catalog.md) | JSON 格式、列表源配置、节点路由和缓存 |
| [页面集成测试](docs/playwright-e2e.md) | Playwright 用例与运行方式 |
| [规则引擎设计](docs/skip-rules-implementation.md) | 跳过规则的实现与扩展 |
| [发布说明](docs/publishing.md) | Release 构建、浏览器商店发布与版本检查服务 |
| [服务端与 API](https://github.com/BilibiliSponsorBlock/server/tree/master/doc) | BSB 服务端接口文档 |

问题反馈请提交 [Issue](https://github.com/BilibiliSponsorBlock/plugin/issues)。欢迎通过 Pull Request 参与代码、文档与适配工作，也欢迎贡献片段标注。

## 🤝 贡献者

[![贡献者](https://contrib.rocks/image?repo=BilibiliSponsorBlock/plugin)](https://github.com/BilibiliSponsorBlock/plugin/graphs/contributors)

## 💙 致谢

- [ajayyy](https://github.com/ajayyy) 与 [SponsorBlock](https://github.com/ajayyy/SponsorBlock) 社区：提供原始扩展、交互设计与开放的社区标注基础。
- [Hanydd](https://github.com/hanydd) 与原 [BilibiliSponsorBlock](https://github.com/hanydd/BilibiliSponsorBlock) 社区：完成 Bilibili 适配与开发维护。
- [munadikieh](https://github.com/munadikieh)：项目 Logo 所基于的原始设计。
- 所有服务器提供者与社区参与者：支持节点运行、片段标注、问题反馈和持续维护。

## 📄 开源协议

本项目采用 [GNU GPL v3](LICENSE)。
