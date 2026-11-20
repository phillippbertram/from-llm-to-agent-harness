// A few projects from phillipp.io/en#portfolio, shortened.
export const projects = [
  {
    id: 'jung-home',
    title: 'JUNG HOME: Smart home apps for iOS and Android',
    years: '2023 to 2025',
    role: 'Mobile App Developer',
    summary:
      'Native iOS and Android apps that control smart home devices over Bluetooth Mesh. Features, releases and refactoring.',
    technologies: ['Swift', 'Kotlin', 'Bluetooth Mesh', 'Firebase'],
  },
  {
    id: 'pricewerk',
    title: 'Pricewerk: Analysis tools and AI agents for traders',
    years: 'since 2026',
    role: 'Founder and Product Engineer',
    summary:
      'Indicators for TradingView and MetaTrader. AI agents help with research and summarise market news.',
    technologies: ['AI agents', 'TypeScript', 'Python', 'LLMs'],
  },
  {
    id: 'goose',
    title: 'Goose: AI-assisted co-pilot for aviation',
    years: '2021 to 2023',
    role: 'Co-Founder and CTO',
    summary:
      'A digital co-pilot meant to support pilot decisions and reduce cockpit workload. Built the team and led development.',
    technologies: ['AWS Lambda', 'Aurora PostgreSQL', 'iOS'],
  },
  {
    id: 'bilfinger',
    title: 'Bilfinger: Internal apps for production',
    years: '2025 to 2026',
    role: 'Mobile App Developer',
    summary:
      'Apps for time tracking, material management and production workflows, including an Android plugin for USB RFID readers.',
    technologies: ['Flutter', 'Dart', 'Android', 'RFID'],
  },
];

export type Project = (typeof projects)[number];

export const findProject = (id: string) => projects.find((project) => project.id === id);
