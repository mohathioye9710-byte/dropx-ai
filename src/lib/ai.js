// Choix des modèles OpenAI, réglables par variables d’environnement.
// Ordre : variable propre à la tâche, puis OPENAI_MODEL, puis le modèle par défaut.
export const DEFAULT_TEXT_MODEL = 'gpt-5.4';

export function textModel(task, env = process.env) {
  const specific = task ? env['OPENAI_' + task + '_MODEL'] : '';
  return (specific || env.OPENAI_MODEL || DEFAULT_TEXT_MODEL).trim();
}

// Les modèles de raisonnement (gpt-5…, o1, o3…) refusent une température personnalisée.
export function sampling(model, temperature) {
  return /^(gpt-5|o\d)/i.test(model) ? {} : { temperature };
}
