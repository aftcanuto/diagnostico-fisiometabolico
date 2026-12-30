import { formatCalendarDate } from '@/lib/date';
import { referenciasAvaliacao, MODULOS_REFERENCIAS } from '@/lib/clinical/references';
import { resolverPercentualGordura } from '@/lib/bodyComposition';
import { resumoInterpretativoBioimpedancia } from '@/lib/clinical/bioimpedance';
import { normalizarReferenciasBiomecanica } from '@/lib/biomecanica/referencias';
import { classifySomatotype } from '@/lib/anthropometry/formulas';
import { MEASUREMENTS } from '@/lib/anthropometry';
import { friendInterpretationLabel } from '@/lib/calculations/friend';
import { jumpSummary } from '@/lib/jump-test';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { LaudoData, AnaliseIA } from '../template';
import { REPORT_V5_CSS } from './styles';

type Page = {
  key: string;
  chapter?: string;
  title?: string;
  description?: string;
  body: string;
  cover?: boolean;
  summary?: boolean;
  continuation?: boolean;
  last?: boolean;
};

const esc = (value: unknown) => value == null ? '' : String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const num = (value: unknown): number | null => {
  if (value == null || (typeof value === 'string' && !value.trim())) return null;
  const parsed = Number(String(value ?? '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : null;
};
const fmt = (value: unknown, digits = 2) => {
  const parsed = num(value);
  return parsed == null ? '—' : parsed.toLocaleString('pt-BR', { maximumFractionDigits: digits });
};
const assetCache = new Map<string, string>();
function asset(path: string, mime = 'image/png') {
  const key = `${mime}:${path}`;
  if (assetCache.has(key)) return assetCache.get(key)!;
  try {
    const data = readFileSync(join(process.cwd(), 'public', path));
    const uri = `data:${mime};base64,${data.toString('base64')}`;
    assetCache.set(key, uri);
    return uri;
  } catch {
    return '';
  }
}
const logo = () => asset('assets/report-v5/logo.png');
const verticalLogo = () => asset('assets/report-v5/logo-vertical.png');
const image = (path: string) => asset(`assets/report-v5/${path}`, path.endsWith('.jpg') ? 'image/jpeg' : 'image/png');
const reportFontCss = () => [
  ['Inter',400,'inter-400.ttf'],['Inter',500,'inter-500.ttf'],['Inter',600,'inter-600.ttf'],['Inter',700,'inter-700.ttf'],
  ['Playfair Display',600,'playfair-600.ttf'],['Playfair Display',700,'playfair-700.ttf'],
].map(([family,weight,file]) => `@font-face{font-family:'${family}';font-style:normal;font-weight:${weight};font-display:block;src:url('${asset(`assets/report-v5/fonts/${file}`,'font/ttf')}') format('truetype')}`).join('');
const firstLastName = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length > 1 ? `${parts[0]} ${parts.at(-1)}` : parts[0] ?? '';
};
const cpf = (value?: string | null) => {
  const digits = String(value ?? '').replace(/\D/g, '');
  return digits.length === 11 ? digits.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4') : value ?? 'Não informado';
};
const clinicName = (d: LaudoData) => d.clinica?.nome?.trim() || 'MedFit Saúde e Bem-estar';
const clinicContact = (d: LaudoData) => ({
  phone: d.clinica?.telefone?.trim() || '(31) 99599-5428',
  email: d.clinica?.email?.trim() || 'contato@medfit.med.br',
  site: d.clinica?.site?.trim() || 'medfit.med.br',
  instagram: d.clinica?.instagram?.trim() || '@canuto.saude',
  address: d.clinica?.endereco?.trim() || 'Av. Antônio Abrahão Caram, 620, Sala 203, Pampulha, Belo Horizonte, CEP 31275-000',
});
const cleanSite = (value: string) => value.replace(/^https?:\/\//i, '').replace(/^www\./i, '').replace(/\/$/, '');
const instagramHandle = (value: string) => {
  const clean = value.trim().replace(/\/$/, '');
  const match = clean.match(/instagram\.com\/([^/?#]+)/i);
  const handle = match?.[1] ?? clean.replace(/^@/, '');
  return handle ? `@${handle}` : '@canuto.saude';
};
const contactIcons = {
  site: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20M12 2a15.3 15.3 0 0 0 0 20"/></svg>',
  instagram: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="20" x="2" y="2" rx="5" ry="5"/><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/><line x1="17.5" x2="17.51" y1="6.5" y2="6.5"/></svg>',
  whatsapp: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6A8.38 8.38 0 0 1 12.5 3h.5a8.48 8.48 0 0 1 8 8z"/></svg>',
  email: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
} as const;

function analysisText(a?: AnaliseIA | string) {
  if (!a) return '';
  if (typeof a === 'string') return String(a).trim();
  const direct = [
    a.texto_paciente_editado,
    a.texto_editado,
    a.relatorio_global,
    (a as any).sintese_integrada,
    (a as any).versao_pdf,
    (a as any).versao_paciente,
    a.mensagem_paciente,
  ].find(value => typeof value === 'string' && value.trim());
  if (direct) return String(direct).trim();
  const patient = a.conteudo_paciente as any;
  if (typeof patient === 'string') return patient.trim();
  return [patient?.texto, patient?.versao_pdf, patient?.versao_paciente, patient?.mensagem_paciente]
    .find(value => typeof value === 'string' && value.trim())?.trim() ?? '';
}

function paragraphs(text: string) {
  const clean = String(text || '').replace(/\r/g, '').trim();
  if (!clean) return [];
  const separated = clean.split(/\n+|(?=^[•*-]\s+)/m).map(part => part.replace(/^[•*-]\s*/, '').trim()).filter(Boolean);
  return separated.length > 1 ? separated : (clean.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [clean]).map(item => item.trim()).filter(Boolean);
}

function uniqueConclusionParagraphs(text: string) {
  const seen = new Set<string>();
  return paragraphs(text).map(paragraph => {
    const sentences = paragraph.match(/[^.!?]+[.!?]+|[^.!?]+$/g) ?? [paragraph];
    return sentences.filter(sentence => {
      const key = sentence.toLocaleLowerCase('pt-BR').replace(/\s+/g, ' ').trim();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).map(sentence => sentence.trim()).join(' ');
  }).filter(Boolean);
}

function box(kind: 'green'|'beige'|'alert'|'dark', title: string, content: string | string[]) {
  const items = Array.isArray(content) ? content : paragraphs(content);
  if (!items.length) return '';
  return `<div class="box ${kind}" data-analysis-block="${title === 'Análise clínica' ? 'true' : 'false'}"><div class="t">${esc(title)}</div>${items.map(item => `<p>${esc(item)}</p>`).join('')}</div>`;
}
function aiBox(a?: AnaliseIA) {
  const text = analysisText(a);
  return text ? box('green', 'Análise clínica', text) : '';
}
function chip(label: string, kind: 'ok'|'att'|'bad'|'neu' = 'neu') { return `<span class="chip ${kind}">${esc(label)}</span>`; }
function val(value: unknown, unit: string, label: string, cls = '') { return `<div class="val ${cls}"><div class="n">${esc(value ?? '—')}${unit ? `<small>${esc(unit)}</small>` : ''}</div><div class="l">${esc(label)}</div></div>`; }
function vals(cols: number, items: string[]) { return `<div class="vals c${cols}">${items.join('')}</div>`; }
function table(headers: string[], rows: unknown[][], cls = '') {
  return `<table class="${cls}"><thead><tr>${headers.map((header, index) => `<th${index ? ' class="n"' : ''}>${esc(header)}</th>`).join('')}</tr></thead><tbody>${rows.map(row => `<tr>${row.map((cell, index) => `<td${index ? ' class="n"' : ''}>${cell == null || cell === '' ? '—' : esc(cell)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function anthropometryResults(row: any) {
  const results = Array.isArray(row?.resultados_v2?.results) ? row.resultados_v2.results : [];
  const selected = results.filter((item: any) => item?.selected !== false && num(item?.value) != null);
  const result = (...ids: string[]) => ids.map(id => selected.find((item: any) => item.id === id)).find(Boolean);
  const anyResult = (...ids: string[]) => ids.map(id => results.find((item: any) => item.id === id && num(item?.value) != null)).find(Boolean);
  return { selected, result, anyResult };
}

function resultValue(item: any, digits = 2) {
  return item?.value == null ? '—' : fmt(item.value, digits);
}

function resultWithUnit(item: any) {
  if (item?.value == null) return null;
  const unit = ['razao','razão','indice','índice'].includes(String(item.unit ?? '').toLowerCase()) ? '' : item.unit;
  return `${fmt(item.value)}${unit ? ` ${unit}` : ''}`;
}

function conicityResult(row: any) {
  const existing = anthropometryResults(row).anyResult('conicityIndex');
  if (existing) return existing;
  const measurements = row?.resultados_v2?.measurements ?? row?.registro_v2?.measurements ?? {};
  const mass = num(measurements.mass?.value ?? row?.peso);
  const height = num(measurements.height?.value ?? row?.altura ?? row?.estatura);
  const waist = num(measurements.waist?.value ?? row?.circunferencias?.waist ?? row?.circunferencias?.cintura);
  const legacy = num(row?.indice_conicidade);
  if (legacy != null) return { value: legacy, unit: 'indice' };
  if (mass == null || height == null || waist == null || mass <= 0 || height <= 0) return null;
  return { value: (waist / 100) / (0.109 * Math.sqrt(mass / (height / 100))), unit: 'indice' };
}

function pageHeader(page: Page) {
  if (page.cover) return '';
  return `<div class="hd"><img src="${logo()}" alt="MedFit"><div class="sep"></div><div><div class="cap">${esc(page.chapter ?? '')}</div><h1>${esc(page.title ?? '')}${page.continuation ? '<span class="cont">(continuação)</span>' : ''}</h1></div></div>`;
}
function pageFooter(d: LaudoData, current: number, total: number, page: Page) {
  if (page.cover) return '';
  if (page.last) {
    const contact = clinicContact(d);
    const items = [
      [contactIcons.site,'Site',cleanSite(contact.site)],
      [contactIcons.instagram,'Instagram',instagramHandle(contact.instagram)],
      [contactIcons.whatsapp,'WhatsApp',contact.phone],
      [contactIcons.email,'E-mail',contact.email],
    ];
    return `<div class="ft last-contact-footer"><div class="last-contact-grid"><div class="last-contact-logo"><img src="${verticalLogo()}" alt="MedFit Saúde e Bem-estar"></div>${items.map(([icon,label,value]) => `<div class="last-contact-item"><span class="last-contact-icon">${icon}</span><b>${esc(label)}</b><span>${esc(value)}</span></div>`).join('')}</div><div class="last-contact-address">${esc(contact.address)}</div></div>`;
  }
  const left = page.summary ? `<b>${esc(clinicName(d))}</b>` : `<b>${esc(clinicName(d))}</b> · ${esc(firstLastName(d.paciente.nome))}`;
  return `<div class="ft"><span>${left}</span><span>Página ${current} de ${total}</span></div>`;
}
function renderPage(d: LaudoData, page: Page, current: number, total: number) {
  if (page.cover) return page.body;
  return `<section class="page" data-page-key="${esc(page.key)}">${pageHeader(page)}<div class="body">${page.body}</div>${pageFooter(d, current, total, page)}</section>`;
}

function coverPage(d: LaudoData): Page {
  const contact = clinicContact(d);
  return { key:'cover', cover:true, body:`<section class="page cover">
    <img class="fig" src="${image('anatomia-fade.png')}" alt=""><div class="rail"><i></i></div><img class="logo" src="${logo()}" alt="${esc(clinicName(d))}">
    <div class="txt"><div class="kk">Avaliação completa</div><div class="rule"></div><h1>Relatório de<br>avaliação<br>fisiometabólica</h1><div class="gold"></div><div class="who">Paciente: ${esc(d.paciente.nome)}<span>${formatCalendarDate(d.avaliacao.data)}</span></div></div>
    <div class="contact"><div><b>${esc(clinicName(d))}</b>${esc(contact.address)}</div><div class="r">${esc(contact.phone)}<br>${esc(contact.email)}<br>${esc(contact.site)}</div></div>
    <div class="zones"><i style="width:44%;background:var(--z1)"></i><i style="width:9%;background:var(--z2)"></i><i style="width:9%;background:var(--z3)"></i><i style="width:10%;background:var(--z4)"></i><i style="width:28%;background:var(--z5)"></i></div>
  </section>` };
}

const scoreLabel = (value: number | null | undefined) => value == null ? 'Sem escore' : value > 70 ? 'Faixa alta' : value > 40 ? 'Faixa intermediária' : 'Faixa baixa';
const scoreKind = (value: number | null | undefined): 'ok'|'att'|'bad'|'neu' => value == null ? 'neu' : value > 70 ? 'ok' : value > 40 ? 'att' : 'bad';
function summaryPage(d: LaudoData): Page {
  const a: any = d.dados.antropometria, b: any = d.dados.bioimpedancia;
  const scoreItems = [
    ['Postura', d.scores.postura, 'Achados posturais e alinhamento.'],
    ['Composição', d.scores.composicao_corporal, 'Gordura, massa magra, IMC e RCQ.'],
    ['Força', d.scores.forca, 'Preensão, dinamometria e assimetria.'],
    ['Flexibilidade', d.scores.flexibilidade, 'Banco de Wells e classificação.'],
    ['Resistência muscular', d.scores.rml, 'Resistência muscular localizada.'],
    ['Cardio', d.scores.cardiorrespiratorio, 'VO₂máx, FC e zonas de treino.'],
  ].filter(([,score]) => score != null) as [string,number,string][];
  const profile = d.avaliacao.perfil_atividade?.trim() || d.avaliacao.tipo;
  const mass = a?.peso ?? b?.peso_kg;
  const height = a?.altura;
  const cards = scoreItems.map(([name, score, description]) => `<div class="c"><div class="top"><span class="nm">${esc(name)}</span>${chip(scoreLabel(score),scoreKind(score))}</div><div class="big">${fmt(score,0)}<small> /100</small></div><div class="bar ${score <= 70 ? 'w' : ''}"><i style="width:${Math.max(0,Math.min(100,score))}%"></i></div><div class="d">${esc(description)}</div></div>`).join('');
  return { key:'summary', summary:true, chapter:'Resumo da avaliação', title:'Seu retrato de saúde e desempenho', body:`
    <div class="strip"><div><div class="k">Avaliado</div><div class="v">${esc(d.paciente.nome)}</div><div class="s">${d.paciente.sexo === 'M' ? 'Masculino' : 'Feminino'} · ${d.paciente.idade} anos</div></div><div><div class="k">Data</div><div class="v">${formatCalendarDate(d.avaliacao.data)}</div><div class="s">${esc(d.avaliacao.tipo)}</div></div><div><div class="k">Altura e peso</div><div class="v">${height == null ? '—' : `${fmt(height)} cm`} · ${mass == null ? '—' : `${fmt(mass)} kg`}</div><div class="s">Medidas no dia</div></div><div><div class="k">Perfil</div><div class="v" style="font-size:9pt">${esc(profile)}</div><div class="s">Atividade relatada</div></div></div>
    ${d.scores.global == null ? '' : `<div class="global"><div class="n">${fmt(d.scores.global,0)}<small>/100</small></div><div class="t"><b>Resultado global · ${scoreLabel(d.scores.global)}</b>Síntese das seis capacidades avaliadas. Cada uma mostra o que foi medido e como ficou.</div></div>`}
    <div class="dom">${cards}</div>
    ${box('beige','Como ler este relatório','Cada capítulo começa pelos números que mais importam, depois traz a leitura clínica e, no fim, os dados completos para consulta. As faixas comparam o resultado com a referência aplicável ao protocolo.')}
  ` };
}

function tocPage(entries: { chapter: string; title: string; description: string; page: number }[]): Page {
  return { key:'toc', summary:true, chapter:'Neste relatório', title:'Sumário', body:`<div class="toc">${entries.map((entry,index) => `<div class="row"><span class="nn">${index+1}</span><span class="tt">${esc(entry.title)}</span><span class="ds">${esc(entry.description)}</span><span class="pp">${entry.page}</span></div>`).join('')}</div>${box('beige','Ordem dos capítulos','A ordem acompanha a jornada da avaliação.')}` };
}

function vitalsPage(d: LaudoData): Page {
  const s: any = d.dados.sinais_vitais ?? {};
  const a: any = d.dados.antropometria ?? {};
  const b: any = d.dados.bioimpedancia ?? {};
  const fat = resolverPercentualGordura(d.avaliacao, a, b);
  const { result, anyResult } = anthropometryResults(a);
  const muscle = result('lee2000','martin1990','kerrMuscle1988');
  const bone = result('martinBone1991','rocha1975');
  const fatFreeMass = result('fatFreeMass','leanMass','chemicalFatFreeMass');
  const bmi = result('bmi');
  const healthRows = [
    ['Relação cintura/estatura',anyResult('waistHeightRatio')],
    ['Relação cintura/quadril',anyResult('waistHipRatio')],
    ['Índice de conicidade',conicityResult(a)],
    ['Índice córmico',anyResult('cormicIndex')],
  ].map(([label,item]: any) => [label,resultWithUnit(item)]);
  const mass = a.peso ?? b.peso_kg;
  const height = a.altura;
  const body = [
    val(s.pa_sistolica != null ? `${fmt(s.pa_sistolica,0)}/${fmt(s.pa_diastolica,0)}` : '—','mmHg','Pressão arterial'),
    val(s.fc_repouso,'bpm','FC de repouso'),
    val(s.spo2,'%','SpO₂'),
  ];
  return { key:'vitals', chapter:'Capítulo 1', title:'Dados vitais e corporais', description:'Sinais vitais, medidas gerais e contexto corporal', body:`
    <p class="lead">Os sinais vitais registram respostas fisiológicas em repouso. O resumo corporal reúne medidas gerais para contextualizar os demais resultados da avaliação.</p>
    <div class="kick">Em repouso</div><h2>Sinais vitais</h2>${vals(3,body)}${aiBox(d.analisesIA?.sinais_vitais)}
    <div class="sec"><div class="kick">Dados corporais</div><h2>Composição corporal</h2></div>
    <div class="body-composition-layout"><div class="body-silhouette"><img src="${image('img/silhueta.png')}" alt="Silhueta corporal"></div><div>
      ${vals(2,[val(fat.valor == null ? '—' : fmt(fat.valor),'%','Gordura corporal','dark'),val(muscle ? resultValue(muscle) : fmt(a.massa_muscular ?? b.massa_muscular_kg),'kg','Massa muscular','dark'),val(bone ? resultValue(bone) : fmt(a.massa_ossea),'kg','Massa óssea'),val(fatFreeMass ? resultValue(fatFreeMass) : fmt(a.massa_magra ?? b.massa_livre_gordura_kg),'kg','Massa livre de gordura'),val(fmt(b.agua_corporal_kg),'kg','Água corporal'),val(bmi ? resultValue(bmi) : fmt(a.imc ?? b.imc),'kg/m²','IMC')])}
    </div></div>
    <div class="sec"><h3>Indicadores de saúde</h3>${table(['Indicador','Resultado'],[
      ...healthRows,['Peso',mass == null ? null : `${fmt(mass)} kg`],['Estatura',height == null ? null : `${fmt(height)} cm`],
    ],'dense')}</div>
  `};
}

function bioPage(d: LaudoData): Page {
  const b: any = d.dados.bioimpedancia ?? {};
  const summary = resumoInterpretativoBioimpedancia(b);
  const lean = b.segmentar_magra ?? {}, fat = b.segmentar_gordura ?? {};
  const segments = [['Braço D','braco_dir'],['Braço E','braco_esq'],['Tronco','tronco'],['Perna D','perna_dir'],['Perna E','perna_esq']];
  const rows = (data: any) => segments.map(([label,key]) => [label,data[key]?.kg == null ? null : `${fmt(data[key].kg)} kg`,data[key]?.pct == null ? null : `${fmt(data[key].pct)}%`]);
  const asymmetries = (summary.assimetrias ?? []).map((item: any) => [item.componente ?? item.segmento,item.lado_maior ?? item.lado,item.assimetria_percentual == null ? null : `${fmt(item.assimetria_percentual)}%`,item.classificacao]);
  return { key:'bio', chapter:'Capítulo 2', title:'Bioimpedância', description:'Água corporal, composição segmentar e assimetrias', body:`
    <p class="lead">A bioimpedância estima a distribuição corporal por resistência elétrica. A leitura prioriza água corporal, massa magra, gordura e assimetrias entre segmentos.</p>
    ${vals(4,[val(b.peso_kg,'kg','Peso','dark'),val(b.massa_livre_gordura_kg,'kg','Massa livre de gordura','dark'),val(b.agua_corporal_kg,'kg','Água corporal'),val(summary.agua_corporal_percentual_peso == null ? '—' : fmt(summary.agua_corporal_percentual_peso),'%','Água / peso')])}
    <div style="height:2.6mm"></div>${vals(4,[val(b.imc,'','IMC','sm'),val(b.taxa_metabolica_basal_kcal,'kcal/dia','TMB','sm'),val(b.indice_apendicular,'','Índice apendicular','sm'),val(b.gordura_visceral_nivel,'nível','Gordura visceral','sm')])}
    ${b.observacoes ? box('beige','Nota de interpretação',String(b.observacoes)) : ''}
    <div class="two sec"><div><h3>Massa magra por segmento</h3>${table(['Segmento','Massa','Percentual'],rows(lean),'dense')}</div><div><h3>Gordura por segmento</h3>${table(['Segmento','Massa','Percentual'],rows(fat),'dense')}</div></div>
    ${asymmetries.length ? `<div class="sec"><h3>Assimetrias segmentares</h3>${table(['Componente','Lado maior','Assimetria','Classificação'],asymmetries,'dense')}</div>` : ''}
    ${aiBox(d.analisesIA?.bioimpedancia)}
  `};
}

function posturePage(d: LaudoData): Page {
  const p: any = d.dados.posturografia ?? {};
  const photos = [['foto_anterior','Anterior'],['foto_posterior','Posterior'],['foto_lateral_dir','Lateral D'],['foto_lateral_esq','Lateral E']]
    .filter(([key]) => p[key]).map(([key,label]) => `<figure><img src="${esc(p[key])}" alt="${label}"><figcaption>${label}</figcaption></figure>`).join('');
  return { key:'posture', chapter:'Capítulo 3', title:'Posturografia', description:'Registro fotográfico e análise do alinhamento', body:`
    <p class="lead">A posturografia registra o alinhamento corporal nas vistas anterior, posterior e lateral. A leitura identifica padrões para acompanhamento funcional.</p>
    <div class="photos">${photos}</div>
    ${aiBox(d.analisesIA?.posturografia)}
  `};
}

function thermographyPages(d: LaudoData): Page[] {
  const t: any = d.dados.termografia;
  const rois = Array.isArray(t?.rois) ? t.rois : [];
  const grouped = new Map<string, any>();
  for (const roi of rois) {
    const name = roi.regiao === 'Personalizada' ? roi.nome_personalizado : roi.regiao;
    if (!name) continue;
    grouped.set(name,{...(grouped.get(name) ?? {}),[roi.lado]:roi});
  }
  const rows = Array.from(grouped.entries()).map(([name,pair]: any) => {
    const delta = pair.D?.temp_media != null && pair.E?.temp_media != null ? Math.abs(Number(pair.D.temp_media)-Number(pair.E.temp_media)) : null;
    return [name,pair.D?.temp_media == null ? null : `${fmt(pair.D.temp_media)} °C`,pair.E?.temp_media == null ? null : `${fmt(pair.E.temp_media)} °C`,delta == null ? null : `${fmt(delta,1)} °C`,pair.D?.situacao ?? pair.E?.situacao ?? null];
  });
  const explicitViews = [
    { url:t?.foto_anterior, label:'Anterior' },
    { url:t?.foto_posterior, label:'Posterior' },
    { url:t?.foto_lateral_dir, label:'Lateral direita' },
    { url:t?.foto_lateral_esq, label:'Lateral esquerda' },
  ].filter(item => item.url);
  const complementaryViews = (Array.isArray(t?.imagens_complementares) ? t.imagens_complementares : [])
    .map((item: any,index: number) => ({ url:item?.url, label:item?.titulo || `Imagem complementar ${index+1}` }))
    .filter((item: any) => item.url);
  const views = [...explicitViews,...complementaryViews]
    .filter((item,index,items) => items.findIndex(candidate => candidate.url === item.url && candidate.label === item.label) === index)
    .slice(0,4);
  const primary = views.slice(0,2);
  const additional = views.slice(2,4);
  const frames = (items: {url:string;label:string}[]) => items.map(({url,label}) => `<figure><img src="${esc(url)}" style="width:100%;height:76mm;object-fit:contain;border:1px solid var(--line);border-radius:3mm;background:var(--field)" alt="${esc(label)}"><figcaption style="font-size:7.6pt;color:var(--muted);text-align:center;margin-top:1mm">${esc(label)}</figcaption></figure>`).join('');
  const explicitScale = t?.escala_temperatura_min != null && t?.escala_temperatura_max != null;
  const pages: Page[] = [{ key:'thermography', chapter:'Capítulo 4', title:'Termografia', description:'Imagens termográficas e regiões analisadas', body:`
    <p class="lead">A termografia registra a temperatura superficial da pele e auxilia a comparação entre regiões. A interpretação usa exclusivamente os registros e classificações fornecidos pelo exame.</p>
    <div class="two">${frames(primary)}</div>
    ${explicitScale ? `<div style="margin-top:2mm"><div style="height:3.4mm;border-radius:2mm;background:linear-gradient(90deg,#2B3A8F,#3B86C4,#1FA37A,#E5A02B,#C8503A,#8E2A22)"></div><div style="display:flex;justify-content:space-between;font-size:7pt;color:var(--muted)"><span>${fmt(t.escala_temperatura_min)} °C</span><span>${fmt(t.escala_temperatura_max)} °C</span></div></div>` : ''}
    ${rows.length ? `<div class="sec"><h3>Regiões analisadas</h3>${table(['Região','Direito','Esquerdo','ΔT','Situação'],rows,'dense')}</div>` : ''}
    ${aiBox(d.analisesIA?.termografia)}
  `}];
  if (additional.length) pages.push({ key:'thermography-extra', chapter:'Capítulo 4', title:'Termografia', continuation:true, body:`<div class="kick">Documentação do exame</div><h2>Vistas complementares</h2><div class="two">${frames(additional)}</div>` });
  return pages;
}

function anthropometryPages(d: LaudoData): Page[] {
  const row: any = d.dados.antropometria ?? {};
  const snapshot: any = row.resultados_v2;
  if (!snapshot) {
    return [{ key:'anthropometry', chapter:'Capítulo 5', title:'Antropometria', description:'Medidas corporais, composição e proporcionalidade', body:`
      <p class="lead">A antropometria descreve dimensões, proporções e composição corporal estimada a partir de medidas padronizadas.</p>
      ${vals(3,[val(row.percentual_gordura,'%','Gordura corporal','dark'),val(row.massa_muscular,'kg','Massa muscular','dark'),val(row.massa_ossea,'kg','Massa óssea'),val(row.imc,'','IMC'),val(row.peso,'kg','Massa corporal'),val(row.massa_adiposa,'kg','Massa adiposa')])}
      ${aiBox(d.analisesIA?.antropometria)}
    `}];
  }
  const measurements = snapshot.measurements ?? {};
  const { selected, result, anyResult } = anthropometryResults(row);
  const measure = (id: string) => measurements[id]?.value;
  const soma = snapshot.somatotype ?? {};
  const somatoClass = [soma.endomorphy,soma.mesomorphy,soma.ectomorphy].every(value => num(value) != null)
    ? classifySomatotype(Number(soma.endomorphy),Number(soma.mesomorphy),Number(soma.ectomorphy))
    : soma.classification;
  const fat = result('fatPercent');
  const muscle = result('lee2000','martin1990','kerrMuscle1988');
  const bone = result('martinBone1991','rocha1975');
  const adipose = result('kerrAdipose1988','fatMass');
  const musclePct = result('lee2000Percent','martin1990Percent','kerrMuscle1988Percent');
  const bonePct = result('martinBone1991Percent','rocha1975Percent');
  const adiposePct = result('kerrAdipose1988Percent','fatPercent');
  const tissue = [num(adiposePct?.value),num(musclePct?.value),num(bonePct?.value)];
  const tissueValid = tissue.every(value => value != null && value >= 0);
  const subtotal = tissueValid ? tissue.reduce<number>((sum,value) => sum + Number(value),0) : 0;
  const tissueValues = tissueValid ? [...tissue.map(Number),Math.max(0,100-subtotal)] : [];
  const tissueLabels = ['Adiposa','Muscular','Óssea','Residual'];
  const tissueColors = ['#b75b6b','#168b76','#6686a8','#d6b66d'];
  const tissueBar = tissueValues.length ? `<div style="height:5mm;border-radius:3mm;overflow:hidden;display:flex">${tissueValues.map((value,index) => `<i style="display:block;width:${value}%;background:${tissueColors[index]}"></i>`).join('')}</div><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:2mm;margin-top:2mm">${tissueLabels.map((label,index) => `<div style="font-size:7pt;color:var(--muted)"><i style="display:inline-block;width:2mm;height:2mm;background:${tissueColors[index]};border-radius:.6mm"></i> ${label}<b style="display:block;font-size:10pt;color:var(--ink)">${fmt(tissueValues[index])}%</b></div>`).join('')}</div>` : '';
  const healthRows = [
    ['IMC',anyResult('bmiClassification','bmi')],['Relação cintura/estatura',anyResult('waistHeightRatio')],['Relação cintura/quadril',anyResult('waistHipRatio')],['Índice de conicidade',conicityResult(row)],['Índice córmico',anyResult('cormicIndex')],
  ].map(([label,item]: any) => [label,resultWithUnit(item)]);
  const summary: Page = { key:'anthropometry', chapter:'Capítulo 5', title:'Antropometria', description:'Medidas corporais, composição e proporcionalidade', body:`
    <p class="lead">A antropometria descreve dimensões, proporções e composição corporal estimada a partir de medidas padronizadas. O resumo apresenta os principais resultados para leitura do paciente.</p>
    <div class="kick">Os principais resultados</div><h2>Resumo corporal</h2>
    ${vals(6,[val(resultValue(fat),'%','Gordura corporal','dark'),val(resultValue(muscle),'kg','Massa muscular','dark'),val(resultValue(bone),'kg','Massa óssea'),val(resultValue(result('bmi')),'','IMC'),val(fmt(measure('mass')),'kg','Massa corporal'),val(resultValue(adipose),'kg','Massa adiposa')])}
    <div style="display:grid;grid-template-columns:39mm 1fr;gap:5mm;align-items:center;margin-top:5mm"><div style="text-align:center"><img src="${image('img/corpo.png')}" style="width:37mm;height:76mm;object-fit:contain" alt="Perfil corporal"><div style="font-size:7pt;color:var(--muted);text-transform:uppercase">Perfil corporal</div><b style="font-size:11pt">${esc(somatoClass ?? 'Não calculado')}</b></div><div><h3>Composição corporal estimada</h3>${tissueBar}<div style="margin-top:4mm">${vals(3,[val(fmt(soma.endomorphy),'','Endomorfia','xs'),val(fmt(soma.mesomorphy),'','Mesomorfia','xs'),val(fmt(soma.ectomorphy),'','Ectomorfia','xs')])}</div></div></div>
    <div class="sec"><h3>Indicadores de saúde e proporcionalidade</h3>${table(['Indicador','Resultado'],healthRows,'dense')}</div>
    <p style="font-size:7.4pt;color:var(--muted);margin-top:3mm">As massas são estimativas antropométricas e não equivalem à mensuração por DXA.</p>
  `};
  const measurementRows = MEASUREMENTS.map(definition => {
    const current = measurements[definition.id];
    if (!current || current.value == null) return null;
    return [definition.label,`${fmt(current.value)} ${definition.unit}`,current.readings?.filter((value: unknown) => value != null).map((value: unknown) => fmt(value)).join(' · ') || null];
  }).filter(Boolean) as unknown[][];
  const midpoint = Math.ceil(measurementRows.length / 2);
  const measurementsPage: Page = { key:'anthropometry-measures', chapter:'Capítulo 5', title:'Antropometria', continuation:true, body:`
    <div class="strip"><div><div class="k">Data da coleta</div><div class="v">${esc(snapshot.calculatedAt ?? d.avaliacao.data)}</div></div><div><div class="k">Protocolo</div><div class="v">${esc(row.registro_v2?.collectionProtocol ?? 'ISAK')}</div></div><div><div class="k">Avaliador</div><div class="v">${esc(d.avaliador.nome)}</div></div><div><div class="k">Medidas</div><div class="v">${measurementRows.length}</div></div></div>
    <div class="kick" style="margin-top:5mm">Coleta</div><h2>Medidas coletadas</h2><div class="two"><div>${table(['Medida','Resultado','Leituras'],measurementRows.slice(0,midpoint),'tiny')}</div><div>${table(['Medida','Resultado','Leituras'],measurementRows.slice(midpoint),'tiny')}</div></div>
  `};
  const corrected = selected.filter((item: any) => /corrected|corrigid/i.test(`${item.id} ${item.label}`));
  const firstResults = selected.filter((item: any) => !corrected.includes(item)).slice(0,12);
  const detailOne: Page = { key:'anthropometry-results-a', chapter:'Capítulo 5', title:'Antropometria', continuation:true, body:`
    ${corrected.length ? `<div class="kick">Resultados derivados</div><h2>Perímetros corrigidos</h2><p class="lead">Os perímetros corrigidos ajudam a representar a muscularidade dos segmentos ao descontar a contribuição estimada da dobra cutânea correspondente.</p>
    ${table(['Resultado','Valor'],corrected.map((item: any) => [item.label,`${fmt(item.value)} ${item.unit ?? ''}`]),'dense')}` : ''}
    ${firstResults.length ? `<div class="sec"><div class="kick">Métodos selecionados</div><h2>Resultados</h2>${table(['Resultado','Valor'],firstResults.map((item: any) => [item.label,`${fmt(item.value)} ${item.unit ?? ''}`]),'dense')}</div>` : ''}
  `};
  const remaining = selected.filter((item: any) => !corrected.includes(item)).slice(12);
  const detailTwo: Page = { key:'anthropometry-results-b', chapter:'Capítulo 5', title:'Antropometria', continuation:true, body:`<div class="kick">Resultados selecionados</div><h2>Composição e proporcionalidade</h2><div class="two"><div>${table(['Resultado','Valor'],remaining.slice(0,Math.ceil(remaining.length/2)).map((item: any) => [item.label,`${fmt(item.value)} ${item.unit ?? ''}`]),'micro')}</div><div>${table(['Resultado','Valor'],remaining.slice(Math.ceil(remaining.length/2)).map((item: any) => [item.label,`${fmt(item.value)} ${item.unit ?? ''}`]),'micro')}</div></div>`};
  const phantomRows = (Array.isArray(snapshot.phantom) ? snapshot.phantom : [])
    .filter((item: any) => item?.selected !== false && num(item?.value) != null)
    .slice(0,22);
  const phantomBars = phantomRows.map((item: any) => {
    const value = Math.max(-5,Math.min(5,Number(item.value)));
    const width = Math.abs(value) / 5 * 48;
    return `<div style="display:grid;grid-template-columns:55mm 1fr 15mm;gap:3mm;align-items:center;padding:.8mm 0;border-bottom:1px solid var(--line);font-size:7.5pt"><span>${esc(item.label)}</span><span style="height:2.4mm;background:#edf0ee;position:relative"><i style="position:absolute;left:50%;top:-.7mm;bottom:-.7mm;width:1px;background:var(--line)"></i><i style="position:absolute;${value >= 0 ? 'left:50%' : `right:50%`};width:${width}%;height:2.4mm;background:${value >= 0 ? 'var(--green)' : 'var(--z2)'}"></i></span><b style="text-align:right">${fmt(item.value)}</b></div>`;
  }).join('');
  const phantom: Page = { key:'anthropometry-phantom', chapter:'Capítulo 5', title:'Proporcionalidade Phantom', body:`
    ${box('beige','O que é o modelo Phantom?','O Phantom é uma referência humana conceitual e unissex, com proporções padronizadas. Ele permite comparar medidas corporais após o ajuste para uma estatura geométrica comum, facilitando a análise de proporcionalidade entre pessoas de tamanhos diferentes.')}
    <div class="sec"><h3>Desvios proporcionais</h3>${phantomBars || '<p class="muted">Resultados Phantom não disponíveis nesta coleta.</p>'}</div>
  `};
  const xPoint = num(soma.x) ?? 0, yPoint = num(soma.y) ?? 0;
  const px = 50 + Math.max(-10,Math.min(10,xPoint))/20*74;
  const py = 84 - (Math.max(-12,Math.min(18,yPoint))+12)/30*66;
  const somatoAge = num(snapshot.context?.age) ?? d.paciente.idade;
  const somato: Page = { key:'anthropometry-somato', chapter:'Capítulo 5', title:'Somatotipo e somatocarta', body:`
    <div class="kick">Somatocarta Heath-Carter</div><h2>Equilíbrio entre os três componentes</h2>
    <div class="somato-layout"><div class="somato-chart"><svg role="img" aria-label="Somatocarta Heath-Carter" viewBox="0 0 120 100">
      <path d="M60 7 L9 87 Q60 101 111 87 Z" fill="#f8faf8" stroke="#b9c7c1" stroke-width=".8"/>
      <path d="M60 7 L60 87 L9 87 Z" fill="#f8e9e8" opacity=".9"/><path d="M60 7 L111 87 L60 87 Z" fill="#e5f3ee" opacity=".95"/><path d="M60 7 L34 87 L86 87 Z" fill="#edf4ea" opacity=".95"/>
      <path d="M60 7 L60 87 M9 87 H111 M23 66 Q60 79 97 66 M32 47 Q60 57 88 47 M43 28 Q60 34 77 28" fill="none" stroke="#b9c7c1" stroke-width=".65"/>
      <path d="M34 87 L60 7 L86 87" fill="none" stroke="#d6ddd9" stroke-width=".55" stroke-dasharray="2 1.5"/>
      <text x="60" y="5" text-anchor="middle" font-size="4.2" font-weight="700" fill="#14724F">MESOMORFIA</text><text x="4" y="96" font-size="4.2" font-weight="700" fill="#9C3322">ENDOMORFIA</text><text x="86" y="96" font-size="4.2" font-weight="700" fill="#14724F">ECTOMORFIA</text>
      <circle cx="${px}" cy="${py}" r="6" fill="#1D9E75" opacity=".16"/><circle cx="${px}" cy="${py}" r="3.1" fill="#1D9E75" stroke="#fff" stroke-width="1.4"/><text x="${Math.min(106,px+5)}" y="${Math.max(10,py-4)}" font-size="3.7" font-weight="700" fill="#14724F">Avaliado</text>
    </svg></div><div class="somato-summary"><div class="k">Classificação</div><div class="profile">${esc(somatoClass ?? 'Não calculado')}</div>${vals(3,[val(fmt(soma.endomorphy),'','Endo','xs'),val(fmt(soma.mesomorphy),'','Meso','xs'),val(fmt(soma.ectomorphy),'','Ecto','xs')])}<div class="meta"><span>Idade</span><b>${somatoAge == null ? '—' : `${fmt(somatoAge,0)} anos`}</b><span>Sexo utilizado</span><b>${esc(snapshot.context?.sex ?? d.paciente.sexo)}</b><span>Coordenadas</span><b>X ${fmt(xPoint)} · Y ${fmt(yPoint)}</b></div></div></div>
    <div class="sec"><div class="kick">Legenda visual dos perfis corporais</div><img data-somatotype-reference="true" src="${image('img/somato-legenda.jpg')}" style="width:100%;height:61mm;object-fit:contain;border:1px solid var(--line);border-radius:3mm;margin-top:2mm" alt="Referência visual dos somatotipos"></div>
    <div class="sec"><h3>Contexto da coleta</h3>${table(['Item','Registro'],[['Protocolo',row.registro_v2?.collectionProtocol ?? 'ISAK'],['Sexo utilizado',snapshot.context?.sex ?? d.paciente.sexo],['Idade',somatoAge == null ? null : `${fmt(somatoAge,0)} anos`],['Classificação',somatoClass]],'dense')}</div>
  `};
  const conclusion: Page = { key:'anthropometry-conclusion', chapter:'Capítulo 5', title:'Conclusão da antropometria', body:`<div class="kick">Leitura profissional</div><h2>Conclusão</h2>${aiBox(d.analisesIA?.antropometria) || box('beige','Análise clínica','Conclusão profissional não registrada.')}`};
  return [
    summary,
    ...(measurementRows.length ? [measurementsPage] : []),
    ...(corrected.length || firstResults.length ? [detailOne] : []),
    ...(remaining.length ? [detailTwo] : []),
    ...(phantomRows.length ? [phantom] : []),
    ...(num(soma.x) != null && num(soma.y) != null && selected.some((item: { methodId: string }) => item.methodId === 'heathCarter') ? [somato] : []),
    conclusion,
  ];
}

const jumpNames: Record<string,string> = { sj:'Squat Jump (SJ)',cmj:'Countermovement Jump (CMJ)',dj:'Drop Jump (DJ)',vj:'Vertical Jump (VJ)',unilateral_d:'CMJ unilateral direito',unilateral_e:'CMJ unilateral esquerdo',repetidos:'Saltos repetidos' };
function jumpAndFlexPages(d: LaudoData): Page[] {
  const jump: any = d.dados.jump_test;
  const flex: any = d.dados.flexibilidade;
  const pages: Page[] = [];
  if (jump) {
    const trials = (jump.tentativas ?? []).filter((trial: any) => trial.status === 'valida' || !trial.status);
    const protocols = Array.from(new Set(trials.map((trial: any) => trial.protocolo))) as string[];
    const stats = protocols.map(protocol => {
      const current = trials.filter((trial: any) => trial.protocolo === protocol);
      const best = current.reduce((winner: any,trial: any) => !winner || Number(trial.altura_cm) > Number(winner.altura_cm) ? trial : winner,null);
      return { protocol,current,best };
    });
    let computedJump: ReturnType<typeof jumpSummary> | null = null;
    try { computedJump = jumpSummary(jump); } catch { computedJump = null; }
    const eur = jump.eur_altura ?? jump.eur ?? computedJump?.eur_altura;
    const eurPower = jump.eur_potencia ?? computedJump?.eur_potencia;
    const eurProtocol = jump.eur_protocolo ?? computedJump?.eur_protocolo;
    const asymmetry = jump.assimetria_altura_pct ?? jump.assimetria_pct ?? computedJump?.assimetria_altura_percent;
    const primary = ['sj','cmj','dj','vj'].map(protocol => stats.find(item => item.protocol === protocol));
    const mainStats = stats.filter(item => ['sj','cmj','dj','vj'].includes(item.protocol));
    const extraStats = stats.filter(item => !['sj','cmj','dj','vj'].includes(item.protocol));
    const tablesFor = (items: typeof stats) => items.map(item => `<h3>${esc(jumpNames[item.protocol] ?? item.protocol)}</h3>${table(['Salto','Altura','Voo','Contato','Potência','RSI m/s'],item.current.map((trial: any,index: number) => [index+1,trial.altura_cm == null ? null : `${fmt(trial.altura_cm)} cm`,trial.voo_ms == null ? null : `${fmt(trial.voo_ms,0)} ms`,trial.contato_ms == null ? null : `${fmt(trial.contato_ms,0)} ms`,trial.potencia_w == null ? null : `${fmt(trial.potencia_w,0)} W`,trial.rsi == null ? null : fmt(trial.rsi)]),'tiny')}`).join('');
    pages.push({ key:'jump', chapter:'Capítulo 6', title:'Jump Test', description:'Força explosiva, potência, reatividade e ciclo alongamento-encurtamento', body:`
      <p class="lead">Os testes de salto avaliam potência, ciclo alongamento-encurtamento, força reativa e diferenças entre membros, conforme os protocolos realizados.</p>
      <div class="kick">Melhores saltos</div><h2>Resumo</h2>${vals(4,primary.map(item => val(item?.best?.altura_cm,'cm',item ? jumpNames[item.protocol] : 'Não realizado',item?.protocol === 'cmj' ? 'dark' : '')))}
      <div style="height:2.6mm"></div>${vals(4,[val(eur == null ? '—' : fmt(eur),'',`EUR altura${eurProtocol ? ` · ${String(eurProtocol).toUpperCase()}/SJ` : ''}`,'sm'),val(eurPower == null ? '—' : fmt(eurPower),'','EUR potência','sm'),val(asymmetry == null ? '—' : fmt(asymmetry),'%','Assimetria','sm'),val(jump.altura_queda_cm,'cm','Altura do Drop Jump','sm')])}
      ${jump.observacoes ? box('beige','Nota técnica',String(jump.observacoes)) : ''}
      <div class="sec"><div class="kick">Tentativas por protocolo</div>${tablesFor(mainStats)}</div>
    `});
    if (extraStats.length) pages.push({ key:'jump-extra', chapter:'Capítulo 6', title:'Jump Test', continuation:true, body:`<div class="kick">Protocolos complementares</div><h2>Resultados registrados</h2>${tablesFor(extraStats)}` });
  }
  if (jump || flex) {
    pages.push({ key:'jump-flex', chapter: jump ? 'Capítulos 6 e 7' : 'Capítulo 7', title: jump ? 'Jump Test e Flexibilidade' : 'Flexibilidade', description: flex ? 'Análises clínicas e mobilidade da cadeia posterior' : 'Análise clínica dos saltos', body:`
      ${jump ? `<div class="kick">Jump Test</div><h2>Análise clínica</h2>${aiBox(d.analisesIA?.jump_test) || box('beige','Análise clínica','Análise não registrada.')}` : ''}
      ${flex ? `<div class="sec"><div class="kick">Flexibilidade e mobilidade</div><h2>Banco de Wells</h2><p class="lead">O Banco de Wells avalia a flexibilidade da cadeia posterior; o Lunge Test descreve a dorsiflexão do tornozelo em carga.</p>${vals(4,[val(flex.tentativa_1,'cm','Tentativa 1'),val(flex.tentativa_2,'cm','Tentativa 2'),val(flex.tentativa_3,'cm','Tentativa 3'),val(flex.melhor_resultado,'cm',`Melhor · ${flex.classificacao ?? '—'}`,'dark')])}${flex.lunge_dir_graus != null || flex.lunge_esq_graus != null || flex.lunge_dir_cm != null || flex.lunge_esq_cm != null ? `<div class="sec"><h2>Lunge Test bilateral</h2>${vals(4,[val(flex.lunge_dir_graus,'°',`Ângulo direito · ${flex.lunge_dir_classificacao ?? '—'}`,'dark'),val(flex.lunge_esq_graus,'°',`Ângulo esquerdo · ${flex.lunge_esq_classificacao ?? '—'}`),val(flex.lunge_diferenca_graus,'°','Diferença angular'),val(flex.lunge_assimetria_pct,'%','Assimetria angular')])}${flex.lunge_dir_cm != null || flex.lunge_esq_cm != null ? `<div style="margin-top:2.6mm">${vals(2,[val(flex.lunge_dir_cm,'cm','Hálux-parede direito'),val(flex.lunge_esq_cm,'cm','Hálux-parede esquerdo')])}</div>` : ''}<p style="font-size:7.2pt;color:var(--muted);margin-top:1.5mm">O ângulo é a medida principal. A distância do hálux à parede é complementar e não é convertida automaticamente em graus.</p></div>` : ''}<p style="font-size:7.6pt;color:var(--muted);margin-top:2mm">Protocolos: Banco de Wells (ACSM) e Weight-Bearing Lunge Test angular e por distância.</p>${aiBox(d.analisesIA?.flexibilidade)}</div>` : ''}
    `});
  }
  return pages;
}

function forcePages(d: LaudoData): Page[] {
  const f: any = d.dados.forca;
  if (!f) return [];
  const tests = Array.isArray(f.tracao_testes) && f.tracao_testes.length ? f.tracao_testes : (f.sptech_testes ?? []);
  const first = tests.slice(0,5), remainder = tests.slice(5);
  const testRows = (items: any[]) => items.map((test: any) => [
    test.musculo ?? `${test.articulacao ?? ''} — ${test.movimento ?? ''}`,
    test.lado_d?.fim_kgf ?? test.lado_d?.kgf,
    test.lado_e?.fim_kgf ?? test.lado_e?.kgf,
    test.lado_d?.rm1_kg,
    test.lado_e?.rm1_kg,
    test.assimetria_pct == null ? null : `${fmt(test.assimetria_pct)}%`,
    test.classificacao_assimetria,
  ]);
  const relationRows = (f.sptech_relacoes ?? []).map((item: any) => [item.descricao,item.percentual == null ? null : `${fmt(item.percentual)}%`]);
  const pages: Page[] = [{ key:'force', chapter:'Capítulo 8', title:'Força e assimetrias', description:'Preensão, dinamometria e equilíbrio entre lados', body:`
    <p class="lead">A dinamometria quantifica a capacidade de produzir força e compara lados e segmentos. Os resultados ajudam a identificar equilíbrio funcional e orientar o treinamento.</p>
    <div class="kick">Força de preensão</div><h2>Resultados principais</h2>${vals(4,[val(f.preensao_dir_kgf,'kgf','Lado direito','dark'),val(f.preensao_esq_kgf,'kgf','Lado esquerdo'),val(f.forca_relativa_dir,'kgf/kg','Força relativa D'),val(f.assimetria_percent,'%','Assimetria')])}
    ${relationRows.length ? `<div class="sec"><h3>Relações musculares</h3>${table(['Relação','Resultado'],relationRows,'dense')}</div>` : ''}
    ${first.length ? `<div class="sec"><h3>Dinamometria por segmento</h3>${table(['Teste','Direito','Esquerdo','1RM D','1RM E','Assimetria','Situação'],testRows(first),'dense')}</div>` : ''}
  `}];
  for (let index=0; index<remainder.length; index+=7) {
    const chunk = remainder.slice(index,index+7);
    pages.push({ key:`force-${index/7+2}`, chapter:'Capítulo 8', title:'Força e assimetrias', continuation:true, body:`<div class="kick">Dinamometria por segmento</div><h2>Demais grupos avaliados</h2>${table(['Teste','Direito','Esquerdo','1RM D','1RM E','Assimetria','Situação'],testRows(chunk),'dense')}${index+7 >= remainder.length ? aiBox(d.analisesIA?.forca) : ''}${index+7 >= remainder.length && analysisText(d.analisesIA?.forca) ? box('alert','Ponto de atenção',(d.analisesIA?.forca?.alertas ?? []).join('\n')) : ''}`});
  }
  if (!remainder.length) pages[0].body += aiBox(d.analisesIA?.forca);
  return pages;
}

function rmlPage(d: LaudoData): Page {
  const r: any = d.dados.rml ?? {};
  const rows = [
    ['Flexão de braço',r.mmss_reps,'reps',r.mmss_classificacao],['Abdominal 1 min',r.abd_1min_reps,'reps',r.abd_1min_classificacao],['Prancha',r.abd_prancha_seg,'seg',r.abd_prancha_classificacao],['Agachamento',r.mmii_agach_reps,'reps',r.mmii_agach_classificacao],['Wall sit',r.mmii_wallsit_seg,'seg',r.mmii_wallsit_classificacao],
    ['Heel-Rise direito',r.heel_raise_dir_reps,'reps',r.heel_raise_dir_classificacao],['Heel-Rise esquerdo',r.heel_raise_esq_reps,'reps',r.heel_raise_esq_classificacao],
  ];
  return { key:'rml', chapter:'Capítulo 9', title:'Resistência muscular (RML)', description:'Resistência de membros superiores, core e membros inferiores', body:`
    <p class="lead">A avaliação de resistência muscular localizada descreve a capacidade de membros superiores, core e membros inferiores sustentarem esforços repetidos ou prolongados.</p>
    <div class="kick">Resultados</div><h2>Desempenho por teste</h2>${vals(5,rows.map(([label,value,unit,status],index) => val(value,unit as string,`${label} · ${status ?? '—'}`,index === 0 ? 'dark' : '')))}
    <div class="sec"><h3>Classificação</h3>${table(['Teste','Resultado','Unidade','Classificação'],rows,'dense')}</div>
    ${r.heel_raise_dir_reps != null || r.heel_raise_esq_reps != null ? `<div class="sec"><h3>Single-Leg Heel-Rise Test</h3>${vals(3,[val(r.heel_raise_dir_mediana,'reps','Mediana esperada D'),val(r.heel_raise_esq_mediana,'reps','Mediana esperada E'),val(r.heel_raise_assimetria_pct,'%','Diferença bilateral')])}<p class="lead">Comparação por sexo e década etária; a diferença entre lados é descritiva e não constitui diagnóstico.</p></div>` : ''}
    ${aiBox(d.analisesIA?.rml)}
  `};
}

function cardioPages(d: LaudoData): Page[] {
  const c: any = d.dados.cardiorrespiratorio ?? {};
  const zones = c.zonas ?? {};
  const zoneRows = [1,2,3,4,5].map(index => {
    const zone = zones[`z${index}`] ?? {};
    const labels = ['Regenerativo','Base aeróbica','Ritmo de prova','Limiar','VO₂máx'];
    return [`Z${index} · ${labels[index-1]}`,zone.min == null ? null : `${zone.min}-${zone.max} bpm`,zone.velocidade_min == null ? null : `${fmt(zone.velocidade_min)}-${fmt(zone.velocidade_max)} km/h`];
  });
  const recovery = c.recuperacao_fc ?? c.recuperacao ?? {};
  const friend = c.referencia_friend;
  const friendPredicted = num(friend?.predictedVo2 ?? friend?.previsto);
  const friendPercent = num(friend?.percentPredicted ?? friend?.percentual_previsto);
  const friendBand = friend?.approximateBand ?? friend?.faixa_aproximada;
  const friendBandText = friendBand && num(friendBand.min) != null && num(friendBand.max) != null
    ? `${fmt(friendBand.min)}-${fmt(friendBand.max)} ml/kg/min`
    : typeof friend?.faixa === 'string' && friend.faixa.trim() ? friend.faixa : '—';
  const friendInterpretation = friendInterpretationLabel(friend?.interpretation) ?? friend?.interpretacao;
  const first: Page = { key:'cardio', chapter:'Capítulo 10', title:'Cardiorrespiratório', description:'VO₂máx, recuperação da frequência cardíaca e limiares', body:`
    <p class="lead">O teste cardiorrespiratório avalia a resposta ao esforço, o VO₂máx e os limiares. A partir dos resultados, podem ser definidas zonas individualizadas de treinamento.</p>
    <div class="kick">Seus números principais</div><h2>Capacidade aeróbica</h2>${vals(5,[val(c.vo2max,'ml/kg/min','VO₂máx','dark'),val(c.fc_max,'bpm','FC máxima'),val(c.fc_limiar,'bpm','FC no limiar'),val(c.vam,'km/h','VAM'),val(c.l2,'km/h','Limiar 2')])}
    ${friendPredicted != null ? box('green','Comparação FRIEND',`VO₂ previsto: ${fmt(friendPredicted)} ml/kg/min. Percentual do previsto: ${friendPercent == null ? '—' : `${fmt(friendPercent)}%`}. Faixa aproximada: ${friendBandText}.${friendInterpretation ? ` ${friendInterpretation}.` : ''}`) : ''}
    <div class="sec"><h3>Recuperação da FC</h3>${table(['Tempo','10 s','30 s','60 s'],[['Δ FC',recovery.s10 ?? recovery.fc_10s,recovery.s30 ?? recovery.fc_30s,recovery.s60 ?? recovery.fc_60s]],'dense')}</div>
    <div class="sec"><h3>Zonas por limiar ventilatório</h3>${table(['Zona','Frequência cardíaca','Velocidade'],zoneRows,'dense')}</div>
  `};
  const second: Page = { key:'cardio-zones', chapter:'Capítulo 10', title:'Cardiorrespiratório', continuation:true, body:`
    <div class="kick">Zonas de treinamento</div><h2>Intensidades individualizadas</h2>
    <div style="height:8mm;border-radius:2mm;overflow:hidden;display:flex;margin:3mm 0">${[1,2,3,4,5].map(index => `<i style="display:block;flex:1;background:var(--z${index})"></i>`).join('')}</div>
    ${table(['Zona','Frequência cardíaca','Velocidade'],zoneRows)}
    ${aiBox(d.analisesIA?.cardiorrespiratorio)}
  `};
  return [first,second];
}

function biomechPages(d: LaudoData): Page[] {
  const b: any = d.dados.biomecanica_corrida;
  if (!b) return [];
  const metrics = b.metricas ?? {}, angles: any = normalizarReferenciasBiomecanica(b.angulos ?? {});
  const frame = b.foto_frame_url ?? b.frame_url ?? b.graficos?.foto_frame_url ?? b.graficos?.frame_url ?? b.graficos?.frame ?? image('img/biomec.jpg');
  const video = b.link_video ?? b.video_url ?? b.link_cinematica;
  const posteriorVideo = b.link_video_posterior ?? b.video_posterior_url;
  const metricCards = [
    ['Tempo de voo',metrics.tempo_voo_s,'s'],['Contato no solo',metrics.tempo_contato_solo_s,'s'],['Frequência',metrics.frequencia_passos_ppm,'passos/min'],['Comprimento do passo',metrics.comprimento_passo_m,'m'],['Comprimento da passada',metrics.comprimento_passada_m,'m'],['Fator de esforço',metrics.fator_esforco_pct,'%'],
  ];
  const labels: Record<string,string> = { cabeca:'Alinhamento da cabeça',tronco:'Posicionamento do tronco',aterrissagem_passada:'Aterrissagem da passada',joelho_frente_contato:'Joelho da frente no contato',joelho_posterior_contato:'Joelho posterior no contato',bracos:'Posição dos braços',queda_pelve_esq:'Queda da pelve - esquerdo',queda_pelve_dir:'Queda da pelve - direito',alinhamento_joelho_esq:'Alinhamento do joelho esquerdo',alinhamento_joelho_dir:'Alinhamento do joelho direito',pronacao_supinacao_esq:'Pronação/supinação esquerda',pronacao_supinacao_dir:'Pronação/supinação direita' };
  const ruler = (key: string, current: any, compact = false) => {
    const minimum = Number(current.ideal_min ?? 0), maximum = Number(current.ideal_max ?? 180), value = Number(current.valor ?? 0);
    const scaleMin = Math.min(0,minimum,value), scaleMax = Math.max(maximum,value,1), span = Math.max(1,scaleMax-scaleMin);
    const left = (minimum-scaleMin)/span*100, width=(maximum-minimum)/span*100, point=(value-scaleMin)/span*100;
    const status = current.classificacao === 'ideal' ? ['Dentro do ideal','ok'] : current.classificacao === 'atencao' ? ['Atenção','att'] : ['Fora do ideal','bad'];
    return `<div class="ruler${compact ? ' compact' : ''}"><div class="nm">${esc(labels[key] ?? key)}<span class="rg">Ideal: ${fmt(minimum)}° a ${fmt(maximum)}°</span></div><div class="track"><div class="ideal" style="left:${left}%;width:${width}%"></div><div class="mk ${status[1]}" style="left:${Math.max(2,Math.min(98,point))}%"></div></div><div class="val2">${fmt(value)}°<span class="chip ${status[1]}">${status[0]}</span></div></div>`;
  };
  const sagittalKeys = ['cabeca','tronco','aterrissagem_passada','joelho_frente_contato','joelho_posterior_contato','bracos'];
  const posteriorKeys = ['queda_pelve_esq','queda_pelve_dir','alinhamento_joelho_esq','alinhamento_joelho_dir','pronacao_supinacao_esq','pronacao_supinacao_dir'];
  const sagittalEntries = sagittalKeys.filter(key => angles[key]).map(key => [key,angles[key]] as [string,any]);
  const posteriorEntries = posteriorKeys.filter(key => angles[key]).map(key => [key,angles[key]] as [string,any]);
  const knownKeys = new Set([...sagittalKeys,...posteriorKeys]);
  for (const entry of Object.entries(angles) as [string,any][]) if (!knownKeys.has(entry[0])) posteriorEntries.push(entry);
  const pages: Page[] = [{ key:'biomech', chapter:'Capítulo 11', title:'Biomecânica da corrida', description:'Análise cinemática, métricas da passada e réguas angulares', body:`
    <p class="lead">A análise cinemática 2D observa ângulos, alinhamentos e fases da corrida para descrever o movimento e apoiar decisões técnicas de treinamento.</p>
    <div>${video ? `<a class="btn" href="${esc(video)}">Ver vídeo da análise · plano sagital</a>` : ''}${posteriorVideo ? `<a class="btn" href="${esc(posteriorVideo)}">Ver vídeo da análise · plano posterior</a>` : ''}</div>
    <div style="display:grid;grid-template-columns:72mm 1fr;gap:6mm;margin-top:5mm"><img src="${esc(frame)}" style="width:72mm;height:112mm;object-fit:contain;border:1px solid var(--line);border-radius:3mm;background:var(--field)" alt="Quadro de análise cinemática"><div>${vals(2,metricCards.map(([label,value,unit],index) => val(value,unit as string,label as string,index === 0 ? 'dark' : 'sm')))}</div></div>
    ${box('beige','Como ler as réguas','A faixa verde representa o intervalo de referência cadastrado. O marcador mostra o valor registrado na avaliação; a classificação exibida vem do sistema.')}
  `}];
  pages.push({ key:'biomech-rulers', chapter:'Capítulo 11', title:'Réguas angulares', body:`
    <div class="kick">Valor medido x faixa ideal</div><h2>Planos sagital e posterior</h2>
    <div class="angular-planes"><div><h3>Plano sagital</h3>${sagittalEntries.length ? sagittalEntries.map(([key,value]) => ruler(key,value,true)).join('') : '<p class="muted">Sem medidas registradas.</p>'}</div><div><h3>Plano posterior</h3>${posteriorEntries.length ? posteriorEntries.map(([key,value]) => ruler(key,value,true)).join('') : '<p class="muted">Sem medidas registradas.</p>'}</div></div>
    ${aiBox(d.analisesIA?.biomecanica_corrida)}
  `});
  return pages;
}

function optionalPlanPages(d: LaudoData): Page[] {
  const pages: Page[] = [];
  const action: any = d.analisesIA?.conclusao_global?.plano_acao;
  if (action && (Array.isArray(action.prioridades) || Array.isArray(action.acoes))) {
    const items = action.prioridades ?? action.acoes;
    pages.push({ key:'action-plan', chapter:'Plano complementar', title:'Plano de ação', description:'Prioridades definidas para acompanhamento', body:`<p class="lead">Plano complementar preservado conforme registrado no sistema.</p>${items.map((item: any,index: number) => box(index % 2 ? 'beige' : 'green',item.titulo ?? `Prioridade ${index+1}`,[item.acao,item.prazo].filter(Boolean).join(' · '))).join('')}`});
  }
  const nutrition: any = d.dados.plano_alimentar;
  if (nutrition) {
    pages.push({ key:'nutrition', chapter:'Plano complementar', title:'Plano alimentar', description:'Orientações alimentares registradas', body:`<p class="lead">Conteúdo complementar preservado conforme registrado no sistema.</p>${vals(4,[val(nutrition.calorias ?? nutrition.kcal,'kcal','Energia'),val(nutrition.proteina_g,'g','Proteína'),val(nutrition.carboidrato_g,'g','Carboidrato'),val(nutrition.gordura_g,'g','Gordura')])}${nutrition.orientacoes ? box('beige','Orientações',String(nutrition.orientacoes)) : ''}`});
  }
  return pages;
}

function conclusionPages(d: LaudoData): Page[] {
  const analysis: any = d.analisesIA?.conclusao_global;
  const text = analysisText(analysis);
  if (!text) return [];
  const parts = paragraphs(text);
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const pageParts: string[][] = [parts];
  if (totalLength > 3000 && parts.length > 1) {
    const first: string[] = [];
    const second: string[] = [];
    const target = totalLength / 2;
    let firstLength = 0;
    for (const part of parts) {
      if (!first.length || (firstLength < target && firstLength + part.length <= target * 1.12)) {
        first.push(part);
        firstLength += part.length;
      } else {
        second.push(part);
      }
    }
    if (second.length) pageParts.splice(0, 1, first, second);
  }
  return pageParts.map((pageParagraphs,index) => ({
    key:`conclusion-${index+1}`,
    chapter:'Capítulo 12',
    title:'Conclusão clínica',
    continuation:index > 0,
    description:index === 0 ? 'Síntese global integrada da avaliação' : undefined,
    body:`<div class="clinical-conclusion" data-clinical-conclusion="true"><div class="kick">Relatório global integrado${index ? ' · continuação' : ''}</div><div class="clinical-conclusion-text" data-clinical-conclusion-text="true">${pageParagraphs.map(paragraph => `<p>${esc(paragraph)}</p>`).join('')}</div></div>`,
  }));
}

function protocolPage(d: LaudoData): Page {
  const defaultProtocols: Record<string,string> = { sinais_vitais:'Diretrizes clínicas aplicáveis aos sinais vitais.',bioimpedancia:'Bioimpedância elétrica e análise segmentar.',posturografia:'Análise postural e alinhamento corporal.',termografia:'Protocolo TISEM e análise comparativa de regiões.',antropometria:'Protocolo ISAK.',jump_test:'Saltos VJ, SJ, CMJ e DJ.',flexibilidade:'Banco de Wells e Weight-Bearing Lunge Test bilateral.',forca:'Dinamometria isométrica e preensão palmar.',rml:'Testes validados de resistência muscular localizada, incluindo Single-Leg Heel-Rise Test bilateral.',cardiorrespiratorio:'Teste de VO₂máx, limiares e zonas de treinamento de Joe Friel.',biomecanica_corrida:'Análise cinemática 2D da corrida.' };
  const protocolOrder = ['sinais_vitais','bioimpedancia','posturografia','termografia','antropometria','jump_test','flexibilidade','forca','rml','cardiorrespiratorio','biomecanica_corrida'];
  const configured = d.pdfConfig?.protocolos ?? [];
  const items = configured.length
    ? [...configured].filter((item: any) => item.id !== 'anamnese').sort((a: any,b: any) => protocolOrder.indexOf(a.id)-protocolOrder.indexOf(b.id))
    : protocolOrder.filter(id => (d.modulos as any)[id]).map(id => ({id,label:(MODULOS_REFERENCIAS as any)[id] ?? id,texto:defaultProtocols[id]}));
  const contact = clinicContact(d);
  return { key:'protocols', chapter:'Anexo', title:'Protocolos utilizados', description:'Métodos e referências metodológicas da avaliação', body:`
    <div class="kick">Métodos</div><h2>Protocolos utilizados</h2>${table(['Protocolo','Aplicação'],items.map((item: any) => [item.label,item.texto]),'dense')}
    <div class="sig protocol-signatures"><div class="c"><div class="k">Profissional responsável</div><b>${esc(d.avaliador.nome)}</b><div>${esc(d.avaliador.conselho ?? d.avaliador.especialidade ?? 'Responsável pela avaliação')}</div></div><div class="c"><div class="k">Avaliado</div><b>${esc(d.paciente.nome)}</b><div>CPF: ${esc(cpf(d.paciente.cpf))}</div></div></div>
    ${box('green','“O que não pode ser medido, não pode ser melhorado.”','A avaliação organiza medidas objetivas para acompanhamento. Este relatório técnico não substitui consulta, diagnóstico ou prescrição médica.')}
    <div class="contact-card"><div><div class="k">Contato da clínica</div><b>${esc(clinicName(d))}</b><span>${esc(contact.address)}</span></div><div><span>${esc(contact.phone)}</span><span>${esc(contact.email)}</span><span>${esc(contact.site)}</span></div></div>
  `};
}

function referencePages(d: LaudoData): Page[] {
  const refs = referenciasAvaliacao(d.modulos as any, d.dados.antropometria);
  const chunks: any[][] = [];
  for (let index=0; index<refs.length; index+=18) chunks.push(refs.slice(index,index+18));
  return chunks.map((chunk,index) => ({ key:`references-${index+1}`, chapter:'Anexo', title:'Referências bibliográficas', description:index ? undefined : 'Fontes científicas associadas aos módulos realizados', continuation:index>0, last:index===chunks.length-1, body:`<div class="refs${index===chunks.length-1 ? ' compact' : ''}">${chunk.map((reference: any) => `<div class="g" data-reference-id="${esc(reference.id)}"><b>${esc((reference.modulos ?? []).map((module: string) => (MODULOS_REFERENCIAS as any)[module] ?? module).join(' · ') || 'Referência')}</b>${esc(reference.texto)}${reference.nota ? `<i>${esc(reference.nota)}</i>` : ''}${reference.url ? `<a href="${esc(reference.url)}">${esc(reference.url)}</a>` : ''}</div>`).join('')}</div>` }));
}

function dataAudit(d: LaudoData) {
  const issues: string[] = [];
  const b: any = d.dados.bioimpedancia, a: any = d.dados.antropometria, c: any = d.dados.cardiorrespiratorio, j: any = d.dados.jump_test, s: any = d.dados.sinais_vitais;
  const { anyResult } = anthropometryResults(a);
  if (b?.segmentar_magra?.tronco?.kg != null && b?.massa_livre_gordura_kg != null && Number(b.segmentar_magra.tronco.kg) === Number(b.massa_livre_gordura_kg)) issues.push('Bioimpedância: massa magra do tronco igual à massa livre de gordura total.');
  const leanTotal = Object.values(b?.segmentar_magra ?? {}).reduce((sum: number,item: any) => sum + (Number(item?.pct) || 0),0);
  if (leanTotal > 100) issues.push(`Bioimpedância: percentuais segmentares de massa magra somam ${leanTotal}%.`);
  const storedSomato = a?.resultados_v2?.somatotype?.classification ?? a?.somatotipo?.classificacao;
  if (a?.resultados_v2 && !conicityResult(a)) issues.push('Antropometria: índice de conicidade indisponível por ausência das medidas necessárias.');
  const officialFat = resolverPercentualGordura(d.avaliacao,a,b).valor;
  const anatomicalAdipose = anyResult('kerrAdipose1988Percent')?.value;
  if (num(officialFat) != null && num(anatomicalAdipose) != null && Math.abs(Number(officialFat)-Number(anatomicalAdipose)) >= 0.5) {
    issues.push(`Antropometria: gordura corporal oficial (${fmt(officialFat)}%) e massa adiposa anatômica (${fmt(anatomicalAdipose)}%) são estimativas diferentes.`);
  }
  const aiAnthro = analysisText(d.analisesIA?.antropometria);
  if (storedSomato && aiAnthro && !aiAnthro.toLocaleLowerCase('pt-BR').includes(String(storedSomato).toLocaleLowerCase('pt-BR'))) issues.push('Somatotipo: classificação estruturada e texto clínico podem divergir.');
  if (c?.zonas && c?.zonas_treinamento) issues.push('Cardio: existem duas tabelas de zonas Z1 a Z5 com faixas diferentes.');
  if ((c?.recuperacao_fc?.s60 ?? c?.recuperacao?.s60) === -6 && /normal/i.test(analysisText(d.analisesIA?.cardiorrespiratorio))) issues.push('Recuperação da FC: −6 bpm convive com leitura de normalidade no texto.');
  const drops = (j?.tentativas ?? []).filter((trial: any) => trial.protocolo === 'dj' && trial.status === 'valida').map((trial: any) => `${trial.altura_cm}/${trial.voo_ms}/${trial.contato_ms}`);
  if (drops.length >= 3 && new Set(drops).size === 1) issues.push('Drop Jump: três tentativas idênticas.');
  if (s?.data_coleta && s.data_coleta !== d.avaliacao.data) issues.push('Sinais vitais: data da coleta diferente da data da avaliação.');
  return issues;
}

export function renderLaudoV5(d: LaudoData): string {
  const pages: Page[] = [coverPage(d),summaryPage(d)];
  if (d.modulos.sinais_vitais || d.modulos.antropometria || d.modulos.bioimpedancia) pages.push(vitalsPage(d));
  if (d.modulos.bioimpedancia && d.dados.bioimpedancia) pages.push(bioPage(d));
  if (d.modulos.posturografia && d.dados.posturografia) pages.push(posturePage(d));
  if (d.modulos.termografia && d.dados.termografia) pages.push(...thermographyPages(d));
  if (d.modulos.antropometria && d.dados.antropometria) pages.push(...anthropometryPages(d));
  if ((d.modulos.jump_test && d.dados.jump_test) || (d.modulos.flexibilidade && d.dados.flexibilidade)) pages.push(...jumpAndFlexPages(d));
  if (d.modulos.forca && d.dados.forca) pages.push(...forcePages(d));
  if (d.modulos.rml && d.dados.rml) pages.push(rmlPage(d));
  if (d.modulos.cardiorrespiratorio && d.dados.cardiorrespiratorio) pages.push(...cardioPages(d));
  if (d.modulos.biomecanica_corrida && d.dados.biomecanica_corrida) pages.push(...biomechPages(d));
  pages.push(...optionalPlanPages(d),...conclusionPages(d),protocolPage(d),...referencePages(d));
  const entries = pages.slice(2).filter(page => page.description).map(page => ({ chapter:page.chapter ?? '',title:page.title ?? '',description:page.description ?? '',page:pages.indexOf(page)+2 }));
  pages.splice(2,0,tocPage(entries));
  const issues = dataAudit(d);
  if (issues.length) console.warn('[PDF:data-audit]',JSON.stringify(issues));
  const total = pages.length;
  const rendered = pages.map((page,index) => renderPage(d,page,index+1,total)).join('');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(d.paciente.nome)} — Relatório de Avaliação Fisiometabólica</title><style>${reportFontCss()}${REPORT_V5_CSS}</style></head><body data-report-version="v5">${rendered}<script type="application/json" id="pdf-data-audit">${esc(JSON.stringify(issues))}</script></body></html>`;
}
