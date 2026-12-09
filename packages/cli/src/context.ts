import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { createRepositories, openDatabase } from '@bfsg/core';
import type { Db, Repositories } from '@bfsg/core';

export interface CliContext {
  db: Db;
  repos: Repositories;
  /** Folder holding one sub-folder per client (git-ignored except README). */
  clientsDir: string;
  /** Root for screenshots and PDFs (git-ignored). */
  dataDir: string;
  out: (line?: string) => void;
}

export const DEFAULT_DB_PATH = 'data/bfsg.sqlite';
export const DEFAULT_CLIENTS_DIR = 'clients';
export const DEFAULT_DATA_DIR = 'data';

/** Loads .env (if present) with Node's built-in loader. Existing variables win. */
export function loadEnv(path = '.env'): void {
  if (existsSync(path)) process.loadEnvFile(path);
}

/** Opens the real database and folders configured by DB_PATH / CLIENTS_DIR. */
export function createContext(env: NodeJS.ProcessEnv = process.env): CliContext {
  const db = openDatabase(resolve(env['DB_PATH'] || DEFAULT_DB_PATH));
  return {
    db,
    repos: createRepositories(db),
    clientsDir: resolve(env['CLIENTS_DIR'] || DEFAULT_CLIENTS_DIR),
    dataDir: resolve(env['DATA_DIR'] || DEFAULT_DATA_DIR),
    out: (line = '') => console.log(line),
  };
}
