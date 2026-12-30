import assert from 'node:assert/strict';
import { loadEnvConfig } from '@next/env';

loadEnvConfig(process.cwd());

async function main() {
  const [{ llmCall, parseJSON }, prompts, analysis, globalConclusion] = await Promise.all([
    import('../src/lib/ai/client'),
    import('../src/lib/ai/prompts'),
    import('../src/lib/ai/analysis-content'),
    import('../src/lib/ai/global-conclusion'),
  ]);

  const contexto = {
    nome: 'Paciente Ficticio', sexo: 'M' as const, idade: 46,
    objetivo: 'Melhorar mobilidade do tornozelo e resistencia para corrida recreativa',
    historicoResumido: 'Uso passado de tirzepatida, sem uso atual. Lesao antiga no punho, resolvida, sem sintomas atuais.',
  };
  const flexDados = {
    tentativa_1: 28.5, tentativa_2: 31, tentativa_3: 30.2,
    melhor_resultado: 31, classificacao: 'Bom',
    lunge_dir_graus: 40.2, lunge_esq_graus: 38.6,
    lunge_dir_cm: 12, lunge_esq_cm: 11.5,
    lunge_dir_classificacao: 'Acima do criterio operacional',
    lunge_esq_classificacao: 'Acima do criterio operacional',
    lunge_diferenca_graus: 1.6, lunge_assimetria_pct: 4,
  };
  const rmlDados = {
    categoria: 'jovem_ativo', mmss_reps: 22, mmss_classificacao: 'Bom',
    abd_1min_reps: 34, abd_1min_classificacao: 'Bom',
    heel_raise_dir_reps: 30, heel_raise_esq_reps: 26,
    heel_raise_dir_classificacao: 'Dentro do intervalo de referencia',
    heel_raise_esq_classificacao: 'Dentro do intervalo de referencia',
    heel_raise_dir_mediana: 25.8, heel_raise_esq_mediana: 25.4,
    heel_raise_assimetria_pct: 13.3,
  };

  async function gerarModulo(prompt: { system: string; user: string }) {
    let response = await llmCall({ ...prompt, json: true, jsonSchema: 'analise', temperature: 0.2, maxTokens: 3200 });
    let content = response.text.trim() ? parseJSON(response.text) : null;
    let attempts = 1;
    if (!analysis.hasCompleteModuleAnalysisContent(content)) {
      response = await llmCall({
        system: `${prompt.system}\n\nA resposta anterior foi incompleta. Preencha obrigatoriamente interpretacao e versao_paciente com texto substantivo, alem de ao menos um achado e uma recomendacao.`,
        user: prompt.user,
        json: true,
        jsonSchema: 'analise',
        temperature: 0.2,
        maxTokens: 3200,
      });
      content = response.text.trim() ? parseJSON(response.text) : null;
      attempts = 2;
    }
    assert.equal(analysis.hasCompleteModuleAnalysisContent(content), true,
      `Claude retornou analise modular incompleta apos ${attempts} tentativa(s); campos: ${Object.keys(content ?? {}).sort().join(', ')}`);
    return { content, model: response.modelo, attempts };
  }

  const flex = await gerarModulo(prompts.promptFlexibilidade(contexto, flexDados));
  const rml = await gerarModulo(prompts.promptRML(contexto, rmlDados));
  for (const modulo of [flex, rml]) {
    assert.doesNotMatch(modulo.content.versao_paciente, /tirzepatida|punho/i,
      'A versao para o paciente deve omitir antecedentes sem relacao com o teste');
  }
  const conclusionPrompt = prompts.promptConclusao(contexto, {
    scores: { flexibilidade: 70, rml: 88 },
    selecionados: { flexibilidade: true, rml: true },
    analises: { flexibilidade: flex.content, rml: rml.content },
  });

  const supportResponse = await llmCall({
    system: `${conclusionPrompt.system.split('Retorne APENAS JSON:')[0].trim()}\n\nPreencha apenas os cinco campos da ferramenta: mensagem_paciente, resumo_executivo, pontos_fortes, pontos_criticos e prioridades. Use um paragrafo curto para cada texto e ate dois itens por lista. Nao escreva relatorio_global nesta etapa, mesmo se solicitado abaixo.`,
    user: conclusionPrompt.user,
    json: true,
    jsonSchema: 'conclusao_global',
    temperature: 0.2,
    maxTokens: 3200,
  });
  const conclusion = parseJSON(supportResponse.text);
  assert.equal(globalConclusion.isGlobalConclusionSupportComplete(conclusion), true, 'Claude retornou suporte global incompleto');

  const reportResponse = await llmCall({
    system: `${conclusionPrompt.system.split('Retorne APENAS JSON:')[0].trim()}\n\nResponda somente com o relatorio global em texto corrido, sem titulo, listas ou markdown, entre 1000 e 4000 caracteres.`,
    user: conclusionPrompt.user,
    temperature: 0.2,
    maxTokens: 1600,
  });
  conclusion.relatorio_global = reportResponse.text.trim();
  assert.equal(globalConclusion.isGlobalConclusionComplete(conclusion), true, 'Claude retornou conclusao global incompleta');

  const combined = JSON.stringify({ flex: flex.content, rml: rml.content, conclusion }).toLowerCase();
  assert.match(combined, /lunge|dorsiflex/);
  assert.match(combined, /heel-rise|panturrilha|tríceps sural|triceps sural/);
  console.log(JSON.stringify({
    ok: true,
    models: [...new Set([flex.model, rml.model, supportResponse.modelo, reportResponse.modelo])],
    moduleAttempts: { flexibilidade: flex.attempts, rml: rml.attempts },
    flexInterpretationChars: String(flex.content.interpretacao ?? '').length,
    rmlInterpretationChars: String(rml.content.interpretacao ?? '').length,
    globalReportChars: conclusion.relatorio_global.length,
  }, null, 2));
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
