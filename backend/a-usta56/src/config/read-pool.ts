// Admission for independent read-only upstream operations. The HTTP client
// remains shared; this is not a PostgreSQL driver or a transaction pool.
export class ReadPool {
  private active = 0;
  private readonly queue: Array<() => void> = [];

  constructor(private readonly limit = 8, private readonly maxQueued = 64, private readonly waitMs = 3000) {
    if (!Number.isSafeInteger(limit) || limit < 1 || !Number.isSafeInteger(maxQueued) || maxQueued < 0 ||
        !Number.isSafeInteger(waitMs) || waitMs < 1) throw new Error("Invalid read pool limits");
  }

  run<T>(work: () => PromiseLike<T> | T): Promise<T> {
    return new Promise<T>((resolve, reject) => {
      const start = () => {
        this.active++;
        Promise.resolve().then(work).then(resolve, reject).finally(() => {
          this.active--;
          this.queue.shift()?.();
        });
      };
      if (this.active < this.limit) { start(); return; }
      if (this.queue.length >= this.maxQueued) { reject(new Error("Read capacity exhausted")); return; }
      const deadline = Date.now() + this.waitMs;
      const queued = () => {
        clearTimeout(timer);
        if (Date.now() >= deadline) {
          reject(new Error("Read queue timed out"));
          this.queue.shift()?.();
        } else start();
      };
      const timer = setTimeout(() => {
        const index = this.queue.indexOf(queued);
        if (index !== -1) { this.queue.splice(index, 1); reject(new Error("Read queue timed out")); }
      }, this.waitMs);
      this.queue.push(queued);
    });
  }
}

// Stop launching new reads after a failure and wait for active work to settle.
// The return order is the original input order, not completion order.
export async function mapReadsBounded<T, U>(items: T[], limit: number, work: (item: T) => Promise<U>): Promise<U[]> {
  if (!Number.isSafeInteger(limit) || limit < 1) throw new Error("Invalid read concurrency");
  const results: U[] = new Array(items.length);
  let next = 0, failed = false;
  let failure: unknown;
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (!failed && next < items.length) {
      const index = next++;
      try { results[index] = await work(items[index]); }
      catch (error) { if (!failed) { failed = true; failure = error; } }
    }
  }));
  if (failed) throw failure;
  return results;
}

export const serviceReadPool = new ReadPool();
