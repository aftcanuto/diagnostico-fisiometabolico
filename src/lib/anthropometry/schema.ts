import { z } from 'zod';
import { MEASUREMENTS, METHODS, type MeasurementId } from './catalog';
import { EXTRA_FAT_METHODS } from './fat-options';

export const nullableNumberSchema = z.preprocess(value => {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return null;
  return /^[+-]?(?:\d+(?:[.,]\d*)?|[.,]\d+)$/.test(text) ? Number(text.replace(',', '.')) : value;
}, z.number().finite().nullable());
const readingSchema = z.object({
  readings: z.tuple([nullableNumberSchema, nullableNumberSchema, nullableNumberSchema]).default([null,null,null]),
  side: z.enum(['D','E']).default('D'),
  exception: z.string().max(4000).default(''),
  notApplicable: z.boolean().default(false),
  notApplicableReason: z.string().max(4000).default(''),
}).strict();
const shape = Object.fromEntries(MEASUREMENTS.map(m => [m.id,readingSchema.default({})])) as Record<MeasurementId,z.ZodDefault<typeof readingSchema>>;
export const FAT_METHODS = ['siri1961', 'petroski1995', 'jackson1980', ...EXTRA_FAT_METHODS] as const;
const supplementalFold = nullableNumberSchema.refine(v => v === null || v > 0, 'A dobra deve ser positiva').default(null);
export const anthropometrySchema = z.object({
  version: z.literal(2),
  measurements: z.object(shape).strict().default({}),
  fatProtocolFolds: z.object({
    petroskiSuprailiac: supplementalFold,
    jacksonSuprailiac: supplementalFold,
    jacksonChest: supplementalFold,
    jacksonAbdomen: supplementalFold,
    jacksonThigh: supplementalFold,
  }).strict().optional(),
  methods: z.array(z.string().refine(id => METHODS.some(m => m.id === id), 'Metodo desconhecido')).transform(ids => {
    const selected = new Set(ids);
    const official = FAT_METHODS.find(id => selected.has(id));
    for (const method of FAT_METHODS) if (method !== official) selected.delete(method);
    if (selected.has('siri1961')) selected.add('durninWomersley1974');
    return [...selected];
  }).default([]),
  instruments: z.array(z.object({name:z.string().max(300),resolution:nullableNumberSchema.refine(n => n === null || n > 0,'Resolucao deve ser positiva').default(null),unit:z.string().max(30)}).strict()).max(30).default([]),
  conditions: z.string().max(10000).default(''),
  collectionProtocol: z.string().max(2000).default('ISAK - conjunto estrito de 26 medidas'),
  manualEdition: z.string().max(300).default('unknown'),
  notes: z.string().max(20000).default(''),
  populationCategory: z.enum(['asian','africanAmerican','whiteHispanic']).nullable().default(null),
  pregnant: z.boolean().nullable().default(null),
  activityFactor: nullableNumberSchema.default(null),
  activityJustification: z.string().max(4000).default(''),
  targets: z.object({
    fatPercent:nullableNumberSchema.default(null), muscleBoneRatio:nullableNumberSchema.default(null), bmi:nullableNumberSchema.default(null),
    muscleMethod:z.enum(['martin1990','lee2000','kerrMuscle1988']).nullable().default(null),
    boneMethod:z.enum(['martinBone1991','rocha1975']).nullable().default(null),
  }).strict().default({}),
  reportSections: z.array(z.enum(['measurements','results','phantom','somatotype','context','conclusion'])).optional(),
  professionalConclusion:z.string().max(20000).default(''),
}).strict();
export type AnthropometryInput = z.output<typeof anthropometrySchema>;
export type MeasurementInput = AnthropometryInput['measurements'][MeasurementId];
export const DEFAULT_ANTHROPOMETRY_METHODS = ['direct', 'indices', 'phantom', 'heathCarter'] as const;

export function newAnthropometry(): AnthropometryInput {
  return anthropometrySchema.parse({version:2, methods:[...DEFAULT_ANTHROPOMETRY_METHODS]});
}
