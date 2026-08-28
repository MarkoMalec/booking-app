export class PerKeyMutationQueue {
  private readonly tails = new Map<string, Promise<void>>();

  enqueue<TResult>(
    key: string,
    task: () => Promise<TResult>,
  ): Promise<TResult> {
    const previous = this.tails.get(key) ?? Promise.resolve();
    const operation = previous.then(task);
    const tail = operation.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(key, tail);
    void tail.then(() => {
      if (this.tails.get(key) === tail) this.tails.delete(key);
    });
    return operation;
  }

  hasPending(key: string) {
    return this.tails.has(key);
  }
}
