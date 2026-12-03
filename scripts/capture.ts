import { spawn } from 'node:child_process';

// A yes/no question ends like this: "? [y/N] ".
const PROMPT = /\? \[y\/[^\]]*\] $/;

export type Captured = { stdout: string; stderr: string; output: string; result: string };

// Runs `node <args>` to its end and returns what it printed. `output` is stdout and stderr
// in the order they arrived. `answer` is typed whenever the program asks a yes/no question,
// and noted in the output, where a terminal would show what was typed.
// `env` adds variables to the environment of the program.
export function capture(
  args: string[],
  options: { cwd: URL; answer?: string; env?: Record<string, string>; timeout?: number },
) {
  const { cwd, answer, env, timeout = 5 * 60 * 1000 } = options;
  return new Promise<Captured>((resolve) => {
    const child = spawn(process.execPath, args, { cwd, timeout, env: { ...process.env, ...env } });
    const captured: Captured = { stdout: '', stderr: '', output: '', result: '' };
    let answered = 0;

    // A process that cannot start reports it here. 'close' still follows.
    child.on('error', (error) => {
      captured.stderr += `${error.message}\n`;
      captured.output += `${error.message}\n`;
    });
    // 'close' comes last: the process has ended and both streams have been read to the end.
    child.on('close', (code, signal) => {
      captured.result = signal ? `stopped by ${signal}` : `exit code ${code}`;
      resolve(captured);
    });

    child.stdout.setEncoding('utf8').on('data', (chunk: string) => {
      captured.stdout += chunk;
      captured.output += chunk;
      if (answer !== undefined && PROMPT.test(captured.output.slice(answered))) {
        child.stdin.write(`${answer}\n`);
        captured.stdout += `${answer}\n`;
        captured.output += `${answer}\n`;
        answered = captured.output.length;
      }
    });
    child.stderr.setEncoding('utf8').on('data', (chunk: string) => {
      captured.stderr += chunk;
      captured.output += chunk;
    });

    // A program that asks keeps its stdin open until it exits. Every other one gets an empty stdin.
    if (answer === undefined) child.stdin.end();
    // An answer written to a program that has already exited must not stop the caller.
    child.stdin.on('error', () => {});
  });
}
