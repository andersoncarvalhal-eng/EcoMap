import { chromium, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { setTimeout as delay } from 'node:timers/promises';

const web = 'http://127.0.0.1:5500';
const api = 'http://localhost:10000/api/v1';
const resultsDir = new URL('../test-results/', import.meta.url);
const evidence = new URL('evidencias/', resultsDir);
const started = new Date().toISOString();
const run = randomUUID().slice(0, 8);
const name = 'Pessoa E2E ' + run;
const email = 'e2e-' + run + '@example.invalid';
const pass = 'Teste!' + randomUUID();
const next = 'Nova!' + randomUUID();
const review = 'Avaliação fictícia ' + run;
const wait = { timeout: 12000 };
const desktop = { width: 1440, height: 900 };
const results = [];
const violations = [];
const browser = await chromium.launch({ executablePath: process.env.E2E_CHROMIUM });
await mkdir(evidence, { recursive: true });

async function open(options = {}, beforeNavigation) {
    const context = await browser.newContext({ viewport: desktop, ignoreHTTPSErrors: true, ...options });
    await context.route(/^https?:\/\/(?:ecomap\.pimencon\.com\.br|ecomap-api-mwce\.onrender\.com)\//, route => route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(wait.timeout);
    await beforeNavigation?.(page);
    await reload(page);
    return page;
}
const reload = page => page.goto(web, { waitUntil: 'domcontentloaded' });
const tab = (page, id) => page.locator(".aba-btn[onclick=\"mudarAba('" + id + "')\"]").click();
const account = (page, id) => page.locator('.account-nav-btn[data-account-view=' + id + ']').click();
const submit = (page, form) => page.locator('#' + form + ' button[type=submit]').click();
const feedback = (page, id, kind) => page.locator('#' + id + '.' + kind);
const marker = page => page.locator('.leaflet-marker-icon[role=button]');
const card = page => page.locator('.leaflet-popup .popup-moderno');
const title = page => card(page).locator('h3');
const visible = locator => expect(locator).toBeVisible(wait);
const contains = (locator, content) => expect(locator).toContainText(content, wait);

async function shot(page, file) {
    await settledMap(page);
    await page.screenshot({ path: fileURLToPath(new URL(file, evidence)),
        animations: 'disabled', mask: [page.locator('input[type=password], input[autocomplete$=password]')],
        maskColor: '#202833' });
}

async function check(label, action, page, id) {
    let status = 'Aprovado';
    let detail;
    let file;
    const capture = async () => {
        if (!id) return;
        await shot(page, id + '.png');
        file = id + '.png';
    };
    try {
        detail = await action(capture);
        if (!file) await capture();
    } catch (error) {
        status = 'Reprovado';
        detail = error.message.split('\n')[0].replaceAll(pass, '[mascarada]').replaceAll(next, '[mascarada]');
        if (!file) await capture().catch(() => { detail += ' Captura indisponível.'; });
    }
    results.push({ label, status, detail, file });
    console.log(status + ' — ' + label + (detail ? ': ' + detail : ''));
}

async function axe(page, screen) {
    await check('axe — ' + screen, async () => {
        const scan = await new AxeBuilder({ page })
            .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        for (const item of scan.violations) {
            violations.push([screen, item.id, item.impact, item.nodes.length,
                item.nodes.slice(0, 8).map(node => node.target.join(' › ')).join(', ')]);
        }
        if (scan.violations.length) throw new Error(scan.violations.map(item => item.id).join(', '));
        return 'Sem violações automáticas; ' + scan.incomplete.length + ' regras com revisão manual.';
    });
}

async function popup(page) {
    if (!(await title(page).isVisible())) await marker(page).first().click();
    await visible(title(page));
}

async function reviews(page) {
    await popup(page);
    await card(page).getByRole('button', { name: /Ver avalia/i }).click();
    await expect(page.locator('#container-comentarios')).toHaveAttribute('aria-busy', 'false', wait);
}

async function login(page, password) {
    await page.locator('#login-email').fill(email);
    await page.locator('#login-senha').fill(password);
    await submit(page, 'form-login');
}

async function register(page) {
    await page.locator('#cadastro-nome').fill(name);
    await page.locator('#cadastro-email').fill(email);
    await page.locator('#cadastro-senha').fill(pass);
    await submit(page, 'form-cadastro');
}

async function layout(page) {
    const dimensions = await page.evaluate(() => ({
        viewport: innerWidth,
        document: document.documentElement.scrollWidth,
        panel: document.querySelector('#painel').getBoundingClientRect().width,
    }));
    expect(dimensions.document).toBeLessThanOrEqual(dimensions.viewport);
    expect(dimensions.panel).toBeLessThanOrEqual(dimensions.viewport);
}

async function settledMap(page) {
    await page.waitForFunction(() => {
        const map = document.querySelector('#mapa');
        const bounds = map.getBoundingClientRect();
        const loaded = [...map.querySelectorAll('.leaflet-tile-loaded')]
            .filter(tile => tile.naturalWidth && Number(getComputedStyle(tile).opacity) >= 0.99)
            .map(tile => tile.getBoundingClientRect());
        // Check coverage across the viewport, not just whether one tile loaded.
        for (let x = bounds.left + 2; x < bounds.right; x += 64) {
            for (let y = bounds.top + 2; y < bounds.bottom; y += 64) {
                if (!loaded.some(tile => x >= tile.left && x < tile.right && y >= tile.top && y < tile.bottom)) {
                    return false;
                }
            }
        }
        return loaded.length > 0 && !map.querySelector('.leaflet-pan-anim, .leaflet-zoom-anim') &&
            !map.matches('.leaflet-pan-anim, .leaflet-zoom-anim');
    }, undefined, { timeout: 30000 });
}

try {
    const response = await fetch(api + '/ecopontos');
    if (!response.ok) throw new Error('API local indisponível.');
    const { ecopontos: points } = await response.json();
    const count = page => expect(marker(page)).toHaveCount(points.length, wait);
    const page = await open({
        permissions: ['geolocation'], geolocation: { latitude: -2.53, longitude: -44.3, accuracy: 25 },
    });
    const step = (id, label, action) => check(label, action, page, id);
    await step('01-mapa', 'RF04 — mapa e marcadores reais', async () => {
        await count(page);
        expect(points.length).toBeGreaterThan(0);
        await visible(page.locator(".aba-btn[onclick=\"mudarAba('noticias')\"]"));
        await settledMap(page);
        await expect(page.getByText('Consultar lista de ecopontos', { exact: true })).toHaveCount(0);
        await expect(page.locator('#lista-ecopontos article:visible')).toHaveCount(0);
        return points.length + ' marcadores; mapa carregado sem controle de lista nem cartões públicos visíveis.';
    });
    await axe(page, 'mapa desktop');
    await step('02-filtro', 'RF10 — filtro por material', async () => {
        const codes = new Set(points.flatMap(point => point.materiais));
        const code = [...codes].find(code => points.some(point => !point.materiais.includes(code)));
        await page.locator('#filtro-material').selectOption(code);
        const expected = points.filter(point => point.materiais.includes(code)).map(point => point.nome).sort();
        await expect.poll(() => marker(page).evaluateAll(items => items.map(item => item.title).sort()), wait).toEqual(expected);
        return expected.length + ' marcadores compatíveis com ' + code + '.';
    });
    await step('03-legenda', 'RF04/RF10 — legenda textual', async () => {
        await page.locator('.legenda-mapa summary').click();
        await visible(page.locator('.legenda-mapa-itens'));
        await expect(page.locator('.legenda-mapa-itens > span')).toHaveCount(8, wait);
        await page.locator('#filtro-material').selectOption('todos');
        await count(page);
    });
    await step('04-geolocalizacao', 'RF11 — localização autorizada e ponto mais próximo', async () => {
        const distance = point => Math.hypot(Number(point.latitude) + 2.53, (Number(point.longitude) + 44.3) * 0.999);
        const nearest = [...points].sort((a, b) => distance(a) - distance(b))[0];
        await page.locator('#btn-localizacao').click();
        await contains(feedback(page, 'estado-localizacao', 'sucesso'), nearest.nome);
        await expect(title(page)).toHaveText(nearest.nome, wait);
    });
    const denied = await open({}, async page => {
        const cdp = await page.context().newCDPSession(page);
        const { targetInfo } = await cdp.send('Target.getTargetInfo');
        await cdp.send('Browser.setPermission', {
            permission: { name: 'geolocation' }, setting: 'denied', origin: web,
            browserContextId: targetInfo.browserContextId,
        });
    });
    await check('RF11 — localização negada', async () => {
        expect(await denied.evaluate(async () => (await navigator.permissions.query({ name: 'geolocation' })).state)).toBe('denied');
        await denied.locator('#btn-localizacao').click();
        await contains(feedback(denied, 'estado-localizacao', 'erro'), /nega|bloquead|permiss/i);
    }, denied, '05-geolocalizacao-negada');
    await denied.context().close();

    const unavailableMap = await open({}, async page => {
        await page.route('**/leaflet@*/dist/leaflet.js', route => route.abort('failed'));
    });
    await check('RF04 — lista acessível sem biblioteca cartográfica', async () => {
        await contains(unavailableMap.locator('#estado-mapa'), /mapa/i);
        await visible(unavailableMap.locator('#lista-ecopontos article').first());
        await expect(unavailableMap.locator('#lista-ecopontos article')).toHaveCount(points.length, wait);
        return 'Falha induzida no script da Leaflet; a lista apareceu automaticamente, com os ecopontos da API real.';
    });
    await unavailableMap.context().close();

    const pointInPopup = async () => {
        await popup(page);
        const pointName = await title(page).innerText();
        return points.find(point => point.nome === pointName);
    };
    await step('06-detalhes', 'RF04 — detalhes do ecoponto', async () => {
        const point = await pointInPopup();
        await contains(card(page), point.endereco);
        await contains(card(page), point.horario_funcionamento);
    });
    await step('07-rota', 'RF12 — ação de rota e destino', async () => {
        const point = await pointInPopup();
        const link = card(page).locator('.btn-rota');
        const url = new URL(await link.getAttribute('href'));
        expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
        expect(url.searchParams.get('destination')).toBe(Number(point.latitude) + ',' + Number(point.longitude));
        await expect(link).toHaveAttribute('target', '_blank', wait);
        await link.click({ trial: true });
        return 'Link acionável, coordenadas conferidas, nova aba configurada; entrega do itinerário pelo provedor não validada.';
    });
    await step('08-avaliacoes-visitante', 'RF13 — consulta como visitante', async () => {
        await reviews(page);
        await visible(page.locator('#btn-login-avaliacao'));
        await expect(page.locator('#avaliacao-autenticada')).toBeHidden(wait);
    });
    await step('10-sobre', 'RF22 — Sobre e informações sobre resíduos', async () => {
        await tab(page, 'info');
        await contains(page.locator('#aba-info'), /resíduo/i);
        await visible(page.locator('#aba-info'));
    });
    await axe(page, 'Sobre desktop');
    await step('11-login', 'RF23 — formulário de login', async () => {
        await tab(page, 'login');
        await visible(page.locator('#form-login'));
    });
    await axe(page, 'login desktop');
    await step('13-login-invalido', 'RF23 — login inválido', async () => {
        await login(page, pass);
        await visible(feedback(page, 'mensagem-login', 'erro'));
    });
    await step('12-cadastro', 'RF08 — formulário de cadastro', async () => {
        await page.getByRole('button', { name: 'Cadastre-se' }).click();
        await visible(page.locator('#form-cadastro'));
    });
    await step('14-validacao', 'RF08 — campos vazios, e-mail inválido e senha curta', async () => {
        await submit(page, 'form-cadastro');
        await expect(page.locator('#cadastro-nome')).toBeFocused(wait);
        await page.locator('#cadastro-nome').fill(name);
        await page.locator('#cadastro-email').fill('invalido');
        await submit(page, 'form-cadastro');
        await expect(page.locator('#cadastro-email')).toBeFocused(wait);
        expect(await page.locator('#cadastro-email').evaluate(input => input.validity.typeMismatch)).toBe(true);
        await page.locator('#cadastro-email').fill(email);
        await page.locator('#cadastro-senha').pressSequentially('curta');
        await submit(page, 'form-cadastro');
        expect(await page.locator('#cadastro-senha').evaluate(input => input.validity.tooShort)).toBe(true);
        await expect(page.locator('#cadastro-senha')).toBeFocused(wait);
    });
    await step(null, 'RF08 — cadastro real e duplicidade', async () => {
        await register(page);
        await visible(feedback(page, 'mensagem-login', 'sucesso'));
        await page.getByRole('button', { name: 'Cadastre-se' }).click();
        await register(page);
        await contains(feedback(page, 'mensagem-cadastro', 'erro'), /cadastrad|uso|existe/i);
        await page.getByRole('button', { name: 'Faça login' }).click();
    });
    const overview = page.locator('[data-account-panel=overview]');
    const session = () => contains(page.locator('#aba-login-label'), /conta/i);
    await step('15-resumo-conta', 'RF23 — login real, resumo e sessão após recarga', async () => {
        await login(page, pass);
        await visible(overview);
        await reload(page);
        await session();
        await tab(page, 'login');
        await visible(overview);
        await expect(page.locator('#btn-admin-tab')).toBeHidden(wait);
    });
    await step(null, 'RF23 — acesso administrativo negado à conta comum', async () => {
        const status = await page.evaluate(async base => {
            const session = JSON.parse(sessionStorage.getItem('ecomap-session-v1'));
            return (await fetch(base + '/admin/dashboard', {
                headers: { Authorization: 'Bearer ' + session.token },
            })).status;
        }, api);
        expect(status).toBe(403);
        return 'API real respondeu HTTP 403.';
    });
    await step('16-perfil', 'RF15 — perfil editado e persistente', async () => {
        const profile = api + '/me/perfil';
        const field = page.locator('#perfil-nome');
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        await page.route(profile, async route => {
            await gate;
            await route.continue();
        }, { times: 1 });
        try {
            await account(page, 'profile');
            await expect(page.locator('#perfil-form')).toHaveAttribute('aria-busy', 'true', wait);
            await expect(field).not.toBeEditable(wait);
            await expect(page.locator('#perfil-form [type=submit]')).toBeDisabled(wait);
        } finally {
            release();
        }
        await expect(field).toBeEditable(wait);
        await expect(field).toHaveValue(name, wait);
        await field.fill(name + ' Revisada');
        const [saved] = await Promise.all([
            page.waitForResponse(response => response.url() === profile && response.request().method() === 'PATCH', wait),
            submit(page, 'perfil-form'),
        ]);
        expect(saved.request().postDataJSON().nome).toBe(name + ' Revisada');
        expect(saved.ok()).toBe(true);
        await visible(feedback(page, 'mensagem-perfil', 'sucesso'));
        await reload(page);
        await session();
        await tab(page, 'login');
        await account(page, 'profile');
        await expect(field).toHaveValue(name + ' Revisada', wait);
    });
    await step('17-alteracao-senha', 'RF16/RF23 — validações, troca de senha e logout', async capture => {
        await account(page, 'security');
        const fill = async (current, confirmation) => {
            await page.locator('#senha-atual').fill(current);
            await page.locator('#senha-nova').fill(next);
            await page.locator('#senha-confirmacao').fill(confirmation);
        };
        let waitedForLimit = false;
        const change = async current => {
            const attempt = async () => {
                await fill(current, next);
                const [changed] = await Promise.all([
                    page.waitForResponse(response => response.url() === api + '/me/senha' &&
                        response.request().method() === 'PATCH', wait),
                    submit(page, 'senha-form'),
                ]);
                return changed;
            };
            const changed = await attempt();
            if (changed.status() !== 429 || waitedForLimit) return changed.status();
            const seconds = Number(await changed.headerValue('retry-after'));
            if (!Number.isInteger(seconds) || seconds < 1 || seconds > 900) return 429;
            waitedForLimit = true;
            console.log('RF16 — HTTP 429; aguardando Retry-After (' + seconds + ' s).');
            await delay((seconds + 1) * 1000);
            return (await attempt()).status();
        };
        const error = feedback(page, 'mensagem-senha', 'erro');
        await fill(pass, pass);
        await submit(page, 'senha-form');
        await contains(error, /confirmação/i);
        expect(await change(pass + 'x')).toBe(401);
        await contains(error, /senha atual não confere/i);
        expect(await change(pass)).toBe(200);
        await visible(feedback(page, 'mensagem-senha', 'sucesso'));
        await capture();
        await page.locator('#btn-sair').click();
        await visible(page.locator('#form-login'));
        await login(page, next);
        await visible(overview);
        return 'Senha atual incorreta: HTTP 401; alteração: HTTP 200; novo login confirmado.' +
            (waitedForLimit ? ' Janela do HTTP 429 respeitada antes da nova tentativa.' : '');
    });
    await step('19-favoritos', 'RF14 — salvar e consultar favorito', async () => {
        await tab(page, 'mapa');
        await popup(page);
        const point = await title(page).innerText();
        const [saved] = await Promise.all([
            page.waitForResponse(response => response.url().includes('/me/favoritos/') &&
                response.request().method() === 'POST', wait),
            card(page).locator('.btn-favorito').click(),
        ]);
        expect(saved.ok()).toBe(true);
        await tab(page, 'login');
        await account(page, 'favorites');
        await expect(page.locator('#lista-favoritos h4')).toHaveText(point, wait);
    });
    await step('20-favoritos-vazios', 'RF14 — remover favorito e exibir estado vazio', async () => {
        await page.locator('#lista-favoritos').getByRole('button', { name: 'Remover', exact: true }).click();
        await contains(page.locator('#lista-favoritos'), 'Nenhum ecoponto salvo.');
    });
    await step('09-envio-avaliacao', 'RF13 — rejeitar ausência de nota e enviar avaliação', async () => {
        await tab(page, 'mapa');
        await reviews(page);
        const send = page.locator('#btn-enviar-avaliacao');
        await send.click();
        await contains(feedback(page, 'mensagem-avaliacao', 'erro'), /selecione uma nota/i);
        await page.locator('.estrela[data-nota="5"]').click();
        await page.locator('#texto-avaliacao').fill(review);
        await send.click();
        await visible(feedback(page, 'mensagem-avaliacao', 'sucesso'));
    });
    await step('18-historico-avaliacoes', 'RF17 — avaliação persistida no histórico', async () => {
        await tab(page, 'login');
        await account(page, 'reviews');
        await contains(page.locator('#lista-minhas-avaliacoes'), review);
    });
    await step(null, 'RF23 — expiração local de sessão', async () => {
        await page.evaluate(() => {
            const key = 'ecomap-session-v1';
            const session = JSON.parse(sessionStorage.getItem(key));
            session.expiresAt = Date.now() - 1000;
            sessionStorage.setItem(key, JSON.stringify(session));
        });
        await reload(page);
        await tab(page, 'login');
        await visible(page.locator('#form-login'));
        return 'Expiração induzida no navegador; JWT no servidor não alterado.';
    });
    await step('34-falha-api', 'RF04 — falha de API, cache e recuperação', async capture => {
        await tab(page, 'mapa');
        const state = page.locator('#estado-ecopontos');
        await expect(state).toBeHidden(wait);
        await expect(marker(page).first()).toBeAttached(wait);
        const cachedCount = await marker(page).count();
        const route = '**/api/v1/ecopontos';
        await page.route(route, request => request.abort('failed'));
        try {
            await reload(page);
            await contains(state, /última lista salva/i);
            await expect(marker(page)).toHaveCount(cachedCount, wait);
            await capture();
        } finally {
            await page.unroute(route);
        }
        await reload(page);
        await expect(marker(page).first()).toBeAttached(wait);
        await expect(state).toBeHidden(wait);
        return 'Falha induzida no GET de ecopontos; cache e recuperação observados.';
    });
    await page.context().close();

    for (const [label, width, height, id] of [
        ['celular', 390, 844, '35-mobile'], ['tablet', 820, 1180, '37-tablet'], ['desktop', 1440, 900],
    ]) {
        const responsive = await open({ viewport: { width, height }, hasTouch: width < 1000 });
        await check('Responsividade — ' + label + ' ' + width + '×' + height, async () => {
            await expect(marker(responsive).first()).toBeAttached(wait);
            await layout(responsive);
            if (width <= 600) {
                const toggle = responsive.locator('#btn-toggle-painel');
                for (const expanded of ['true', 'false', 'true']) {
                    await toggle.tap();
                    await expect(toggle).toHaveAttribute('aria-expanded', expanded, wait);
                }
            }
            await tab(responsive, 'info');
            await visible(responsive.locator('#aba-info'));
            await layout(responsive);
            await tab(responsive, 'login');
            await visible(responsive.locator('#login-email'));
            await layout(responsive);
            await tab(responsive, 'mapa');
            await settledMap(responsive);
            return 'Mapa, Sobre e login navegáveis, sem rolagem horizontal no documento.';
        }, responsive, id);
        if (width <= 600) await axe(responsive, 'mapa celular');
        await responsive.context().close();
    }

    const keyboard = await open();
    await check('Teclado — aba Sobre, Enter e foco visível', async () => {
        const about = keyboard.locator(".aba-btn[onclick=\"mudarAba('info')\"]");
        for (let press = 0; press < 20; press++) {
            await keyboard.keyboard.press('Tab');
            if (await about.evaluate(element => element === document.activeElement)) break;
        }
        await expect(about).toBeFocused(wait);
        expect(await about.evaluate(element => {
            const style = getComputedStyle(element);
            return element.matches(':focus-visible') && (parseFloat(style.outlineWidth) > 0 || style.boxShadow !== 'none');
        })).toBe(true);
        await keyboard.keyboard.press('Enter');
        await visible(keyboard.locator('#aba-info'));
    }, keyboard, '36-teclado');
} finally {
    await browser.close();
    const row = cells => '| ' + cells.map(cell => String(cell ?? '—').replaceAll('|', '\\|')).join(' | ') + ' |';
    const approved = results.filter(result => result.status === 'Aprovado').length;
    const files = results.filter(result => result.file).length;
    const report = [
        '# Validação no navegador — área pública e conta', '',
        'Playwright/Chromium, frontend em ' + web + ' e API em ' + api + ' com PostgreSQL local de testes. ' +
            'Conta e dados fictícios por execução. Não usa credenciais administrativas. Veja os fluxos 21–33 no [relatório administrativo](./NAVEGADOR-ADMIN.md).',
        '',
        '**Execução (' + started + '):** ' + results.length + ' verificações, ' + approved + ' aprovadas, ' + (results.length - approved) +
            ' reprovadas; ' + files + ' capturas. Capturas de casos reprovados registram o estado observado, não o aceite.',
        '',
        'Coordenadas e permissão de localização configuradas no Chromium; falhas de rede e expiração induzidas no navegador. ' +
            'Em RF12 foi verificado o link acionável e seu destino, sem depender do carregamento do Google Maps. Os fluxos internos usam a API real. ' +
            'A verificação de teclado cobre a abertura da seção Sobre, não toda a interface.',
        '',
        '    npm ci --prefix e2e',
        '    $env:E2E_CHROMIUM = "$env:LOCALAPPDATA/ms-playwright/chromium-1194/chrome-win/chrome.exe"',
        '    node e2e/browser-public.mjs',
        '',
        '| Verificação | Status | Resultado observado | Evidência |',
        '| --- | --- | --- | --- |',
        ...results.map(result => row([result.label, result.status, result.detail ?? 'Comportamento esperado observado.',
            result.file && '[' + result.file + '](./evidencias/' + result.file + ')'])),
        '',
        '## Axe (WCAG 2.0/2.1 A e AA)', '',
        'A rodada inicial sinalizou a região rolável de Sobre sem foco por teclado (scrollable-region-focusable em #aba-info). ' +
            'A correção de foco foi integrada durante a homologação; os resultados acima são da nova rodada.', '',
        '| Tela | Regra | Impacto | Nós | Seletores (até 8) |',
        '| --- | --- | --- | ---: | --- |',
        ...violations.map(row), '',
        '## Observação sobre RF15', '',
        'Em uma rodada anterior, uma edição imediata após abrir Perfil recebeu confirmação, mas o nome original permaneceu após recarga. ' +
            'A interface agora impede a edição nessa janela. O teste atrasa a consulta real sem substituir o resultado, confirma que o campo e o botão não permitem salvar, libera o GET e confere ' +
            'o conteúdo do PATCH e a persistência após recarga.', '',
    ].join('\n');
    await writeFile(new URL('NAVEGADOR.md', resultsDir), report);
    if (approved !== results.length) process.exitCode = 1;
}
