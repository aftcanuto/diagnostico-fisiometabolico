const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const puppeteer = require('puppeteer');
const { createClient } = require('@supabase/supabase-js');

const root = process.cwd();
const evaluationId = process.argv[2] || '612343bd-f57f-4a68-a936-ea2ca0e7e845';
const outputDir = path.join(root, 'output', 'pdf');
const pdfPath = path.join(outputDir, 'laudo-ALFREDO-redesign-teste.pdf');
const logPath = path.join(outputDir, 'laudo-ALFREDO-redesign-log-dados.txt');
const htmlPath = path.join(outputDir, 'laudo-ALFREDO-redesign-preview.html');

function loadEnv(file) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!match || process.env[match[1]]) continue;
    process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2');
  }
}

loadEnv(path.join(root, '.env.local'));
loadEnv(path.join(root, '.env'));

const originalResolve = Module._resolveFilename;
Module._resolveFilename = function resolveAlias(request, parent, isMain, options) {
  if (request.startsWith('@/')) return originalResolve.call(this, path.join(root, 'src', request.slice(2)), parent, isMain, options);
  return originalResolve.call(this, request, parent, isMain, options);
};
function loadTs(module, filename) {
  const { outputText } = ts.transpileModule(fs.readFileSync(filename, 'utf8'), {
    compilerOptions: { module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2020, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true, moduleResolution:ts.ModuleResolutionKind.NodeJs },
    fileName:filename,
  });
  module._compile(outputText, filename);
}
require.extensions['.ts'] = loadTs;
require.extensions['.tsx'] = loadTs;

const { renderLaudoHTML } = require('../src/lib/pdf/template.ts');
const { prepararPaginacaoLaudo } = require('../src/lib/pdf/pagination.ts');
const { hidratarImagensBiomecanicaParaPdf } = require('../src/lib/pdf/images.ts');
const { activityProfileFromAnamnesis } = require('../src/lib/pdf/activity-profile.ts');
const { calcIdade } = require('../src/lib/calculations/antropometria.ts');
const { jumpAnalysisUsable } = require('../src/lib/jump-test.ts');
const { anthropometryAnalysisUsable } = require('../src/lib/anthropometry-record.ts');

function evaluator(primary) {
  return { nome:primary?.nome?.trim() || 'Avaliador', conselho:primary?.crefito_crm ?? null, especialidade:primary?.especialidade ?? null };
}

function localBrowserPath() {
  return [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '','Google','Chrome','Application','chrome.exe'),
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean).find(candidate => fs.existsSync(candidate));
}

async function main() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error('Credenciais administrativas do Supabase não configuradas.');
  const admin = createClient(url, key, { auth:{ persistSession:false } });
  const { data:assessment, error } = await admin.from('avaliacoes').select('*, pacientes(*)').eq('id', evaluationId).single();
  if (error || !assessment) throw new Error(`Avaliação não encontrada: ${error?.message || evaluationId}`);

  const moduleTables = ['sinais_vitais','posturografia','termografia','jump_test','bioimpedancia','antropometria','forca','flexibilidade','rml','cardiorrespiratorio','biomecanica_corrida'];
  const moduleResults = await Promise.all(moduleTables.map(table => admin.from(table).select('*').eq('avaliacao_id',evaluationId).maybeSingle()));
  const modules = Object.fromEntries(moduleTables.map((table,index) => [table,moduleResults[index].data]));
  const [nutrition,anamnesis,scores,professional,clinic,analyses,pdfConfig] = await Promise.all([
    admin.from('plano_alimentar_avaliacoes').select('*').eq('avaliacao_id',evaluationId).maybeSingle(),
    admin.from('anamnese').select('respostas').eq('avaliacao_id',evaluationId).maybeSingle(),
    admin.from('scores').select('*').eq('avaliacao_id',evaluationId).maybeSingle(),
    admin.from('avaliadores').select('nome,crefito_crm,especialidade').eq('id',assessment.avaliador_id).maybeSingle(),
    assessment.clinica_id ? admin.from('clinicas').select('*').eq('id',assessment.clinica_id).maybeSingle() : Promise.resolve({data:null}),
    admin.from('analises_ia').select('tipo,conteudo,gerado_em,texto_editado,conteudo_paciente,texto_paciente_editado,plano_acao').eq('avaliacao_id',evaluationId),
    assessment.clinica_id ? admin.from('pdf_config').select('*').eq('clinica_id',assessment.clinica_id).maybeSingle() : Promise.resolve({data:null}),
  ]);

  const analysisMap = {};
  for (const item of analyses.data || []) {
    if (!jumpAnalysisUsable(item,modules.jump_test) || !anthropometryAnalysisUsable(item,modules.antropometria)) continue;
    analysisMap[item.tipo] = { ...item.conteudo, texto_editado:item.texto_editado, conteudo_paciente:item.conteudo_paciente, texto_paciente_editado:item.texto_paciente_editado, plano_acao:item.plano_acao };
  }
  modules.biomecanica_corrida = await hidratarImagensBiomecanicaParaPdf(modules.biomecanica_corrida,admin);
  modules.plano_alimentar = nutrition.data;

  const html = renderLaudoHTML({
    clinica:clinic.data,
    paciente:{ nome:assessment.pacientes.nome, sexo:assessment.pacientes.sexo, data_nascimento:assessment.pacientes.data_nascimento, idade:calcIdade(assessment.pacientes.data_nascimento,new Date(`${assessment.data}T12:00:00`)), cpf:assessment.pacientes.cpf ?? null },
    avaliador:evaluator(professional.data),
    avaliacao:{ data:assessment.data, tipo:assessment.tipo, perfil_atividade:activityProfileFromAnamnesis(anamnesis.data) },
    modulos:assessment.modulos_selecionados,
    dados:modules,
    scores:scores.data || { global:null,postura:null,composicao_corporal:null,forca:null,flexibilidade:null,rml:null,cardiorrespiratorio:null },
    analisesIA:analysisMap,
    pdfConfig:pdfConfig.data,
  });

  fs.mkdirSync(outputDir,{recursive:true});
  fs.writeFileSync(htmlPath,html,'utf8');
  const auditMatch = html.match(/<script type="application\/json" id="pdf-data-audit">([\s\S]*?)<\/script>/);
  const audit = auditMatch ? JSON.parse(auditMatch[1].replace(/&quot;/g,'"').replace(/&amp;/g,'&')) : [];
  fs.writeFileSync(logPath,[`Avaliação: ${assessment.pacientes.nome} · ${assessment.data}`,`ID: ${evaluationId}`,'','Pontos de dados sinalizados pelo gerador:',...(audit.length ? audit.map((item,index) => `${index+1}. ${item}`) : ['Nenhum.'])].join('\n'),'utf8');

  const browser = await puppeteer.launch({headless:'new',executablePath:localBrowserPath(),args:['--no-sandbox','--disable-setuid-sandbox','--disable-dev-shm-usage']});
  try {
    const page = await browser.newPage();
    await page.setViewport({width:794,height:1123,deviceScaleFactor:1});
    await page.setContent(html,{waitUntil:'networkidle0',timeout:60000});
    await prepararPaginacaoLaudo(page);
    const visual = await page.evaluate(() => ({ pages:document.querySelectorAll('.page').length, badImages:[...document.images].filter(img => !img.complete || !img.naturalWidth).length, overflows:[...document.querySelectorAll('.page')].filter(page => page.scrollHeight > page.clientHeight + 4).map(page => page.getAttribute('data-page-key')) }));
    if (visual.badImages || visual.overflows.length) throw new Error(`Falha visual: ${JSON.stringify(visual)}`);
    await page.pdf({path:pdfPath,format:'A4',printBackground:true,preferCSSPageSize:true,margin:{top:0,right:0,bottom:0,left:0}});
    console.log(JSON.stringify({ok:true,pdfPath,htmlPath,logPath,...visual,bytes:fs.statSync(pdfPath).size},null,2));
  } finally {
    await browser.close();
  }
}

main().catch(error => { console.error(error); process.exitCode=1; });
