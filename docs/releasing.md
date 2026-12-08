# Releasing Compose Admin

## Versioning

Before preparing a release, update the same semantic version in all three files:

- `src-tauri/tauri.conf.json` (`version`)
- `src-tauri/Cargo.toml` (`package.version`)
- `package.json` (`version`)

Keep all three versions identical. A release can be started either by pushing a `v*` Git tag or manually from the GitHub Actions **Publish** workflow.

The first publish job validates the effective tag format (`vX.Y.Z`) and verifies that all three version declarations exactly match it. This preflight runs before Bun, Rust, system dependencies or project dependencies are installed. Invalid versions and mismatched declarations stop before any release is created or any desktop build starts.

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

After updating the version in all three files and configuring the signing secret, choose either release method:

**From the GitHub UI (no local tag creation required):**

1. Open **Actions** in the repository.
2. Select the **Publish** workflow.
3. Choose **Run workflow**.
4. Enter the version without the `v` prefix (for example, `0.2.0`) and select the branch/commit to release.

The workflow validates the version, then creates the GitHub Release and creates the `v0.2.0` tag against the selected commit if that tag does not already exist. It reuses an existing draft if a previous attempt already created one.

**From a local Git tag:**

```bash
git tag v0.2.0
git push origin v0.2.0
```

The publish workflow follows the official `tauri-action` `publish-to-manual-release` example, adapted to support both a pushed version tag and a manual GitHub Actions dispatch, and to use Bun:

1. Validate the tag and verify all three application versions before any dependency installation.
2. Create or reuse a draft GitHub Release for the effective tag (creating the tag at the selected commit for a manual dispatch when it does not exist yet).
3. Build Windows x64, macOS Intel (x64), macOS Apple Silicon (arm64), and Linux x64 in parallel. Each job uploads its bundles and updater metadata to the same draft release using its `releaseId` and `tagName`.
4. Publish the GitHub Release only after every build succeeds.

If validation or a build fails, the release is not published. A failed build can leave a draft release attached to the tag; fix the cause and rerun the workflow for that tag.

The CI workflow follows the official `test-build-only` pattern for Tauri builds: it builds the desktop app without creating or publishing a GitHub Release. It also runs frontend tests, lint, Angular build and Rust checks. Both workflows use Bun and the repository lockfile.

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
