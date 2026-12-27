// Corre los 6 escenarios del simulador, añade sus resultados como anexo y
// guarda el informe en PDF A4.  Uso: node herramientas/imprimir.cjs [salida.pdf]
const path = require('path');
const { chromium } = require('playwright');

const SRC = 'file://' + path.join(__dirname, '..', 'index.html');
const OUT = path.resolve(process.argv[2] || path.join(__dirname, '..', 'informe-papujune.pdf'));

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 }, colorScheme: 'light' });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  await page.goto(SRC);

  const snap = () => page.evaluate(() => {
    const svg = document.getElementById('uni').cloneNode(true);
    svg.removeAttribute('id');
    const d = document.getElementById('diag').cloneNode(true);
    d.querySelectorAll('.btns').forEach(b => b.remove());
    return { svg: svg.outerHTML, diag: d.innerHTML, now: document.getElementById('now').textContent,
             cnt: document.getElementById('cnt').textContent };
  });

  const n = await page.locator('#pre button').count();
  const res = [];
  for (let i = 0; i < n; i++) {
    const btn = page.locator('#pre button').nth(i);
    const name = await btn.textContent();
    await btn.click();
    const faults = await page.evaluate(() =>
      [...document.querySelectorAll('#faults input:checked')].map(x => x.nextElementSibling.textContent));
    const blocks = [];
    for (let guard = 0; guard < 60; guard++) {
      if (await page.locator('#bFix').count()) {
        blocks.push(await snap());
        await page.click('#bFix');
        continue;
      }
      if (await page.locator('#bNext').isDisabled()) break;
      await page.click('#bNext');
    }
    res.push({ name, faults, blocks, end: await snap() });
  }

  // El unifilar del informe queda con la secuencia normal completa.
  await page.locator('#pre button').nth(0).click();
  for (let g = 0; g < 30 && !(await page.locator('#bNext').isDisabled()); g++) await page.click('#bNext');

  await page.evaluate(res => {
    const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const fig = (s, cap) => `<div class="board"><div class="scroll">${s.svg}</div><p class="mu" style="font-size:9pt;margin:4px">${esc(cap)} · ${esc(s.cnt)}</p></div>`;
    let h = `<section class="band anx" id="anexo"><div class="in"><h2>Anexo: simulación de los seis escenarios</h2>
<p>Resultados del simulador del unifilar (secuencia 4.1 del procedimiento, pág. 5–7). Cada escenario se corre paso a paso; cuando la secuencia se detiene, se muestra el unifilar en ese punto y el diagnóstico, y se continúa como si el personal de campo atendiera la falla por orden del CCE (sección 5). Convención: rojo = cerrado, verde = abierto; línea gruesa = con tensión.</p>
<div class="tw"><table><thead><tr><th>Escenario</th><th>Fallas simuladas</th><th>Detenciones</th><th>Resultado final</th></tr></thead><tbody>`;
    h += res.map(r => `<tr><td><b>${esc(r.name)}</b></td><td>${esc(r.faults.join('; ') || 'Ninguna')}</td><td>${r.blocks.length ? r.blocks.map(b => esc(b.now)).join('<br>') : 'Ninguna'}</td><td>${esc(r.end.cnt)}</td></tr>`).join('');
    h += `</tbody></table></div>`;
    res.forEach((r, i) => {
      const head = `<h3>${i + 1}. ${esc(r.name)}</h3><p class="mu">Fallas: ${esc(r.faults.join('; ') || 'ninguna')}.</p>`;
      const parts = r.blocks.map((b, j) => fig(b, `Detención ${j + 1}: ${b.now}`) + b.diag);
      // Si hubo detenciones y al final entran los 6 grupos, el unifilar final es el normal: basta el texto.
      parts.push((r.blocks.length && /6 de 6/.test(r.end.cnt))
        ? `${r.end.diag || ''}<p class="mu" style="font-size:9pt;margin:4px">Estado final · ${esc(r.end.cnt)} (unifilar igual al escenario 1).</p>`
        : fig(r.end, 'Estado final') + (r.end.diag || ''));
      // El título va dentro del primer bloque para que no quede solo al pie de una página.
      h += `<div class="esc">` + parts.map((x, j) => `<div class="par">${j ? '' : head}${x}</div>`).join('') + `</div>`;
    });
    h += `</div></section>`;
    document.querySelector('footer').insertAdjacentHTML('beforebegin', h);
    document.querySelectorAll('details').forEach(d => d.open = true);
  }, res);

  await page.emulateMedia({ media: 'print', colorScheme: 'light' });
  await page.pdf({ path: OUT, format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<span></span>',
    footerTemplate: '<div style="font:8px Inter,sans-serif;width:100%;text-align:center;color:#666">Papujune · informe de preparación · pág. <span class="pageNumber"></span> de <span class="totalPages"></span></div>' });
  for (const r of res) console.log(`${r.name}: ${r.blocks.length} detenciones · ${r.end.cnt}`);
  console.log('PDF:', OUT);
  await browser.close();
})();
