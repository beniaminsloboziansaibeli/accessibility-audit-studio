import { NotFoundError, ValidationError } from '@bfsg/core';
import { CommanderError } from 'commander';

/** 0 = success, 1 = failure (incl. not implemented yet), 2 = invalid usage or input. */
export const EXIT = { ok: 0, failure: 1, usage: 2 } as const;

export function exitCodeFor(error: unknown): number {
  if (error instanceof CommanderError) {
    return error.code === 'commander.helpDisplayed' ||
      error.code === 'commander.version' ||
      error.code === 'commander.help'
      ? EXIT.ok
      : EXIT.usage;
  }
  if (error instanceof ValidationError || error instanceof NotFoundError) return EXIT.usage;
  return EXIT.failure;
}
