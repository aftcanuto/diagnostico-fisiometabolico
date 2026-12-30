/**
 * Classificação do teste de flexibilidade (Banco de Wells / Sit and Reach)
 * Referência: ACSM Guidelines for Exercise Testing and Prescription (11th ed.)
 * Adaptado para faixas etárias por sexo.
 */

type Sexo = 'M' | 'F';

export type ClassificacaoLungeDistancia =
  | 'Muito baixo' | 'Baixo' | 'Levemente baixo' | 'Normal'
  | 'Levemente alto' | 'Alto' | 'Muito alto';

type FaixaLunge = [number, number, number, number, number, number];

// Weight-Bearing Lunge Test (cm), categorias percentilicas por idade e sexo.
// McBride et al., Musculoskelet Sci Pract. 2026; doi:10.1016/j.msksp.2026.103525.
const LUNGE_M: Record<string, FaixaLunge> = {
  '18-29': [4.7, 7.2, 8.0, 13.2, 14.2, 22.1],
  '30-39': [4.3, 7.3, 8.8, 14.0, 15.1, 20.5],
  '40-49': [6.1, 7.7, 8.0, 14.0, 14.8, 18.0],
  '50-59': [4.9, 7.0, 7.5, 13.8, 15.5, 17.8],
  '60-69': [4.2, 6.4, 7.0, 10.6, 12.5, 17.2],
  '70-79': [2.0, 5.0, 5.8, 9.9, 10.0, 11.0],
  '80+': [3.2, 4.8, 5.0, 8.0, 8.4, 11.8],
};

const LUNGE_F: Record<string, FaixaLunge> = {
  '18-29': [4.7, 9.0, 9.8, 12.8, 13.7, 17.9],
  '30-39': [4.9, 7.6, 9.8, 13.8, 14.0, 17.9],
  '40-49': [4.6, 7.8, 8.6, 13.0, 13.5, 14.5],
  '50-59': [4.0, 7.0, 7.5, 11.5, 11.9, 14.5],
  '60-69': [2.2, 5.8, 7.0, 9.0, 10.1, 13.8],
  '70-79': [2.0, 4.0, 5.0, 8.0, 9.0, 10.8],
  '80+': [0.3, 4.7, 5.0, 6.2, 7.0, 10.8],
};

function faixaEtariaLunge(idade: number): string {
  if (idade < 30) return '18-29';
  if (idade < 40) return '30-39';
  if (idade < 50) return '40-49';
  if (idade < 60) return '50-59';
  if (idade < 70) return '60-69';
  if (idade < 80) return '70-79';
  return '80+';
}

export function classificarLungeDistancia(cm: number | null, sexo: Sexo, idade: number): ClassificacaoLungeDistancia | null {
  if (cm == null || !Number.isFinite(cm) || idade < 18) return null;
  const limites = (sexo === 'F' ? LUNGE_F : LUNGE_M)[faixaEtariaLunge(idade)];
  const categorias: ClassificacaoLungeDistancia[] = ['Muito baixo','Baixo','Levemente baixo','Normal','Levemente alto','Alto','Muito alto'];
  const indice = limites.findIndex(limite => cm < limite);
  return categorias[indice === -1 ? 6 : indice];
}

export type ClassificacaoLungeGraus = 'Mobilidade reduzida no critério operacional' | 'Acima do critério operacional';

/**
 * O limiar de 35 graus foi usado como criterio operacional de mobilidade
 * reduzida em estudos com inclinometro na tibia. Nao e um corte diagnostico
 * universal e depende da posicao do instrumento e do protocolo.
 */
export function classificarLungeGraus(graus: number | null): ClassificacaoLungeGraus | null {
  if (graus == null || !Number.isFinite(graus)) return null;
  return graus <= 35 ? 'Mobilidade reduzida no critério operacional' : 'Acima do critério operacional';
}

export function assimetriaLunge(direito: number | null, esquerdo: number | null): number | null {
  if (direito == null || esquerdo == null || Math.max(direito, esquerdo) <= 0) return null;
  return Math.round((Math.abs(direito - esquerdo) / Math.max(direito, esquerdo)) * 1000) / 10;
}

export function diferencaLungeGraus(direito: number | null, esquerdo: number | null): number | null {
  if (direito == null || esquerdo == null) return null;
  return Math.round(Math.abs(direito - esquerdo) * 10) / 10;
}

interface ClassificacaoWells {
  classificacao: string;
  percentil: string;
}

// Tabelas ACSM para Sit and Reach (cm) — masculino por faixa etária
const TABELA_M: Record<string, { excelente: number; bom: number; medio: number; regular: number }> = {
  '20-29': { excelente: 40, bom: 34, medio: 30, regular: 25 },
  '30-39': { excelente: 38, bom: 33, medio: 28, regular: 23 },
  '40-49': { excelente: 35, bom: 29, medio: 24, regular: 18 },
  '50-59': { excelente: 35, bom: 28, medio: 24, regular: 16 },
  '60+':   { excelente: 33, bom: 25, medio: 20, regular: 15 },
};

const TABELA_F: Record<string, { excelente: number; bom: number; medio: number; regular: number }> = {
  '20-29': { excelente: 41, bom: 37, medio: 33, regular: 28 },
  '30-39': { excelente: 41, bom: 36, medio: 32, regular: 27 },
  '40-49': { excelente: 38, bom: 34, medio: 30, regular: 25 },
  '50-59': { excelente: 39, bom: 33, medio: 30, regular: 25 },
  '60+':   { excelente: 35, bom: 31, medio: 27, regular: 23 },
};

function faixaEtaria(idade: number): string {
  if (idade < 30) return '20-29';
  if (idade < 40) return '30-39';
  if (idade < 50) return '40-49';
  if (idade < 60) return '50-59';
  return '60+';
}

export function classificarWells(cm: number, sexo: Sexo, idade: number): ClassificacaoWells {
  const faixa = faixaEtaria(idade);
  const tab = sexo === 'M' ? TABELA_M[faixa] : TABELA_F[faixa];

  if (cm >= tab.excelente) return { classificacao: 'Excelente', percentil: 'Faixa ACSM' };
  if (cm >= tab.bom)       return { classificacao: 'Bom', percentil: 'Faixa ACSM' };
  if (cm >= tab.medio)     return { classificacao: 'Médio', percentil: 'Faixa ACSM' };
  if (cm >= tab.regular)   return { classificacao: 'Regular', percentil: 'Faixa ACSM' };
  return { classificacao: 'Fraco', percentil: 'Faixa ACSM' };
}

/** Indice operacional MedFit 0-100; nao e percentil populacional. */
export function scoreFlexibilidade(cm: number | null, sexo: Sexo, idade: number): number | null {
  if (cm == null) return null;
  const faixa = faixaEtaria(idade);
  const tab = sexo === 'M' ? TABELA_M[faixa] : TABELA_F[faixa];
  const muitoFraco = tab.regular - 10;
  const interp = (valor: number, min: number, max: number, outMin: number, outMax: number) => {
    if (max === min) return outMin;
    const pct = (valor - min) / (max - min);
    return Math.round(outMin + pct * (outMax - outMin));
  };

  if (cm >= tab.excelente) return Math.min(100, interp(cm, tab.excelente, tab.excelente + 8, 90, 100));
  if (cm >= tab.bom) return interp(cm, tab.bom, tab.excelente, 75, 89);
  if (cm >= tab.medio) return interp(cm, tab.medio, tab.bom, 60, 74);
  if (cm >= tab.regular) return interp(cm, tab.regular, tab.medio, 45, 59);
  if (cm >= muitoFraco) return interp(cm, muitoFraco, tab.regular, 25, 44);
  return 20;
}
