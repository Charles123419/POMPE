// Logique de conseil partagée entre le serveur et le client.
// Elle répond à la question : "cet objectif quotidien est-il raisonnable pour cet âge ?"

export function recommendedDailyMax(age) {
  const a = Number(age) || 0;
  if (a < 8) return 15;
  if (a <= 10) return 25;
  if (a <= 12) return 40;
  if (a <= 14) return 60;
  if (a <= 16) return 80;
  if (a <= 17) return 100;
  if (a <= 29) return 150;
  if (a <= 39) return 120;
  if (a <= 49) return 90;
  if (a <= 59) return 70;
  return 50;
}

const LABELS = {
  muscle: 'Me muscler / prendre de la force',
  perdre: 'Perdre du poids',
  defi: 'Me lancer un défi',
  sport: 'Progresser dans mon sport',
  sante: 'Être en meilleure santé',
  look: 'Améliorer mon physique'
};

export const REASONS = Object.entries(LABELS).map(([value, label]) => ({ value, label }));

export function reasonLabels(reasons) {
  return (Array.isArray(reasons) ? reasons : []).map((r) => LABELS[r]).filter(Boolean);
}

/**
 * Analyse l'objectif quotidien par rapport à l'âge.
 * @returns {{level:'ok'|'high'|'extreme', ratio:number, recommended:number, title:string, message:string, advice:string[]}}
 */
export function assessGoal(age, dailyGoal) {
  const recommended = recommendedDailyMax(age);
  const goal = Number(dailyGoal) || 0;
  const a = Number(age) || 0;
  const ratio = recommended > 0 ? goal / recommended : 0;

  if (goal <= recommended) {
    return {
      level: 'ok',
      ratio,
      recommended,
      title: 'Objectif réaliste',
      message: `Pour ${a} ans, jusqu'à ${recommended} pompes par jour est un rythme sain. Ton objectif de ${goal} est dans cette zone : tu peux y aller progressivement.`,
      advice: [
        'Découpe en séries de 5 à 15 pompes avec 1 à 2 minutes de repos.',
        'Garde au moins 1 jour de repos complet par semaine.',
        'La régularité compte plus que le nombre : mieux vaut 20 pompes propres que 60 bâclées.'
      ]
    };
  }

  if (ratio <= 2) {
    return {
      level: 'high',
      ratio,
      recommended,
      title: 'Objectif ambitieux',
      message: `Oui, tu peux faire ${goal} pompes par jour. Mais pour ${a} ans, c'est déjà au-dessus du rythme conseillé (environ ${recommended}). Ce n'est pas dangereux en soi, mais ça demande de la progressivité et du repos.`,
      advice: [
        `Commence par 50 à 60 % de ton objectif, puis augmente de 10 % par semaine.`,
        'Arrête une série dès que la technique se dégrade (dos qui creuse, hanches qui tombent).',
        'Un jour sur deux minimum sans pompes pour laisser les muscles et les tendons récupérer.'
      ]
    };
  }

  const growth = a < 18;
  return {
    level: 'extreme',
    ratio,
    recommended,
    title: 'Attention — objectif très élevé',
    message: growth
      ? `Oui, tu peux techniquement faire ${goal} pompes par jour. Mais à ${a} ans, ce n'est pas très bon pour ta croissance : tes os, tes cartilages de croissance et tes tendons sont encore en construction. Un tel volume répété peut provoquer des douleurs aux poignets, aux épaules et aux coudes, et gêner ta croissance plutôt que l'aider.`
      : `Oui, tu peux techniquement faire ${goal} pompes par jour. Mais c'est environ ${Math.round(ratio)} fois le volume conseillé pour ${a} ans (environ ${recommended}/jour). Le risque principal, ce sont les tendinites d'épaule et de coude, et un épuisement qui casse la régularité.`,
    advice: growth
      ? [
          `Vise plutôt ${recommended} pompes par jour maximum, réparties en 3 à 4 séries.`,
          'Ne fais pas de pompes tous les jours : 4 à 5 jours par semaine suffisent à progresser.',
          'Si tu as mal aux poignets, aux épaules ou aux genoux, arrête et parles-en à un adulte ou à un médecin.',
          'Mange et dors suffisamment : c\'est pendant le repos que le corps grandit et se renforce.'
        ]
      : [
          `Vise d'abord ${recommended} pompes par jour, puis monte progressivement.`,
          'Alterne les variantes (genoux au sol, inclinées) pour varier les contraintes.',
          'Surveille les douleurs d\'épaule ou de coude : elles annoncent souvent une tendinite.',
          'Hydrate-toi et garde 1 à 2 jours de repos par semaine.'
        ]
  };
}

export const EXPERIENCE_LEVELS = [
  { value: 'debutant', label: 'Je débute (moins d\'1 mois)' },
  { value: 'moins6', label: '1 à 6 mois' },
  { value: '6-24', label: '6 mois à 2 ans' },
  { value: '24+', label: 'Plus de 2 ans' }
];

export const MOMENTS = [
  { value: 'matin', label: 'Le matin' },
  { value: 'midi', label: 'Le midi' },
  { value: 'soir', label: 'Le soir' },
  { value: 'variable', label: 'Quand j\'ai le temps' }
];

export const INJURIES = [
  { value: 'aucune', label: 'Aucune douleur' },
  { value: 'poignets', label: 'Poignets sensibles' },
  { value: 'epaules', label: 'Épaules sensibles' },
  { value: 'dos', label: 'Bas du dos' },
  { value: 'autre', label: 'Autre chose' }
];
