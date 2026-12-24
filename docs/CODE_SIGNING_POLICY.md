# Code Signing Policy

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

This document describes the code signing policy, release governance, and privacy practices for **icalendar** (`https://github.com/gmfrank777-lgtm/icalendar`).

## Signing Certificate and Trust Model

- **Windows Authenticode signing**: Official Windows release binaries (`icalendar.exe`) and installers (NSIS `*-setup.exe` and MSI `*.msi`) are built transparently from tagged commits on GitHub-hosted runners (`windows-latest`) via [`.github/workflows/release.yml`](../.github/workflows/release.yml) and submitted to SignPath.io for signing under the SignPath Foundation certificate.
- **Tauri updater verification**: In addition to Windows Authenticode signatures, official release packages are signed with the project's Tauri updater key (`.sig`) after Authenticode signing completes, enabling tamper-evident in-app update verification via `latest.json` and `SHA256SUMS.txt`.
- **Private key custody**: The Authenticode private signing key is managed exclusively in SignPath's Hardware Security Module (HSM); project maintainers never have direct access to the private key.
- **Uninstallation**: Windows installers (NSIS and MSI) provide standard Windows uninstallation via **Settings → Apps → Installed apps** (and Control Panel → Programs and Features).

## Team Roles

All project maintainers with repository write access or signing permissions enforce Multi-Factor Authentication (MFA) on both GitHub and SignPath.

- **Authors / Committers**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))
- **Reviewers**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))
- **Approvers**: Frank King ([@gmfrank777-lgtm](https://github.com/gmfrank777-lgtm))

Every official release signing request requires manual approval by an Approver in SignPath before a signed release is published.

## Privacy Policy

**This program will not transfer any personal user data to other networked systems unless specifically requested by the user or the person installing or operating it.**

- **Local-only storage**: All personal user data — including daily notes, alarms/reminders, health reminder settings, theme preferences, selected city, and window preferences — is stored exclusively on the user's local machine (`desktop-state.json` in the local app data directory, or `data/state.json` in Node.js preview mode). **icalendar** contains no analytics, advertising SDKs, crash telemetry, or user tracking.
- **On-demand network requests**: Depending on the features used, **icalendar** sends read-only HTTPS requests to the following public third-party services (which receive standard HTTP connection metadata such as IP address and request headers under their respective privacy policies):
  - **Weather forecasts** (when viewing or refreshing weather for the selected city coordinates): [Open-Meteo](https://open-meteo.com/en/terms) and fallback [MET Norway Weather API](https://api.met.no/doc/TermsOfService).
  - **Optional network city detection** (only when the user initiates automatic city location): China Meteorological Administration (`nmc.cn`), `mir6.com`, `geojs.io`, `freeipapi.com` (and `pconline.com.cn` / `ip9.com.cn` in Node.js preview mode). Users can always choose a city manually without using network location.
  - **Statutory holiday calendar sync** (annual JSON schedule, cached locally offline): open-source `NateScarlet/holiday-cn` via [jsDelivr](https://www.jsdelivr.com/terms/privacy-policy-jsdelivr-net) / GitHub Raw (`raw.githubusercontent.com`).
  - **Application update checks** (checking `latest.json` or GitHub Releases for newer versions; users can disable or skip updates): [GitHub](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).
- **Build and signing metadata**: During CI release builds, GitHub Actions submits only build artifacts and build provenance metadata (repository URL, commit SHA, workflow run metadata, and artifact hashes) to SignPath.io. No end-user data is ever sent to SignPath. See the [SignPath Privacy Policy](https://signpath.io/privacy-policy).

## Artifact Metadata & SignPath Configuration

All signed Windows binaries carry consistent product metadata (`ProductName = icalendar`, `ProductVersion = <release version>`) synced across `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml` by `scripts/release-prepare.mjs`.

Once SignPath onboarding is complete, configure the following GitHub Actions repository settings on `gmfrank777-lgtm/icalendar` to activate automated signing in `.github/workflows/release.yml`:

| Type | Name | Description |
| --- | --- | --- |
| Secret | `SIGNPATH_API_TOKEN` | SignPath CI user API token |
| Variable | `SIGNPATH_ORGANIZATION_ID` | SignPath Organization ID (enables SignPath steps when set) |
| Variable | `SIGNPATH_PROJECT_SLUG` | SignPath project slug (defaults to `icalendar`) |
| Variable | `SIGNPATH_SIGNING_POLICY_SLUG` | SignPath signing policy slug (defaults to `release-signing`) |
| Variable (optional) | `SIGNPATH_APP_ARTIFACT_CONFIG_SLUG` | Artifact configuration slug for `icalendar.exe` |
| Variable (optional) | `SIGNPATH_INSTALLER_ARTIFACT_CONFIG_SLUG` | Artifact configuration slug for NSIS `.exe` and MSI `.msi` installers |
