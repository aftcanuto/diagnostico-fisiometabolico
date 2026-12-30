const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = process.cwd();
process.env.NEXT_PUBLIC_SUPABASE_URL ||= 'https://preview.supabase.co';
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||= 'preview-anon-key';

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  if (request.startsWith('@/')) {
    return originalResolve.call(this, path.join(root, 'src', request.slice(2)), parent, isMain, options);
  }
  return originalResolve.call(this, request, parent, isMain, options);
};

function loadTs(module, filename) {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.ReactJSX,
      esModuleInterop: true,
      moduleResolution: ts.ModuleResolutionKind.NodeJs,
    },
    fileName: filename,
  });
  module._compile(outputText, filename);
}

require.extensions['.ts'] = loadTs;
require.extensions['.tsx'] = loadTs;

const { dados: dadosLaudo } = require('./preview-laudo-ai-test-temp.ts');
require('./preview-dashboard-cliente.tsx');
require('./preview-dashboard-clinico.tsx');
const { renderLaudoHTML } = require('../src/lib/pdf/template.ts');
const P = require('../src/lib/ai/prompts.ts');
const { parseJSON } = require('../src/lib/ai/client.ts');
const { REFERENCIAS_BIOMECANICA, normalizarReferenciasBiomecanica } = require('../src/lib/biomecanica/referencias.ts');
const { resumoInterpretativoBioimpedancia } = require('../src/lib/clinical/bioimpedance.ts');

const tipos = [
  'anamnese',
  'sinais_vitais',
  'bioimpedancia',
  'posturografia',
  'termografia',
  'antropometria',
  'jump_test',
  'flexibilidade',
  'forca',
  'rml',
  'cardiorrespiratorio',
  'biomecanica_corrida',
  'conclusao_global',
  'evolucao',
];

const nomesRelatorio = {
  anamnese: 'Anamnese',
  sinais_vitais: 'Sinais Vitais',
  posturografia: 'Posturografia',
  termografia: 'Termografia funcional',
  jump_test: 'Jump Test',
  bioimpedancia: 'Bioimpedância',
  antropometria: 'Antropometria',
  flexibilidade: 'Flexibilidade',
  forca: 'Força',
  rml: 'Resistência Muscular',
  cardiorrespiratorio: 'Cardiorrespiratório',
  biomecanica_corrida: 'Biomecânica da corrida',
  conclusao_global: 'Conclusão clínica',
  evolucao: 'Evolução longitudinal',
};

const ctx = {
  nome: dadosLaudo.paciente.nome,
  sexo: dadosLaudo.paciente.sexo,
  idade: dadosLaudo.paciente.idade,
  objetivo: 'redução de gordura, corrida recreativa e prevenção de dor',
  historicoResumido: 'desconforto lombar leve e histórico esportivo recreacional',
};

const iaMock = tipo => ({
  achados: [`Achado simulado para ${tipo}`],
  versao_paciente: `Analise em versao PDF/paciente simulada para ${tipo}.`,
  interpretacao: `Interpretação simulada validando o módulo ${tipo}.`,
  riscos: [`Risco monitorável em ${tipo}`],
  beneficios: [`Benefício esperado ao corrigir ${tipo}`],
  recomendacoes: [`Recomendação objetiva para ${tipo}`],
  alertas: [],
});

const analisesIA = Object.fromEntries(
  tipos.map(tipo => [tipo, tipo === 'conclusao_global'
    ? {
        relatorio_global: `A avaliação integrada indica condição funcional global favorável, com relação coerente entre capacidade cardiorrespiratória, força e composição corporal.\n${Array.from({ length: 18 }, (_, index) => `Paragrafo integrado ${index + 1}. A avaliacao funcional relaciona capacidade cardiorrespiratoria, forca, composicao corporal, mobilidade e resposta ao esforco. Os achados devem ser acompanhados em conjunto, considerando objetivos, contexto individual e evolucao clinica, sem interpretacao isolada por exame.`).join('\n')}`,
        resumo_executivo: 'Conclusão global simulada para teste completo.',
        pontos_fortes: ['Boa aderência geral'],
        pontos_criticos: ['Monitorar assimetrias e composição corporal'],
        prioridades: [{ titulo: 'Prioridade simulada', acao: 'Manter acompanhamento', prazo: '6 semanas' }],
        mensagem_paciente: 'Mensagem simulada ao paciente.',
        versao_paciente: 'Conclusao global em versao PDF/paciente simulada para teste completo.',
      }
    : tipo === 'evolucao'
      ? {
          tendencias: ['Tendência simulada de melhora global'],
          progressos: ['Progressão simulada de força'],
          regressoes: ['Sem regressões críticas simuladas'],
          alertas: [],
          interpretacao: 'Evolução longitudinal simulada.',
          versao_paciente: 'Evolucao em versao PDF/paciente simulada.',
          proximos_passos: ['Reavaliar em 6 a 8 semanas'],
        }
      : iaMock(tipo)
  ])
);

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function checkTextFile(file, required) {
  assert(fs.existsSync(file), `Arquivo nao gerado: ${file}`);
  const html = fs.readFileSync(file, 'utf8');
  assert(!html.includes('[object Object]'), `${file}: contem [object Object]`);
  const badTokens = [
    String.fromCharCode(0x00f0),
    String.fromCharCode(0xfffd),
    String.fromCharCode(0x00e2, 0x20ac),
    String.fromCharCode(0x00e2, 0x201d),
    String.fromCharCode(0x00c3, 0x00b7),
    String.fromCharCode(0x00c2, 0x00b7),
  ];
  assert(!badTokens.some((token) => html.includes(token)), `${file}: contem caracteres corrompidos`);
  for (const item of required) assert(html.includes(item), `${file}: faltou "${item}"`);
  return html;
}

function testarPrompts() {
  const dados = dadosLaudo.dados;
  const bioDadosIA = { ...dados.bioimpedancia, percentual_gordura: 31.7, _composicao_oficial: {
    percentual_gordura: 18.4,
    fonte: 'antropometria',
    regra: 'O percentual de gordura global da IA vem exclusivamente da antropometria. Nao substituir pela bioimpedancia.',
  } };
  const tests = [
    ['anamnese', P.promptAnamnese(ctx, dados.anamnese)],
    ['sinais_vitais', P.promptSinaisVitais(ctx, dados.sinais_vitais)],
    ['posturografia', P.promptPosturografia(ctx, dados.posturografia)],
    ['termografia', P.promptTermografia(ctx, dados.termografia ?? { rois: [] })],
    ['jump_test', P.promptJumpTest(ctx, dados.jump_test)],
    ['bioimpedancia', P.promptBioimpedancia(ctx, bioDadosIA)],
    ['antropometria', P.promptAntropometria(ctx, dados.antropometria)],
    ['flexibilidade', P.promptFlexibilidade(ctx, dados.flexibilidade)],
    ['forca', P.promptForca(ctx, dados.forca)],
    ['rml', P.promptRML(ctx, dados.rml)],
    ['cardiorrespiratorio', P.promptCardio(ctx, dados.cardiorrespiratorio)],
    ['biomecanica_corrida', P.promptBiomecanica(ctx, dados.biomecanica_corrida)],
    ['conclusao_global', P.promptConclusao(ctx, { scores: dadosLaudo.scores, analises: analisesIA, bodyComposition: bioDadosIA._composicao_oficial })],
    ['evolucao', P.promptEvolucao(ctx, [{ data: '2026-02-20' }, { data: '2026-04-27' }])],
  ];

  for (const [tipo, prompt] of tests) {
    assert(prompt.system.length > 100, `${tipo}: system prompt muito curto`);
    assert(prompt.user.length > 100, `${tipo}: user prompt muito curto`);
    assert(/Referências|Referencias|referências|referencias/.test(prompt.user + prompt.system), `${tipo}: sem referências clínicas`);
    assert(prompt.system.includes('Nao transforme a analise em inventario de numeros'), `${tipo}: sem regra de interpretacao clinica`);
  }

  const bioPrompt = P.promptBioimpedancia(ctx, bioDadosIA);
  assert(bioPrompt.user.includes('Prioridade obrigatoria da analise'), 'Bioimpedancia sem prioridades interpretativas');
  assert(bioPrompt.user.includes('Assimetrias'), 'Bioimpedancia sem analise de assimetrias');
  assert(bioPrompt.user.includes('18.4%'), 'Bioimpedancia nao recebeu percentual oficial da antropometria');
  assert(!bioPrompt.user.includes('31.7%'), 'Bioimpedancia enviou percentual global do equipamento para a IA');
  const conclusaoPrompt = P.promptConclusao(ctx, { scores: dadosLaudo.scores, analises: analisesIA, bodyComposition: bioDadosIA._composicao_oficial });
  assert(conclusaoPrompt.user.includes('4 a 7 paragrafos corridos'), 'Conclusao sem formato de relatorio global em prosa');
  assert(conclusaoPrompt.user.includes('Nao crie uma secao, paragrafo, lista ou frase para cada modulo'), 'Conclusao permite inventario por modulo');

  const resumoBio = resumoInterpretativoBioimpedancia({
    peso_kg: 80,
    agua_corporal_kg: 48,
    segmentar_magra: { braco_dir: { kg: 4 }, braco_esq: { kg: 3.6 } },
    segmentar_gordura: { perna_dir: { kg: 5 }, perna_esq: { kg: 4.5 } },
  });
  assert(resumoBio.agua_corporal_percentual_peso === 60, 'Proporcao de agua corporal incorreta');
  assert(resumoBio.assimetrias.find(item => item.componente === 'Massa magra')?.assimetria_percentual === 10,
    'Assimetria segmentar de massa magra incorreta');

  const anamneseTemporal = {
    respostas: {
      diagnostico: true,
      familia: true,
      familia_detalhes: 'Hipertensão em parente de primeiro grau',
      hormonios: true,
      hormonios_detalhes: 'Uso encerrado em 2019',
    },
    anamnese_templates: {
      campos: [
        { id: 'historico', tipo: 'secao', label: 'Histórico clínico' },
        { id: 'diagnostico', tipo: 'boolean', label: 'Possui alguma doença diagnosticada?' },
        { id: 'familia', tipo: 'boolean', label: 'Histórico familiar de doenças?' },
        { id: 'familia_detalhes', tipo: 'texto', label: 'Se sim, quais?' },
        { id: 'recursos', tipo: 'secao', label: 'Recursos ergogênicos' },
        { id: 'hormonios', tipo: 'boolean', label: 'Faz uso atual ou passado de terapias hormonais ou esteroides?' },
        { id: 'hormonios_detalhes', tipo: 'texto_longo', label: 'Se sim, descreva: data, tipo, dosagem, tempo de uso' },
      ],
    },
  };
  const rotuladas = P.prepararAnamneseParaIA(anamneseTemporal).respostas_rotuladas;
  assert(rotuladas.find(item => item.pergunta.includes('Possui alguma doença'))?.semantica_temporal === 'INFORMACAO_ATUAL_EXPLICITA',
    'Anamnese deveria preservar uma condicao explicitamente atual');
  assert(rotuladas.filter(item => item.pergunta.includes('familiar') || item.pergunta === 'Se sim, quais?')
    .every(item => item.semantica_temporal === 'ANTECEDENTE_FAMILIAR_NAO_E_CONDICAO_ATUAL_DO_PACIENTE'),
  'Anamnese deveria preservar a semantica do antecedente familiar nos detalhes');
  assert(rotuladas.filter(item => item.pergunta.includes('terapias hormonais') || item.pergunta.includes('data, tipo'))
    .every(item => item.semantica_temporal === 'TEMPORALIDADE_MISTA_NAO_ASSUMIR_USO_ATUAL'),
  'Anamnese deveria preservar temporalidade mista no uso hormonal e nos detalhes');
  const promptTemporal = P.promptAnamnese(ctx, anamneseTemporal);
  assert(promptTemporal.user.includes('Histórico familiar de doenças?'), 'Prompt de anamnese perdeu o rotulo da pergunta');
  assert(promptTemporal.system.includes('Uso passado ou de temporalidade mista não pode ser descrito como uso atual'),
    'Prompt de anamnese sem trava de temporalidade');
}

function testarReferenciasBiomecanica() {
  const esperadas = {
    cabeca: [-8, 2], tronco: [4, 10], aterrissagem_passada: [-10, 10],
    joelho_frente_contato: [135, 180], joelho_posterior_contato: [0, 101], bracos: [75, 85],
    queda_pelve_esq: [0, 2], queda_pelve_dir: [0, 2],
    alinhamento_joelho_esq: [-3, 3], alinhamento_joelho_dir: [-3, 3],
    pronacao_supinacao_esq: [-5, 5], pronacao_supinacao_dir: [-5, 5],
  };
  for (const [chave, [min, max]] of Object.entries(esperadas)) {
    assert(REFERENCIAS_BIOMECANICA[chave]?.min === min && REFERENCIAS_BIOMECANICA[chave]?.max === max,
      `${chave}: intervalo biomecanico divergente dos relatorios de referencia`);
  }
  const normalizado = normalizarReferenciasBiomecanica({
    cabeca: { valor: 1, ideal_min: -13, ideal_max: -3, classificacao: 'fora' },
    alinhamento_joelho_esq: { valor: -4, ideal_min: -5, ideal_max: 5, classificacao: 'ideal' },
  });
  assert(normalizado.cabeca.ideal_min === -8 && normalizado.cabeca.classificacao === 'ideal',
    'Normalizacao nao atualizou referencia/classificacao sagital antiga');
  assert(normalizado.alinhamento_joelho_esq.ideal_min === -3 && normalizado.alinhamento_joelho_esq.classificacao === 'atencao',
    'Normalizacao nao atualizou referencia/classificacao posterior antiga');
}

function testarParserIA() {
  assert(parseJSON('{"ok":true}').ok === true, 'Parser IA falhou com JSON puro');
  assert(parseJSON('```json\n{"ok":true}\n```').ok === true, 'Parser IA falhou com fence markdown');
  assert(parseJSON('Texto antes {"ok":true} texto depois').ok === true, 'Parser IA falhou ao extrair JSON embutido');
  const fallback = parseJSON('Analise textual sem JSON estruturado.');
  assert(fallback.interpretacao.includes('Analise textual'), 'Parser IA deveria converter texto livre em analise revisavel');
  assert(Array.isArray(fallback.alertas) && fallback.alertas.length > 0, 'Parser IA deveria sinalizar revisao em texto livre');
}

function assertCodigoContem(file, trechos) {
  const conteudo = fs.readFileSync(path.join(root, file), 'utf8');
  for (const trecho of trechos) {
    assert(conteudo.includes(trecho), `${file}: faltou validacao "${trecho}"`);
  }
}

function main() {
  assert((dadosLaudo.dados.posturografia?.foto_anterior ?? '').startsWith('data:image'), 'Posturografia sem foto anterior simulada');
  assert((dadosLaudo.dados.posturografia?.foto_posterior ?? '').startsWith('data:image'), 'Posturografia sem foto posterior simulada');
  assert((dadosLaudo.dados.posturografia?.foto_lateral_dir ?? '').startsWith('data:image'), 'Posturografia sem foto lateral direita simulada');
  assert((dadosLaudo.dados.posturografia?.foto_lateral_esq ?? '').startsWith('data:image'), 'Posturografia sem foto lateral esquerda simulada');
  assert((dadosLaudo.dados.forca?.sptech_testes ?? []).length >= 11, 'SPTech deveria cobrir todas as articulações simuladas');
  assert((dadosLaudo.dados.forca?.tracao_testes ?? []).length >= 7, 'Tração deveria cobrir todos os testes de referência simulados');

  testarPrompts();
  testarReferenciasBiomecanica();
  testarParserIA();

  const fullData = { ...dadosLaudo, analisesIA };
  const fullHtml = renderLaudoHTML(fullData);
  const out = path.resolve('preview-laudo-full-smoke-ai-test-temp.html');
  fs.writeFileSync(out, fullHtml, 'utf8');

  const termografiaIsolada = renderLaudoHTML({
    ...dadosLaudo,
    avaliacao: { ...dadosLaudo.avaliacao, tipo: 'personalizado' },
    modulos: {
      ...Object.fromEntries(Object.keys(dadosLaudo.modulos).map(chave => [chave, false])),
      termografia: true,
    },
    dados: {
      ...dadosLaudo.dados,
      termografia: {
        temperatura_ambiente: 22,
        umidade_relativa: 50,
        tempo_aclimatacao_min: 15,
        distancia_cm: 100,
        emissividade: 0.98,
        equipamento_fabricante: 'HIKMICRO',
        equipamento_modelo: 'Pocket2',
        equipamento_software: 'HIKMICRO Analyzer',
        rois: [],
        imagens_complementares: Array.from({ length: 4 }, (_, index) => ({
          url: 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=',
          titulo: `Imagem complementar ${index + 1}`,
        })),
      },
    },
    scores: {
      global: null, postura: null, composicao_corporal: null, forca: null,
      flexibilidade: null, rml: null, cardiorrespiratorio: null,
    },
    analisesIA: { termografia: iaMock('termografia') },
  });
  fs.writeFileSync(path.resolve('preview-laudo-termografia-ai-test-temp.html'), termografiaIsolada, 'utf8');
  assert(termografiaIsolada.includes('Relatório de<br>avaliação<br>fisiometabólica'), 'Capa deve manter o título institucional do modelo aprovado');
  assert(!termografiaIsolada.includes('Resultado global</div>'), 'Laudo isolado nao deve mostrar resultado global vazio');
  assert(!termografiaIsolada.includes('Score 0-100 da posturografia'), 'Laudo isolado nao deve mostrar scores de modulos ausentes');
  assert(termografiaIsolada.includes('Seu retrato de saúde e desempenho'), 'Resumo deve permanecer no laudo mesmo sem scores disponíveis');
  assert(termografiaIsolada.includes('10.1016/j.jtherbio.2017.07.006'), 'Laudo termografico sem referencia TISEM');
  assert(termografiaIsolada.includes('Vistas complementares'), 'Imagens complementares da termografia devem ser preservadas no novo laudo');

  const laudo = checkTextFile('preview-laudo-full-smoke-ai-test-temp.html', [
    'Dados vitais e corporais',
    'Bioimpedância',
    'Posturografia',
    'Termografia',
    'Antropometria',
    'Jump Test',
    'Flexibilidade',
    'Força',
    'Resistência muscular',
    'Cardiorrespiratório',
    'Biomecânica da corrida',
    'Conclusão clínica',
    'Análise clínica',
    'Ver vídeo',
    'A avaliação integrada indica condição funcional global favorável',
  ]);
  const dashboardCliente = checkTextFile('preview-dashboard-cliente.html', [
    'Seu resultado geral',
    'Dados vitais e corporais',
    'Sinais vitais',
    'Phantom',
    'Bioimpedância',
    'Força muscular',
    'Biomecânica da corrida',
    'Ver vídeo',
    'Evolução dos scores',
  ]);
  const dashboardClinico = checkTextFile('preview-dashboard-clinico.html', [
    'Edição rápida da avaliação',
    'Análises clínicas',
    'Resultado global',
    'Phantom',
    'Biomecânica da corrida',
    'Evolução dos scores',
  ]);
  assert(!laudo.includes('Indice MedFit 0-100'), 'Laudo nao deve publicar rotulo proprietario 0-100');
  assert(!laudo.includes('Analise em versao PDF/paciente simulada para anamnese.'), 'Laudo nao deve publicar analise individual de anamnese');
  assert(!laudo.includes('<h2 class="mod-title">Anamnese</h2>'), 'Laudo nao deve publicar pagina de anamnese');
  assert(!laudo.includes('A interpretacao final deve considerar os demais modulos e o contexto clinico'), 'Laudo nao deve publicar a frase removida do resumo antropometrico');
  assert(laudo.includes('Composição corporal estimada'), 'Resumo antropometrico deve apresentar o fracionamento tecidual');
  assert(!laudo.includes('data-dashboard-somatochart="true"'), 'Somatocarta nao deve duplicar o dashboard antropometrico');
  assert(laudo.includes('Somatocarta') && laudo.includes('Somatotipo'), 'Somatocarta deve permanecer no detalhamento antropometrico');
  assert(laudo.includes('Melhores saltos') && laudo.includes('Tentativas por protocolo'), 'Jump Test deve iniciar com resumo visual');
  assert(!laudo.includes('Sem referencia cientifica compativel selecionada'), 'Jump Test nao deve publicar aviso de referencia nao selecionada');
  for (const introduction of [
    'A bioimpedância estima a distribuição corporal',
    'Os testes de salto avaliam potência',
    'A dinamometria quantifica a capacidade de produzir força',
    'O teste cardiorrespiratório avalia a resposta ao esforço',
    'A análise cinemática 2D observa ângulos',
  ]) assert(laudo.includes(introduction), `Introducao de modulo ausente: ${introduction}`);
  assert(!dashboardCliente.includes('Índice MedFit'), 'Portal do paciente nao deve publicar rotulo Indice MedFit');
  assert(!dashboardClinico.includes('Índice MedFit'), 'Painel clinico nao deve publicar rotulo Indice MedFit');
  for (const marker of ['Lunge Test bilateral', '40.2', 'Hálux-parede direito', 'Single-Leg Heel-Rise Test', 'Heel-Rise direito']) {
    assert(laudo.includes(marker), `Laudo sem resultado novo de mobilidade/RML: ${marker}`);
  }
  for (const marker of ['Lunge Test', 'Heel-Rise direito']) {
    assert(dashboardCliente.includes(marker), `Portal sem resultado novo: ${marker}`);
    assert(dashboardClinico.includes(marker), `Painel clinico sem resultado novo: ${marker}`);
  }

  const modulosComAnalise = tipos.filter(tipo => !['anamnese', 'conclusao_global', 'evolucao'].includes(tipo));
  const aiBlockCount = (laudo.match(/data-analysis-block="true"/g) ?? []).length;
  assert(aiBlockCount === modulosComAnalise.length,
    `Laudo deveria ter exatamente uma analise por modulo; esperadas ${modulosComAnalise.length}, encontrou ${aiBlockCount}`);
  for (const tipo of modulosComAnalise) {
    const texto = `Analise em versao PDF/paciente simulada para ${tipo}.`;
    const ocorrencias = laudo.split(texto).length - 1;
    assert(ocorrencias === 1, `${tipo}: analise deveria aparecer uma unica vez; encontrou ${ocorrencias}`);
  }
  assert(laudo.indexOf('Analise em versao PDF/paciente simulada para antropometria.') > laudo.indexOf('Contexto da coleta'),
    'Antropometria: analise deve aparecer depois de todos os resultados e do contexto da coleta');
  assert(!laudo.includes('Achados e recomendações da corrida'),
    'Biomecanica: a pagina separada de achados e recomendacoes deve ser omitida');
  const inicioPosturografia = laudo.indexOf('data-page-key="posture"');
  const fimPosturografia = laudo.indexOf('data-page-key=', inicioPosturografia + 20);
  const paginaPosturografia = laudo.slice(inicioPosturografia, fimPosturografia);
  assert(!paginaPosturografia.includes('Achados posturais') && !paginaPosturografia.includes('Leve anteriorização de cabeça e tendência à anteversão pélvica.'),
    'Posturografia: achados estruturados e observacoes livres devem ficar somente na analise clinica');
  assert(laudo.includes('class="body-composition-layout"') && laudo.includes('width:48mm;height:76mm'),
    'Resumo corporal deve exibir a silhueta ampliada');
  assert(laudo.indexOf('Analise em versao PDF/paciente simulada para biomecanica_corrida.') > laudo.indexOf('Plano posterior'),
    'Biomecanica: analise deve aparecer depois das reguas dos dois planos');
  assert((laudo.match(/data-page-key="biomech-rulers"/g) ?? []).length === 1,
    'Biomecanica: reguas dos planos sagital e posterior devem compartilhar uma pagina');
  assert(laudo.includes('Conclusão clínica') || laudo.includes('Conclusao clinica'), 'Laudo deveria incluir a conclusão clínica integrada');
  const paginasConclusao = (laudo.match(/data-page-key="conclusion-/g) ?? []).length;
  assert(paginasConclusao >= 1 && paginasConclusao <= 2,
    'Conclusao clinica deve ocupar uma ou duas paginas');
  assert(!laudo.includes('clinical-conclusion-text cols-'),
    'Conclusao clinica nao deve dividir o texto em colunas');
  assert(laudo.includes('Paragrafo integrado 18.'),
    'Conclusao clinica deve preservar todo o texto recebido');
  assert(!laudo.includes('Pontos fortes') && !laudo.includes('Pontos de atenção'),
    'Conclusao clinica nao deve repetir cards automaticos de pontos fortes e atencao');
  assert(!laudo.includes('Capacidade aeróbica, sinais vitais e composição corporal') && !laudo.includes('Força, resistência, salto, mobilidade, postura e recuperação'),
    'Conclusao clinica nao deve ser dividida por grupos de modulos');
  assert(!laudo.includes('Idade metabólica'), 'Laudo nao deve exibir idade metabolica na bioimpedancia');
  assert(laudo.includes('Gordura visceral'), 'Laudo deve exibir gordura visceral na bioimpedancia');
  assert(laudo.includes('Indicadores de saúde e proporcionalidade'), 'Dashboard antropometrico deve exibir indicadores de saude');
  assert(laudo.includes('Composição corporal'), 'Resumo corporal deve agrupar a composicao antropometrica');
  assert(laudo.includes('Indicadores de saúde'), 'Resumo corporal deve agrupar os indicadores de saude');
  assert(laudo.includes('Índice de conicidade'), 'Resumo corporal deve exibir a conicidade');
  assert(/Índice de conicidade<\/td>\s*<td[^>]*>1,03<\/td>/.test(laudo),
    'Resumo corporal deve exibir o valor calculado do indice de conicidade');
  assert(laudo.includes('Massa livre de gordura'), 'Resumo corporal deve exibir massa livre de gordura');
  assert(/Idade<\/td>\s*<td[^>]*>36 anos<\/td>/.test(laudo),
    'Somatotipo deve exibir a idade usada no calculo');
  assert(/EUR altura[^<]*<\/div>/.test(laudo) && laudo.includes('1,09'),
    'Resumo do Jump Test deve exibir o EUR calculado');
  assert(laudo.includes('VO₂ previsto: 32,2 ml/kg/min.') && laudo.includes('Percentual do previsto: 128%.'),
    'Comparacao FRIEND deve exibir os valores calculados sem zeros artificiais');
  assert(laudo.includes('representar a muscularidade dos segmentos'), 'Perimetros corrigidos devem ter explicacao orientada ao paciente');
  assert(laudo.includes('.box p{margin-bottom:1.6mm;font-size:9pt;text-align:left}'), 'Analises devem seguir o alinhamento à esquerda do modelo aprovado');
  assert(!laudo.includes('O componente residual completa a massa corporal'), 'Laudo nao deve exibir explicacao tecnica do componente residual');
  assert(laudo.indexOf('A avaliação integrada indica condição funcional global favorável') < laudo.lastIndexOf('Referências bibliográficas'),
    'Conclusao integrada deve aparecer antes das referencias bibliograficas');
  const inicioProtocolos = laudo.lastIndexOf('Protocolos utilizados');
  const inicioReferencias = laudo.indexOf('Referências bibliográficas', inicioProtocolos);
  const protocolos = laudo.slice(inicioProtocolos, inicioReferencias);
  const ordemProtocolos = [
    'Sinais vitais', 'Bioimpedância', 'Posturografia', 'Termografia funcional',
    'Antropometria', 'Jump Test', 'Flexibilidade', 'Força',
    'RML', 'Cardiorrespiratório', 'Biomecânica da corrida',
  ];
  for (let i = 1; i < ordemProtocolos.length; i++) {
    assert(protocolos.indexOf(ordemProtocolos[i - 1]) < protocolos.indexOf(ordemProtocolos[i]),
      `Protocolos fora da ordem de execução: ${ordemProtocolos[i - 1]} / ${ordemProtocolos[i]}`);
  }
  assert(protocolos.includes('Protocolo ISAK.'), 'Antropometria deve citar apenas o protocolo ISAK');
  assert(protocolos.includes('VJ, SJ, CMJ e DJ.'), 'Jump Test deve citar os protocolos realizados');
  assert(protocolos.includes('Joe Friel'), 'Cardiorrespiratório deve citar zonas de Joe Friel');
  assert(protocolos.includes('Análise cinemática 2D da corrida.'), 'Biomecânica deve citar análise cinemática');
  const profissionalPos = protocolos.indexOf('Profissional responsável');
  const avaliadoPos = protocolos.indexOf('Avaliado');
  const frasePos = protocolos.indexOf('O que não pode ser medido');
  assert(profissionalPos > 0 && avaliadoPos > profissionalPos && frasePos > avaliadoPos,
    'Identificacao do profissional e do avaliado deve ficar entre os protocolos e a frase final');
  assert(protocolos.includes('Contato da clínica') && protocolos.includes('@'),
    'Contato da clinica deve permanecer configurado e legivel na pagina de protocolos');
  assert((laudo.match(/class="ft last-contact-footer"/g) ?? []).length === 1,
    'Rodape institucional de contato deve aparecer somente na ultima pagina');
  assert(laudo.lastIndexOf('class="ft last-contact-footer"') > laudo.lastIndexOf('Referências bibliográficas'),
    'Rodape institucional deve ficar na ultima pagina de referencias');
  for (const contactLabel of ['Site','Instagram','WhatsApp','E-mail']) {
    assert(laudo.includes(`>${contactLabel}</b>`), `Rodape institucional sem ${contactLabel}`);
  }
  assert(!/Tanaka|protocolo interno|tentativas|RML —|Durnin|Jackson|Siri|Heath-Carter/.test(protocolos),
    'Protocolos não devem expor referências ou detalhes operacionais removidos');
  assert(laudo.includes('img/silhueta.png') || laudo.includes('Perfil corporal'), 'Laudo deveria manter a representacao corporal no resumo');
  assert(laudo.includes('Gordura corporal'), 'Laudo V2 deveria publicar o percentual antropometrico calculado');
  assert(/<td class="n">42<\/td>\s*<td class="n">39<\/td>/.test(laudo),
    'Laudo deveria exibir a forca em kgf informada na dinamometria');
  for (const technicalLabel of ['strict26-v1', 'Metodo / versao', 'Ressalvas dos resultados', 'Antropometria V2']) {
    assert(!laudo.includes(technicalLabel), `Laudo nao deveria expor o identificador tecnico "${technicalLabel}"`);
  }

  assertCodigoContem('src/app/api/anamnese-links/route.ts', [
    'templateAnamneseAtivoDaClinica',
    'Template nao encontrado, inativo ou fora da clinica',
  ]);
  assertCodigoContem('src/app/api/protocolo-envios/route.ts', [
    'recomendacoesAtivasDaClinica',
    'Ha recomendacoes invalidas, inativas ou fora da clinica',
  ]);
  assertCodigoContem('src/app/api/anamnese-publica/route.ts', [
    'link.respondido_em',
    'Esta anamnese ja foi enviada',
    ".from('anamnese')",
    "onConflict: 'avaliacao_id'",
  ]);
  assertCodigoContem('src/app/api/modulos/route.ts', [
    'importarAnamnesePreAtendimento',
    'anamneseSemConteudo',
    "tabela === 'anamnese'",
    'paciente_anamnese_respostas',
  ]);
  assertCodigoContem('src/app/api/consentimento-publico/route.ts', [
    'link.aceito_em',
    'Este termo ja foi aceito',
    'texto_hash',
    'comprovante_codigo',
    'sha256',
  ]);
  assertCodigoContem('src/app/pre-atendimento/consentimento/[token]/comprovante/page.tsx', [
    'Comprovante de aceite digital',
    'Hash de integridade',
    'Texto aceito',
    'Revogacao registrada',
  ]);
  assertCodigoContem('src/components/PacienteDocumentosCentral.tsx', [
    '/comprovante',
    'comprovante_codigo',
  ]);
  assertCodigoContem('src/app/api/backup/avaliacoes/route.ts', [
    'Apenas administradores podem exportar o backup',
    'text/csv; charset=utf-8',
    'backup-avaliacoes-',
  ]);
  assertCodigoContem('src/app/api/pdf/route.ts', [
    'conteudo_paciente',
    'texto_paciente_editado',
    'plano_acao',
  ]);
  assertCodigoContem('src/app/api/pdf/publico/route.ts', [
    "aval.status !== 'finalizada'",
    'conteudo_paciente',
    'texto_paciente_editado',
    'plano_acao',
    'Cache-Control',
  ]);
  assertCodigoContem('src/app/api/ia/gerar/route.ts', [
    'usuarioPodeAcessarAvaliacao',
    'TIPOS_IA',
    'IA nao habilitada para sua clinica',
  ]);
  assertCodigoContem('src/app/api/ia/editar/route.ts', [
    'usuarioPodeAcessarAvaliacao',
    'TIPOS_IA',
    'createAdminClient',
    'export async function GET',
  ]);
  assertCodigoContem('src/lib/ai/client.ts', [
    'emitir_analise_json',
    'tool_choice',
    'tool_use',
  ]);
  assertCodigoContem('src/components/AnalisesIAPanel.tsx', [
    '/api/ia/editar?avaliacaoId=',
  ]);
  assertCodigoContem('src/lib/ai/service.ts', [
    'carregarAnamnese',
    'Falha ao salvar análise de IA',
    'friendComparisonFromAssessment',
  ]);
  assertCodigoContem('src/lib/ai/prompts.ts', [
    'percentual do previsto nao e percentil populacional',
  ]);
  assertCodigoContem('src/components/PatientDashboard.tsx', [
    'VO2 previsto FRIEND',
    'Percentual do previsto',
  ]);
  assertCodigoContem('src/components/PortalPaciente.tsx', [
    'VO2 previsto FRIEND',
    'Percentual do previsto',
  ]);
  assertCodigoContem('src/lib/pdf/template.ts', [
    'COMPARACAO FRIEND 2018',
    'referencia_friend: friend',
  ]);
  assertCodigoContem('src/components/PatientDashboard.tsx', [
    'atual.analises_ia?.termografia',
  ]);
  assertCodigoContem('src/components/PortalPaciente.tsx', [
    'titulo="Termografia funcional"',
    "analise={analiseModulo('termografia')}",
    'data-patient-module-analysis="true"',
  ]);
  assertCodigoContem('src/app/(app)/avaliacoes/[id]/revisao/page.tsx', [
    "method: 'PATCH'",
    "method: 'POST'",
    'checklistFinalizacao',
  ]);
  assertCodigoContem('supabase/migrations/034_ia_revisao_schema_alignment.sql', [
    'conteudo_paciente jsonb',
    'checklist_finalizacao jsonb',
    'analises_ia_avaliacao_tipo_uidx',
  ]);
  assertCodigoContem('src/app/p/[token]/page.tsx', [
    'conteudo_paciente',
    'texto_paciente_editado',
    'plano_acao',
  ]);
  assertCodigoContem('src/components/PortalPaciente.tsx', [
    'medfit.com.br',
    'medfit.med.br',
  ]);
  assertCodigoContem('supabase/migrations/035_fix_medfit_site_domain.sql', [
    "site = 'medfit.med.br'",
    'medfit.com.br',
  ]);
  assertCodigoContem('src/components/forms/ProdutoForm.tsx', [
    'anamnese_obrigatoria',
    'produto_livre',
    'imagem_url',
    'produto-imagens',
    'beneficios_texto',
    'cta_texto',
    'cta_url',
    'destaque_comercial',
  ]);
  assertCodigoContem('supabase/migrations/043_produtos_schema_alignment.sql', [
    'anamnese_obrigatoria',
    'produto_livre',
    'tipo_produto',
    'imagem_url',
  ]);
  assertCodigoContem('supabase/migrations/044_produtos_catalogo_comercial.sql', [
    'beneficios jsonb',
    'cta_texto',
    'cta_url',
    'destaque_comercial',
  ]);
  assertCodigoContem('src/app/(app)/produtos/page.tsx', [
    'ProductCatalogShareButton',
    '/catalogo',
    'Abrir vitrine',
  ]);
  assertCodigoContem('src/app/catalogo/page.tsx', [
    'resolverClinicaDoCatalogo',
    'CatalogoPageComClinica',
    'CATALOGO_CLINICA_ID',
  ]);
  assertCodigoContem('src/app/catalogo/[clinicaId]/page.tsx', [
    'createAdminClient',
    'catalogo_produtos',
    'destaque',
    'beneficios',
    'sinal_percentual',
    'whatsapp_texto',
    'preco_sob_consulta',
    'imagem_posicao_x',
    'categoria',
    'tipo_comercial',
    'Destaques',
    'Combos',
    'CatalogoProdutoCard',
  ]);
  assertCodigoContem('src/app/api/admin/health/route.ts', [
    'sistema_migrations_aplicadas',
    'MIGRATIONS_ESPERADAS',
    'produto-imagens',
    'ANTHROPIC_API_KEY',
  ]);
  assertCodigoContem('src/app/api/consentimento-comprovante/route.ts', [
    'Hash SHA-256',
    'IP registrado',
    'User-agent',
    'launchPdfBrowser',
  ]);
  assertCodigoContem('src/components/SystemHealthPanel.tsx', [
    '/api/admin/health',
    'Migrations',
    'Variaveis de ambiente',
  ]);
  assertCodigoContem('src/components/PacienteDocumentosCentral.tsx', [
    '/api/consentimento-comprovante',
    'Comprovante',
    'PDF',
  ]);
  assertCodigoContem('scripts/test-pdf-visual.js', [
    'badImages',
    'cutCards',
    'hasFooterData',
  ]);
  assertCodigoContem('supabase/migrations/051_system_health_and_evidence_pdf.sql', [
    'sistema_migrations_aplicadas',
    '051_system_health_and_evidence_pdf.sql',
  ]);

  console.log(JSON.stringify({
    ok: true,
    prompts: tipos.length,
    laudoBytes: laudo.length,
    dashboardClienteBytes: dashboardCliente.length,
    dashboardClinicoBytes: dashboardClinico.length,
    analisesNoLaudo: aiBlockCount,
    arquivoLaudoCompleto: out,
  }, null, 2));
}

main();
