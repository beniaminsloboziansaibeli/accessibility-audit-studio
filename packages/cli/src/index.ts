#!/usr/bin/env node
import { realpathSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { CommanderError } from 'commander';
import { loadEnv } from './context.js';
import { exitCodeFor } from './exit-codes.js';
import { buildProgram } from './program.js';

export { buildProgram, COMMANDS, NotImplementedError } from './program.js';
export { EXIT, exitCodeFor } from './exit-codes.js';

function isEntryPoint(): boolean {
  const script = process.argv[1];
  if (!script) return false;
  // realpath resolves the pnpm bin symlink; pathToFileURL encodes spaces in the path.
  return import.meta.url === pathToFileURL(realpathSync(script)).href;
}

export async function main(argv: string[] = process.argv): Promise<number> {
  loadEnv();
  try {
    await buildProgram().parseAsync(argv);
    return 0;
  } catch (error) {
    // Commander already printed its own usage messages.
    if (!(error instanceof CommanderError)) {
      console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
    }
    return exitCodeFor(error);
  }
}

if (isEntryPoint()) {
  process.exitCode = await main();
}
