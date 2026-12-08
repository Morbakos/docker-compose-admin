# Releasing Compose Admin

## Versioning

Before preparing a release, update the same semantic version in all three files:

- `src-tauri/tauri.conf.json` (`version`)
- `src-tauri/Cargo.toml` (`package.version`)
- `package.json` (`version`)

Keep all three versions identical. The publish workflow is triggered by a pushed `v*` tag; for version `0.2.0`, push the tag `v0.2.0`.

## Configure the Tauri updater signing key

Tauri verifies every update bundle with a public key embedded in the application. The private key must never be committed or added to a Docker image.

Generate one key pair on a trusted workstation:

```bash
bun run tauri signer generate -- -w ~/.tauri/compose-admin.key
```

Keep the generated private key safe and backed up. Losing it means existing installations can no longer verify future updates signed with that key.

Configure the repository's GitHub Actions settings:

- Keep the complete contents of `compose-admin.key.pub` in `plugins.updater.pubkey` in `src-tauri/tauri.conf.json`.
- Add a repository **secret** named `TAURI_SIGNING_PRIVATE_KEY` containing the complete contents of `compose-admin.key`.
- If the private key has a password, add the secret `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`.

The public key is part of the application configuration and is compiled into every build. The private key is exposed only to the Tauri publish step and signs the updater artifacts. Do not commit the private key or rotate this key casually: already-installed versions trust the public key embedded in their own binary.

## Create a release

After updating the version in all three files and configuring the signing secret, create and push the matching Git tag:

```bash
git tag v0.2.0
git push origin v0.2.0
```

This tag push triggers `.github/workflows/publish.yml`. The workflow follows the [official Tauri GitHub pipeline](https://v2.tauri.app/distribute/pipelines/github/) and runs `tauri-apps/tauri-action@v1` for Windows x64, macOS Intel (x64), macOS Apple Silicon (arm64), and Linux x64. The action builds the application and creates/updates the GitHub Release for the pushed tag. Updater artifacts are signed with `TAURI_SIGNING_PRIVATE_KEY`; no separate release-creation step is needed.

The CI workflow runs frontend tests, lint, Angular build, Rust tests, and a Linux Rust release build on pushes and pull requests. It does not publish a GitHub Release and does not need the updater private key. The publish workflow performs the native desktop builds.

## Native operating-system code signing (recommended)

Updater signing and operating-system code signing are separate mechanisms.

For Windows Authenticode signing, configure these optional repository secrets:

- `WINDOWS_CERTIFICATE`: base64-encoded signing certificate.
- `WINDOWS_CERTIFICATE_PASSWORD`: certificate password.

For macOS distribution without Gatekeeper warnings, configure an Apple Developer ID certificate and notarization credentials:

- `APPLE_CERTIFICATE`
- `APPLE_CERTIFICATE_PASSWORD`
- `APPLE_SIGNING_IDENTITY`
- `APPLE_ID`
- `APPLE_PASSWORD` (app-specific password)
- `APPLE_TEAM_ID`

The current macOS configuration uses Tauri's ad-hoc signing identity (`bundle.macOS.signingIdentity: "-"`) because no Apple Developer ID certificate is configured. This avoids unsigned-binary handling issues on Apple Silicon, but it does not notarize the app: users may still need to approve the downloaded app in macOS Privacy & Security settings. For distribution without that manual approval, configure a Developer ID Application certificate and notarization credentials as described above. Without Windows signing, SmartScreen may show an unknown-publisher warning. These platform certificates are separate from the Tauri updater signing key and are not required for updater signature verification.
