# What is needed to enable automatic updates

The updater is implemented and tested. Production publication remains unconfigured in `resources/update-config.json`; existing installations therefore use manual updates.

1. **A publicly reachable release location.** Use a public GitHub release repository or HTTPS file storage for installers, portable builds, engine/data packages, source archives and the signed manifest. The source repository may stay private. Private GitHub download URLs require authentication and will not work with the current account-free client.
2. **A production Ed25519 release-signing key pair.** The private key stays only in a protected publisher secret (`SIMLABS_UPDATE_PRIVATE_KEY` in the supplied Actions workflow). The public key and key ID are pinned into the app. Never place the private key or repository access tokens in a desktop build or paste them into chat.
3. **The actual feed configuration.** Set the stable `manifestUrl`, public `repositoryUrl`, HTTPS `allowedHosts`, and pinned `publicKeys` in `resources/update-config.json`. A GitHub-hosted manifest can use the latest-release asset URL once that asset actually exists.
4. **Release publishing permission and a pipeline.** The supplied `.github/workflows/release.yml` builds and tests native artifacts, produces hashes and signs `updates.json` with `scripts/update-manifest.mjs`. Its variables include `SIMLABS_PUBLIC_REPOSITORY` and `SIMLABS_UPDATE_KEY_ID`. The existing workflow publishes into the same repository that runs it. Keeping source private while publishing to another repository requires adjusting the publishing step and granting narrowly scoped write access to that release repository.
5. **One configured bootstrap build, installed manually.** Current builds have neither a production URL nor a trusted production public key. Distribute one new build containing both; subsequent compatible releases can use its updater.
6. **Ongoing publication and expiry maintenance.** Publish matching app/engine/data artifacts, promote only tested builds, and refresh signed metadata before its expiry. Keep previous working components for rollback. Test an upgrade from the bootstrap build before enabling unattended installation.

No new server is needed when public release hosting is sufficient. A release-signing key authenticates update metadata; Windows/macOS executable signing is a separate distribution concern. Nothing has been published or connected automatically by this documentation.

See [UPDATES.md](UPDATES.md) for the existing trust model and manifest schema.
