const ACTIVITY_FIELDS = [
  'tipo_atividade',
  'atividade_fisica',
  'atividade',
  'esporte',
  'modalidade',
  'rotina_treino',
  'frequencia_atividade',
] as const;

export function activityProfileFromAnamnesis(anamnesis: any): string | null {
  const answers = anamnesis?.respostas;
  if (!answers || typeof answers !== 'object') return null;

  const values = ACTIVITY_FIELDS
    .map(field => answers[field])
    .flatMap(value => Array.isArray(value) ? value : [value])
    .filter(value => typeof value === 'string' && value.trim())
    .map(value => value.trim())
    .filter((value, index, all) => all.findIndex(item => item.toLocaleLowerCase('pt-BR') === value.toLocaleLowerCase('pt-BR')) === index);

  if (!values.length) return null;
  const summary = values.join(' · ');
  return summary.length > 180 ? `${summary.slice(0, 177).trimEnd()}...` : summary;
}
