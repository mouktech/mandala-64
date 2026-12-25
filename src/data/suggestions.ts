interface SuggestionGroup {
  keywords: string[]
  habits: string[]
}

const GROUPS: SuggestionGroup[] = [
  {
    keywords: ['sleep', 'rest', 'bed', 'recover'],
    habits: ['Lights out 10:30pm', 'No caffeine after 2pm', 'Screens off 1h before', 'Wake same time daily', 'Morning sunlight 10m', 'Cool, dark bedroom', 'Magnesium at night'],
  },
  {
    keywords: ['move', 'movement', 'fitness', 'fit', 'exercise', 'workout', 'gym', 'strength', 'cardio', 'run', 'health', 'body', 'train', 'lift', 'mobility'],
    habits: ['10k steps daily', 'Strength train 3×/wk', 'Mobility 10 min', 'Walk after meals', 'Take the stairs', 'Zone 2 cardio 2×/wk', 'Stretch before bed'],
  },
  {
    keywords: ['nutrition', 'diet', 'food', 'eat', 'meal', 'cook', 'protein', 'water', 'hydrat'],
    habits: ['Protein every meal', '2L water daily', 'Veggies half plate', 'Cook 5 dinners/wk', 'No sugary drinks', 'Meal prep Sundays', 'Stop eating at 8pm'],
  },
  {
    keywords: ['focus', 'productiv', 'deep work', 'time', 'discipline', 'routine', 'organi'],
    habits: ['2h deep work block', 'Plan day night before', 'One top priority', 'Phone in other room', 'Pomodoro sprints', 'Inbox twice daily', 'Weekly review Friday'],
  },
  {
    keywords: ['mind', 'mindset', 'mental', 'journal', 'meditat', 'gratitude', 'spirit', 'calm', 'stress', 'peace'],
    habits: ['Journal 5 minutes', 'Meditate 10 min', '3 gratitudes daily', 'Read 20 pages', 'Breathwork 5 min', 'Reframe setbacks', 'Monthly reflection'],
  },
  {
    keywords: ['financ', 'money', 'wealth', 'budget', 'save', 'saving', 'invest', 'debt', 'income', 'spend'],
    habits: ['Save 20% income', 'Track every expense', 'Auto-invest monthly', 'No-spend weekends', 'Review subscriptions', 'Build 6-mo buffer', 'Monthly money date'],
  },
  {
    keywords: ['relationship', 'family', 'friend', 'social', 'love', 'partner', 'people', 'community', 'kids', 'connect'],
    habits: ['Weekly family call', 'Date night weekly', 'Text a friend daily', 'Host monthly dinner', 'Phone-free meals', 'Remember birthdays', 'Listen, don’t fix'],
  },
  {
    keywords: ['digital', 'screen', 'phone', 'social media', 'tech', 'online', 'internet', 'detox'],
    habits: ['Phone-free mornings', 'Social apps 30m/day', 'Notifications off', 'No phone in bed', 'Grayscale after 8pm', 'Digital sabbath Sun', 'Unfollow the noise'],
  },
  {
    keywords: ['career', 'work', 'job', 'promotion', 'promoted', 'leader', 'manager', 'impact', 'visibility', 'network'],
    habits: ['Weekly 1:1 prep', 'Brag doc weekly', 'Ask for feedback', 'Coffee chat weekly', 'Share work publicly', 'Mentor a junior', 'Own a key project'],
  },
  {
    keywords: ['code', 'coding', 'project', 'ship', 'build', 'launch', 'product', 'startup', 'app', 'side', 'customer', 'user'],
    habits: ['Code 1 hour daily', 'Ship weekly release', 'Talk to 5 users', 'Build in public', 'Scope an MVP', 'Daily commit streak', 'Track key metrics'],
  },
  {
    keywords: ['learn', 'study', 'read', 'skill', 'language', 'educat', 'course', 'grow'],
    habits: ['Read 20 pages', 'Course 2h weekly', 'Flashcards 15 min', 'Teach what I learn', 'One book per month', 'Practice daily', 'Weekly notes review'],
  },
  {
    keywords: ['creat', 'art', 'write', 'writing', 'music', 'design', 'content'],
    habits: ['Create 30 min daily', 'Publish weekly', 'Morning pages', 'Sketch every day', 'Study one master', 'Share drafts early', 'Finish, then polish'],
  },
]

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Returns up to `limit` one-tap habit suggestions for a pillar title, excluding habits already used. */
export function getSuggestions(context: string, used: string[] = [], limit = 5): string[] {
  const text = context.toLowerCase().trim()
  if (!text) return []
  const usedSet = new Set(used.map((u) => u.toLowerCase().trim()).filter(Boolean))
  const out: string[] = []
  for (const g of GROUPS) {
    const hit = g.keywords.some((k) => new RegExp(`\\b${escape(k)}`, 'i').test(text))
    if (!hit) continue
    for (const h of g.habits) {
      if (!usedSet.has(h.toLowerCase()) && !out.includes(h)) out.push(h)
    }
  }
  return out.slice(0, limit)
}
