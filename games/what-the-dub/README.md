# Midnight Dubbing / Новогодняя переозвучка

Original game module for the local OpenPartyGames TV and phone room. Five rounds by default, three in quick mode. The shared screen plays a silent scene, players privately submit one short caption, each caption is played separately, then the anonymous ballot lets everyone judge except their own answer. Party pacing uses SDK/VIP's manual Next after the scene has finished and after the results.

## Local media

Runtime clip IDs follow `dub-01` … `dub-12`; their files **must** be inside `apps/web/public/festival/dub/<clipId>.mp4`. Clip content fields are `id`, `prompt`, `clipId`, `startMs`, `endMs`, `captionStartMs`. Start/end are offsets into the actual local trimmed media. Caption starts at its offset; a viewer who reloads seeks to the authoritative room elapsed time. The file is muted, plays inline, and an unavailable file displays an explicit text fallback. Local scene IDs are tracked between games by the SDK even across language pack selection.

`node games/what-the-dub/tools/manifest-to-packs.mjs /path/to/local-manifest.json` converts already prepared, rights-verified static clips to all three locale packs, preserving clip IDs. The input must contain `id`, `license`, `sourceUrl`, and integer `endMs` or `durationMs`, plus optional `startMs`, `captionStartMs`, `prompt`, `promptEn`, `promptHe`. Store the manifest alongside the MP4s for attribution. Clips must be legally supplied or permissively licensed; this tool does not download media nor assume a license.

There is no voice synthesis or original music. The phone exposes subtitle mode and a disabled local dubbing option, rather than promising an unavailable audio service. User-imported clips may be prepared out of band in future using the same schema; no end-user in-game upload is implemented.
