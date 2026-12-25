# Microsoft Store（MSIX）上架与免费官方签名指南

通过 Microsoft Store 分发 MSIX 安装包，微软会在审核发布时**免费使用官方受信任证书进行签名**，用户安装时不会出现「未知发布者」或 SmartScreen 警告，且由商店自动托管更新。

---

## 1. 免费注册 Microsoft Store 个人开发者账号

1. 打开 [https://storedeveloper.microsoft.com](https://storedeveloper.microsoft.com)，点击 **Get started for free**，选择 **Individual developer**（个人开发者现已免注册费、无需信用卡）。
2. 使用个人 Microsoft 账号登录，按提示使用手机完成证件拍照与自拍实名认证。
3. 认证通过后进入 **Microsoft Partner Center → Apps and games**。

---

## 2. 预留应用名称并获取 Product Identity

1. 在 Partner Center 点击 **New product → MSIX or PWA app**，预留一个可用的应用名称（如 `icalendar` 或 `icalendar 桌面日历`）。
2. 进入左侧 **Product management → Product Identity**，复制下面三个值：
   - **Package/Identity/Name**（例如 `12345FrankKing.icalendar`）
   - **Package/Identity/Publisher**（例如 `CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX`）
   - **Package/Properties/PublisherDisplayName**（例如 `Frank King`）

---

## 3. 配置 GitHub Actions 自动产出商店 MSIX 包

在 GitHub 仓库的 **Settings → Secrets and variables → Actions → Variables** 中添加以下 3 个变量：

| Variable 名称 | 值来源（Partner Center → Product Identity） |
| --- | --- |
| `MSIX_IDENTITY_NAME` | `Package/Identity/Name` |
| `MSIX_PUBLISHER` | `Package/Identity/Publisher` |
| `MSIX_PUBLISHER_DISPLAY_NAME` | `Package/Properties/PublisherDisplayName` |

之后每次推送 `v*` Tag（或在 Actions 手动触发 `Release (Windows)`），工作流会自动编译并在本次运行的 **Artifacts** 中生成 `microsoft-store-msix-v<version>`（内含未签名的 `icalendar_<version>_x64.msix`——Partner Center 直接接收未签名 MSIX 并由微软自动签名）。

### 本地手动打包测试

在已安装 Windows 10/11 SDK（含 `MakeAppx.exe`）的 Windows 电脑上，也可以本地直接生成 `.msix`：

```powershell
# 1. 编译 Windows 主程序（或直接执行 npm run tauri:build）
npx tauri build --no-bundle

# 2. 设置 Partner Center 分配的身份信息后打包 MSIX
$env:MSIX_IDENTITY_NAME = "<你的 Package/Identity/Name>"
$env:MSIX_PUBLISHER = "<你的 Package/Identity/Publisher>"
$env:MSIX_PUBLISHER_DISPLAY_NAME = "Frank King"
npm run msix:pack
```

生成的安装包位于 `src-tauri/target/release/bundle/msix/icalendar_<version>_x64.msix`。

---

## 4. 提交到 Partner Center 审核的关键填写项

- **Packages**：上传上面生成的 `icalendar_<version>_x64.msix`（支持 x64）。
- **Privacy Policy URL**：填写：
  ```text
  https://github.com/gmfrank777-lgtm/icalendar/blob/main/docs/CODE_SIGNING_POLICY.md#privacy-policy
  ```
- **Properties / Restricted Capabilities 说明**：
  MSIX 清单使用了 Desktop Bridge 标准能力 `runFullTrust`（用于系统托盘、全局快捷键 `Alt+C`、多屏 DPI 适配与本地 JSON 存储），在提交备注（Notes for certification）中简述用途即可：
  > `icalendar is a lightweight Tauri v2 (Rust + WebView2) desktop calendar utility that uses runFullTrust for its system tray icon, global hotkey (Alt+C), multi-monitor DPI positioning, and local-only storage. In-app self-updating is automatically disabled when running as a Microsoft Store MSIX package.`
- **更新合规**：应用在运行时会自动通过 Windows `GetCurrentApplicationUserModelId` 检测 MSIX 商店包身份；处于 Microsoft Store 环境时，会自动关闭 GitHub 内置自更新检查与提示条，完全交由微软商店托管更新（满足 Microsoft Store Policy 10.2.5）。
