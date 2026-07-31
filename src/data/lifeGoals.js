/**
 * Life goals - the long term achievement track.
 *
 * Every goal declares a `metric` that the {@link GoalSystem} evaluates against
 * the game state. Metric types:
 *   statistic       {key}                 -> state.statistics[key]
 *   career          {key}                 -> state.career[key]
 *   balance         -                     -> current account balance
 *   weeklyIncome    -                     -> projected weekly net wage
 *   skillLevelAny   {level}               -> highest skill level reached
 *   skillCount      {level}               -> number of skills at >= level
 *   friends         {stage}               -> NPCs at or above a relationship stage
 *   housingComfort  -                     -> comfort of the current home
 *   wellbeing       -                     -> min(health, fitness)
 *   qualifications  {tier}                -> number of degrees at >= tier (v0.2.0)
 */
export const LIFE_GOALS = Object.freeze([
  {
    id: 'goal_first_job',
    title: 'Erster Job',
    description: 'Finde deine erste Anstellung und unterschreibe einen Arbeitsvertrag.',
    icon: 'goals.job',
    category: 'Karriere',
    tier: 1,
    target: 1,
    metric: { type: 'statistic', key: 'jobsHeld' },
    reward: { mood: 8, message: 'Der Berufseinstieg ist geschafft.' },
  },
  {
    id: 'goal_own_place',
    title: 'Eigene vier Wände',
    description: 'Ziehe aus dem WG-Zimmer in deine erste eigene Wohnung.',
    icon: 'goals.home',
    category: 'Wohnen',
    tier: 1,
    target: 1,
    metric: { type: 'statistic', key: 'movesCompleted' },
    reward: { mood: 10, message: 'Endlich ein eigenes Bad.' },
  },
  {
    id: 'goal_savings_starter',
    title: 'Notgroschen',
    description: 'Lege 2.500 € auf die hohe Kante.',
    icon: 'goals.savings',
    category: 'Finanzen',
    tier: 1,
    target: 2500,
    metric: { type: 'balance' },
    reward: { mood: 6, message: 'Ein Puffer für schlechte Zeiten.' },
  },
  {
    id: 'goal_wealth',
    title: 'Vermögen aufbauen',
    description: 'Bringe dein Guthaben auf 10.000 €.',
    icon: 'goals.wealth',
    category: 'Finanzen',
    tier: 3,
    target: 10000,
    metric: { type: 'balance' },
    reward: { mood: 14, message: 'Finanziell wirklich abgesichert.' },
  },
  {
    id: 'goal_skill_master',
    title: 'Spezialist:in',
    description: 'Bringe eine beliebige Fähigkeit auf Level 5.',
    icon: 'goals.skill',
    category: 'Skills',
    tier: 2,
    target: 5,
    metric: { type: 'skillLevelAny' },
    reward: { mood: 10, message: 'Echte Expertise zahlt sich aus.' },
  },
  {
    id: 'goal_allrounder',
    title: 'Allrounder',
    description: 'Erreiche in drei verschiedenen Fähigkeiten mindestens Level 3.',
    icon: 'goals.allrounder',
    category: 'Skills',
    tier: 2,
    target: 3,
    metric: { type: 'skillCount', level: 3 },
    reward: { mood: 9, message: 'Vielseitigkeit öffnet Türen.' },
  },
  {
    id: 'goal_work_100',
    title: '100 Schichten',
    description: 'Absolviere 100 vollständige Arbeitsschichten.',
    icon: 'goals.work',
    category: 'Karriere',
    tier: 3,
    target: 100,
    metric: { type: 'career', key: 'shiftsTotal' },
    reward: { mood: 12, message: 'Berufserfahrung, die man sieht.' },
  },
  {
    id: 'goal_promotion',
    title: 'Aufstieg',
    description: 'Werde mindestens einmal befördert.',
    icon: 'goals.promotion',
    category: 'Karriere',
    tier: 2,
    target: 1,
    metric: { type: 'statistic', key: 'promotions' },
    reward: { mood: 11, message: 'Mehr Verantwortung, mehr Gehalt.' },
  },
  {
    id: 'goal_good_income',
    title: 'Gutverdiener:in',
    description: 'Erreiche ein wöchentliches Nettoeinkommen von 700 €.',
    icon: 'goals.income',
    category: 'Finanzen',
    tier: 3,
    target: 700,
    metric: { type: 'weeklyIncome' },
    reward: { mood: 10, message: 'Deine Arbeit wird gut bezahlt.' },
  },
  {
    id: 'goal_fitness_100',
    title: '100 Trainingseinheiten',
    description: 'Absolviere 100 Sport- oder Trainingseinheiten.',
    icon: 'goals.fitness',
    category: 'Gesundheit',
    tier: 3,
    target: 100,
    metric: { type: 'statistic', key: 'workoutsCompleted' },
    reward: { mood: 12, message: 'Sport ist Teil deines Lebens geworden.' },
  },
  {
    id: 'goal_friends',
    title: 'Fester Freundeskreis',
    description: 'Baue zu drei Personen eine echte Freundschaft auf.',
    icon: 'goals.friends',
    category: 'Soziales',
    tier: 2,
    target: 3,
    metric: { type: 'friends', stage: 'friend' },
    reward: { mood: 13, message: 'Menschen, auf die du zählen kannst.' },
  },
  {
    id: 'goal_wellbeing',
    title: 'Rundum gesund',
    description: 'Halte Gesundheit und Fitness gleichzeitig auf mindestens 80.',
    icon: 'goals.health',
    category: 'Gesundheit',
    tier: 2,
    target: 80,
    metric: { type: 'wellbeing' },
    reward: { mood: 10, message: 'Körper und Kopf im Gleichgewicht.' },
  },
  {
    id: 'goal_luxury_home',
    title: 'Angekommen',
    description: 'Beziehe eine Wohnung mit einem Komfortwert von mindestens 90.',
    icon: 'goals.luxury',
    category: 'Wohnen',
    tier: 4,
    target: 90,
    metric: { type: 'housingComfort' },
    reward: { mood: 16, message: 'Ein Zuhause, in dem du wirklich ankommst.' },
  },
  {
    id: 'goal_first_degree',
    title: 'Erster Abschluss',
    description: 'Schließe ein Bildungsangebot mit einer bestandenen Prüfung ab.',
    icon: 'goals.degree',
    category: 'Bildung',
    tier: 1,
    target: 1,
    metric: { type: 'statistic', key: 'degreesEarned' },
    reward: { mood: 10, message: 'Schwarz auf weiß: du kannst etwas.' },
  },
  {
    id: 'goal_qualified_job',
    title: 'Qualifizierter Beruf',
    description: 'Bestehe die Probezeit in einem Beruf, der einen Abschluss voraussetzt.',
    icon: 'goals.qualified',
    category: 'Karriere',
    tier: 3,
    target: 1,
    metric: { type: 'statistic', key: 'probationsPassed' },
    reward: { mood: 14, message: 'Der Vertrag ist unbefristet - du bist angekommen.' },
  },
  {
    id: 'goal_academic',
    title: 'Akademischer Grad',
    description: 'Erwirb eine Qualifikation der Stufe 4 oder höher (Bachelor oder Master).',
    icon: 'goals.academic',
    category: 'Bildung',
    tier: 4,
    target: 1,
    metric: { type: 'qualifications', tier: 4 },
    reward: { mood: 18, message: 'Jahre der Arbeit - und jetzt ein akademischer Titel.' },
  },
  {
    id: 'goal_lifelong_learner',
    title: 'Lebenslanges Lernen',
    description: 'Absolviere 50 Lerneinheiten in Kursen, Weiterbildungen oder im Studium.',
    icon: 'goals.learning',
    category: 'Bildung',
    tier: 2,
    target: 50,
    metric: { type: 'statistic', key: 'learningUnitsCompleted' },
    reward: { mood: 9, message: 'Lernen ist für dich zur Gewohnheit geworden.' },
  },
  {
    id: 'goal_social_butterfly',
    title: 'Gut vernetzt',
    description: 'Lerne sechs verschiedene Personen kennen.',
    icon: 'goals.network',
    category: 'Soziales',
    tier: 2,
    target: 6,
    metric: { type: 'statistic', key: 'npcsMet' },
    reward: { mood: 8, message: 'Dein Adressbuch füllt sich.' },
  },
]);

/** @type {Record<string, typeof LIFE_GOALS[number]>} */
export const GOAL_BY_ID = Object.freeze(
  Object.fromEntries(LIFE_GOALS.map((goal) => [goal.id, goal])),
);

/** @param {string} id */
export function getLifeGoal(id) {
  return GOAL_BY_ID[id];
}
