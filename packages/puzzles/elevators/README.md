# Elevators

A lobby queue of passenger groups, each bound for a floor. There is one elevator per player, but
nobody owns one: each turn, everyone secretly picks an elevator and a floor. Different elevators to
different floors clears two floors at once. Taking the same elevator as a teammate, or sending a
different elevator to the same floor, wastes a trip. No communication at all: every pick is revealed
after the turn, so the only way to split the work is to read what your partner picked and fall into
a pattern together ("I always take A and the lower floor").

- **Resolution** (`logic.ts`):
  - Two players on the same elevator: it makes one trip; one of them (at random) gets it and the
    other's pick is wasted.
  - Two elevators to the same floor: one of them (at random) takes the passengers; the other trip
    is wasted.
  - Different elevators, different floors: both trips run.
  - A trip boards waiting groups for its floor in queue order, skipping any that won't fit
    (6 people per car).
- **Turns:** resolve when everyone has picked, or after 12 seconds (30 for the first turn, so
  nobody times out while still reading); no pick means staying put.
- **Screen:** elevators are lettered (A, B, C) so they can't be mixed up with floors. Choose an
  elevator (it stays chosen between turns), then tap a floor row. Each row shows who's waiting in
  the lobby for that floor (a chip per group, with its size) and how many trips that takes
  (`tripsNeeded`, the same boarding rule a turn uses). The lobby is drawn as floor 1 underneath.
  Last turn's picks are spelled out ("elevator A to floor 4: wasted, Sam took elevator A too") and
  marked on the elevators and floors.
- **Win:** compare. Fewest turns to clear the lobby; ties go to the faster team.
- **Comms:** none.
- **Teams:** 2 players (2 elevators) or 3 (3 elevators).
- **Queue:** uneven demand (two busy floors, some quiet ones) and a pair of 4-person groups for the
  same floor that can't share a car, so a busy floor can need more than one visit.
