/** At most one page navigation per `minIntervalMs` per host (docs: 1 request/second/domain). */
const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export class NavigationThrottle {
  private readonly queue = new Map<string, Promise<void>>();
  private readonly lastStart = new Map<string, number>();

  constructor(private readonly minIntervalMs = 1000) {}

  /** Resolves when a navigation to `url`'s host may start. */
  async wait(url: string): Promise<void> {
    const host = new URL(url).host;
    const previous = this.queue.get(host) ?? Promise.resolve();
    let release = () => {};
    const turn = new Promise<void>((resolve) => (release = resolve));
    this.queue.set(
      host,
      previous.then(() => turn),
    );
    await previous;
    const earliest = (this.lastStart.get(host) ?? -Infinity) + this.minIntervalMs;
    while (Date.now() < earliest) await sleep(earliest - Date.now());
    this.lastStart.set(host, Date.now());
    release();
  }
}
