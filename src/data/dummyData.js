// Categories for the campus resource exchange platform
export const CATEGORIES = [
  { id: 'books', name: 'Books & Notes', color: 'indigo', icon: 'BookOpen', description: 'Textbooks, problem sets, exam guides, binders' },
  { id: 'electronics', name: 'Electronics', color: 'cyan', icon: 'Laptop', description: 'Calculators, dev boards, cables, monitors, gadgets' },
  { id: 'skills', name: 'Skills & Services', color: 'emerald', icon: 'GraduationCap', description: 'Peer tutoring, code reviews, design critiques, test prep' },
  { id: 'opportunities', name: 'Opportunities', color: 'amber', icon: 'Sparkles', description: 'Hackathon teammates, lab spots, workshop passes' },
  { id: 'giveaways', name: 'Giveaways', color: 'rose', icon: 'Gift', description: 'Free lab coats, safety goggles, stationary, dorm supplies' }
];

// Production defaults: empty arrays so real deployments never display fabricated users or listings
export const INITIAL_LISTINGS = [];
export const INITIAL_REQUESTS = [];
