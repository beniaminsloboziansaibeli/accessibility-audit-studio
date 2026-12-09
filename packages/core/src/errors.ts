/** Input that breaks a rule (bad slug, a secret in a field, an unsafe URL). Maps to CLI exit code 2. */
export class ValidationError extends Error {
  override readonly name = 'ValidationError';
}

/** A lookup that found nothing, e.g. an unknown project slug. */
export class NotFoundError extends Error {
  override readonly name = 'NotFoundError';
}
