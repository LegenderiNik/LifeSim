/**
 * Random life event catalogue.
 *
 * The {@link EventSystem} rolls once per in-game day. Candidate events are
 * filtered by `conditions`, then picked by `weight`.
 *
 * Effect payloads are interpreted by {@link EffectApplier} and support:
 *   needs {}            delta on needs
 *   money               positive = income, negative = expense
 *   nutrition, fitness  long term body values
 *   skillXp {}          XP per skill id
 *   items {add, remove} inventory changes
 *   rentMultiplier      multiplies the current rent
 *   relationship        {target: 'random'|'best'|'worst', delta}
 *   meetRandomNpc       introduces an unknown NPC
 *   performance         career performance delta
 *   reliability         career reliability delta
 *   interviewScore      points added to a running job interview (v0.2.0)
 *
 * A choice may declare weighted `outcomes` instead of flat `effects` when the
 * result should not be certain.
 *
 * `manual: true` removes an event from the random roll. Such events are fired
 * by a system via `EventSystem.trigger(id, { context })` and may contain
 * `{placeholder}` markers that are filled from that context.
 */
export const LIFE_EVENTS = Object.freeze([
  {
    id: 'event_rent_increase',
    title: 'Mieterhöhung',
    icon: 'events.rent',
    category: 'housing',
    severity: 'warning',
    body: 'Deine Vermietung kündigt eine Mieterhöhung an. Der neue Mietvertrag liegt zur Unterschrift bereit.',
    weight: 8,
    cooldownDays: 90,
    conditions: { hasHousing: true, minDaysPlayed: 25 },
    choices: [
      {
        id: 'accept',
        label: 'Erhöhung akzeptieren',
        description: 'Die Miete steigt um 6 %.',
        effects: { rentMultiplier: 1.06, needs: { stress: 4 } },
        resultMessage: 'Du unterschreibst. Deine Miete steigt um 6 %.',
      },
      {
        id: 'negotiate',
        label: 'Verhandeln',
        description: 'Mit Sozialkompetenz lässt sich vielleicht etwas machen.',
        outcomes: [
          {
            weight: 'skill:social',
            effects: { needs: { stress: -2, mood: 4 }, skillXp: { social: 25 } },
            resultMessage: 'Du bleibst freundlich, aber bestimmt - die Erhöhung wird zurückgenommen.',
          },
          {
            weight: 'inverse:social',
            effects: { rentMultiplier: 1.06, needs: { stress: 7, mood: -3 } },
            resultMessage: 'Das Gespräch läuft ins Leere. Die Miete steigt trotzdem um 6 %.',
          },
        ],
      },
    ],
  },
  {
    id: 'event_bonus',
    title: 'Bonuszahlung',
    icon: 'events.bonus',
    category: 'career',
    severity: 'positive',
    body: 'Dein Arbeitgeber schüttet eine Sonderzahlung für gute Leistungen aus.',
    weight: 7,
    cooldownDays: 45,
    conditions: { hasJob: true, minPerformance: 65, minDaysPlayed: 14 },
    autoEffects: { money: 'weekWage:0.5', needs: { mood: 10, stress: -5 } },
    resultMessage: 'Der Bonus ist bereits auf deinem Konto.',
  },
  {
    id: 'event_illness',
    title: 'Du wirst krank',
    icon: 'events.illness',
    category: 'health',
    severity: 'danger',
    body: 'Halskratzen, Kopfschmerzen, schwere Glieder. Das wird eine ordentliche Erkältung.',
    weight: 9,
    cooldownDays: 21,
    conditions: { maxHealth: 78 },
    choices: [
      {
        id: 'rest',
        label: 'Auskurieren',
        description: 'Einen Tag im Bett bleiben. Kostet Zeit, schützt aber die Gesundheit.',
        effects: {
          needs: { health: 4, energy: -10, mood: -5, stress: -6 },
          advanceHours: 10,
          reliability: -4,
        },
        resultMessage: 'Du bleibst zu Hause und kurierst dich aus.',
      },
      {
        id: 'push',
        label: 'Durchhalten',
        description: 'Weitermachen wie geplant - auf Kosten der Gesundheit.',
        effects: { needs: { health: -11, energy: -12, stress: 9, mood: -6 } },
        resultMessage: 'Du machst weiter. Dein Körper wird sich das merken.',
      },
      {
        id: 'medicine',
        label: 'Medikamente nehmen',
        description: 'Erste-Hilfe-Set verwenden.',
        requirements: { items: ['item_first_aid'] },
        effects: {
          items: { remove: [{ id: 'item_first_aid', quantity: 1 }] },
          needs: { health: 9, stress: -4, energy: -3 },
        },
        resultMessage: 'Die Medikamente helfen schnell. In zwei Tagen bist du wieder fit.',
      },
    ],
  },
  {
    id: 'event_unexpected_bill',
    title: 'Nachzahlung',
    icon: 'events.bill',
    category: 'finance',
    severity: 'warning',
    body: 'Die Jahresabrechnung deiner Nebenkosten fällt höher aus als gedacht.',
    weight: 8,
    cooldownDays: 60,
    conditions: { hasHousing: true, minDaysPlayed: 20 },
    autoEffects: { money: 'range:-260:-110', needs: { stress: 6, mood: -4 } },
    resultMessage: 'Die Nachzahlung wurde abgebucht.',
  },
  {
    id: 'event_job_offer',
    title: 'Unerwartetes Jobangebot',
    icon: 'events.offer',
    category: 'career',
    severity: 'positive',
    body: 'Ein Bekannter erzählt dir von einer offenen Stelle - du könntest dich ohne Bewerbungsverfahren vorstellen.',
    weight: 6,
    cooldownDays: 40,
    conditions: { minFriends: 1 },
    choices: [
      {
        id: 'look',
        label: 'Stellenmarkt ansehen',
        description: 'Wechselt zur Karriereübersicht. Deine nächste Bewerbung hat bessere Chancen.',
        effects: { flags: { referralBonus: true }, needs: { mood: 4 } },
        navigateTo: 'career',
        resultMessage: 'Du notierst dir den Kontakt. Deine nächste Bewerbung wird leichter.',
      },
      {
        id: 'ignore',
        label: 'Kein Interesse',
        description: 'Du bist mit deiner Situation zufrieden.',
        effects: { needs: { stress: -2 } },
        resultMessage: 'Du bedankst dich und bleibst, wo du bist.',
      },
    ],
  },
  {
    id: 'event_friend_argument',
    title: 'Streit mit Freund:in',
    icon: 'events.argument',
    category: 'social',
    severity: 'warning',
    body: 'Ein Missverständnis eskaliert. Die Stimmung zwischen euch ist merklich abgekühlt.',
    weight: 7,
    cooldownDays: 30,
    conditions: { minFriends: 1 },
    choices: [
      {
        id: 'apologize',
        label: 'Klärendes Gespräch suchen',
        description: 'Kostet Überwindung, rettet aber die Freundschaft.',
        effects: {
          relationship: { target: 'best', delta: 4 },
          needs: { mood: 3, stress: -3, social: 6 },
          skillXp: { social: 20 },
        },
        resultMessage: 'Ihr redet euch aus. Danach ist es sogar besser als vorher.',
      },
      {
        id: 'ignore',
        label: 'Erst mal Abstand',
        description: 'Vielleicht klärt sich das von selbst.',
        effects: { relationship: { target: 'best', delta: -12 }, needs: { mood: -5, social: -6 } },
        resultMessage: 'Ihr geht euch eine Weile aus dem Weg.',
      },
    ],
  },
  {
    id: 'event_free_gym_day',
    title: 'Schnuppertag im Studio',
    icon: 'events.gym',
    category: 'leisure',
    severity: 'positive',
    body: 'Pulsraum Fitness lädt zum kostenlosen Trainingstag ein - inklusive Einführung.',
    weight: 6,
    cooldownDays: 30,
    conditions: {},
    choices: [
      {
        id: 'join',
        label: 'Hingehen',
        description: '90 Minuten Training, kostenlos.',
        effects: {
          needs: { energy: -18, hunger: -10, hygiene: -14, mood: 9, stress: -7 },
          fitness: 3.2,
          skillXp: { fitness: 45 },
          advanceHours: 2,
        },
        resultMessage: 'Ein richtig gutes Training - und es hat nichts gekostet.',
      },
      {
        id: 'skip',
        label: 'Keine Zeit',
        description: 'Du hast anderes vor.',
        effects: {},
        resultMessage: 'Vielleicht beim nächsten Mal.',
      },
    ],
  },
  {
    id: 'event_found_money',
    title: 'Fund auf dem Gehweg',
    icon: 'events.money',
    category: 'finance',
    severity: 'positive',
    body: 'Zwischen zwei parkenden Autos liegt ein zusammengefalteter Geldschein. Niemand weit und breit.',
    weight: 5,
    cooldownDays: 35,
    conditions: {},
    autoEffects: { money: 'range:20:65', needs: { mood: 6 } },
    resultMessage: 'Ein kleiner unerwarteter Geldsegen.',
  },
  {
    id: 'event_promotion_talk',
    title: 'Jahresgespräch',
    icon: 'events.promotion',
    category: 'career',
    severity: 'info',
    body: 'Deine Führungskraft bittet zum Gespräch über deine Entwicklung im Unternehmen.',
    weight: 7,
    cooldownDays: 40,
    conditions: { hasJob: true, minShiftsAtLevel: 10 },
    choices: [
      {
        id: 'ask',
        label: 'Nach Beförderung fragen',
        description: 'Selbstbewusst auftreten. Bei guter Leistung zahlt sich das aus.',
        outcomes: [
          {
            weight: 'performance',
            effects: { performance: 6, promotionProgress: 8, needs: { mood: 8, stress: 3 } },
            resultMessage: 'Man notiert dich für die nächste Beförderungsrunde.',
          },
          {
            weight: 'inversePerformance',
            effects: { needs: { mood: -6, stress: 8 }, performance: -2 },
            resultMessage: 'Man vertröstet dich. Erst müssen die Zahlen stimmen.',
          },
        ],
      },
      {
        id: 'modest',
        label: 'Zurückhaltend bleiben',
        description: 'Kein Risiko, kein Konflikt.',
        effects: { needs: { stress: -3 }, reliability: 2 },
        resultMessage: 'Ein ruhiges, freundliches Gespräch ohne große Folgen.',
      },
    ],
  },
  {
    id: 'event_neighbour_noise',
    title: 'Lärm in der Nachbarschaft',
    icon: 'events.noise',
    category: 'housing',
    severity: 'warning',
    body: 'Seit Tagen dröhnt Musik durch die Wand. An Schlaf ist kaum zu denken.',
    weight: 7,
    cooldownDays: 25,
    conditions: { housingIds: ['shared_room', 'micro_flat', 'studio'] },
    choices: [
      {
        id: 'talk',
        label: 'Das Gespräch suchen',
        description: 'Freundlich ansprechen. Braucht etwas Fingerspitzengefühl.',
        outcomes: [
          {
            weight: 'skill:social',
            effects: { needs: { stress: -5, mood: 4 }, skillXp: { social: 18 } },
            resultMessage: 'Es klappt. Ab jetzt ist ab 22 Uhr Ruhe.',
          },
          {
            weight: 'inverse:social',
            effects: { needs: { stress: 9, mood: -5, energy: -8 } },
            resultMessage: 'Das Gespräch endet im Streit. Der Lärm bleibt.',
          },
        ],
      },
      {
        id: 'endure',
        label: 'Aushalten',
        description: 'Kopfhörer auf und durch.',
        effects: { needs: { stress: 6, energy: -9, mood: -3 } },
        resultMessage: 'Du schläfst schlecht, aber es geht vorbei.',
      },
    ],
  },
  {
    id: 'event_flu_wave',
    title: 'Grippewelle',
    icon: 'events.flu',
    category: 'health',
    severity: 'warning',
    body: 'In der Stadt geht eine Grippewelle um. Die Apotheken werben für Vorsorge.',
    weight: 6,
    cooldownDays: 60,
    conditions: { months: [10, 11, 0, 1] },
    choices: [
      {
        id: 'prepare',
        label: 'Vorsorgen (28 €)',
        description: 'Vitamine und Medikamente auf Vorrat.',
        requirements: { money: 28 },
        effects: { money: -28, needs: { health: 6, stress: -2 } },
        resultMessage: 'Gut vorbereitet - die Welle geht an dir vorbei.',
      },
      {
        id: 'ignore',
        label: 'Wird schon gutgehen',
        description: 'Sparen und hoffen.',
        outcomes: [
          {
            weight: 55,
            effects: { needs: { health: -1 } },
            resultMessage: 'Du hast Glück und bleibst gesund.',
          },
          {
            weight: 45,
            effects: { needs: { health: -13, energy: -14, mood: -6 } },
            resultMessage: 'Es erwischt dich. Eine Woche fühlst du dich schlapp.',
          },
        ],
      },
    ],
  },
  {
    id: 'event_old_friend',
    title: 'Alte Bekanntschaft',
    icon: 'events.friend',
    category: 'social',
    severity: 'positive',
    body: 'Jemand aus deinem Umfeld stellt dir eine neue Person vor - ihr versteht euch auf Anhieb.',
    weight: 7,
    cooldownDays: 20,
    conditions: {},
    autoEffects: { meetRandomNpc: true, needs: { social: 12, mood: 5 } },
    resultMessage: 'Ein neuer Kontakt in deinem Adressbuch.',
  },
  {
    id: 'event_tax_refund',
    title: 'Steuererstattung',
    icon: 'events.refund',
    category: 'finance',
    severity: 'positive',
    body: 'Das Finanzamt meldet sich - ausnahmsweise mit guten Nachrichten.',
    weight: 5,
    cooldownDays: 120,
    conditions: { hasJob: true, minDaysPlayed: 55 },
    autoEffects: { money: 'range:180:430', needs: { mood: 9, stress: -5 } },
    resultMessage: 'Die Erstattung ist eingegangen.',
  },
  {
    id: 'event_broken_device',
    title: 'Gerät defekt',
    icon: 'events.repair',
    category: 'household',
    severity: 'warning',
    body: 'Eines deiner Elektrogeräte gibt den Geist auf. Reparatur oder Ersatz?',
    weight: 6,
    cooldownDays: 45,
    conditions: { ownsCategory: 'electronics' },
    choices: [
      {
        id: 'repair',
        label: 'Reparieren lassen (95 €)',
        description: 'Kostet Geld, du behältst das Gerät.',
        requirements: { money: 95 },
        effects: { money: -95, needs: { stress: 3 } },
        resultMessage: 'Repariert. Läuft wieder wie vorher.',
      },
      {
        id: 'discard',
        label: 'Ausrangieren',
        description: 'Du verlierst ein Elektrogerät aus deinem Besitz.',
        effects: { items: { removeRandomOfCategory: 'electronics' }, needs: { mood: -8, stress: 4 } },
        resultMessage: 'Du entsorgst das Gerät. Ärgerlich.',
      },
    ],
  },
  {
    id: 'event_burnout_warning',
    title: 'Warnsignal',
    icon: 'events.burnout',
    category: 'health',
    severity: 'danger',
    body: 'Schlafstörungen, Gereiztheit, ständige Anspannung. Dein Körper sendet klare Signale.',
    weight: 10,
    cooldownDays: 20,
    conditions: { minStress: 76 },
    choices: [
      {
        id: 'rest_day',
        label: 'Einen Tag komplett freinehmen',
        description: 'Kostet Arbeitszeit und Zuverlässigkeit - aber es hilft wirklich.',
        effects: {
          needs: { stress: -26, mood: 10, energy: 12 },
          reliability: -6,
          advanceHours: 8,
        },
        resultMessage: 'Ein ganzer Tag ohne Verpflichtungen. Du merkst sofort den Unterschied.',
      },
      {
        id: 'push_on',
        label: 'Weitermachen',
        description: 'Keine Zeit für Pausen.',
        effects: { needs: { stress: 5, health: -7, mood: -5 } },
        resultMessage: 'Du machst weiter - der Druck bleibt.',
      },
    ],
  },
  {
    id: 'event_charity',
    title: 'Spendenaufruf',
    icon: 'events.charity',
    category: 'social',
    severity: 'info',
    body: 'Ein Nachbarschaftsprojekt sammelt für einen neuen Gemeinschaftsgarten.',
    weight: 5,
    cooldownDays: 40,
    conditions: { minMoney: 120 },
    choices: [
      {
        id: 'donate',
        label: '40 € spenden',
        description: 'Gutes tun hebt die Stimmung nachhaltig.',
        requirements: { money: 40 },
        effects: { money: -40, needs: { mood: 12, social: 8, stress: -4 }, skillXp: { social: 15 } },
        resultMessage: 'Man bedankt sich herzlich bei dir.',
      },
      {
        id: 'decline',
        label: 'Diesmal nicht',
        description: 'Du behältst dein Geld.',
        effects: {},
        resultMessage: 'Du gehst weiter.',
      },
    ],
  },
  {
    id: 'event_supermarket_deal',
    title: 'Rabattaktion im NordMarkt',
    icon: 'events.deal',
    category: 'finance',
    severity: 'positive',
    body: 'Der NordMarkt räumt sein Lager - frische Ware zum halben Preis, solange der Vorrat reicht.',
    weight: 6,
    cooldownDays: 25,
    conditions: {},
    choices: [
      {
        id: 'buy',
        label: 'Zugreifen (12 €)',
        description: 'Ein voller Einkauf für wenig Geld.',
        requirements: { money: 12 },
        effects: {
          money: -12,
          items: {
            add: [
              { id: 'food_veggie_box', quantity: 1 },
              { id: 'food_chicken_rice', quantity: 1 },
              { id: 'food_apple', quantity: 4 },
            ],
          },
          needs: { mood: 5 },
          advanceHours: 1,
        },
        resultMessage: 'Deine Vorratskammer ist wieder voll.',
      },
      {
        id: 'skip',
        label: 'Nicht nötig',
        description: 'Du hast genug zu Hause.',
        effects: {},
        resultMessage: 'Du lässt die Aktion sausen.',
      },
    ],
  },

  // ------------------------------------------------------------- interviews
  // Manual events: they never roll randomly. The CareerSystem triggers them in
  // order when an application for a qualified job is answered, and fills the
  // {employer} / {jobTitle} placeholders from the application context.
  // `interviewScore` is applied by the EffectApplier and shifts the final
  // hiring decision - see docs/DATA_MODEL.md.
  {
    id: 'event_interview_intro',
    title: 'Bewerbungsgespräch bei {employer}',
    icon: 'events.interview',
    category: 'career',
    severity: 'info',
    manual: true,
    weight: 0,
    cooldownDays: 0,
    conditions: {},
    body:
      'Zwei Personen sitzen dir gegenüber. „Erzählen Sie uns doch: Warum bewerben Sie sich als {jobTitle} bei uns?"',
    choices: [
      {
        id: 'qualification',
        label: 'Auf die Qualifikation verweisen',
        description: 'Sachlich über Abschluss und Ausbildung sprechen. Solide und sicher.',
        effects: { interviewScore: 8, needs: { stress: 2 } },
        resultMessage: 'Du führst deinen Abschluss ruhig und präzise aus. Man nickt anerkennend.',
      },
      {
        id: 'motivation',
        label: 'Von deiner Motivation erzählen',
        description: 'Persönlich werden. Wirkt stark - wenn du Menschen lesen kannst.',
        outcomes: [
          {
            weight: 'skill:social',
            effects: { interviewScore: 14, needs: { mood: 4 } },
            resultMessage: 'Du erzählst frei und überzeugend. Die Stimmung im Raum kippt zu deinen Gunsten.',
          },
          {
            weight: 'inverse:social',
            effects: { interviewScore: -4, needs: { stress: 5 } },
            resultMessage: 'Du verhaspelst dich. Die Antwort bleibt blass.',
          },
        ],
      },
      {
        id: 'honest',
        label: 'Ehrlich sagen, dass du Geld brauchst',
        description: 'Ungewöhnlich offen. Manche Arbeitgeber schätzen genau das.',
        outcomes: [
          {
            weight: 40,
            effects: { interviewScore: 6, needs: { stress: -3 } },
            resultMessage: 'Ehrlichkeit kommt an: „Endlich mal jemand, der nicht auswendig gelernt hat."',
          },
          {
            weight: 60,
            effects: { interviewScore: -9 },
            resultMessage: 'Die Antwort bleibt im Raum stehen. Man notiert etwas.',
          },
        ],
      },
    ],
  },
  {
    id: 'event_interview_offer',
    title: 'Bewerbungsgespräch: Gehaltsfrage',
    icon: 'events.interview',
    category: 'career',
    severity: 'info',
    manual: true,
    weight: 0,
    cooldownDays: 0,
    conditions: {},
    body:
      '„Eine letzte Frage: Wie stellen Sie sich Ihren Einstieg bei {employer} vor - und was erwarten Sie von uns?"',
    choices: [
      {
        id: 'modest',
        label: 'Bescheiden bleiben',
        description: 'Keine Forderungen stellen. Senkt das Risiko, aber beeindruckt niemanden.',
        effects: { interviewScore: 5 },
        resultMessage: 'Du gibst dich zurückhaltend. Das Gespräch endet freundlich.',
      },
      {
        id: 'confident',
        label: 'Selbstbewusst auftreten',
        description: 'Klare Vorstellungen nennen. Wirkt stark - oder überheblich.',
        outcomes: [
          {
            weight: 'skill:social',
            effects: { interviewScore: 16, needs: { mood: 5 } },
            resultMessage: 'Du legst deine Erwartungen sauber dar. Man ist sichtlich beeindruckt.',
          },
          {
            weight: 'inverse:social',
            effects: { interviewScore: -8, needs: { stress: 6 } },
            resultMessage: 'Dein Auftritt wirkt eine Spur zu forsch.',
          },
        ],
      },
      {
        id: 'questions',
        label: 'Selbst Fragen stellen',
        description: 'Nach Einarbeitung und Team fragen. Zeigt echtes Interesse.',
        effects: { interviewScore: 11, needs: { stress: -2 } },
        resultMessage: 'Deine Fragen treffen ins Schwarze. Das Gespräch wird zum Dialog.',
      },
    ],
  },
]);

/** @type {Record<string, typeof LIFE_EVENTS[number]>} */
export const EVENT_BY_ID = Object.freeze(
  Object.fromEntries(LIFE_EVENTS.map((event) => [event.id, event])),
);

/** @param {string} id */
export function getLifeEvent(id) {
  return EVENT_BY_ID[id];
}
