const fs = require('node:fs');
const path = require('node:path');
const puppeteer = require('puppeteer');
const Module = require('node:module');
const ts = require('typescript');

const root = process.cwd();
const previewPath = path.join(root, 'preview-laudo-full-smoke.html');

function localBrowserPath() {
  const candidates = [
    process.env.PUPPETEER_EXECUTABLE_PATH,
    process.env.CHROME_PATH,
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
    path.join(process.env.LOCALAPPDATA || '', 'Google\\Chrome\\Application\\chrome.exe'),
    'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  ].filter(Boolean);

  return candidates.find((candidate) => fs.existsSync(candidate));
}

function fail(message, details = {}) {
  console.error(JSON.stringify({ ok: false, message, ...details }, null, 2));
  process.exit(1);
}

async function main() {
  if (!fs.existsSync(previewPath)) {
    fail('Preview completo do laudo nao encontrado. Rode npm run test:full antes do teste visual.', {
      file: previewPath,
    });
  }

  const executablePath = localBrowserPath();
  const browser = await puppeteer.launch({
    headless: 'new',
    executablePath,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 794, height: 1123, deviceScaleFactor: 1 });
    await page.goto(`file://${previewPath.replace(/\\/g, '/')}`, {
      waitUntil: 'networkidle0',
      timeout: 45000,
    });

    const pagination = new Module('pagination');
    pagination._compile(ts.transpileModule(fs.readFileSync(path.join(root, 'src/lib/pdf/pagination.ts'), 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 },
    }).outputText, 'pagination.js');
    await pagination.exports.prepararPaginacaoLaudo(page);

    const result = await page.evaluate(() => {
      const PAGE_HEIGHT = 1123;
      const FOOTER_SAFE_TOP = PAGE_HEIGHT - 72;
      const badImages = Array.from(document.images)
        .filter((img) => {
          const src = img.getAttribute('src') || '';
          if (!src || src.startsWith('#')) return false;
          return !img.complete || img.naturalWidth === 0 || img.naturalHeight === 0;
        })
        .map((img) => ({
          alt: img.getAttribute('alt') || '',
          src: (img.currentSrc || img.getAttribute('src') || '').slice(0, 160),
        }));

      const hasFooterData =
        Boolean(document.body.dataset.footerLeft) ||
        Boolean(document.body.dataset.footerCenter) ||
        Boolean(document.body.dataset.footerRight) ||
        document.querySelectorAll('.pdf-footer,.ft').length > 0;

      const selectors = [
        '.pdf-keep-group',
        '.data-card',
        '.anam-card',
        '.kpi',
        '.section-card',
        '.photo-card',
        '.chart-card',
        '.val',
        '.box',
        '.scores .c',
        '.strip',
        '.ruler',
      ];

      const cutCards = Array.from(document.querySelectorAll(selectors.join(',')))
        .map((el) => {
          const rect = el.getBoundingClientRect();
          const section = el.closest('.page');
          const bounds = section?.getBoundingClientRect();
          const footer = section?.querySelector('.ft,.pdf-footer')?.getBoundingClientRect();
          const top = rect.top - (bounds?.top || 0);
          const bottom = rect.bottom - (bounds?.top || 0);
          const topPage = Math.floor(top / PAGE_HEIGHT);
          const bottomPage = Math.floor((bottom - 1) / PAGE_HEIGHT);
          const localBottom = bottom - topPage * PAGE_HEIGHT;
          return {
            tag: el.tagName.toLowerCase(),
            className: String(el.getAttribute('class') || '').slice(0, 140),
            height: Math.round(rect.height),
            top: Math.round(top),
            bottom: Math.round(bottom),
            topPage,
            bottomPage,
            localBottom: Math.round(localBottom),
            overlapsFooter: rect.bottom > (footer?.top ?? bounds?.bottom ?? Infinity) + 1,
            text: String(el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
          };
        })
        .filter((item) => item.height > 24 && item.height < PAGE_HEIGHT * 0.85)
        .filter((item) => item.overlapsFooter)
        .slice(0, 12);

      const pageAudit = Array.from(document.querySelectorAll('.page')).map((el, index) => {
        const bounds = el.getBoundingClientRect();
        const footer = el.querySelector(':scope > .ft,:scope > .pdf-footer')?.getBoundingClientRect();
        const limit = footer?.top ?? bounds.bottom;
        const content = Array.from(el.children).filter(child => !child.classList.contains('pdf-footer') && !child.classList.contains('ft'));
        const overflowing = content.filter(child => child.getBoundingClientRect().bottom > limit + 1);
        const text = String(el.textContent || '').replace(/\s+/g, ' ').trim();
        return {
          index:index + 1,
          title:el.querySelector('h1,h2,.mod-title')?.textContent?.replace(/\s+/g, ' ').trim().slice(0, 100) ?? '',
          textLength:text.length,
          scrollHeight:el.scrollHeight,
          clientHeight:el.clientHeight,
          overflow:overflowing.map(child => ({ className:String(child.className).slice(0, 120), excess:Math.round(child.getBoundingClientRect().bottom - limit) })),
        };
      });
      const overflowPages = pageAudit.filter(item => item.overflow.length > 0);
      const emptyPages = pageAudit.filter(item => item.textLength < 20);
      const heightMismatches = pageAudit
        .filter(item => item.scrollHeight > item.clientHeight + 4)
        .map(({index,title,scrollHeight,clientHeight}) => ({index,title,scrollHeight,clientHeight}));
      const tractionCards = Array.from(document.querySelectorAll('.traction-test-card'));
      const tractionPages = new Set(tractionCards.map(card => card.closest('.page'))).size;
      const conclusionBoxes = Array.from(document.querySelectorAll('[data-clinical-conclusion="true"]'));
      const conclusionOverflow = conclusionBoxes.map((box) => ({
        scrollHeight: box.scrollHeight,
        clientHeight: box.clientHeight,
        textLength: String(box.textContent || '').trim().length,
      })).filter(item => item.scrollHeight > item.clientHeight + 1);
      const conclusionPages = new Set(conclusionBoxes.map(box => box.closest('.page'))).size;
      const bioPages = pageAudit.filter(item => /^Bioimpedância/i.test(item.title)).length;
      const rmlPages = pageAudit.filter(item => /^Resistência Muscular/i.test(item.title)).length;
      const referencePages = pageAudit.filter(item => /^Referências bibliográficas/i.test(item.title)).length;
      const moduleScoreCards = document.querySelectorAll('.page.module .score-pill').length;
      const summaryHeader = document.querySelector('[data-summary-header="true"]');
      const summaryHeaderHasEvaluator = (summaryHeader?.children.length ?? 0) > 1;
      const somatotypeReferenceImages = document.querySelectorAll('[data-somatotype-reference="true"]').length;
      const analysisFontSizes = Array.from(new Set(Array.from(document.querySelectorAll('[data-analysis-block="true"] p'))
        .map(item => Number.parseFloat(getComputedStyle(item).fontSize).toFixed(1))));
      const conclusionFontSizes = Array.from(document.querySelectorAll('[data-clinical-conclusion="true"]'))
        .map(item => item.getAttribute('data-fitted-font-size'));
      const referenceOverflow = Array.from(document.querySelectorAll('.ref-section [data-reference-id]')).map((ref) => {
        const section = ref.closest('.page');
        const footer = section?.querySelector(':scope > .ft,:scope > .pdf-footer')?.getBoundingClientRect();
        const bounds = section?.getBoundingClientRect();
        const rect = ref.getBoundingClientRect();
        const limit = footer?.top ?? bounds?.bottom ?? Infinity;
        return {
          id: ref.getAttribute('data-reference-id'),
          excess: Math.round(rect.bottom - limit),
          horizontalOverflow: ref.scrollWidth > ref.clientWidth + 1,
        };
      }).filter(item => item.excess > 1 || item.horizontalOverflow);
      const contactFooters = Array.from(document.querySelectorAll('.last-contact-footer'));
      const lastPage = document.querySelector('.page:last-of-type');
      const contactFooterOnlyOnLastPage = contactFooters.length === 1 && contactFooters[0].closest('.page') === lastPage;

      return {
        badImages,
        hasFooterData,
        cutCards,
        overflowPages,
        pages:pageAudit.length,
        emptyPages,
        heightMismatches,
        tractionCards:tractionCards.length,
        tractionPages,
        conclusionBoxes: conclusionBoxes.length,
        conclusionPages,
        conclusionOverflow,
        bioPages,
        rmlPages,
        referencePages,
        referenceOverflow,
        moduleScoreCards,
        summaryHeaderHasEvaluator,
        somatotypeReferenceImages,
        analysisFontSizes,
        conclusionFontSizes,
        contactFooters: contactFooters.length,
        contactFooterOnlyOnLastPage,
      };
    });

    const errors = [];
    if (result.badImages.length) errors.push('Imagem quebrada no preview do PDF');
    if (!result.hasFooterData) errors.push('Dados de rodape do PDF ausentes');
    if (result.cutCards.length) errors.push('Cards ou blocos atravessando area de quebra/rodape');
    if (result.overflowPages.length) errors.push('Conteudo direto ultrapassando o rodape');
    if (result.emptyPages.length) errors.push('Pagina vazia ou sem conteudo util');
    if (result.tractionCards >= 4 && result.tractionPages > Math.ceil(result.tractionCards / 2)) {
      errors.push('Dinamometria por tracao ocupa paginas demais para a quantidade de testes');
    }
    if (result.conclusionPages < 1 || result.conclusionPages > 2 || result.conclusionOverflow.length) {
      errors.push('Conclusao clinica deve ocupar uma ou duas paginas, em coluna unica e sem transbordamento');
    }
    if (result.bioPages > 1) errors.push('Bioimpedancia ocupa mais de uma pagina');
    if (result.rmlPages > 1) errors.push('RML ocupa mais de uma pagina');
    if (result.referenceOverflow.length) errors.push('Referencia bibliografica invade o rodape ou excede a largura');
    if (result.moduleScoreCards) errors.push('Cards de score ainda aparecem fora do resumo');
    if (result.summaryHeaderHasEvaluator) errors.push('Nome do avaliador ainda aparece no cabecalho do resumo');
    if (!result.somatotypeReferenceImages) errors.push('Legenda visual da somatocarta ausente');
    if (!result.contactFooterOnlyOnLastPage) errors.push('Rodape institucional deve aparecer uma unica vez e somente na ultima pagina');
    if (result.analysisFontSizes.length !== 1 || result.analysisFontSizes[0] !== '12.0') {
      errors.push('Analises clinicas nao usam tipografia padronizada de 9 pt');
    }

    if (errors.length) {
      fail('Teste visual do PDF encontrou problemas', {
        errors,
        badImages: result.badImages,
        cutCards: result.cutCards,
        overflowPages: result.overflowPages,
        emptyPages: result.emptyPages,
        conclusionOverflow: result.conclusionOverflow,
        referenceOverflow: result.referenceOverflow,
      });
    }

    console.log(JSON.stringify({
      ok: true,
      pages: result.pages,
      badImages: 0,
      cutCards: 0,
      overflowPages: result.overflowPages,
      emptyPages: result.emptyPages,
      heightMismatches: result.heightMismatches,
      tractionCards: result.tractionCards,
      tractionPages: result.tractionPages,
      conclusionBoxes: result.conclusionBoxes,
      conclusionPages: result.conclusionPages,
      conclusionOverflow: result.conclusionOverflow,
      bioPages: result.bioPages,
      rmlPages: result.rmlPages,
      referencePages: result.referencePages,
      referenceOverflow: result.referenceOverflow,
      moduleScoreCards: result.moduleScoreCards,
      summaryHeaderHasEvaluator: result.summaryHeaderHasEvaluator,
      somatotypeReferenceImages: result.somatotypeReferenceImages,
      analysisFontSizes: result.analysisFontSizes,
      conclusionFontSizes: result.conclusionFontSizes,
    }, null, 2));
  } finally {
    await browser.close();
  }
}

main().catch((error) => fail(error?.message || 'Falha no teste visual do PDF'));
