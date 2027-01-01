/** Latest-only, bounded optional reads. No result cache and no write retries. */
export function createLatestReadQueue<T, R>(concurrency = 2, timeoutMs = 8000) {
  if (!Number.isInteger(concurrency) || concurrency < 1 || concurrency > 8) throw new Error('Invalid read concurrency');
  let generation = 0;
  type Job = { generation: number; item: T; read: (item: T, signal: AbortSignal) => Promise<R>; accept: (item: T, value: R) => void };
  let pending: Job[] = [];
  const active = new Set<AbortController>();
  const cancel = () => {
    generation++;
    pending = [];
    for (const controller of active) controller.abort();
  };
  function pump() {
    while (active.size < concurrency && pending.length) {
      const job = pending.shift()!;
      if (job.generation !== generation) continue;
      const controller = new AbortController();
      active.add(controller);
      const deadline = setTimeout(() => controller.abort(), timeoutMs);
      void Promise.resolve().then(() => {
        if (controller.signal.aborted || job.generation !== generation) return;
        return job.read(job.item, controller.signal).then(value => {
          if (!controller.signal.aborted && job.generation === generation) job.accept(job.item, value);
        });
      }).catch(() => {
        // Optional counters remain unknown on failure; primary feed is independent.
      }).finally(() => {
        clearTimeout(deadline);
        active.delete(controller);
        pump();
      });
    }
  }
  return {
    cancel,
    submit(items: readonly T[], read: Job['read'], accept: Job['accept']) {
      cancel();
      pending = items.map(item => ({ generation, item, read, accept }));
      pump();
    },
  };
}
