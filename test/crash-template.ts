import { describe, expect, it, beforeAll } from 'vitest';

describe('Crash {{INDEX}}', () => {
  beforeAll(async () => {
    // The await ensures the worker has completed its startup handshake
    // before crashing — this is the code path vitest <4.0.17 fails to handle.
    await new Promise((resolve) => setTimeout(resolve, 10));
    process.abort();
  });

  it('should never reach this', () => {
    expect(true).toBe(true);
  });
});
