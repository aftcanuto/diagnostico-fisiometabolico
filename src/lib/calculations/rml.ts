/**
 * RML — Tabelas de referência e cálculos de classificação
 * Fontes normativas configuradas: ACSM/Pollock e Rikli & Jones.
 */

export type CategoriaRML = 'jovem_ativo' | 'idoso';
export type ClassificacaoRML = 'Excelente' | 'Bom' | 'Regular' | 'Fraco' | 'Muito fraco';

// ── Flexão de braço (ACSM / Pollock & Wilmore) ────────────────────────────────
// Tradicional (homens) e modificada (mulheres)
// Faixas: 20-29 | 30-39 | 40-49 | 50-59 | 60-69
// [Excelente, Bom, Regular, Fraco, Muito fraco] = limites INFERIORES de cada faixa
interface FaixaFlexao {
  faixa: [number, number];  // [min_idade, max_idade]
  excelente: number;
  bom: number;
  regular: number;
  fraco: number;
}

const FLEXAO_TRADICIONAL_M: FaixaFlexao[] = [
  { faixa: [15, 19], excelente: 39, bom: 29, regular: 23, fraco: 18 },
  { faixa: [20, 29], excelente: 36, bom: 29, regular: 22, fraco: 17 },
  { faixa: [30, 39], excelente: 30, bom: 24, regular: 17, fraco: 12 },
  { faixa: [40, 49], excelente: 25, bom: 18, regular: 13, fraco:  9 },
  { faixa: [50, 59], excelente: 21, bom: 13, regular:  9, fraco:  6 },
  { faixa: [60, 99], excelente: 18, bom: 10, regular:  7, fraco:  4 },
];

const FLEXAO_MODIFICADA_F: FaixaFlexao[] = [
  { faixa: [15, 19], excelente: 33, bom: 25, regular: 18, fraco: 12 },
  { faixa: [20, 29], excelente: 30, bom: 21, regular: 15, fraco: 10 },
  { faixa: [30, 39], excelente: 27, bom: 20, regular: 13, fraco:  8 },
  { faixa: [40, 49], excelente: 24, bom: 15, regular: 11, fraco:  5 },
  { faixa: [50, 59], excelente: 21, bom: 13, regular:  7, fraco:  2 },
  { faixa: [60, 99], excelente: 17, bom: 11, regular:  5, fraco:  1 },
];

// ── Abdominal 1 minuto (ACSM / Pollock) ───────────────────────────────────────
const ABDOMINAL_M: FaixaFlexao[] = [
  { faixa: [15, 19], excelente: 48, bom: 42, regular: 38, fraco: 33 },
  { faixa: [20, 29], excelente: 43, bom: 37, regular: 33, fraco: 29 },
  { faixa: [30, 39], excelente: 36, bom: 31, regular: 27, fraco: 22 },
  { faixa: [40, 49], excelente: 31, bom: 26, regular: 22, fraco: 17 },
  { faixa: [50, 59], excelente: 26, bom: 22, regular: 18, fraco: 13 },
  { faixa: [60, 99], excelente: 23, bom: 17, regular: 13, fraco:  9 },
];

const ABDOMINAL_F: FaixaFlexao[] = [
  { faixa: [15, 19], excelente: 45, bom: 37, regular: 31, fraco: 25 },
  { faixa: [20, 29], excelente: 36, bom: 31, regular: 25, fraco: 18 },
  { faixa: [30, 39], excelente: 31, bom: 26, regular: 19, fraco: 14 },
  { faixa: [40, 49], excelente: 26, bom: 22, regular: 14, fraco:  9 },
  { faixa: [50, 59], excelente: 22, bom: 18, regular: 10, fraco:  5 },
  { faixa: [60, 99], excelente: 17, bom: 12, regular:  6, fraco:  2 },
];

// ── Sentar e Levantar 30s — Rikli & Jones (2013) ─────────────────────────────
// Idosos — [faixa_etaria, [Abaixo méd, Médio baixo, Médio, Médio alto, Acima méd]]
interface FaixaIdoso {
  faixa: [number, number];
  excelente: number;
  bom: number;
  regular: number;
  fraco: number;
}

const SENTAR_LEVANTAR_M: FaixaIdoso[] = [
  { faixa: [60, 64], excelente: 19, bom: 16, regular: 14, fraco: 12 },
  { faixa: [65, 69], excelente: 18, bom: 15, regular: 12, fraco: 10 },
  { faixa: [70, 74], excelente: 17, bom: 14, regular: 12, fraco: 10 },
  { faixa: [75, 79], excelente: 16, bom: 13, regular: 11, fraco:  9 },
  { faixa: [80, 84], excelente: 15, bom: 12, regular: 10, fraco:  8 },
  { faixa: [85, 99], excelente: 14, bom: 11, regular:  8, fraco:  6 },
];

const SENTAR_LEVANTAR_F: FaixaIdoso[] = [
  { faixa: [60, 64], excelente: 17, bom: 14, regular: 12, fraco: 10 },
  { faixa: [65, 69], excelente: 16, bom: 13, regular: 11, fraco:  9 },
  { faixa: [70, 74], excelente: 15, bom: 12, regular: 10, fraco:  9 },
  { faixa: [75, 79], excelente: 14, bom: 12, regular: 10, fraco:  8 },
  { faixa: [80, 84], excelente: 13, bom: 11, regular:  9, fraco:  7 },
  { faixa: [85, 99], excelente: 12, bom:  9, regular:  7, fraco:  5 },
];

// ── Arm Curl Test 30s — Rikli & Jones (2013) ─────────────────────────────────
const ARM_CURL_M: FaixaIdoso[] = [
  { faixa: [60, 64], excelente: 22, bom: 19, regular: 16, fraco: 13 },
  { faixa: [65, 69], excelente: 21, bom: 18, regular: 15, fraco: 12 },
  { faixa: [70, 74], excelente: 20, bom: 17, regular: 14, fraco: 11 },
  { faixa: [75, 79], excelente: 19, bom: 16, regular: 13, fraco: 10 },
  { faixa: [80, 84], excelente: 18, bom: 15, regular: 12, fraco:  9 },
  { faixa: [85, 99], excelente: 17, bom: 14, regular: 11, fraco:  8 },
];

const ARM_CURL_F: FaixaIdoso[] = [
  { faixa: [60, 64], excelente: 20, bom: 17, regular: 13, fraco: 10 },
  { faixa: [65, 69], excelente: 19, bom: 16, regular: 12, fraco:  9 },
  { faixa: [70, 74], excelente: 18, bom: 15, regular: 12, fraco:  9 },
  { faixa: [75, 79], excelente: 17, bom: 14, regular: 11, fraco:  8 },
  { faixa: [80, 84], excelente: 16, bom: 13, regular: 10, fraco:  7 },
  { faixa: [85, 99], excelente: 15, bom: 12, regular:  9, fraco:  6 },
];

// ── Algoritmo de classificação ────────────────────────────────────────────────
function getFaixa<T extends { faixa: [number, number] }>(tabela: T[], idade: number): T | null {
  return tabela.find(f => idade >= f.faixa[0] && idade <= f.faixa[1]) ?? null;
}

function classificar(valor: number, faixa: FaixaFlexao | FaixaIdoso): ClassificacaoRML {
  if (valor >= faixa.excelente) return 'Excelente';
  if (valor >= faixa.bom)       return 'Bom';
  if (valor >= faixa.regular)   return 'Regular';
  if (valor >= faixa.fraco)     return 'Fraco';
  return 'Muito fraco';
}

function scoreClasse(c: ClassificacaoRML): number {
  const map: Record<ClassificacaoRML, number> = {
    'Excelente': 100, 'Bom': 80, 'Regular': 60, 'Fraco': 40, 'Muito fraco': 20,
  };
  return map[c];
}

// ── API pública ───────────────────────────────────────────────────────────────
export interface RMLInput {
  categoria: CategoriaRML;
  sexo: 'M' | 'F';
  idade: number;
  // jovem/ativo
  mmss_modalidade?: 'tradicional' | 'modificada';
  mmss_reps?: number;
  abd_1min_reps?: number;
  abd_prancha_seg?: number;
  mmii_agach_reps?: number;
  mmii_wallsit_seg?: number;
  // idoso
  idoso_sl_reps?: number;
  idoso_armcurl_reps?: number;
  heel_raise_dir_reps?: number;
  heel_raise_esq_reps?: number;
}

export type ClassificacaoHeelRaise = 'Abaixo do intervalo de referência' | 'Dentro do intervalo de referência' | 'Acima do intervalo de referência';
type HeelReference = { mediana: number; minimo: number; maximo: number };

const HEEL_RAISE = {
  M: {
    20:{D:[37.5,16.7,55.3],E:[37.4,15.8,51.1]},30:{D:[33.0,13.7,50.4],E:[32.7,12.7,47.5]},
    40:{D:[28.5,10.6,45.6],E:[28.1,9.6,43.9]},50:{D:[24.0,7.6,40.7],E:[23.5,6.5,40.4]},
    60:{D:[19.5,4.5,35.9],E:[18.8,3.4,36.8]},70:{D:[14.9,1.5,31.0],E:[14.2,0.3,33.2]},
    80:{D:[10.4,0,26.2],E:[9.6,0,26.6]},
  },
  F: {
    20:{D:[30.7,13.6,49.4],E:[29.6,13.2,47.2]},30:{D:[28.0,11.1,46.0],E:[26.8,10.6,44.2]},
    40:{D:[25.3,8.6,42.5],E:[24.0,8.0,41.2]},50:{D:[22.6,6.4,39.1],E:[21.3,5.5,38.3]},
    60:{D:[19.9,3.5,35.7],E:[18.5,2.9,35.3]},70:{D:[17.2,1.0,32.2],E:[15.7,0.3,32.3]},
    80:{D:[14.5,0,28.8],E:[12.9,0,29.4]},
  },
} as const;

export function referenciaHeelRaise(sexo: 'M' | 'F', idade: number, lado: 'D' | 'E'): HeelReference {
  const idadeLimitada = Math.max(20, Math.min(80, idade));
  const inferior = Math.floor(idadeLimitada / 10) * 10 as 20|30|40|50|60|70|80;
  const superior = Math.min(80, inferior + 10) as 20|30|40|50|60|70|80;
  const inicio = HEEL_RAISE[sexo][inferior][lado];
  const fim = HEEL_RAISE[sexo][superior][lado];
  const proporcao = superior === inferior ? 0 : (idadeLimitada - inferior) / (superior - inferior);
  const interpola = (a: number, b: number) => Math.round((a + (b - a) * proporcao) * 10) / 10;
  return { mediana: interpola(inicio[0], fim[0]), minimo: interpola(inicio[1], fim[1]), maximo: interpola(inicio[2], fim[2]) };
}

export function classificarHeelRaise(repeticoes: number | null, referencia: HeelReference): ClassificacaoHeelRaise | null {
  if (repeticoes == null || !Number.isFinite(repeticoes)) return null;
  if (repeticoes < referencia.minimo) return 'Abaixo do intervalo de referência';
  if (repeticoes > referencia.maximo) return 'Acima do intervalo de referência';
  return 'Dentro do intervalo de referência';
}

export function assimetriaHeelRaise(direito: number | null, esquerdo: number | null): number | null {
  if (direito == null || esquerdo == null || Math.max(direito, esquerdo) <= 0) return null;
  return Math.round((Math.abs(direito - esquerdo) / Math.max(direito, esquerdo)) * 1000) / 10;
}

export interface RMLResult {
  mmss_classificacao?: ClassificacaoRML;
  abd_1min_classificacao?: ClassificacaoRML;
  abd_prancha_classificacao?: ClassificacaoRML;
  mmii_agach_classificacao?: ClassificacaoRML;
  mmii_wallsit_classificacao?: ClassificacaoRML;
  idoso_sl_classificacao?: ClassificacaoRML;
  idoso_armcurl_classificacao?: ClassificacaoRML;
  score: number;
}

export function calcularRML(input: RMLInput): RMLResult {
  const { categoria, sexo, idade } = input;
  const result: RMLResult = { score: 0 };
  const scores: number[] = [];

  if (categoria === 'jovem_ativo') {
    // MMSS
    if (input.mmss_reps != null) {
      const tbl = sexo === 'M' ? FLEXAO_TRADICIONAL_M : FLEXAO_MODIFICADA_F;
      const f = getFaixa(tbl, idade);
      if (f) {
        result.mmss_classificacao = classificar(input.mmss_reps, f);
        scores.push(scoreClasse(result.mmss_classificacao));
      }
    }
    // Abdominal 1min
    if (input.abd_1min_reps != null) {
      const tbl = sexo === 'M' ? ABDOMINAL_M : ABDOMINAL_F;
      const f = getFaixa(tbl, idade);
      if (f) {
        result.abd_1min_classificacao = classificar(input.abd_1min_reps, f);
        scores.push(scoreClasse(result.abd_1min_classificacao));
      }
    }
    // Prancha, agachamento de 1 minuto e wall sit permanecem descritivos.
    // O projeto nao possui tabela normativa rastreavel e compativel com todas
    // as faixas etarias para sustentar classificacao automatica.
  } else {
    // Idoso
    if (input.idoso_sl_reps != null) {
      const tbl = sexo === 'M' ? SENTAR_LEVANTAR_M : SENTAR_LEVANTAR_F;
      const f = getFaixa(tbl, idade);
      if (f) {
        result.idoso_sl_classificacao = classificar(input.idoso_sl_reps, f);
        scores.push(scoreClasse(result.idoso_sl_classificacao));
      }
    }
    if (input.idoso_armcurl_reps != null) {
      const tbl = sexo === 'M' ? ARM_CURL_M : ARM_CURL_F;
      const f = getFaixa(tbl, idade);
      if (f) {
        result.idoso_armcurl_classificacao = classificar(input.idoso_armcurl_reps, f);
        scores.push(scoreClasse(result.idoso_armcurl_classificacao));
      }
    }
  }

  result.score = scores.length
    ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
    : 0;

  return result;
}

// Cor por classificação
export function corClassificacao(c?: ClassificacaoRML | null): string {
  if (!c) return '#6b7280';
  const map: Record<ClassificacaoRML, string> = {
    'Excelente':   '#10b981',
    'Bom':         '#3b82f6',
    'Regular':     '#f59e0b',
    'Fraco':       '#f97316',
    'Muito fraco': '#ef4444',
  };
  return map[c];
}

// Tabelas de referência por teste (para exibição no relatório/dashboard)
export const REFERENCIAS_RML = {
  flexao_tradicional_m: FLEXAO_TRADICIONAL_M,
  flexao_modificada_f:  FLEXAO_MODIFICADA_F,
  abdominal_m:          ABDOMINAL_M,
  abdominal_f:          ABDOMINAL_F,
  sentar_levantar_m:    SENTAR_LEVANTAR_M,
  sentar_levantar_f:    SENTAR_LEVANTAR_F,
  arm_curl_m:           ARM_CURL_M,
  arm_curl_f:           ARM_CURL_F,
} as const;

export const FONTES_RML = [
  'ACSM\'s Guidelines for Exercise Testing and Prescription, 11ª ed. (2022)',
  'Pollock ML, Wilmore JH. Exercise in Health and Disease, 2ª ed. (1990)',
  'Rikli RE, Jones CJ. Senior Fitness Test Manual, 2ª ed. (2013)',
];

export const PROTOCOLOS_RML = {
  flexao_tradicional: {
    nome: 'Flexão de braço — tradicional',
    descricao: 'Posição de pranchas com joelhos estendidos. Descer até toque do queixo no solo ou cotovelos a 90°. Sem pausa no topo. Máximo de repetições sem limite de tempo.',
    fonte: 'ACSM (2022)',
  },
  flexao_modificada: {
    nome: 'Flexão de braço — modificada (joelhos)',
    descricao: 'Idem tradicional, porém com joelhos apoiados no solo. Indicado para mulheres ou quando o protocolo tradicional não é viável.',
    fonte: 'ACSM (2022)',
  },
  abdominal_1min: {
    nome: 'Abdominal em 1 minuto (ACSM)',
    descricao: 'Decúbito dorsal, joelhos flexionados a 90°, pés apoiados, mãos nas orelhas. Flexão de tronco até toque de cotovelos nos joelhos. Contar repetições em 60 segundos.',
    fonte: 'Pollock & Wilmore (1990) / ACSM (2022)',
  },
  prancha_ventral: {
    nome: 'Prancha ventral isométrica',
    descricao: 'Posição de pranchas nos antebraços, corpo alinhado, quadril neutro. Manter posição o máximo de tempo possível. Registrar em segundos.',
    fonte: 'Procedimento descritivo; sem faixa normativa etaria configurada',
  },
  agachamento_1min: {
    nome: 'Agachamento livre em 1 minuto',
    descricao: 'Em pé, pés na largura dos ombros, descer até coxas paralelas ao solo. Sem carga. Contar repetições em 60 segundos mantendo técnica.',
    fonte: 'Procedimento descritivo; sem faixa normativa etaria configurada',
  },
  wall_sit: {
    nome: 'Wall sit (isometria de MMII)',
    descricao: 'Costas apoiadas na parede, joelhos a 90°, coxas paralelas ao solo, braços estendidos ao longo do corpo. Manter posição o máximo de tempo. Registrar em segundos.',
    fonte: 'Procedimento descritivo; sem faixa normativa configurada',
  },
  sentar_levantar_30s: {
    nome: 'Teste de Sentar e Levantar em 30 segundos',
    descricao: 'Cadeira sem apoio de braços, altura de assento ~43 cm. Sentar e levantar completamente o máximo de vezes em 30 segundos, com braços cruzados sobre o peito.',
    fonte: 'Rikli & Jones, Senior Fitness Test (2013)',
  },
  arm_curl_30s: {
    nome: 'Arm Curl Test em 30 segundos',
    descricao: 'Sentado em cadeira, halter de 5 lb (♀) ou 8 lb (♂), realizar flexões de cotovelo completas em 30 segundos. Contar total de repetições.',
    fonte: 'Rikli & Jones, Senior Fitness Test (2013)',
  },
  heel_raise_unipodal: {
    nome: 'Single-Leg Heel-Rise Test — elevação unipodal do calcanhar',
    descricao: 'Em apoio unipodal, realizar elevações máximas e ritmadas do calcanhar até a fadiga ou perda do padrão. Registrar separadamente o total válido de cada lado. Manter o mesmo apoio, cadência e amplitude nos dois lados.',
    fonte: 'Hébert-Losier et al., Physiotherapy (2017)',
  },
};
