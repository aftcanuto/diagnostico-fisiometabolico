import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { hasCompleteModuleAnalysisContent, hasUsableAnalysisContent } from '../src/lib/ai/analysis-content';
import { promptConclusao, promptFlexibilidade, promptRML } from '../src/lib/ai/prompts';
import { isGeneratedGlobalReportComplete, isGlobalConclusionComplete } from '../src/lib/ai/global-conclusion';
import { contextoPrivadoParaIA, evidenciaIntegrada } from '../src/lib/ai/evidence';

assert.deepEqual(evidenciaIntegrada({ lunge_dir_graus: 32, foto_url: 'https://example.test' }), {
  medidas_atuais: { lunge_dir_graus: 32 },
  observacao_revisada_pelo_avaliador: null,
  analise_ia_auxiliar: null,
});
assert.equal(evidenciaIntegrada({}, { conteudo: { interpretacao: 'antiga' }, texto_editado: 'Revisado' }).analise_ia_auxiliar, null);
assert.match(contextoPrivadoParaIA('Carga recente de corrida'), /nao transcreva no PDF\/portal/);

assert.equal(hasUsableAnalysisContent({}), false, 'objeto vazio nao pode ser tratado como analise gerada');
assert.equal(hasUsableAnalysisContent({ texto: 'Versao do paciente salva para exibicao.' }), true);
assert.equal(hasUsableAnalysisContent({ texto: '   ' }), false);
assert.equal(hasUsableAnalysisContent({
  interpretacao: '   ',
  achados: [],
  recomendacoes: [],
  versao_paciente: '',
}), false, 'campos obrigatorios vazios nao podem ser persistidos');
assert.equal(hasUsableAnalysisContent({ modelo: 'claude', gerado_em: '2026-10-12' }), false, 'metadados isolados nao formam uma analise');

assert.equal(hasUsableAnalysisContent({
  interpretacao: 'A capacidade cardiorrespiratoria encontra-se acima do esperado para o perfil avaliado.',
  achados: [],
  recomendacoes: [],
  versao_paciente: '',
}), true, 'uma interpretacao clinica substantiva deve ser aceita');
assert.equal(hasUsableAnalysisContent({
  achados: ['O VO2max estimado ficou acima da media populacional comparavel.'],
}), true, 'achados substantivos devem ser aceitos');
assert.equal(hasUsableAnalysisContent({
  versao_paciente: 'Seu resultado mostra boa capacidade aerobica para a sua faixa de comparacao.',
}), true, 'a versao para o paciente deve ser aceita');
assert.equal(hasCompleteModuleAnalysisContent({}), false, 'objeto vazio nao e uma analise completa');
assert.equal(hasCompleteModuleAnalysisContent({
  interpretacao: 'Capacidade aerobica acima do esperado para o perfil avaliado.',
  achados: ['O resultado indica boa tolerancia ao esforco progressivo.'],
  recomendacoes: [],
  versao_paciente: 'Seu desempenho cardiorrespiratorio foi favoravel nesta avaliacao.',
}), false, 'analise sem recomendacao nao deve substituir a versao anterior');
assert.equal(hasCompleteModuleAnalysisContent({
  interpretacao: 'Capacidade aerobica acima do esperado para o perfil avaliado.',
  achados: ['O resultado indica boa tolerancia ao esforco progressivo.'],
  recomendacoes: ['Manter treinamento individualizado e acompanhar a evolucao.'],
  versao_paciente: 'Seu desempenho cardiorrespiratorio foi favoravel nesta avaliacao.',
}), true, 'analise completa deve ser aceita');

const clientSource = readFileSync(new URL('../src/lib/ai/client.ts', import.meta.url), 'utf8');
assert.match(
  clientSource,
  /required:\s*\['interpretacao', 'achados', 'recomendacoes', 'versao_paciente'\]/,
  'o contrato estruturado do Claude deve exigir os campos essenciais',
);

const serviceSource = readFileSync(new URL('../src/lib/ai/service.ts', import.meta.url), 'utf8');
const validationIndex = serviceSource.lastIndexOf('if (!hasCompleteModuleAnalysisContent(conteudo))');
const persistenceIndex = serviceSource.indexOf('await persistir(avaliacaoId, modulo, conteudo, resp.modelo)');
assert.ok(validationIndex >= 0, 'o servico deve validar o conteudo retornado pela IA');
assert.ok(persistenceIndex > validationIndex, 'a resposta vazia deve ser rejeitada antes da persistencia');
assert.match(serviceSource, /resposta anterior foi incompleta/i, 'o servico deve repetir uma geracao incompleta automaticamente');
assert.equal((serviceSource.match(/maxTokens:\s*3200/g) ?? []).length >= 3, true,
  'geracoes modulares e globais devem ter espaco suficiente para concluir o contrato estruturado');

const contexto = { nome: 'Paciente Teste', sexo: 'M' as const, idade: 46, objetivo: 'Melhorar mobilidade e resistencia para corrida' };
const flexPrompt = promptFlexibilidade(contexto, {
  tentativa_1: 28.5, tentativa_2: 31, tentativa_3: 30.2, melhor_resultado: 31, classificacao: 'Bom',
  lunge_dir_graus: 40.2, lunge_esq_graus: 38.6, lunge_dir_cm: 12, lunge_esq_cm: 11.5,
  lunge_dir_classificacao: 'Acima do criterio operacional', lunge_esq_classificacao: 'Acima do criterio operacional',
  lunge_diferenca_graus: 1.6, lunge_assimetria_pct: 4,
});
assert.match(flexPrompt.user, /Lunge Test direito: 40\.2 graus/);
assert.match(flexPrompt.user, /distância hálux-parede 12 cm/);
assert.match(flexPrompt.user, /Diferença angular bilateral: 1\.6 graus \(4%\)/);
assert.match(flexPrompt.user, /Nunca converta automaticamente centímetros em graus/);
assert.match(flexPrompt.user, /McBride et al\./, 'prompt do Lunge deve levar a referencia normativa de distancia para a IA');

const rmlPrompt = promptRML(contexto, {
  categoria: 'jovem_ativo', mmss_reps: 22, mmss_classificacao: 'Bom',
  heel_raise_dir_reps: 30, heel_raise_esq_reps: 26,
  heel_raise_dir_classificacao: 'Dentro do intervalo de referência',
  heel_raise_esq_classificacao: 'Dentro do intervalo de referência',
  heel_raise_dir_mediana: 25.8, heel_raise_esq_mediana: 25.4, heel_raise_assimetria_pct: 13.3,
});
assert.match(rmlPrompt.user, /Single-Leg Heel-Rise direito: 30 rep/);
assert.match(rmlPrompt.user, /Single-Leg Heel-Rise esquerdo: 26 rep/);
assert.match(rmlPrompt.user, /Diferença bilateral no Heel-Rise: 13\.3%/);
assert.match(rmlPrompt.user, /Hebert-Losier et al\./);
assert.match(rmlPrompt.user, /sem diagnosticar integridade ou lesão do tendão de Aquiles/);

const analiseFlex = {
  interpretacao: 'A dorsiflexao em carga foi favoravel bilateralmente, com pequena diferenca entre os lados.',
  achados: ['Lunge angular acima do criterio operacional nos dois lados.'],
  recomendacoes: ['Manter treino de mobilidade do tornozelo e acompanhar a simetria.'],
  versao_paciente: 'A mobilidade dos tornozelos ficou adequada para o protocolo utilizado.',
};
const analiseRml = {
  interpretacao: 'A resistencia do triceps sural ficou dentro do intervalo de referencia bilateral.',
  achados: ['Heel-Rise dentro do intervalo esperado nos dois lados, com diferenca bilateral descritiva.'],
  recomendacoes: ['Progredir gradualmente a resistencia da panturrilha em ambos os lados.'],
  versao_paciente: 'A resistencia das panturrilhas ficou dentro da faixa de comparacao utilizada.',
};
assert.equal(hasCompleteModuleAnalysisContent(analiseFlex), true);
assert.equal(hasCompleteModuleAnalysisContent(analiseRml), true);

const conclusaoPrompt = promptConclusao(contexto, {
  scores: { flexibilidade: 70, rml: 88 },
  selecionados: { flexibilidade: true, rml: true },
  analises: { flexibilidade: analiseFlex, rml: analiseRml },
});
assert.match(conclusaoPrompt.user, /dorsiflexao em carga foi favoravel bilateralmente/);
assert.match(conclusaoPrompt.user, /resistencia do triceps sural ficou dentro do intervalo/);
assert.match(conclusaoPrompt.user, /Integre os dominios entre si/);
assert.match(conclusaoPrompt.system, /mencione uma unica vez se relevante/);
assert.match(flexPrompt.system, /Nao repita ressalvas da anamnese na versao paciente/);
assert.match(flexPrompt.system, /teste de avanco com carga, nao agachamento na parede/);
assert.match(conclusaoPrompt.system, /Preserve o nome oficial do teste/);
assert.match(flexPrompt.system, /sintese tecnico-clinica do modulo no laudo e no portal/);
assert.match(rmlPrompt.system, /Escreva em terceira pessoa/);
assert.doesNotMatch(conclusaoPrompt.system, /sintese tecnico-clinica do modulo no laudo/);
assert.match(conclusaoPrompt.system, /use linguagem mais acessivel que nos modulos/);

const conclusaoCompleta = {
  resumo_executivo: 'A avaliacao integrada mostra mobilidade e resistencia funcional favoraveis, com acompanhamento indicado.',
  pontos_fortes: ['Mobilidade em carga favoravel'],
  pontos_criticos: ['Acompanhar diferenca bilateral'],
  prioridades: [{ titulo: 'Mobilidade e resistencia', acao: 'Treino progressivo', prazo: '8 semanas' }],
  mensagem_paciente: 'Seus resultados permitem orientar o treino de forma individualizada e acompanhar a evolucao.',
  relatorio_global: Array.from({ length: 12 }, () => 'A integracao entre mobilidade do tornozelo, resistencia da panturrilha e demais capacidades funcionais permite interpretar o desempenho no contexto do objetivo informado, sem atribuir diagnostico ou causalidade isolada.').join(' '),
};
assert.equal(isGlobalConclusionComplete(conclusaoCompleta), true, 'conclusao global integrada substantiva deve ser aceita');
assert.equal(isGeneratedGlobalReportComplete(conclusaoCompleta, 'end_turn'), true);
assert.equal(isGeneratedGlobalReportComplete(conclusaoCompleta, 'stop'), true);
assert.equal(isGeneratedGlobalReportComplete(conclusaoCompleta, 'max_tokens'), false);
assert.equal(isGeneratedGlobalReportComplete(conclusaoCompleta, 'length'), false);
assert.equal(isGeneratedGlobalReportComplete({ ...conclusaoCompleta, relatorio_global: conclusaoCompleta.relatorio_global + ' O ultimo achado foi' }, 'end_turn'), false);

console.log('IA: modulos Lunge/Heel-Rise, integracao global e rejeicao de respostas vazias validados.');
