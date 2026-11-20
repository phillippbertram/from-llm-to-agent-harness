import type { FunctionTool } from 'openai/resources/responses/responses';
import { findProject, projects } from '../shared/portfolio.ts';

const ids = projects.map((project) => project.id);

export const tools: FunctionTool[] = [
  {
    type: 'function',
    name: 'getProjectDetails',
    description: 'Returns years, role, summary and technologies of one project.',
    parameters: {
      type: 'object',
      properties: { id: { type: 'string', enum: ids } },
      required: ['id'],
      additionalProperties: false,
    },
    strict: true,
  },
  {
    type: 'function',
    name: 'showProjects',
    description: 'Shows project cards below the answer. Use it when the answer mentions projects.',
    parameters: {
      type: 'object',
      properties: { ids: { type: 'array', items: { type: 'string', enum: ids } } },
      required: ['ids'],
      additionalProperties: false,
    },
    strict: true,
  },
];

// The model only asks for a tool. Running it is up to our code.
export function runTool(name: string, args: { id?: string; ids?: string[] }) {
  if (name === 'getProjectDetails') {
    return findProject(args.id ?? '') ?? { error: `Unknown project: ${args.id}` };
  }
  if (name === 'showProjects') {
    for (const project of (args.ids ?? []).map(findProject)) {
      if (!project) continue;
      console.log(`\n┌ ${project.title}`);
      console.log(`│ ${project.years} · ${project.role}`);
      console.log(`└ ${project.technologies.join(', ')}`);
    }
    return { shown: args.ids };
  }
  return { error: `Unknown tool: ${name}` };
}
