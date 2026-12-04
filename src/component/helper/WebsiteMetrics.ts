import { BiCube, BiGroup, BiStar } from 'react-icons/bi';

export const websiteMetrics = [
  { id: 'students', value: '23,000', suffix: '+', label: 'Active Students', sub: 'learning with our platform', icon: BiGroup, accent: 'from-primary to-primary-light' },
  { id: 'institutions', value: '132', suffix: '+', label: 'Institutions Served', sub: 'across industries worldwide', icon: BiGroup, accent: 'from-primary to-primary-light' },
  { id: 'years', value: '6', suffix: '+', label: 'Years of Excellence', sub: 'delivering premium results', icon: BiCube, accent: 'from-primary to-primary-light' },
  { id: 'commitment', value: '100', suffix: '+', label: 'Design', sub: 'to structure and performance', icon: BiStar, accent: 'from-primary to-primary-light' },
] as const;
