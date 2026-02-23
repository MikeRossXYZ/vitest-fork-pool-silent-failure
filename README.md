# vitest-fork-pool-silent-failure

Minimal reproduction of a vitest bug where `process.abort()` inside an async `beforeAll` hook causes vitest to exit 0 (success) instead of 1 (failure).

**Affected versions**: vitest 4.0.10 through 4.0.16
**Fixed in**: vitest 4.0.17 ([PR #9337](https://github.com/vitest-dev/vitest/pull/9337))

## Reproduce the bug

```bash
git clone <this-repo>
cd vitest-fork-pool-silent-failure
npm install
npm test
echo $?  # 0 — every test crashed, but vitest reports success
```

That's it. `npm test` generates the crashing test files and runs vitest. The exit code will be 0.

## What happens

The `generate-tests.ts` script creates exactly `os.availableParallelism()` test files from `test/crash-template.ts`. Each file calls `process.abort()` inside an async `beforeAll` — simulating what happens when an application constructor validates its environment and aborts on failure.

One additional file (`test/pass.spec.ts`) contains a passing test. It is never scheduled because every worker slot in vitest's fork pool is occupied by a crashed process.

Vitest collects no test results, `hasFailed([])` returns `false`, and the process exits 0.

## Verify the threshold

The bug triggers when the number of crashing files exceeds `maxWorkers` (which defaults to `os.availableParallelism() - 1`). Override it to test on a single machine:

```bash
# With maxWorkers=4, the script generates 14 crash files (on a 14-core machine).
# Only 4 slots exist, so 4 crash files saturate the pool → exit 0.
npx vitest run --maxWorkers=4
echo $?  # 0

# With maxWorkers=100, all crash files fit and slots remain for pass.spec.ts.
npx vitest run --maxWorkers=100
echo $?  # 1
```

## Verify the fix

```bash
npm install vitest@4.0.17 --save-dev --save-exact
npm test
echo $?  # 1 — crashes are properly reported
```

## Repo structure

```
generate-tests.ts        # Pre-test script: generates crash-N.spec.ts files from template
test/crash-template.ts   # Template: async beforeAll → process.abort()
test/pass.spec.ts        # A passing test that never gets scheduled
vitest.config.ts         # Minimal vitest configuration
```

## Root cause

In vitest's fork pool (`Pool.schedule()`), the `.catch()` handler on `resolver.promise` re-throws the error:

```typescript
await resolver.promise.catch((error) => {
    span.recordException(error);
    throw error;  // skips all cleanup below
});
```

The re-throw skips cleanup: the active task is never removed, the dead worker is never stopped, and the pool slot is never freed. With enough crashed workers, the pool is full and no queued tests are scheduled.

The fix in 4.0.17 removes the re-throw so cleanup always runs.
