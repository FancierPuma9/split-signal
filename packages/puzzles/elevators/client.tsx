import type { PuzzleClientProps } from '@split-signal/shared';
import { useState } from 'react';
import styles from './client.module.css';
import { tripsNeeded } from './logic';
import type { Action, Trip, View } from './types';

const people = (n: number) => `${n} ${n === 1 ? 'person' : 'people'}`;
/** Elevators are lettered so they can't be confused with floors. */
const letter = (elevator: number) => String.fromCharCode(65 + elevator);

export default function Elevators({
  view,
  send,
  timer,
  team,
  me,
}: PuzzleClientProps<View, Action>) {
  const nameOf = (id: string) =>
    id === me.id ? 'You' : (team.players.find((p) => p.id === id)?.name ?? 'Someone');
  const floors = Array.from({ length: view.topFloor - 1 }, (_, i) => view.topFloor - i);
  const elevators = Array.from({ length: view.elevators }, (_, i) => i);
  const groupsFor = (floor: number) => view.queue.filter((g) => g.floor === floor);
  const waitingOn = team.players.filter((p) => p.id !== me.id && !view.ready.includes(p.id));

  const roundElapsed = timer.totalMs - timer.remainingMs;
  const turnLeft = Math.max(0, view.turnStartedAt + view.turnMs - roundElapsed);
  const mine = view.myPick && view.myPick !== 'idle' ? view.myPick : null;
  const lastTrips = view.last?.trips ?? [];

  // The elevator you've chosen sticks between turns; change it any time.
  const [chosen, setChosen] = useState<number | null>(null);
  // The turn on which a floor was tapped before any elevator was chosen (shows a hint).
  const [hintTurn, setHintTurn] = useState<number | null>(null);
  const needElevator = hintTurn === view.turns;
  const elevator = chosen ?? mine?.elevator ?? null;

  const chooseElevator = (e: number) => {
    setChosen(e);
    setHintTurn(null);
    // Already picked a floor this turn: move that pick to the new elevator.
    if (mine && mine.elevator !== e) send({ type: 'pick', elevator: e, floor: mine.floor });
  };
  const chooseFloor = (floor: number) => {
    if (elevator === null) return setHintTurn(view.turns);
    send({ type: 'pick', elevator, floor });
  };

  /** Plain words for what a pick came to last turn. */
  const tripText = (trip: Trip) => {
    if (trip.elevator === null || trip.floor === null) return 'stayed put';
    const where = `elevator ${letter(trip.elevator)} to floor ${trip.floor}`;
    if (trip.outcome === 'served') return `${where}: delivered ${people(trip.people)}`;
    if (trip.outcome === 'empty') return `${where}: nobody there to take`;
    const other = trip.clash ? nameOf(trip.clash.with) : 'someone';
    return trip.clash?.on === 'elevator'
      ? `${where}: wasted, ${other} took elevator ${letter(trip.elevator)} too`
      : `${where}: wasted, ${other} went to floor ${trip.floor} too`;
  };

  return (
    <div className={styles.root}>
      <p className={styles.status}>
        {view.solved ? (
          <strong>Lobby cleared in {view.turns} turns!</strong>
        ) : (
          <>
            <strong>Turn {view.turns + 1}.</strong>{' '}
            {view.myPick === 'idle'
              ? 'You stay put this turn.'
              : mine
                ? `You're taking elevator ${letter(mine.elevator)} to floor ${mine.floor}.`
                : elevator === null
                  ? 'Choose an elevator, then a floor.'
                  : `Elevator ${letter(elevator)}: now pick a floor.`}
            {view.myPick === null &&
              view.ready.length > 0 &&
              ` ${view.ready.map(nameOf).join(' and ')} picked already.`}
            {view.myPick !== null &&
              waitingOn.length > 0 &&
              ` Waiting for ${waitingOn.map((p) => p.name).join(' and ')}…`}
          </>
        )}
      </p>
      {!view.solved && (
        <div className={styles.turnBar} aria-label="Time left this turn">
          <div
            className={styles.turnFill}
            style={{ width: `${(turnLeft / view.turnMs) * 100}%` }}
          />
        </div>
      )}

      {view.last && (
        <ul className={styles.results} role="status" aria-label={`Turn ${view.last.turn}`}>
          {lastTrips.map((trip) => (
            <li key={trip.player} className={styles[trip.outcome]}>
              <strong>{nameOf(trip.player)}</strong> {tripText(trip)}
            </li>
          ))}
        </ul>
      )}

      <div
        className={`${styles.elevators} ${needElevator ? styles.nudge : ''}`}
        role="group"
        aria-label="Choose an elevator"
      >
        {elevators.map((e) => {
          const lastRiders = lastTrips.filter((t) => t.elevator === e).map((t) => nameOf(t.player));
          return (
            <button
              key={e}
              className={`${styles.elevator} ${elevator === e ? styles.chosen : ''}`}
              disabled={view.solved}
              aria-pressed={elevator === e}
              onClick={() => chooseElevator(e)}
            >
              <span className={styles.elevatorName}>Elevator {letter(e)}</span>
              <span className={styles.lastRiders}>
                {lastRiders.length > 0 ? `last turn: ${lastRiders.join(', ')}` : ' '}
              </span>
            </button>
          );
        })}
      </div>
      {needElevator && <p className={styles.hint}>Choose an elevator first.</p>}

      <p className={styles.caption}>Who's waiting in the lobby, by the floor they want:</p>
      <div className={styles.building} aria-label="Floors">
        {floors.map((floor) => {
          const groups = groupsFor(floor);
          const waiting = groups.reduce((sum, g) => sum + g.size, 0);
          const trips = tripsNeeded(groups, floor, view.capacity);
          const visits = lastTrips.filter((t) => t.floor === floor);
          return (
            <button
              key={floor}
              className={`${styles.floor} ${mine?.floor === floor ? styles.picked : ''}`}
              disabled={view.solved}
              onClick={() => chooseFloor(floor)}
              aria-pressed={mine?.floor === floor}
              aria-label={`Floor ${floor}, ${waiting ? `${people(waiting)} waiting` : 'nobody waiting'}`}
            >
              <span className={styles.number}>
                <small>floor</small>
                {floor}
              </span>
              <span className={styles.groups}>
                {groups.length === 0 ? (
                  <span className={styles.nobody}>nobody waiting</span>
                ) : (
                  groups.map((g) => (
                    <span key={g.id} className={styles.group} title={people(g.size)}>
                      {g.size}
                    </span>
                  ))
                )}
              </span>
              <span className={styles.marks}>
                {visits.map((t) => (
                  <span key={t.player} className={`${styles.visit} ${styles[t.outcome]}`}>
                    {nameOf(t.player)} {t.elevator !== null && letter(t.elevator)}{' '}
                    {t.outcome === 'served' ? '✓' : '✗'}
                  </span>
                ))}
                {mine?.floor === floor && (
                  <span className={styles.going}>You · {letter(mine.elevator)}</span>
                )}
                {trips > 0 && (
                  <span className={styles.trips}>
                    needs {trips} trip{trips === 1 ? '' : 's'}
                  </span>
                )}
              </span>
            </button>
          );
        })}
        <div className={styles.lobby} aria-hidden="true">
          <span className={styles.number}>
            <small>floor</small>1
          </span>
          <span>Lobby: everyone starts here and rides up</span>
        </div>
      </div>

      <button className="secondary" onClick={() => send({ type: 'idle' })} disabled={view.solved}>
        Stay put this turn
      </button>
      <p className="small muted">
        Each chip is a group; the number is how many people. An elevator holds {view.capacity}, and
        a group never splits up. {view.delivered} groups delivered, {view.queue.length} still
        waiting.
      </p>
    </div>
  );
}
