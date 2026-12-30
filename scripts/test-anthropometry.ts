import assert from 'node:assert/strict';
import {
  CORRECTED_GIRTH_RESULT_IDS, MEASUREMENTS, REGIONAL_DISTRIBUTION_RESULT_IDS, anthropometrySchema, calculateAnthropometry, compareAnthropometry, legacyProjection,
  newAnthropometry, selectedReferences,
} from '../src/lib/anthropometry';
import { hasLegacyAnthropometryData } from '../src/lib/anthropometry-record';
import {
  correctedGirth, durninWomersleyDensity, ectomorphy, jacksonDensity,
  jacksonPollock7Density, kerrComponent, leeMuscle, martinBone, martinMuscle,
  mirwaldOffset, phantomZ, rochaBone, siriFatPercent, somatotypeGirth,
} from '../src/lib/anthropometry/formulas';

assert.equal(hasLegacyAnthropometryData(null), false);
assert.equal(hasLegacyAnthropometryData({ dobras: { triceps: { m1: null, m2: null, m3: null, media: null } }, circunferencias: {}, diametros: {} }), false);
assert.equal(hasLegacyAnthropometryData({ dobras: { triceps: { m1: 0 } } }), true);
assert.equal(hasLegacyAnthropometryData({ peso: 80 }), true);
assert.equal(hasLegacyAnthropometryData({ registro_v2: { version: 2 }, peso: 80 }), false);

const input = newAnthropometry();
assert.deepEqual(input.methods, ['direct', 'indices', 'phantom', 'heathCarter']);
const values: Record<string, number> = {
  mass: 76, height: 178, sittingHeight: 92, armSpan: 181,
  triceps: 12, subscapular: 14, biceps: 6, iliacCrest: 15,
  supraspinale: 11, abdominal: 18, thighSkinfold: 16, calfSkinfold: 10,
  armRelaxed: 31, armFlexed: 34, forearm: 27, chest: 98, waist: 81,
  abdomen: 84, hip: 97, thighMax: 57, thighMid: 53, calf: 37,
  humerus: 7, femur: 9.8, wrist: 5.8, bimalleolar: 7.2,
};
for (const measurement of MEASUREMENTS) {
  const value = values[measurement.id];
  assert.equal(typeof value, 'number', `fixture ausente: ${measurement.id}`);
  input.measurements[measurement.id].readings = [value, value * 1.002, null];
}
input.methods = ['direct','indices','martin1990','lee2000','kerrMuscle1988','kerrAdipose1988','martinBone1991','rocha1975','heathCarter','phantom','durninWomersley1974','siri1961'];
input.populationCategory = 'whiteHispanic';
input.pregnant = false;
input.targets.muscleMethod = 'martin1990';
input.targets.boneMethod = 'martinBone1991';
input.manualEdition = 'Edicao informada no teste';
const context = { date: '2026-09-28', birthDate: '1990-01-01', sex: 'M' as const };
const result = calculateAnthropometry(input, context);

assert.equal(Object.keys(result.measurements).length, 26);
assert.equal(result.measurements.bimalleolar.label, 'Diametro bimaleolar');
assert.equal(result.measurements.mass.consolidation, 'mean');
assert.ok(Math.abs(result.measurements.mass.value! - 76.076) < 1e-10);
assert.equal(result.results.find(item => item.id === 'petroskiDensity')?.status, 'review');
assert.ok((result.results.find(item => item.id === 'durninWomersleyDensity')?.value ?? 0) > 1);
assert.ok((result.results.find(item => item.id === 'fatPercent')?.value ?? 0) > 0);
assert.equal(result.results.find(item => item.id === 'fatPercent')?.status, 'available');
const fatComparisonInput = anthropometrySchema.parse({
  ...input, methods: ['direct', 'petroski1995'],
  fatProtocolFolds: { petroskiSuprailiac: 17, jacksonSuprailiac: 15, jacksonChest: 9, jacksonAbdomen: 19, jacksonThigh: 16 },
});
const findFat = (snapshot: typeof result, id: string) => snapshot.results.find(item => item.id === id)!;
for (const sex of ['M', 'F'] as const) {
  const selected = calculateAnthropometry(fatComparisonInput, { ...context, sex });
  for (const method of ['siri1961', 'petroski1995', 'jackson1980']) {
    const preview = findFat(selected, `fatPreview_${method}`);
    assert.ok(preview.value != null && preview.value > 0, method);
    assert.equal(preview.selected, false);
  }
  const official = findFat(selected, 'fatPercent');
  const sum = selected.measurements.subscapular.value! + selected.measurements.triceps.value! + selected.measurements.iliacCrest.value! + selected.measurements.calfSkinfold.value!;
  const age = Number(findFat(selected, 'petroskiDensity').inputs.age);
  const expectedDensity = sex === 'M'
    ? 1.10726863 - .00081201 * sum + .00000212 * sum ** 2 - .00041761 * age
    : 1.02902361 - .00067159 * sum + .00000242 * sum ** 2 - .00026073 * age
      - .00056009 * selected.measurements.mass.value! + .00054649 * selected.measurements.height.value!;
  assert.ok(Math.abs(official.value! - (495 / expectedDensity - 450)) < 1e-10);
  assert.equal(legacyProjection(fatComparisonInput, selected).percentual_gordura, official.value);
  const jackson = calculateAnthropometry({ ...fatComparisonInput, methods: ['jackson1980'] }, { ...context, sex });
  assert.equal(legacyProjection(fatComparisonInput, jackson).percentual_gordura, findFat(jackson, 'fatPreview_jackson1980').value);
  assert.ok(findFat(jackson, 'fatPercent').referenceIds.includes(sex === 'M' ? 'JACKSON_1978' : 'JACKSON_1980'));
}
const extrapolated = calculateAnthropometry(fatComparisonInput, { ...context, birthDate: '1950-01-01' });
assert.equal(findFat(extrapolated, 'fatPercent').status, 'review');
assert.match(findFat(extrapolated, 'fatPercent').reason, /Fora da faixa etaria/);
assert.ok(legacyProjection(fatComparisonInput, extrapolated).percentual_gordura! > 0);
const missingProtocolInput = structuredClone(fatComparisonInput);
missingProtocolInput.measurements.iliacCrest.readings = [null, null, null];
const missingProtocol = calculateAnthropometry(missingProtocolInput, context);
assert.equal(legacyProjection(missingProtocolInput, missingProtocol).percentual_gordura, null, 'Nao substituir por outra dobra nem imputar zero');
assert.ok(findFat(missingProtocol, 'fatPreview_jackson1980').value! > 0);
assert.equal(findFat(missingProtocol, 'fatPreview_siri1961').value, null);
const extraChoice = calculateAnthropometry({...fatComparisonInput, methods:['jacksonFourSite']},context);
assert.equal(findFat(extraChoice, 'fatPercent').value, findFat(extraChoice, 'fatPreview_jacksonFourSite').value);
assert.equal(findFat(extraChoice, 'fatPreview_jacksonFourSite').selected, false);
assert.equal(findFat(extraChoice, 'fatPercent').selected, true);
assert.ok(findFat(extraChoice, 'fatPercent').value! > 0);
assert.equal(extraChoice.results.some(item => item.id === 'fatPreview_slaughter1988'), false);
for (const method of ['guedes1985','jacksonFourSite','faulkner1968','weltman1987','katch1973','withers1987','yuhasz1974']) {
  const selected = calculateAnthropometry({...fatComparisonInput,methods:[method]},context);
  const preview = findFat(selected,`fatPreview_${method}`);
  assert.ok(preview.value !== null && preview.value > 0, method);
  assert.equal(legacyProjection(fatComparisonInput, selected).percentual_gordura, preview.value);
}
const teenager = calculateAnthropometry({...fatComparisonInput, methods:['slaughter1988']},{...context,birthDate:'2012-01-01'});
assert.equal(findFat(teenager,'fatPercent').value, .735 * (teenager.measurements.triceps.value! + teenager.measurements.calfSkinfold.value!) + 1);
assert.equal(legacyProjection(fatComparisonInput, calculateAnthropometry({ ...fatComparisonInput, methods: ['direct'] }, context)).percentual_gordura, null);
const waistHeightRatio = result.results.find(item => item.id === 'waistHeightRatio');
assert.equal(waistHeightRatio?.label, 'Relacao cintura minima/estatura');
assert.ok(Math.abs(waistHeightRatio!.value! - result.measurements.waist.value! / result.measurements.height.value!) < 1e-12);
assert.equal(waistHeightRatio?.status, 'available');
assert.match(String(waistHeightRatio?.inputs.measurementSite), /cintura minima ISAK/i);
const conicityIndex = result.results.find(item => item.id === 'conicityIndex');
const expectedConicity = (result.measurements.waist.value! / 100)
  / (0.109 * Math.sqrt(result.measurements.mass.value! / (result.measurements.height.value! / 100)));
assert.ok(Math.abs(conicityIndex!.value! - expectedConicity) < 1e-12);
assert.equal(conicityIndex?.status, 'available');
assert.ok(conicityIndex?.referenceIds.includes('VALDEZ_1991'));
assert.match(String(conicityIndex?.inputs.measurementSite), /cintura minima ISAK/i);
assert.equal(result.results.some(item => item.id === 'waistClassification'), false, 'Nao deve publicar classificacao OMS com cintura minima ISAK');
assert.ok((result.results.find(item => item.id === 'martin1990')?.value ?? 0) > 0);
assert.ok((result.results.find(item => item.id === 'martinBone1991')?.value ?? 0) > 0);
assert.equal(result.results.find(item => item.id === 'martinBone1991')?.status, 'review');
assert.ok(selectedReferences(result).some(reference => reference.id === 'MARTIN_OSSEO_1991'));
assert.deepEqual([...CORRECTED_GIRTH_RESULT_IDS], [
  'armRelaxedCorrected', 'chestCorrected', 'thighMaxCorrected',
  'thighMidCorrected', 'calfCorrected', 'correctedGirthSum5',
]);
for (const id of CORRECTED_GIRTH_RESULT_IDS) {
  assert.ok(result.results.some(item => item.id === id && item.value !== null), `${id} deve estar disponivel na coleta completa`);
}
assert.deepEqual([...REGIONAL_DISTRIBUTION_RESULT_IDS], [
  'regionalAdiposityUpper', 'regionalAdiposityCentral', 'regionalAdiposityLower',
  'regionalMuscularityArm', 'regionalMuscularityThigh', 'regionalMuscularityCalf',
]);
const regional = Object.fromEntries(REGIONAL_DISTRIBUTION_RESULT_IDS.map(id => [id, result.results.find(item => item.id === id)?.value]));
assert.ok(Math.abs(regional.regionalAdiposityUpper! - 100 * (result.measurements.triceps.value! + result.measurements.subscapular.value!) / result.results.find(item => item.id === 'sum6')!.value!) < 1e-12);
assert.ok(Math.abs(regional.regionalAdiposityUpper! + regional.regionalAdiposityCentral! + regional.regionalAdiposityLower! - 100) < 1e-10);
assert.ok(Math.abs(regional.regionalMuscularityArm! + regional.regionalMuscularityThigh! + regional.regionalMuscularityCalf! - 100) < 1e-10);
for (const id of REGIONAL_DISTRIBUTION_RESULT_IDS) {
  const row = result.results.find(item => item.id === id)!;
  assert.equal(row.methodId, 'indices');
  assert.match(String(row.inputs.interpretation), /nao representa massa tecidual regional/i);
}
assert.ok(Math.abs(result.results.find(item => item.id === 'armRelaxedCorrected')!.value! - correctedGirth(result.measurements.armRelaxed.value!, result.measurements.triceps.value!)) < 1e-12);
assert.ok(Math.abs(result.results.find(item => item.id === 'chestCorrected')!.value! - correctedGirth(result.measurements.chest.value!, result.measurements.subscapular.value!)) < 1e-12);
assert.ok(Math.abs(result.results.find(item => item.id === 'thighMaxCorrected')!.value! - correctedGirth(result.measurements.thighMax.value!, result.measurements.thighSkinfold.value!)) < 1e-12);
assert.ok(Math.abs(result.results.find(item => item.id === 'thighMidCorrected')!.value! - correctedGirth(result.measurements.thighMid.value!, result.measurements.thighSkinfold.value!)) < 1e-12);
assert.ok(Math.abs(result.results.find(item => item.id === 'calfCorrected')!.value! - correctedGirth(result.measurements.calf.value!, result.measurements.calfSkinfold.value!)) < 1e-12);

const partial = newAnthropometry();
partial.measurements.mass.readings = [76, null, null];
partial.measurements.height.readings = [178, null, null];
partial.measurements.abdomen.notApplicable = true;
partial.measurements.abdomen.notApplicableReason = 'Sem relevancia para o objetivo desta avaliacao';
partial.methods = ['direct','indices'];
const partialResult = calculateAnthropometry(partial, context);
assert.equal(partialResult.measurements.abdomen.value, null);
assert.equal(partialResult.measurements.abdomen.status, 'missing');
assert.match(partialResult.measurements.abdomen.reason, /nao aplicavel/i);
assert.ok((partialResult.results.find(item => item.id === 'bmi')?.value ?? 0) > 0, 'IMC deve continuar calculado sem perimetro abdominal');

const third = structuredClone(input);
third.measurements.triceps.readings = [10, 12, null];
let revised = calculateAnthropometry(third, context);
assert.equal(revised.measurements.triceps.requiresThird, true);
assert.equal(revised.measurements.triceps.status, 'review');
third.measurements.triceps.readings = [10, 12, 11];
revised = calculateAnthropometry(third, context);
assert.equal(revised.measurements.triceps.consolidation, 'median');
assert.equal(revised.measurements.triceps.value, 11);

const widerAnkle = structuredClone(input);
widerAnkle.measurements.bimalleolar.readings = [8.2, 8.2, null];
const resultWider = calculateAnthropometry(widerAnkle, context);
assert.ok(resultWider.results.find(item => item.id === 'martinBone1991')!.value! > result.results.find(item => item.id === 'martinBone1991')!.value!);
const comparison = compareAnthropometry(resultWider, result).find(item => item.id === 'martinBone1991');
assert.equal(comparison?.compatible, false, 'resultado em revisao nao deve gerar delta automatico');

const projection = legacyProjection(input, result);
assert.ok((projection.percentual_gordura ?? 0) > 0);
assert.ok((projection.massa_magra ?? 0) > 0);
assert.equal(projection.diametros.bimalleolar, result.measurements.bimalleolar.value);
assert.equal('rcq' in projection, false);
assert.equal('observacoes' in projection, false);
assert.equal(projection.massa_ossea, null, 'dois metodos osseos selecionados nao podem virar um unico valor legado');
const singleBoneInput = structuredClone(input);
singleBoneInput.methods = singleBoneInput.methods.filter(method => method !== 'rocha1975');
const singleBoneProjection = legacyProjection(singleBoneInput, calculateAnthropometry(singleBoneInput, context));
assert.ok((singleBoneProjection.massa_ossea ?? 0) > 0, 'resultado numerico em revisao deve permanecer utilizavel com ressalva');

const singleReadingInput = structuredClone(input);
for (const measurement of MEASUREMENTS) {
  singleReadingInput.measurements[measurement.id].readings = [values[measurement.id], null, null];
}
const singleReadingResult = calculateAnthropometry(singleReadingInput, context);
assert.equal(singleReadingResult.results.find(item => item.id === 'fatPercent')?.status, 'review');
assert.ok((legacyProjection(singleReadingInput, singleReadingResult).percentual_gordura ?? 0) > 0,
  'percentual calculado com uma leitura deve alimentar relatorio e IA com ressalva');

const withoutAbdomen = structuredClone(input);
withoutAbdomen.measurements.abdominal = { ...withoutAbdomen.measurements.abdominal, readings:[null,null,null], notApplicable:true, notApplicableReason:'Nao coletada' };
withoutAbdomen.measurements.abdomen = { ...withoutAbdomen.measurements.abdomen, readings:[null,null,null], notApplicable:true, notApplicableReason:'Nao coletado' };
const withoutAbdomenResult = calculateAnthropometry(withoutAbdomen, context);
assert.ok((withoutAbdomenResult.results.find(item => item.id === 'fatPercent')?.value ?? 0) > 0, 'Durnin-Womersley nao depende de dobra nem perimetro abdominal');
assert.equal(withoutAbdomenResult.results.find(item => item.id === 'fatPercent')?.status, 'available');
assert.equal(withoutAbdomenResult.results.find(item => item.id === 'kerrAdipose1988')?.value, null, 'Kerr continua indisponivel sem dobra abdominal');
assert.ok((legacyProjection(withoutAbdomen, withoutAbdomenResult).percentual_gordura ?? 0) > 0);

const juvenileResult = calculateAnthropometry(input, { date:'2026-09-28', birthDate:'2010-03-01', sex:'F' });
assert.match(juvenileResult.results.find(item => item.id === 'durninWomersleyDensity')?.label ?? '', /Durnin-Rahaman/);
assert.ok(juvenileResult.results.find(item => item.id === 'fatPercent')?.referenceIds.includes('DURNIN_RAHAMAN_1967'));

const withoutAbdominalGirth = structuredClone(input);
withoutAbdominalGirth.measurements.abdomen = { ...withoutAbdominalGirth.measurements.abdomen, readings:[null,null,null], notApplicable:true, notApplicableReason:'Nao coletado' };
const withoutAbdominalGirthResult = calculateAnthropometry(withoutAbdominalGirth, context);
assert.equal(withoutAbdominalGirthResult.results.find(item => item.id === 'fatPercent')?.value, result.results.find(item => item.id === 'fatPercent')?.value, 'perimetro abdominal nao participa do percentual de gordura');
assert.equal(withoutAbdominalGirthResult.results.find(item => item.id === 'kerrAdipose1988')?.value, result.results.find(item => item.id === 'kerrAdipose1988')?.value, 'perimetro abdominal nao participa da massa adiposa de Kerr');

const thickerAbdominalSkinfold = structuredClone(input);
thickerAbdominalSkinfold.measurements.abdominal.readings = [30,30,null];
const thickerAbdominalSkinfoldResult = calculateAnthropometry(thickerAbdominalSkinfold, context);
assert.equal(thickerAbdominalSkinfoldResult.results.find(item => item.id === 'fatPercent')?.value, result.results.find(item => item.id === 'fatPercent')?.value, 'Durnin-Womersley nao usa a dobra abdominal');
assert.notEqual(thickerAbdominalSkinfoldResult.results.find(item => item.id === 'kerrAdipose1988')?.value, result.results.find(item => item.id === 'kerrAdipose1988')?.value, 'Kerr deve usar a dobra abdominal');

const kerrScale = 170.18/178;
const kerrZ = (220*kerrScale-207.21)/13.74;
assert.ok(Math.abs(kerrComponent({height:178,sum:220,component:'muscle'})-(24.5+4.4*kerrZ)/kerrScale**3) < 1e-12, 'Kerr muscular deve usar coeficiente 4.4');

assert.ok(Math.abs(correctedGirth(31,12)-(31-Math.PI*1.2)) < 1e-12);
assert.equal(somatotypeGirth(31,12), 29.8);
assert.ok(Math.abs(martinMuscle({height:178,thigh:48,forearm:27,calf:34})-39.8526238) < 1e-7);
assert.ok(Math.abs(leeMuscle({height:178,arm:28,thigh:48,calf:34,age:35,sex:'M',category:0})-31.5860232) < 1e-7);
assert.ok(Math.abs(martinBone({height:178,humerus:7,femur:9.8,wrist:5.8,bimalleolar:7.2})-9.4842672) < 1e-7);
assert.ok(Math.abs(rochaBone({height:178,wrist:5.8,femur:9.8})-12.319283152619038) < 1e-12);
assert.equal(ectomorphy(38), .1);
assert.ok(Math.abs(ectomorphy(39)-(.463*39-17.63)) < 1e-12);
assert.ok(Math.abs(ectomorphy(41)-(.732*41-28.58)) < 1e-12);
assert.equal(phantomZ({value:15.4,height:170.18,mean:15.4,sd:4.47,dimension:1}), 0);
assert.ok(Math.abs(mirwaldOffset({height:170,sittingHeight:90,mass:60,age:14,sex:'M'})-.7523011764705885) < 1e-12);
assert.ok(Math.abs(jacksonDensity({sum3:60,age:35})-1.0433261) < 1e-12);
assert.ok(Math.abs(jacksonPollock7Density({sum7:112,age:35,sex:'M'})!-1.06009122) < 1e-12);
assert.ok(Math.abs(jacksonPollock7Density({sum7:112,age:35,sex:'F'})!-1.04692732) < 1e-12);
assert.equal(jacksonPollock7Density({sum7:0,age:35,sex:'M'}), null);
assert.ok(Math.abs(durninWomersleyDensity({sum4:47,age:35,sex:'M'})!-1.051237876528297) < 1e-12);
assert.ok(Math.abs(durninWomersleyDensity({sum4:47,age:16,sex:'F'})!-1.036908548095444) < 1e-12);
assert.ok(Math.abs(siriFatPercent(1.05)!-(495/1.05-450)) < 1e-12);

const frozen = result.results[0].value;
assert.throws(() => { (result.results[0] as any).value = 999; });
assert.equal(result.results[0].value, frozen);
console.log('Antropometria V2: 26 medidas, qualidade, bimaleolar, metodos, referencias, strict26, comparacao e projecao aprovados.');
