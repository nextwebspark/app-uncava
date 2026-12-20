/** A value built on first use rather than at import — after the reader's language has loaded — and kept. */
export function lazily<T>(build: () => T): () => T {
  let built: { value: T } | null = null;
  return () => (built ??= { value: build() }).value;
}
