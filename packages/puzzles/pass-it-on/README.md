# Pass It On

Telephone, scrambled. The team stands in a line. The first player sees a short phrase and records
it; the clip reaches the next player chopped into 600 ms slices and shuffled. They work out what
was said and record it again for the player after them, and so on down the line. The last player
picks the phrase out of five look-alikes ("The cat sat on the mat", "The bat sat on the hat",
"The cap sat on the mat"...). Then the line moves along one seat and a new phrase starts, until
time runs out.

- **Line:** everyone in seat order, starting one seat further on each round and moving one seat
  along with every phrase, so everyone takes turns at each end. Two players is first and last
  with nobody between (swapping each phrase); three or four adds relays.
- **Comms:** `{ type: 'clips', maxSeconds: 5, direction: 'one-way', transform: { kind: 'shuffle',
sliceMs: 600 } }`. `onClip` sends each clip to the next player only, and refuses the last
  player's. The server ships a seed and the receiver's client scrambles the clip (same trust model
  as Radio Tune's distortion). Anyone can send again, and received clips replay for free.
- **Picking:** the last player picks one of the five. Right is +1 and starts the next phrase; each
  wrong guess is -1 and crosses that option out. A random guess loses points on average, so
  listening beats guessing.
- **Round:** 4 minutes, as many phrases as you can. Every team is dealt the same phrases in the
  same order at the start (all 30 sets, so nobody runs out).
- **Win:** `compare` on `points` (right minus wrong); ties go to whoever got their last one right
  first (`elapsedMs`). `moves` counts wrong guesses.
- **What each side knows:** only the first player sees the phrase; only the last sees the options;
  relays see neither.
- **Phrases:** `phrases.ts`, sets of five that differ by a sound-alike word or two, or word order,
  so a mangled message lands on a near miss. Add sets freely; each phrase should fit in one clip.
- **Reveal:** every phrase got right (with its wrong guesses), the one still going at the buzzer,
  and the points.
- **History:** it was a build puzzle (Keyholder, Reader, Builder, glyphs and parts passed round
  the ring), which playtesting found far too hard even when cut down; and a Reverse Charges variant
  with clips played backwards, which was unplayable. Both were replaced by this.
