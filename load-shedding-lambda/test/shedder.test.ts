// test/shedder.test.ts
import { describe, expect, it } from 'vitest';
import { LoadShedder } from '../src/shedder';

const setup = (random = 0.99) => {
  let clock = 0;
  const shedder = new LoadShedder({ targetLatencyMs: 300, alpha: 0.5, now: () => clock, random: () => random });
  return { shedder, tick: (ms: number) => (clock += ms) };
};

describe('LoadShedder', () => {
  it('lets everything through without samples', () => {
    const { shedder } = setup();
    expect(shedder.decide('low', 5_000, 400)).toEqual({ accept: true, probe: false });
  });

  it('sheds low priority first', () => {
    const { shedder } = setup();
    shedder.record(450); // pressure 1.5
    expect(shedder.decide('low', 5_000, 400).accept).toBe(false);
    expect(shedder.decide('high', 5_000, 400).accept).toBe(true);
  });

  it('accepts critical requests even under high pressure', () => {
    const { shedder } = setup();
    shedder.record(3_000); // pressure 10
    expect(shedder.decide('high', 5_000, 400).accept).toBe(false);
    expect(shedder.decide('critical', 5_000, 400).accept).toBe(true);
  });

  it('rejects requests whose time budget is too short', () => {
    const { shedder } = setup();
    expect(shedder.decide('critical', 300, 400)).toMatchObject({ accept: false, reason: 'deadline' });
  });

  it('lets a small share through as probes', () => {
    const { shedder } = setup(0.01);
    shedder.record(900);
    expect(shedder.decide('low', 5_000, 400)).toEqual({ accept: true, probe: true });
  });

  it('recovers when latency drops again', () => {
    const { shedder } = setup();
    shedder.record(900);
    for (let i = 0; i < 6; i++) shedder.record(100);
    expect(shedder.pressure()).toBeLessThan(1);
    expect(shedder.decide('low', 5_000, 400).accept).toBe(true);
  });

  it('forgets stale samples', () => {
    const { shedder, tick } = setup();
    shedder.record(3_000);
    tick(31_000);
    expect(shedder.pressure()).toBe(0);
  });

  it('returns a Retry-After that grows with pressure', () => {
    const { shedder } = setup();
    shedder.record(1_500); // pressure 5
    expect(shedder.decide('low', 5_000, 400)).toMatchObject({ retryAfterSeconds: 10 });
  });
});
