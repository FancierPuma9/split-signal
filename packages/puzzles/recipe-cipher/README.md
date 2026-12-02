# Recipe Cipher

A recipe written in invented glyphs. One player holds the glyph instructions; another holds the
glyph-to-letter key. They decode it by describing symbols to each other, then prep and cook.

- **Roles** (dealt at random each round): 2 players: glyphs + prep station, and key + stove.
  3 players: glyphs; key + prep station; stove.
- **The recipe:** three prep lines ("dice onion"), then eight cooking steps (heat, add, stir, heat,
  add, add, stir, plate in a generated order). One clock, no phase boundary: decode everything first
  or start cooking on a partial decode.
- **Prep:** pick an ingredient and a method; it lands on the cook's tray (4 max, 1.5 s per item).
  The tapped button lights up and a bar shows the knife cooling down.
- **Stove:** set the heat, add tray items, stir, plate. A wrong step fills the kitchen with smoke
  (stove locked for 5 s) and a wrongly prepped ingredient burns. Progress is never lost.
- **Feedback** (playtesters said stirring felt like nothing happened): the pressed button lights
  green ("✓ Stirred!") or amber ("💨 Not yet!") for a moment; the pan shows it (a spoon circles
  while stirring, food drops in, a wrong step shakes it and fills it with smoke; flames under it
  show the heat); the cook hears each step (and a buzz, plus a vibration on Android, for a wrong
  one). A kitchen log (`state.log`, the last 12 prep and stove actions) is on everyone's screen,
  and the glyph holder's cooking lines get a ✓ as they're done, with the next one outlined.
- **Win:** race. First team to plate the dish.
- **Comms:** voice, team only.
- **Glyphs:** drawn procedurally from the seed (lines, curves and dots on a 3x3 grid), so nobody
  hand-draws them and every team gets the same ones. The glyph holder can pencil in letter guesses
  (on their own device).
