import type { MeasurementId } from './catalog';
import { siriFatPercent } from './formulas';

export const EXTRA_FAT_METHODS = ['guedes1985','jacksonFourSite','faulkner1968','weltman1987','katch1973','withers1987','slaughter1988','yuhasz1974'] as const;
type Profile = {
  label: string; population: string; min: number | null; max: number | null;
  folds: MeasurementId[]; inputs: string; review?: string;
  calculate: (values: Record<string, number>, sum: number, age: number) => number | null;
};

export function extraFatProfile(method: typeof EXTRA_FAT_METHODS[number], female: boolean): Profile | null {
  const crest = 'Adaptacao: utiliza a dobra da crista iliaca ISAK no lugar da supra-iliaca do metodo';
  switch (method) {
    case 'guedes1985': return {
      label: 'Guedes (1985)', population: 'Universitarios brasileiros', min: 17, max: female ? 29 : 27,
      folds: female ? ['thighSkinfold','iliacCrest','subscapular'] : ['triceps','iliacCrest','abdominal'],
      inputs: female ? 'Coxa, crista iliaca e subescapular' : 'Triceps, crista iliaca e abdominal', review: crest,
      calculate: (_, sum) => siriFatPercent(female ? 1.16650 - .07063 * Math.log10(sum) : 1.17136 - .06706 * Math.log10(sum)),
    };
    case 'jacksonFourSite': return {
      label: 'Jackson-Pollock (4 dobras)', population: female ? 'Mulheres adultas' : 'Homens adultos', min: female ? 18 : 19, max: female ? 55 : 43,
      folds: ['abdominal','iliacCrest','triceps','thighSkinfold'], inputs: 'Abdominal, crista iliaca, triceps, coxa e idade', review: crest,
      calculate: (_, sum, age) => female ? .29669 * sum - .00043 * sum ** 2 + .02963 * age + 1.4072 : .29288 * sum - .0005 * sum ** 2 + .15845 * age - 5.76377,
    };
    case 'faulkner1968': return female ? null : {
      label: 'Faulkner (1968)', population: 'Metodo historico em contexto esportivo masculino', min: null, max: null,
      folds: ['triceps','subscapular','iliacCrest','abdominal'], inputs: 'Triceps, subescapular, crista iliaca e abdominal', review: crest,
      calculate: (_, sum) => 5.783 + .153 * sum,
    };
    case 'weltman1987': return {
      label: `Weltman et al. (${female ? '1988' : '1987'})`, population: 'Adultos com obesidade', min: female ? 20 : 24, max: female ? 60 : 68,
      folds: female ? ['waist','abdomen','mass','height'] : ['waist','abdomen','mass'],
      inputs: `Perimetros da cintura e do abdomen, massa${female ? ' e estatura' : ''}`,
      review: 'Adaptacao: usa cintura minima ISAK e abdomen, nao os dois niveis abdominais do estudo',
      calculate: v => {
        const mean = (v.waist + v.abdomen) / 2;
        return female ? .11077 * mean - .17666 * v.height + .14354 * v.mass + 51.03301 : .31457 * mean - .10969 * v.mass + 10.8336;
      },
    };
    case 'katch1973': return female ? null : {
      label: 'Katch & McArdle (1973)', population: 'Homens universitarios', min: 19, max: 21,
      folds: ['triceps','subscapular','abdominal'], inputs: 'Triceps, subescapular e abdominal',
      calculate: v => 497.1 / (1.09665 - .00103 * v.triceps - .00056 * v.subscapular - .00054 * v.abdominal) - 451.9,
    };
    case 'withers1987': return female ? null : {
      label: 'Withers et al. (1987) - 7 dobras', population: 'Atletas masculinos de nivel competitivo', min: 15, max: 39,
      folds: ['biceps','triceps','subscapular','supraspinale','abdominal','thighSkinfold','calfSkinfold'], inputs: 'Biceps, triceps, subescapular, supraespinal, abdominal, coxa e panturrilha medial',
      calculate: (_, sum) => siriFatPercent(1.0988 - .0004 * sum),
    };
    case 'slaughter1988': return {
      label: 'Slaughter et al. (1988)', population: 'Criancas e adolescentes', min: 8, max: 17,
      folds: ['triceps','calfSkinfold'], inputs: 'Triceps e panturrilha medial',
      calculate: (_, sum) => female ? .61 * sum + 5.1 : .735 * sum + 1,
    };
    case 'yuhasz1974': return {
      label: 'Yuhasz (1974) - 6 dobras', population: 'Jovens fisicamente ativos', min: null, max: null,
      folds: ['triceps','subscapular','supraspinale','abdominal','thighSkinfold','calfSkinfold'], inputs: 'Triceps, subescapular, supraespinal, abdominal, coxa e panturrilha medial',
      review: 'Variante de seis dobras do software de referencia, com supraespinal; nao assumir equivalencia com variantes que usam a supra-iliaca',
      calculate: (_, sum) => female ? .1548 * sum + 3.58 : .1051 * sum + 2.585,
    };
  }
}
