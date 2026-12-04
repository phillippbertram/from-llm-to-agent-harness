import { readdirSync, readFileSync } from 'node:fs';
import { tool } from '@openai/agents';
import { z } from 'zod';

// A skill is a folder with a SKILL.md file: a name and a description at the top, the procedure
// below (the Agent Skills format, agentskills.io). The shop keeps one folder per procedure
// under ./skills, like a binder behind the counter.
export type Skill = { name: string; description: string; body: string };

const dir = new URL('./skills/', import.meta.url);

// Reads one SKILL.md: the two fields between the --- lines, and the text after them.
function read(folder: string): Skill {
  const text = readFileSync(new URL(`${folder}/SKILL.md`, dir), 'utf8');
  const [, head = '', ...rest] = text.split(/^---$/m);
  const field = (key: string) => new RegExp(`^${key}: *(.+)$`, 'm').exec(head)?.[1].trim() ?? '';
  return { name: field('name'), description: field('description'), body: rest.join('---').trim() };
}

export const skills: Skill[] = readdirSync(dir, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => read(entry.name));

const names = skills.map((skill) => skill.name);

// What the model always sees: the tabs of the binder. A name and one sentence per skill,
// a few dozen tokens each, and not a line of the procedure itself.
export const catalog = `Procedures of the shop. When a request is covered by one of them, load it with activateSkill before you do anything else, and follow it:
${skills.map((skill) => `- ${skill.name}: ${skill.description}`).join('\n')}`;

// What the model gets when it asks: the page behind one tab. The procedure comes back like any
// other tool result, and the model reads it on its next turn.
export const activateSkill = tool({
  name: 'activateSkill',
  description: 'Loads one procedure of the shop, by its name.',
  parameters: z.object({ name: z.enum(names as [string, ...string[]]) }),
  execute: ({ name }) => skills.find((skill) => skill.name === name)?.body ?? '',
  // A name that is not in the binder never reaches `execute`. Say which names are.
  errorFunction: () => `There is no such procedure. Use one of: ${names.join(', ')}.`,
});
