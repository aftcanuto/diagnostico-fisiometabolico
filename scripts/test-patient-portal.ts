import assert from 'node:assert/strict';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { completeAnthropometry, completeJumpTest, completeThermography } from './fixtures/complete-modules';

async function main() {
  (globalThis as any).React = React;
  const { PortalPaciente } = await import('../src/components/PortalPaciente');

const moduleTypes = [
  'sinais_vitais', 'bioimpedancia', 'posturografia', 'termografia', 'antropometria',
  'jump_test', 'flexibilidade', 'forca', 'rml', 'cardiorrespiratorio', 'biomecanica_corrida',
] as const;
const analyses = Object.fromEntries(moduleTypes.map(tipo => [tipo, `Analise clinica completa do modulo ${tipo}, com interpretacao clara para o paciente.`]));
analyses.conclusao_global = 'Conclusao global integrada da saude funcional e fisiometabolica do paciente.';

const evaluation:any = {
  id:'portal-audit', data:'2026-10-12', tipo:'Avaliacao completa', status:'finalizada',
  modulos_selecionados:Object.fromEntries(moduleTypes.map(tipo => [tipo, true])),
  scores:{global:85,postura:82,composicao_corporal:84,forca:90,flexibilidade:70,rml:88,cardiorrespiratorio:86},
  sinais_vitais:{pa_sistolica:118,pa_diastolica:76,fc_repouso:62,spo2:98},
  bioimpedancia:{peso_kg:68.4,agua_corporal_kg:35.4,gordura_visceral_nivel:7,idade_metabolica:32,massa_muscular_kg:27.4},
  antropometria:completeAnthropometry(),
  jump_test:completeJumpTest(),
  termografia:completeThermography(),
  flexibilidade:{melhor_resultado:31,classificacao:'Bom',tentativa_1:29,tentativa_2:31,tentativa_3:30,lunge_dir_graus:40.2,lunge_esq_graus:38.6,lunge_dir_cm:12,lunge_esq_cm:11.5,lunge_dir_classificacao:'Acima do critério operacional',lunge_esq_classificacao:'Acima do critério operacional',lunge_diferenca_graus:1.6,lunge_assimetria_pct:4},
  forca:{preensao_dir_kgf:32,preensao_esq_kgf:30,assimetria_percent:6.2},
  rml:{categoria:'jovem_ativo',mmss_reps:22,mmss_classificacao:'Bom',abd_1min_reps:34,abd_1min_classificacao:'Bom',abd_prancha_seg:78,abd_prancha_classificacao:'Regular',mmii_agach_reps:42,mmii_agach_classificacao:'Bom',heel_raise_dir_reps:30,heel_raise_esq_reps:26,heel_raise_dir_classificacao:'Dentro do intervalo de referência',heel_raise_esq_classificacao:'Dentro do intervalo de referência',heel_raise_dir_mediana:25.8,heel_raise_esq_mediana:25.4,heel_raise_assimetria_pct:13.3},
  cardiorrespiratorio:{vo2max:42.5,classificacao_vo2:'Bom',fc_max:184,rec_fc:{10:2,30:4,60:-6}},
  posturografia:{alinhamentos:{ombro_direito_elevado:true}},
  biomecanica_corrida:{angulos:{tronco:{valor:12,ideal_min:4,ideal_max:10,classificacao:'atencao'}}},
  analises_ia:analyses,
};

const html = renderToStaticMarkup(React.createElement(PortalPaciente, {
  paciente:{nome:'Paciente Teste',sexo:'M',data_nascimento:'1980-01-01'},
  avaliacoes:[evaluation],
}));
const source = readFileSync(new URL('../src/components/PortalPaciente.tsx', import.meta.url), 'utf8');
const portalSemBio = renderToStaticMarkup(React.createElement(PortalPaciente, {
  paciente: { nome: 'Paciente Teste', sexo: 'M', data_nascimento: '1980-01-01' },
  avaliacoes: [{
    ...evaluation, modulos_selecionados: { antropometria: true }, bioimpedancia: null,
    antropometria: { peso: 75.2, estatura: 181, percentual_gordura: 20 },
    scores: { composicao_corporal: null },
  }],
}));
assert.match(portalSemBio, />Composição<\/div>[\s\S]{0,2000}>92<\/div>/,
  'portal deve mostrar o score calculado a partir da antropometria sem bioimpedancia');
const portalCss = readFileSync(new URL('../src/app/portal-patient.css', import.meta.url), 'utf8');
const logoBase64 = readFileSync(new URL('../public/assets/report-v5/logo.png', import.meta.url)).toString('base64');
const previewDir = new URL('../tmp/', import.meta.url);
mkdirSync(previewDir, { recursive: true });
const compiledCssUrl = new URL('portal-tailwind.css', previewDir);
const compiledCss = existsSync(compiledCssUrl) ? readFileSync(compiledCssUrl, 'utf8') : '';
writeFileSync(new URL('portal-patient-preview.html', previewDir), `<!doctype html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Prévia do portal do paciente</title>
  <style>${compiledCss}\n*{box-sizing:border-box}body{margin:0;font-family:Inter,Arial,sans-serif}${portalCss}</style>
</head>
<body class="portalPage">
  <header class="topHeader">
    <div class="topHeaderInner">
      <img class="brandLogo" src="data:image/png;base64,${logoBase64}" alt="MedFit Saúde e Bem-estar">
      <span class="topDivider"></span>
      <div><div class="topEyebrow">Portal do paciente</div><div class="topTitle">Relatório de avaliação fisiometabólica</div></div>
      <div class="clinicName">MedFit Saúde e Bem-estar</div>
    </div>
  </header>
  <main class="content">${html}</main>
</body>
</html>`);

assert.doesNotMatch(source, /function ModuleScoreBadge/, 'portal nao deve ter card de score por modulo');
assert.match(html, /Resultado global/);
for (const tipo of moduleTypes) assert.match(html, new RegExp(`Analise clinica completa do modulo ${tipo}`), `analise ausente no portal: ${tipo}`);
assert.equal((html.match(/data-patient-module-analysis="true"/g) ?? []).length, moduleTypes.length + 1, 'cada modulo e a conclusao devem ter um unico bloco de analise');
assert.ok(
  html.indexOf('id="portal-conclusao-clinica"') < html.indexOf('id="portal-referencias"'),
  'conclusao global deve vir antes das referencias',
);
for (const technicalText of ['Entradas utilizadas', 'Calculado com ressalva', 'Motor anthropometry', 'catalogo strict', 'Idade metabólica']) {
  assert.equal(html.includes(technicalText), false, `conteudo tecnico indevido no portal: ${technicalText}`);
}
assert.match(html, /Resumo da composicao corporal/);
assert.match(html, /Somatocarta Heath-Carter/);
assert.match(html, /Lunge Test/);
assert.match(html, /40\.2/);
assert.match(html, /Hálux-parede direito/);
assert.match(html, /Heel-Rise direito/);
assert.match(html, /30/);

console.log('Portal do paciente: Lunge/Heel-Rise, analises por modulo, conclusao global e antropometria aprovados.');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
