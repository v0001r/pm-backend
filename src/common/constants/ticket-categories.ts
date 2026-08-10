export const TICKET_CATEGORY_DEFINITIONS = [
  {
    name: 'Change',
    description: 'Change requests and configuration updates',
    active: true,
  },
  {
    name: 'General Support',
    description: 'General questions and assistance',
    active: true,
  },
  {
    name: 'Technical Issue',
    description: 'Product faults and technical errors',
    active: true,
  },
] as const;

export const TICKET_CATEGORY_NAMES = TICKET_CATEGORY_DEFINITIONS.map((category) => category.name);
