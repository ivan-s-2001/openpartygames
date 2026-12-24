# Мандариновая война / Mandarin War

Original party game for 4–8 players; designed for 5. All questions and UI strings are original. No external API or download in the game. Existing local CC0 Kitbitz art is used under the repository's `art/kitbitz/LICENSE.md`. No new audio or image generation.

Each player gets four unique cards per round. Three rounds use distinct sorting tasks: holiday food/drinks/ornaments, winter clothing by body area and counting letters. Quick game: two rounds. Answer at speed for 100–150 personal points; wrong answer earns zero. Team total is average points per starting team member so a 2:3 split is not inherently unfair. A card can be passed once, either as help to a teammate or as a challenge across the portal. The receiver's current card stays stable; the incoming card is next in their queue. If the opposing recipient misses the portal card, its original sender earns 30 points. All decisions are server-side, checked against the current round, card ID, revision and owner.

The game uses the existing battle-prompts content kind only to remain compatible with the current room pack mechanism (which requires a nonempty enabled pack), but doesn't consume any pack items; the bilingual game-specific decks are compiled locally. Room creators can proceed from the intro/results. The ordinary room timer remains a fallback; the parent party-paced engine holds result screens until Next.

TV: one snow-lit sorting station with separate conveyor lanes and a shared central sorting portal. Phones: a single active card, three category buttons, optional pass choice. All content/system images remain local.

Run game tests: `pnpm test games/mandarin-war/src/mandarin.test.ts`; preview route: `/dev/screens?id=mandarin-war/3&lang=ru`.
