const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { pathToFileURL } = require('node:url');
const puppeteer = require('puppeteer');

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

async function capture(page, name, viewport) {
  await page.setViewport(viewport);
  await page.goto(pathToFileURL(path.join(process.cwd(), 'tmp', 'portal-patient-preview.html')).href, {
    waitUntil: 'networkidle0',
  });
  await page.screenshot({ path: path.join(process.cwd(), 'tmp', name), fullPage: true });

  return page.evaluate(() => {
    const width = document.documentElement.clientWidth;
    const offenders = Array.from(document.querySelectorAll('body *'))
      .filter((element) => !element.closest('.chapterNav'))
      .filter((element) => element.tagName === 'TABLE' || !element.closest('table'))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return { tag: element.tagName, className: String(element.className || ''), left: rect.left, right: rect.right };
      })
      .filter(({ left, right }) => left < -1 || right > width + 1)
      .slice(0, 12);
    return {
      viewportWidth: width,
      documentWidth: document.documentElement.scrollWidth,
      offenders,
      wideElements: Array.from(document.querySelectorAll('body *'))
        .map((element) => ({
          tag: element.tagName,
          className: String(element.className || ''),
          clientWidth: element.clientWidth,
          scrollWidth: element.scrollWidth,
          overflowX: getComputedStyle(element).overflowX,
        }))
        .filter(({ scrollWidth, clientWidth }) => scrollWidth > clientWidth + 1)
        .slice(0, 16),
      sections: document.querySelectorAll('.portalRoot .section').length,
      analyses: document.querySelectorAll('[data-patient-module-analysis="true"]').length,
    };
  });
}

(async () => {
  const tailwindBin = path.join(process.cwd(), 'node_modules', 'tailwindcss', 'lib', 'cli.js');
  const tsxBin = path.join(process.cwd(), 'node_modules', 'tsx', 'dist', 'cli.cjs');
  fs.mkdirSync(path.join(process.cwd(), 'tmp'), { recursive: true });
  execFileSync(process.execPath, [tailwindBin, '-i', 'src/app/globals.css', '-o', 'tmp/portal-tailwind.css', '--minify'], { stdio: 'inherit' });
  execFileSync(process.execPath, [tsxBin, 'scripts/test-patient-portal.ts'], { stdio: 'inherit' });

  const browser = await puppeteer.launch({
    headless: true,
    executablePath: localBrowserPath(),
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });
  try {
    const page = await browser.newPage();
    const desktop = await capture(page, 'portal-patient-desktop.png', { width: 1440, height: 1000, deviceScaleFactor: 1 });
    const mobile = await capture(page, 'portal-patient-mobile.png', { width: 390, height: 844, deviceScaleFactor: 1 });
    console.log(JSON.stringify({ desktop, mobile }, null, 2));
    assert.equal(desktop.offenders.length, 0, `desktop com overflow: ${JSON.stringify(desktop.offenders)}`);
    assert.equal(mobile.offenders.length, 0, `mobile com overflow: ${JSON.stringify(mobile.offenders)}`);
    assert.equal(desktop.documentWidth, desktop.viewportWidth, 'desktop com rolagem horizontal');
    assert.equal(mobile.documentWidth, mobile.viewportWidth, 'mobile com rolagem horizontal');
    assert.ok(desktop.sections >= 10, 'prévia não contém todos os módulos esperados');
    assert.ok(desktop.analyses >= 12, 'prévia não contém todas as análises clínicas esperadas');
  } finally {
    await browser.close();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
