const MICRO = 1_000_000;

export function dollarsToMicros(dollars: number): number {
  return Math.round(dollars * MICRO);
}

export function reserve(input: {
  limitMicros: number;
  confirmedMicros: number;
  reservedMicros: number;
  requestMicros: number;
}): { ok: boolean; reservedMicros: number } {
  const next = input.confirmedMicros + input.reservedMicros + input.requestMicros;
  if (!input.limitMicros || next > input.limitMicros) {
    return { ok: false, reservedMicros: input.reservedMicros };
  }
  return { ok: true, reservedMicros: input.reservedMicros + input.requestMicros };
}

export function settle(input: { reservedMicros: number; heldMicros: number; actualMicros: number; settledAttempt: string | null; attemptId: string }): {
  reservedMicros: number;
  confirmedDelta: number;
  settledAttempt: string;
} {
  if (input.settledAttempt === input.attemptId) {
    return { reservedMicros: input.reservedMicros, confirmedDelta: 0, settledAttempt: input.attemptId };
  }
  return {
    reservedMicros: input.reservedMicros - input.heldMicros,
    confirmedDelta: input.actualMicros,
    settledAttempt: input.attemptId,
  };
}

export function formatUsage(micros: number | null): string {
  if (micros === null) return "미확인";
  return (micros / MICRO).toFixed(2);
}
