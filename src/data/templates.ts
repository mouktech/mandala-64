import type { Template } from '../types/grid'

export const LIFE_OS: Template = {
  id: 'life-os-2027',
  name: '2027 Life OS',
  tagline: 'A balanced operating system for your best year: body, mind, money and people.',
  gridTitle: 'My Best Year Yet — 2027',
  centerGoal: 'My Best Year Yet — 2027',
  mini: [
    'Sleep by 10:30pm',
    'Move 30 min daily',
    'Eat whole foods',
    '2h deep focus',
    'Journal each morning',
    'Save 20% income',
    'Weekly family call',
    'Phone-free evenings',
  ],
  pillars: [
    {
      title: 'Sleep',
      habits: ['Lights out 10:30pm', 'No caffeine after 2pm', 'Wake at 6:30am', 'Screens off at 9:30', 'Cool, dark bedroom', 'Morning sunlight 10m', 'Same time on weekends', 'Wind-down reading'],
    },
    {
      title: 'Movement',
      habits: ['10k steps daily', 'Strength train 3×/wk', 'Mobility 10 min', 'Zone 2 cardio 2×/wk', 'Take the stairs', 'Walk after meals', 'Weekend long hike', 'Stand every hour'],
    },
    {
      title: 'Nutrition',
      habits: ['Protein every meal', '2L water daily', 'Veggies half plate', 'Cook 5 dinners/wk', 'No sugary drinks', 'Stop eating at 8pm', 'Meal prep Sundays', 'Fruit, not snacks'],
    },
    {
      title: 'Focus',
      habits: ['2h deep work block', 'Plan day night before', 'One top priority', 'Inbox twice daily', 'Phone in other room', 'Pomodoro sprints', 'Weekly review Friday', 'Single-task always'],
    },
    {
      title: 'Mindset',
      habits: ['Journal 5 minutes', 'Meditate 10 min', '3 gratitudes daily', 'Read 20 pages', 'Reframe setbacks', 'Monthly reflection', 'Learn one new skill', 'Say no more often'],
    },
    {
      title: 'Finances',
      habits: ['Save 20% income', 'Track every expense', 'Auto-invest monthly', 'No-spend weekends', 'Build 6-mo buffer', 'Review subscriptions', 'Pay off debt first', 'Monthly money date'],
    },
    {
      title: 'Relationships',
      habits: ['Weekly family call', 'Date night weekly', 'Text a friend daily', 'Host monthly dinner', 'Listen, don’t fix', 'Remember birthdays', 'Phone-free meals', 'Say thank you often'],
    },
    {
      title: 'Digital Habits',
      habits: ['Phone-free mornings', 'Social apps 30m/day', 'Grayscale after 8pm', 'Notifications off', 'Inbox zero Fridays', 'No phone in bed', 'Digital sabbath Sun', 'Unfollow the noise'],
    },
  ],
}

/** Indices [pillar, habit] pre-highlighted in the first-load example grid. */
export const SEED_FOCUS: [number, number][] = [
  [0, 0], // Lights out 10:30pm
  [1, 1], // Strength train 3×/wk
  [3, 0], // 2h deep work block
  [5, 0], // Save 20% income
]

export const TEMPLATES: Template[] = [
  LIFE_OS,
  {
    id: 'fitness-90',
    name: '90-Day Fitness Sprint',
    tagline: 'Twelve weeks to a stronger, leaner, more energetic you.',
    gridTitle: '90-Day Fitness Sprint',
    centerGoal: 'Strongest Shape in 90 Days',
    mini: [
      'Lift 4× per week',
      'Run 3× per week',
      'Hit protein target',
      'Sleep 8 hours',
      'Stretch 15 min daily',
      'Track every workout',
      'No alcohol weekdays',
      'Train with a buddy',
    ],
    pillars: [
      { title: 'Strength', habits: ['Lift 4× per week', 'Progressive overload', 'Log every set', 'Master the squat', 'Deadlift form check', 'Pull-ups daily', 'Core finisher 5m', 'Deload every 4 wks'] },
      { title: 'Cardio', habits: ['Run 3× per week', 'One interval session', 'Zone 2 for 40 min', '10k steps minimum', 'Bike to errands', 'Jump rope 5 min', 'Sunday long run', 'Track resting HR'] },
      { title: 'Nutrition', habits: ['Hit protein target', 'Weigh food 2 wks', 'Prep lunches Sunday', '3L water daily', 'Greens with dinner', 'No late snacking', 'Creatine daily', 'One treat per week'] },
      { title: 'Recovery', habits: ['Sleep 8 hours', 'Foam roll nightly', 'Sauna or hot bath', 'Rest day guilt-free', 'Magnesium at night', 'Deep breathing 5m', 'Massage monthly', 'Listen to soreness'] },
      { title: 'Mobility', habits: ['Stretch 15 min daily', 'Hip openers AM', 'Yoga on Sundays', 'Dead hang 1 min', 'Ankle mobility', 'Thoracic rotations', 'Deep squat hold', 'Desk posture resets'] },
      { title: 'Tracking', habits: ['Track every workout', 'Weekly weigh-in', 'Progress photos', 'Measure waist monthly', 'Rate energy daily', 'Log sleep score', 'Review week Sunday', 'Celebrate PRs'] },
      { title: 'Mindset', habits: ['Visualize the finish', 'Never miss twice', 'Gym bag ready', 'Workout = meeting', 'Read fitness books', 'Positive self-talk', 'Focus on process', 'Small wins journal'] },
      { title: 'Environment', habits: ['Train with a buddy', 'No junk at home', 'Shoes by the door', 'Workout playlist', 'Join a run club', 'Home pull-up bar', 'No alcohol weekdays', 'Gym on commute'] },
    ],
  },
  {
    id: 'career',
    name: 'Career & Promotion',
    tagline: 'Earn the next title with visible impact, skills and allies.',
    gridTitle: 'Career & Promotion',
    centerGoal: 'Promoted to Senior by Q4',
    mini: [
      'Ship one big win',
      'Learn a key skill',
      'Weekly 1:1 prep',
      'Mentor a junior',
      'Share work publicly',
      'Grow my network',
      'Document impact',
      'Protect deep work',
    ],
    pillars: [
      { title: 'Impact', habits: ['Own a key project', 'Ship one big win', 'Quantify results', 'Fix a team pain', 'Lead an incident', 'Propose a roadmap', 'Raise the bar', 'Finish what I start'] },
      { title: 'Skills', habits: ['Learn a key skill', 'Course 2h weekly', 'Read 1 book/month', 'Practice writing', 'System design study', 'Public speaking reps', 'Pair with experts', 'Teach to learn'] },
      { title: 'Visibility', habits: ['Share work publicly', 'Demo at all-hands', 'Weekly update email', 'Write internal docs', 'Present at meetups', 'Post on LinkedIn', 'Speak up in meetings', 'Celebrate the team'] },
      { title: 'Manager', habits: ['Weekly 1:1 prep', 'Ask for feedback', 'Align on goals', 'Clarify promo bar', 'Bring solutions', 'Monthly career chat', 'Make boss win', 'Track agreements'] },
      { title: 'Leadership', habits: ['Mentor a junior', 'Run a reading group', 'Unblock others', 'Give kind feedback', 'Delegate tasks', 'Facilitate retros', 'Model calm', 'Own mistakes fast'] },
      { title: 'Network', habits: ['Grow my network', 'Coffee chat weekly', 'Thank collaborators', 'Meet skip-level', 'Help cross-team', 'Attend 1 event/mo', 'Find a sponsor', 'Keep in touch'] },
      { title: 'Evidence', habits: ['Document impact', 'Brag doc weekly', 'Save kudos', 'Collect metrics', 'Write case studies', 'Peer review asks', 'Self-review draft', 'Update résumé'] },
      { title: 'Energy', habits: ['Protect deep work', 'No meetings AM', 'Lunch away desk', 'Hard stop at 6pm', 'Take real PTO', 'Walk between calls', 'Batch Slack time', 'Sleep 7.5 hours'] },
    ],
  },
  {
    id: 'side-project',
    name: 'Ship a Side Project',
    tagline: 'From idea to paying users — build, launch and grow in public.',
    gridTitle: 'Ship a Side Project',
    centerGoal: 'Launch & Reach 100 Users',
    mini: [
      'Code 1 hour daily',
      'Talk to 5 users',
      'Ship weekly release',
      'Build in public',
      'Simple landing page',
      'Collect feedback',
      'Track key metrics',
      'Protect build time',
    ],
    pillars: [
      { title: 'Build', habits: ['Code 1 hour daily', 'Scope an MVP', 'Ship weekly release', 'Write tests first', 'Kill feature creep', 'Daily commit streak', 'Fix bugs Fridays', 'Refactor monthly'] },
      { title: 'Customers', habits: ['Talk to 5 users', 'Define the persona', 'Join their forums', 'Record interviews', 'Map pain points', 'Validate pricing', 'Onboard by hand', 'Ask for referrals'] },
      { title: 'Launch', habits: ['Simple landing page', 'Waitlist form', 'Product Hunt prep', 'Launch on HN', 'Demo video 60s', 'Press kit ready', 'Beta invite batch', 'Launch checklist'] },
      { title: 'Marketing', habits: ['Build in public', 'Tweet progress daily', 'Write 1 blog/week', 'SEO keyword list', 'Newsletter monthly', 'Reddit value posts', 'Partner shout-outs', 'Track signups'] },
      { title: 'Design', habits: ['Sketch before code', 'Pick a type scale', 'Design system kit', 'Mobile first', 'Empty states', 'Fast load < 2s', 'Accessible colors', 'Delightful details'] },
      { title: 'Feedback', habits: ['Collect feedback', 'In-app widget', 'Weekly user call', 'Public roadmap', 'Reply within 24h', 'Tag requests', 'Close the loop', 'NPS every month'] },
      { title: 'Metrics', habits: ['Track key metrics', 'Set North Star', 'Weekly dashboard', 'Activation rate', 'Churn interviews', 'Revenue log', 'Funnel analysis', 'Monthly retro'] },
      { title: 'Focus', habits: ['Protect build time', 'Weekend sprints', 'One goal per week', 'No new ideas list', 'Timebox research', 'Phone off coding', 'Kanban board', 'Ship over perfect'] },
    ],
  },
  {
    id: 'blank',
    name: 'Start Blank',
    tagline: 'An empty canvas. Use habit chips or Fill with AI anytime.',
    gridTitle: 'Untitled Mandala',
    centerGoal: '',
    mini: ['', '', '', '', '', '', '', ''],
    pillars: Array.from({ length: 8 }, () => ({ title: '', habits: ['', '', '', '', '', '', '', ''] })),
  },
]
