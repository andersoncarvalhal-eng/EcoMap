import { test } from 'node:test';
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';

const web = 'http://127.0.0.1:5500';
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

// Segue a ordem natural de Tab: o teste falha caso só seja possível alcançar o controle com mouse.
async function tabTo(page, locator) {
  await expect(locator).toBeVisible();
  for (let index = 0; index < 160; index++) {
    if (await locator.evaluate(element => element === document.activeElement)) return;
    await page.keyboard.press('Tab');
  }
  throw new Error('Controle não alcançado pelo teclado: ' + locator);
}
async function activate(page, selector) {
  await tabTo(page, page.locator(selector));
  await page.keyboard.press('Enter');
}
async function fits(page, name) {
  const overflow = await page.evaluate(() => {
    if (document.documentElement.scrollWidth > innerWidth + 1) return 'documento';
    for (const control of document.querySelectorAll('.conteudo-aba.ativa button, .conteudo-aba.ativa input, .conteudo-aba.ativa select, .abas-nav button')) {
      const box = control.getBoundingClientRect();
      if (box.width && box.height && (box.right > innerWidth + 1 || box.left < -1)) {
        return control.id || control.textContent.trim();
      }
    }
    return '';
  });
  assert.equal(overflow, '', name + ': controle fora da largura da tela: ' + overflow);
}

test('Layout, teclado e alternativa à cartografia', async t => {
  assert.ok(ADMIN_EMAIL && ADMIN_PASSWORD, 'Carregue as credenciais do administrador de teste local.');
  const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
  t.after(() => browser.close());
  for (const width of [360,768,1280]) {
    await t.test(width + 'px: mapa sem tiles, notícias, login, painel e saída pelo teclado', async () => {
      const context = await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:true});
      const page = await context.newPage();
      try {
        await page.route('https://tile.openstreetmap.org/**', route => route.abort());
        await page.goto(web, {waitUntil:'domcontentloaded'});
        await expect(page.locator('#estado-mapa')).toContainText('mapa', {timeout:15000});
        if (await page.locator('#btn-toggle-painel').getAttribute('aria-expanded') === 'false') {
          await activate(page, '#btn-toggle-painel');
        }
        const primeiroPonto = page.locator('#lista-ecopontos article').first();
        await expect(primeiroPonto).toBeVisible();
        await expect(primeiroPonto).toContainText('Materiais:');
        await fits(page, 'mapa com lista');
        await activate(page, '.abas-nav [aria-controls="aba-noticias"]');
        await expect(page.locator('#aba-noticias')).toBeVisible();
        await fits(page,'notícias');
        await activate(page, '#aba-login-btn');
        await tabTo(page,page.locator('#login-email'));
        await page.keyboard.insertText(ADMIN_EMAIL);
        await tabTo(page,page.locator('#login-senha'));
        await page.keyboard.insertText(ADMIN_PASSWORD);
        await page.keyboard.press('Enter');
        await expect(page.locator('#btn-admin-tab')).toBeVisible();
        await fits(page,'conta');
        await activate(page, '#btn-admin-tab');
        for (const section of ['dashboard','ecopontos','usuarios','moderacao','noticias']) {
          await activate(page, '[data-admin-section="'+section+'"]');
          await expect(page.locator('[data-admin-section-panel="'+section+'"]')).toBeVisible();
          await fits(page, 'admin/' + section);
        }
        await activate(page, '#btn-sair');
        await expect(page.locator('#login-email')).toBeVisible();
      } finally {
        await context.close();
      }
    });
  }
});
