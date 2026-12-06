import { chromium } from 'playwright';
import { expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const web = 'http://127.0.0.1:5500';
const api = 'http://localhost:10000/api/v1';
const resultsDir = new URL('../test-results/', import.meta.url);
const evidence = new URL('evidencias/', resultsDir);
const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Carregue .env.e2e com --env-file.');
const run = randomUUID().slice(0, 8);
const person = 'Pessoa fictícia ' + run;
const email = 'admin-e2e-' + run + '@example.invalid';
const password = 'Teste!' + randomUUID();
const point = 'Ecoponto fictício ' + run;
const edited = point + ' revisado';
const address = 'Rua da Demonstração ' + run;
const comment = 'Comentário fictício ' + run;
const news = 'Coleta seletiva de demonstração ' + run;
const revisedNews = news + ' revisada';
const results = [];
const findings = [];
const screenshots = new Set();
const selected = process.argv[2] ?? 'todos';
if (!['admin', 'noticias', 'todos'].includes(selected)) throw new Error('Use admin, noticias ou todos.');
const executablePath = process.env.E2E_CHROMIUM ?? [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',
].find(existsSync);
const browser = await chromium.launch({ executablePath });
await mkdir(evidence, { recursive: true });

async function open() {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ignoreHTTPSErrors: true });
    await context.route(/^https?:\/\/(?:ecomap\.pimencon\.com\.br|ecomap-api-mwce\.onrender\.com)(?:\/|$)/, route => route.abort());
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.goto(web, { waitUntil: 'domcontentloaded' });
    return page;
}

const section = (page, name) => page.locator('[data-admin-section="' + name + '"]').click();
const article = (page, list, value) => page.locator(list + ' article').filter({ hasText: value });
const button = (scope, name) => scope.getByRole('button', { name, exact: true });
const id = (page, name) => page.locator('#' + name);
const responseFor = (page, path, method = 'GET') => page.waitForResponse(response =>
    response.url().startsWith(api + path) && response.request().method() === method);
const reload = page => page.reload({ waitUntil: 'domcontentloaded' });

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

async function shot(page, file, focus) {
    await focus?.scrollIntoViewIfNeeded();
    await settledMap(page);
    await page.screenshot({
        path: fileURLToPath(new URL(file + '.png', evidence)), animations: 'disabled',
        mask: [page.getByText(ADMIN_EMAIL, { exact: true }), page.locator('input[type=password], #login-email')],
    });
    screenshots.add(file);
}

async function check(label, action, file) {
    try {
        const detail = await action();
        results.push({ label, status: 'Aprovado', detail, file });
        console.log('OK — ' + label);
    } catch (error) {
        const detail = String(error.message).replaceAll(ADMIN_EMAIL, '[oculto]')
            .replaceAll(ADMIN_PASSWORD, '[oculto]').replaceAll(password, '[oculto]')
            .split('\n').filter(line => line.trim()).slice(0, 9).join(' ').replace(/\u001b\[[0-9;]*m/g, '');
        results.push({ label, status: 'Reprovado', detail, file: screenshots.has(file) ? file : undefined });
        console.log('FALHA — ' + label + ': ' + detail);
    }
}

async function scan(page, label) {
    await check('axe — ' + label, async () => {
        const scan = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
        for (const rule of scan.violations) {
            findings.push(label + ': ' + rule.id + ' (' + rule.impact + ') — ' +
                rule.nodes.map(node => node.target.join(' > ')).join(', '));
        }
        expect(scan.violations.map(rule => rule.id)).toEqual([]);
        return scan.incomplete.length + ' regra(s) com revisão manual.';
    });
}

async function enterAdmin(page) {
    await id(page, 'aba-login-btn').click();
    if (!(await id(page, 'btn-admin-tab').isVisible())) {
        await id(page, 'login-email').fill(ADMIN_EMAIL);
        await id(page, 'login-senha').fill(ADMIN_PASSWORD);
        const response = responseFor(page, '/login', 'POST');
        await page.locator('#form-login button[type=submit]').click();
        expect((await response).status()).toBe(200);
    }
    await id(page, 'btn-admin-tab').click();
}

async function confirm(page, trigger, choice, capture) {
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(button(dialog, 'Cancelar')).toBeFocused();
    await capture?.(dialog);
    await button(dialog, choice).click();
    await expect(dialog).toBeHidden();
}

async function fixture(path, payload, token) {
    const response = await fetch(api + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) },
        body: JSON.stringify(payload),
    });
    if (!response.ok) throw new Error('Fixture ' + path + ': HTTP ' + response.status);
    return response.json();
}

async function publicPoint(visitor, name, present = true) {
    const response = responseFor(visitor, '/ecopontos');
    await reload(visitor);
    expect((await response).status()).toBe(200);
    await expect(id(visitor, 'estado-ecopontos')).toBeHidden();
    await expect(visitor.locator('.leaflet-marker-icon').first()).toBeAttached();
    await expect(visitor.getByRole('button', { name, exact: true })).toHaveCount(present ? 1 : 0);
}

async function adminSuite(page, visitor) {
    const points = name => article(page, '#admin-lista-ecopontos', name);
    const user = () => article(page, '#admin-usuarios-lista', person);
    const moderation = value => article(page, '#admin-moderacao-lista', value);
    let pointId;

    await check('RF18 — dashboard e indicadores reais', async () => {
        const response = responseFor(page, '/admin/dashboard');
        await id(page, 'admin-btn-dashboard-atualizar').click();
        const result = await response;
        expect(result.status()).toBe(200);
        const { resumo } = await result.json();
        expect(resumo.usuarios_total).toBeGreaterThan(0);
        await expect(id(page, 'admin-dash-usuarios')).toHaveText(String(resumo.usuarios_total));
        await expect(id(page, 'admin-dash-ecopontos')).toHaveText(String(resumo.ecopontos_ativos));
        await expect(id(page, 'admin-atividades')).toHaveAttribute('aria-busy', 'false');
        await shot(page, '21-dashboard');
    }, '21-dashboard');
    await scan(page, 'dashboard');

    await check('RF09 — listagem, busca vazia e recuperação', async () => {
        await section(page, 'ecopontos');
        await expect(page.locator('#admin-lista-ecopontos article').first()).toBeVisible();
        await id(page, 'admin-busca').fill('Sem correspondência ' + run);
        await id(page, 'admin-btn-buscar').click();
        await expect(id(page, 'admin-lista-ecopontos')).toContainText('Nenhum ecoponto encontrado');
        await id(page, 'admin-busca').clear();
        await id(page, 'admin-btn-buscar').click();
        const first = page.locator('#admin-lista-ecopontos article').first();
        await expect(first).toBeVisible();
        await shot(page, '22-listagem-ecopontos', first);
    }, '22-listagem-ecopontos');
    await scan(page, 'ecopontos');

    await check('RF01 — cadastro, formulário inválido e ecoponto público', async () => {
        const submit = id(page, 'admin-btn-salvar');
        await submit.click();
        expect(await id(page, 'admin-nome').evaluate(input => input.validity.valueMissing)).toBe(true);
        for (const [field, value] of Object.entries({
            nome: point, endereco: address, latitude: '91', longitude: '-44.30458', horario: 'Segunda a sexta, 8h às 17h',
        })) await id(page, 'admin-' + field).fill(value);
        await submit.click();
        expect(await id(page, 'admin-latitude').evaluate(input => input.validity.rangeOverflow)).toBe(true);
        await id(page, 'admin-latitude').fill('-2.53893');
        await submit.click();
        await expect(id(page, 'admin-form-message')).toContainText('Selecione pelo menos um material');
        await page.locator('#admin-materiais input[type=checkbox]').first().check();
        await shot(page, '23-cadastro-ecoponto', id(page, 'admin-ecoponto-form'));
        const response = responseFor(page, '/ecopontos', 'POST');
        await submit.click();
        const result = await response;
        expect(result.status()).toBe(201);
        ({ id: pointId } = (await result.json()).ecoponto);
        await expect(points(point)).toContainText('Ativo no mapa');
        await publicPoint(visitor, point);
    }, '23-cadastro-ecoponto');

    await check('RF02/RF09 — edição, busca por endereço e persistência pública', async () => {
        await id(page, 'admin-busca').fill(address);
        await id(page, 'admin-btn-buscar').click();
        await expect(id(page, 'admin-list-status')).toHaveText('1 registro(s)');
        await button(points(point), 'Editar').click();
        await expect(id(page, 'admin-nome')).toHaveValue(point);
        await id(page, 'admin-nome').fill(edited);
        await shot(page, '24-edicao-ecoponto', id(page, 'admin-ecoponto-form'));
        await id(page, 'admin-btn-salvar').click();
        await expect(points(edited)).toBeVisible();
        await publicPoint(visitor, edited);
        await expect(visitor.getByRole('button', { name: point, exact: true })).toHaveCount(0);
    }, '24-edicao-ecoponto');

    await check('RF03 — cancelar, inativar e reativar com reflexo público', async () => {
        const inactivate = button(points(edited), 'Inativar');
        await confirm(page, inactivate, 'Cancelar');
        await publicPoint(visitor, edited);
        await confirm(page, inactivate, 'Confirmar');
        await expect(points(edited)).toContainText('Inativo');
        await shot(page, '25-inativacao-ecoponto', points(edited));
        await publicPoint(visitor, edited, false);
        await confirm(page, button(points(edited), 'Reativar'), 'Confirmar');
        await expect(points(edited)).toContainText('Ativo no mapa');
        await publicPoint(visitor, edited);
    }, '25-inativacao-ecoponto');

    await check('RF19 — busca, filtro e gestão de conta fictícia', async () => {
        await fixture('/registro', { nome: person, email, senha: password });
        await section(page, 'usuarios');
        await id(page, 'admin-usuarios-busca').fill(email);
        await id(page, 'admin-usuarios-tipo').selectOption('COMUM');
        await id(page, 'admin-usuarios-buscar').click();
        await expect(user()).toContainText('Usuário comum');
        await shot(page, '26-usuarios', user());
        await confirm(page, button(user(), 'Desativar conta'), 'Cancelar');
        await expect(user()).toContainText('Conta ativa');
        await confirm(page, button(user(), 'Desativar conta'), 'Confirmar');
        await expect(user()).toContainText('Conta inativa');
        await id(page, 'admin-usuarios-situacao').selectOption('INATIVOS');
        await id(page, 'admin-usuarios-buscar').click();
        await expect(user()).toContainText('Conta inativa');
        await confirm(page, button(user(), 'Ativar conta'), 'Confirmar');
        await expect(id(page, 'admin-usuarios-lista')).toContainText('Nenhum usuário encontrado');
    }, '26-usuarios');
    await scan(page, 'usuários');

    async function publicReview(text, noteVisible = true) {
        await publicPoint(visitor, edited);
        await visitor.getByRole('button', { name: edited, exact: true }).press('Enter');
        const pointCard = visitor.locator('.leaflet-popup .popup-moderno');
        await expect(pointCard.getByRole('heading')).toHaveText(edited);
        const response = responseFor(visitor, '/ecopontos/' + pointId + '/avaliacoes');
        await pointCard.getByRole('button', { name: /Ver avalia/i }).click();
        const result = await response;
        expect(result.status()).toBe(200);
        const list = id(visitor, 'container-comentarios');
        await expect(list).toHaveAttribute('aria-busy', 'false');
        const { avaliacoes } = await result.json();
        const publicReview = avaliacoes.find(review => review.autor === person);
        if (noteVisible) {
            expect(publicReview).toMatchObject({ nota: 5, texto: text ? comment : '' });
        } else {
            expect(publicReview).toBeUndefined();
        }
        await expect(list.getByText(person, { exact: true })).toHaveCount(noteVisible ? 1 : 0);
        if (text) await expect(list).toContainText(comment);
        else await expect(list).not.toContainText(comment);
    }

    await check('RF20 — cancelar e aprovar avaliação, nota pública após recarregar', async () => {
        expect(pointId).toBeTruthy();
        const { token } = await fixture('/login', { email, senha: password });
        await fixture('/ecopontos/' + pointId + '/avaliacoes', { nota: 5, comentario: comment }, token);
        await publicReview(false, false);
        await section(page, 'moderacao');
        await page.locator('[data-admin-moderation="avaliacoes"]').click();
        const row = moderation(person);
        await expect(row).toContainText('PENDENTE');
        await shot(page, '27-moderacao-avaliacoes', row);
        await confirm(page, button(row, 'Aprovar'), 'Cancelar');
        await expect(row).toContainText('PENDENTE');
        await confirm(page, button(row, 'Aprovar'), 'Confirmar');
        await expect(row).toHaveCount(0);
        await id(page, 'admin-moderacao-status').selectOption('APROVADO');
        await expect(row).toContainText('APROVADO');
        await publicReview(false);
    }, '27-moderacao-avaliacoes');
    await scan(page, 'moderação de avaliações');

    await check('RF21 — aprovar, cancelar exclusão e excluir só o comentário', async () => {
        await page.locator('[data-admin-moderation="comentarios"]').click();
        await id(page, 'admin-moderacao-status').selectOption('PENDENTE');
        const row = moderation(person);
        await expect(row).toContainText(comment);
        await shot(page, '28-moderacao-comentarios', row);
        await confirm(page, button(row, 'Aprovar'), 'Confirmar');
        await expect(row).toHaveCount(0);
        await id(page, 'admin-moderacao-status').selectOption('APROVADO');
        await expect(row).toContainText('APROVADO');
        await publicReview(true);
        await confirm(page, button(row, 'Excluir'), 'Cancelar');
        await publicReview(true);
        await confirm(page, button(row, 'Excluir'), 'Confirmar');
        await publicReview(false);
        await expect(id(page, 'admin-moderacao-message')).toContainText('Comentário excluído da exibição pública');
    }, '28-moderacao-comentarios');

    await check('RF21 — comentário inativo não aparece na fila administrativa', async () => {
        const row = moderation(person);
        const response = responseFor(page, '/admin/comentarios?status=TODOS');
        await id(page, 'admin-moderacao-status').selectOption('TODOS');
        const result = await response;
        expect(result.status()).toBe(200);
        const { comentarios } = await result.json();
        expect(comentarios.some(item => item.conteudo === comment)).toBe(false);
        await expect(id(page, 'admin-moderacao-lista')).toHaveAttribute('aria-busy', 'false');
        await expect(row).toHaveCount(0);
    });
    await scan(page, 'moderação de comentários');

    if (pointId) {
        await check('Limpeza — inativar apenas o ecoponto fictício desta execução', async () => {
            await section(page, 'ecopontos');
            await id(page, 'admin-busca').fill(address);
            await id(page, 'admin-btn-buscar').click();
            const row = page.locator('#admin-lista-ecopontos article').filter({ hasText: address });
            await expect(row).toHaveCount(1);
            const deactivate = button(row, 'Inativar');
            if (await deactivate.isVisible()) await confirm(page, deactivate, 'Confirmar');
            const currentName = await row.getByRole('heading').innerText();
            await expect(row).toContainText('Inativo');
            await publicPoint(visitor, currentName, false);
        });
    }
}

async function report() {
    const path = new URL('NAVEGADOR-ADMIN.md', resultsDir);
    const { readFile } = await import('node:fs/promises');
    const previous = await readFile(path, 'utf8').catch(error => {
        if (error.code !== 'ENOENT') throw error;
        return '';
    });
    const start = '<!-- ' + selected + ' -->';
    const end = '<!-- /' + selected + ' -->';
    const lines = [
        start,
        '',
        '## Execução: ' + selected,
        '',
        'Comando na raiz: `node --env-file=.env.e2e e2e/browser-admin.mjs ' + selected + '`.',
        '',
        'Chrome/Chromium, 1440 × 900. Frontend 127.0.0.1:5500, API localhost:10000 e PostgreSQL ecomap_test.',
        'Os registros são fictícios. Cadastro da conta e envio inicial da avaliação são fixtures da API local; as ações administrativas são pelo navegador.',
        'As simulações, quando usadas, são identificadas no cenário correspondente. axe não substitui revisão manual.',
        '',
        '| Cenário | Resultado | Evidência | Observação |',
        '| --- | --- | --- | --- |',
        ...results.map(result => '| ' + [result.label, result.status,
            result.file ? '[' + result.file + '](./evidencias/' + result.file + '.png)' : '—',
            (result.detail ?? '—').replaceAll('|', '\\|')].join(' | ') + ' |'),
        '',
        results.filter(result => result.status === 'Aprovado').length + ' aprovados, ' +
            results.filter(result => result.status === 'Reprovado').length + ' reprovados.',
        '',
        ...findings.map(finding => '- ' + finding),
        '',
        ...(selected === 'noticias' ? [] : [
            'Nota de reexecução: a asserção inicial de RF21 falhou porque esperava ver o comentário excluído na fila “Todas as situações”.',
            'A regra é preservar o registro inativo no banco, sem exibi-lo na fila ou na API pública.',
            'A expectativa foi corrigida no teste, sem mudança na aplicação.',
            'A persistência do registro é verificada pela [integração PostgreSQL](../backend/integration/postgres.mjs).',
            '',
        ]),
        end,
    ];
    const body = lines.join('\n');
    const heading = '# Validação de navegador — administração e notícias\n';
    const retained = selected === 'todos' || previous.includes('<!-- todos -->') ? heading : previous || heading;
    const offset = retained.indexOf(start);
    const doc = offset < 0 ? retained.trimEnd() + '\n\n' + body + '\n' :
        retained.slice(0, offset) + body + retained.slice(retained.indexOf(end, offset) + end.length);
    await writeFile(path, doc);
}

try {
    const page = await open();
    const visitor = await open();
    await check('Acesso administrativo pelo navegador', async () => {
        await enterAdmin(page);
        await expect(id(page, 'admin-btn-dashboard-atualizar')).toBeVisible();
    });
    if (results[0].status === 'Aprovado') {
        if (selected !== 'noticias') await adminSuite(page, visitor);
        if (selected !== 'admin') await newsSuite(page, visitor);
    }
} finally {
    await browser.close();
    await report();
}
process.exitCode = results.some(result => result.status === 'Reprovado') ? 1 : 0;

async function newsSuite(page, visitor) {
    const adminCard = title => article(page, '#admin-noticias-lista', title);
    const publicCard = title => article(visitor, '#noticias-lista', title);
    const fields = {
        title: id(page, 'admin-noticia-titulo'),
        summary: id(page, 'admin-noticia-resumo'),
        image: id(page, 'admin-noticia-imagem'),
    };
    const summary = 'Notícia fictícia sobre a separação de recicláveis em São Luís.';
    const imagePath = '/e2e-demo-image.svg';
    const image = web + imagePath;
    // The local illustrated fixture isolates image rendering from external hosts.
    for (const tab of [page, visitor]) {
        await tab.route(image, route => route.fulfill({
            contentType: 'image/svg+xml',
            body: '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="400" viewBox="0 0 800 400"><rect width="800" height="400" fill="#174c42"/><circle cx="400" cy="200" r="146" fill="#d5f4db"/><text x="400" y="255" text-anchor="middle" font-size="155" fill="#174c42">♻</text></svg>',
        }));
    }

    async function publicNews() {
        await reload(visitor);
        const response = responseFor(visitor, '/noticias');
        await visitor.locator('[aria-controls="aba-noticias"]').click();
        const result = await response;
        expect(result.status()).toBe(200);
        await expect(id(visitor, 'noticias-lista')).toHaveAttribute('aria-busy', 'false');
        await expect(id(visitor, 'noticias-repetir')).toBeHidden();
        return (await result.json()).noticias;
    }

    await check('RF05 — validar campos e cadastrar notícia', async () => {
        await section(page, 'noticias');
        const submit = button(page.locator('#admin-noticias-form'), 'Cadastrar notícia');
        await submit.click();
        expect(await fields.title.evaluate(input => input.validity.valueMissing)).toBe(true);
        await fields.title.fill(news);
        await fields.summary.fill(summary);
        await fields.image.fill('ftp://example.invalid/imagem.png');
        await submit.click();
        expect(await fields.image.evaluate(input => input.validity.customError)).toBe(true);
        await fields.image.fill(image);
        await shot(page, '31-cadastro-noticia', id(page, 'admin-noticias-form'));
        const response = responseFor(page, '/admin/noticias', 'POST');
        await submit.click();
        expect((await response).status()).toBe(201);
        await expect(adminCard(news)).toBeVisible();
        await expect(id(page, 'admin-noticias-feedback')).toHaveText('Notícia cadastrada.');
        return 'URL da imagem atendida por fixture local; cadastro e listagem na API real.';
    }, '31-cadastro-noticia');
    await scan(page, 'notícias administrativas');

    await check('RF07 — notícia pública persistida com imagem, resumo e data', async () => {
        await publicNews();
        const row = publicCard(news);
        await expect(row.getByRole('heading', { name: news, exact: true })).toBeVisible();
        await expect(row).toContainText(summary);
        await expect(row.locator('time')).toHaveAttribute('datetime', /^\d{4}-\d{2}-\d{2}T/);
        const picture = row.getByRole('img', { name: 'Imagem da notícia: ' + news });
        await picture.scrollIntoViewIfNeeded();
        await expect.poll(() => picture.evaluate(element => element.naturalWidth)).toBeGreaterThan(0);
        await shot(visitor, '29-noticias-publicas', row);
        return 'Dados consultados na API real por visitante sem sessão; apenas a imagem é uma fixture local.';
    }, '29-noticias-publicas');
    await scan(visitor, 'notícias públicas preenchidas');

    await check('RF06/RF07 — edição, cancelamento de edição e persistência pública', async () => {
        const edit = button(adminCard(news), 'Editar notícia: ' + news);
        await edit.click();
        await expect(fields.title).toBeFocused();
        await expect(fields.title).toHaveValue(news);
        await fields.title.fill('Alteração descartada');
        await id(page, 'admin-noticias-cancelar').click();
        await expect(fields.title).toHaveValue('');
        await edit.click();
        await fields.title.fill(revisedNews);
        await shot(page, '32-edicao-noticia', id(page, 'admin-noticias-form'));
        const response = responseFor(page, '/admin/noticias/', 'PUT');
        await button(id(page, 'admin-noticias-form'), 'Salvar edição').click();
        expect((await response).status()).toBe(200);
        await expect(adminCard(revisedNews)).toBeVisible();
        await publicNews();
        await expect(publicCard(revisedNews)).toBeVisible();
        await expect(id(visitor, 'noticias-lista').getByRole('heading', { name: news, exact: true })).toHaveCount(0);
    }, '32-edicao-noticia');

    await check('RF07 — imagem indisponível, erro de rede e recuperação', async () => {
        const endpoint = api + '/noticias';
        await visitor.unroute(image);
        await visitor.route(image, route => route.abort());
        try {
            await publicNews();
            await publicCard(revisedNews).scrollIntoViewIfNeeded();
            await expect(publicCard(revisedNews)).toContainText('Imagem indisponível');
        } finally {
            await visitor.unroute(image);
        }
        await visitor.route(endpoint, route => route.abort(), { times: 1 });
        await reload(visitor);
        await visitor.locator('[aria-controls="aba-noticias"]').click();
        await expect(id(visitor, 'noticias-status')).toHaveText('Não foi possível carregar as notícias.');
        await id(visitor, 'noticias-repetir').click();
        await expect(publicCard(revisedNews)).toBeVisible();
        return 'Falhas de imagem e GET induzidas no navegador; recuperação consultou a API real.';
    });

    await check('RF06/RF07 — cancelar e confirmar remoção, verificar ausência pública', async () => {
        const remove = button(adminCard(revisedNews), 'Remover notícia: ' + revisedNews);
        await confirm(page, remove, 'Cancelar');
        await publicNews();
        await expect(publicCard(revisedNews)).toBeVisible();
        await confirm(page, remove, 'Confirmar', dialog => shot(page, '33-remocao-noticia', dialog));
        await expect(id(page, 'admin-noticias-feedback')).toHaveText('Notícia removida.');
        await expect(adminCard(revisedNews)).toHaveCount(0);
        await publicNews();
        await expect(publicCard(revisedNews)).toHaveCount(0);
    }, '33-remocao-noticia');

    await check('RF07 — estado público vazio', async () => {
        const items = await publicNews();
        if (items.length) {
            await visitor.route(api + '/noticias', route => route.fulfill({ json: { noticias: [] } }), { times: 1 });
            await publicNews();
        }
        await expect(id(visitor, 'noticias-status')).toHaveText('Nenhuma notícia publicada.');
        await expect(visitor.locator('#noticias-lista article')).toHaveCount(0);
        await shot(visitor, '30-noticias-vazias');
        return items.length ? 'GET vazio simulado para preservar outras notícias de teste.' : 'API real vazia após remoção.';
    }, '30-noticias-vazias');
    await scan(visitor, 'notícias públicas vazias');
}
