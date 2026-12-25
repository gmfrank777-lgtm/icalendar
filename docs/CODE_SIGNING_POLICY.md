# Distribution, Code Signing & Privacy Policy

This document describes how **icalendar** (`https://github.com/gmfrank777-lgtm/icalendar`) is built, packaged, verified, and how it handles user privacy.

## Distribution & Code Signing

- **Microsoft Store (MSIX — recommended for Windows)**: Official Windows Store builds are packaged as MSIX via [`scripts/build-msix.mjs`](../scripts/build-msix.mjs) and signed by Microsoft during Microsoft Store certification and publication. When installed from the Microsoft Store, app updates are managed automatically by the Store (the built-in GitHub updater is automatically disabled).
- **GitHub Releases (NSIS `.exe` & MSI `.msi`)**: Built transparently from tagged commits on GitHub-hosted runners (`windows-latest`) via [`.github/workflows/release.yml`](../.github/workflows/release.yml). Each release publishes:
  - `SHA256SUMS.txt` for integrity verification;
  - Tauri updater cryptographic signatures (`.sig` + `latest.json`) used for tamper-evident in-app updates.
  - Note: Standalone GitHub Releases installers are currently **not** Authenticode-signed with a commercial Windows certificate, so Windows may show an "Unknown publisher" warning when downloaded directly via a browser. Users who prefer a Microsoft-signed installation without warnings should install via the Microsoft Store once published.
- **Uninstallation**: Both Microsoft Store (MSIX) and standalone NSIS/MSI packages support standard Windows uninstallation via **Settings → Apps → Installed apps**.

## Maintainer Governance

- **Maintainer / Author**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))
- All releases are built reproducibly from public Git tags via GitHub Actions.

## Privacy Policy

**This program will not transfer any personal user data to other networked systems unless specifically requested by the user or the person installing or operating it.**

- **Local-only storage**: All personal user data — including daily notes, alarms/reminders, health reminder settings, theme preferences, selected city, and window preferences — is stored exclusively on the user's local machine (`desktop-state.json` in the local app data directory, or `data/state.json` in Node.js preview mode). **icalendar** contains no analytics, advertising SDKs, crash telemetry, or user tracking.
- **On-demand network requests**: Depending on the features used, **icalendar** sends read-only HTTPS requests to the following public third-party services (which receive standard HTTP connection metadata such as IP address and request headers under their respective privacy policies):
  - **Weather forecasts** (when viewing or refreshing weather for the selected city coordinates): [Open-Meteo](https://open-meteo.com/en/terms) and fallback [MET Norway Weather API](https://api.met.no/doc/TermsOfService).
  - **Optional network city detection** (only when the user initiates automatic city location): China Meteorological Administration (`nmc.cn`), `mir6.com`, `geojs.io`, `freeipapi.com` (and `pconline.com.cn` / `ip9.com.cn` in Node.js preview mode). Users can always choose a city manually without using network location.
  - **Statutory holiday calendar sync** (annual JSON schedule, cached locally offline): open-source `NateScarlet/holiday-cn` via [jsDelivr](https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net) / GitHub Raw (`raw.githubusercontent.com`).
  - **Application update checks** (standalone GitHub Releases installations only; disabled in Microsoft Store builds): [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- **Contact**: For privacy or security inquiries, please open an issue at `https://github.com/gmfrank777-lgtm/icalendar/issues` or report security vulnerabilities privately via [SECURITY.md](../SECURITY.md).
