import { describe, expect, it } from 'vitest';
import { buildProgram, COMMANDS } from './program.js';

function helpText(): string {
  const program = buildProgram();
  let output = '';
  program.configureOutput({ writeOut: (s) => (output += s) });
  program.outputHelp();
  return output;
}

describe('a11y --help', () => {
  it('lists every command from docs/05 plus project list/show and fixes (T09)', () => {
    const help = helpText();
    for (const command of COMMANDS) {
      expect(help).toContain(`a11y ${command.usage}`);
    }
    expect(COMMANDS).toHaveLength(12);
  });

  it('reports unimplemented commands instead of pretending to work', async () => {
    const program = buildProgram().exitOverride();
    await expect(
      program.parseAsync(['mini', 'https://example.com'], { from: 'user' }),
    ).rejects.toThrow(/Not implemented yet/);
  });
});
