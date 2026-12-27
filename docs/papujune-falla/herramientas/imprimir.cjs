// Guarda el informe (con el anexo de simulación que la página arma sola) en PDF A4.  Uso: node herramientas/imprimir.cjs [salida.pdf]
const path = require('path');
const { chromium } = require('playwright');

const SRC = 'file://' + path.join(__dirname, '..', 'index.html');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'informe-papujune.pdf'));

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, colorScheme: 'light' });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(SRC);

  // El unifilar del informe queda con la secuencia normal completa.
  await page.locator('#pre button').nth(0).click();
  for (let g = 0; g < 30 && !(await page.locator('#bNext').isDisabled()); g++) await page.click('#bNext');

  await page.evaluate(() => document.querySelectorAll('details').forEach(d => d.open = true));

  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  await page.pdf({ path: OUT, format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font:8px Inter,sans-serif;width:100%;text-align:center;color:#666">Papujune · informe de preparación · pág. <span class="pageNumber"></span> de <span class="totalPages"></span></div>' });
  for (const t of await page.$$eval('#anxT tr', r => r.map(x => x.innerText.replace(/\s+/g, ' ')))) console.log(t);
  console.log('PDF:', OUT);
  await browser.close();
})();
