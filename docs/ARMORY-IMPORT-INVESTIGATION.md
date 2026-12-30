# Optional Armory import — implementation and remaining live check

Updated 2026-10-31 for 0.4.18. Step 08 is PARTIAL: the optional importer is implemented and verified with injected API fixtures and the real bundled engine; authenticated live acceptance is pending. The user confirmed no developer app is available. This is not presented as verified live API parity.

## Implemented path

Import / edit → Armory import provides a session-only Battle.net developer-app connection. Client credentials are sent in a Basic authorization header to the fixed HTTPS OAuth endpoint; the returned bearer token remains in main-process memory. Secrets/tokens are absent from settings, snapshot files, generated profiles and reports. The form clears entered credentials after connection attempts. Disconnect/close drops authorization and cancels pending work. No shared secret or hosted service is embedded or published.

The importer requests only the fixed regional character summary, equipment and specialization endpoints. It rejects missing/mismatched active talents, empty equipment and missing crafted/tier stat context. Requests have a byte limit, timeout, no redirects and no token URL parameter; HTTP 401/403/404/429 and offline failures produce controlled errors. A failed request never applies a partial profile.

The exact bundled SimC 710c2408bfd3ae4df71b8cd55cdf01f63fd6c926 converts local JSON with networking disabled. Its own API adapter preserves item bonus/catalyst stat context. SimC’s save format can flatten gems into rating strings, so the source gem, enchant and crafted-stat IDs are retained explicitly, preserving meta identity/effects and hovers. Returned snapshots are structurally checked; an actual imported-profile simulation is part of desktop acceptance. Original native import files and sanitized source data are saved locally; generated text and source timestamps are cached for explicit offline reload.

Users must review the snapshot’s coverage/freshness and transfer it into a draft before applying it. The API path does not provide bags or Vault and can omit expansion-power settings such as Omnium Folio runes. The draft and saved profile retain a visible coverage notice. Native APL/default consumables are identified by the native saved profile; no DPS or missing character choices are fabricated.

## Sources and alternative checked

- Pinned native source: engine/interfaces/bcp_api.cpp and engine/item/item.cpp under upstream/simc; corresponding source is bundled. This is the conversion/schema reference.
- Blizzard’s official client-credentials sample: https://github.com/Blizzard/node-signature-generator . Official specialization endpoint announcement: https://us.forums.blizzard.com/en/blizzard/t/patch-1002-patch-notes-2022-11-17/36912 . Current developer documentation redirected to an unreadable community site during this investigation; no claim is made that the API is down.
- A real public https://raider.io/api/v1/characters/profile response for a test character with fields=gear,talents was inspected. It contains item IDs/levels/bonuses/gems/enchants and a talent code, but no character level or exact crafted secondary-stat context in that response. It is therefore not converted into a supposedly complete substitute. Portrait retrieval remains independent.

## Final live acceptance still required

With an authorized developer app, enter its credentials locally in SimLabs, import a current public character and compare class/spec/level/talent code, every item ID/level/bonus, gems/enchants and crafted/tier ratings with a fresh addon export. Check actual API timestamps and missing expansion power. Verify a native initialization and controlled expiry/offline recovery with the real connection. Do not send secrets in chat. Until then, fixtures verify implementation behavior and native compatibility, not live response-schema coverage. Offline addon/file imports remain the default complete path.
