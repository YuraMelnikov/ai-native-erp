import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { expectNoA11yViolations } from './a11y.js';

interface E2EState {
  adminLogin: string;
  adminTempPassword: string;
}

const state = JSON.parse(readFileSync('test-results/e2e-state.json', 'utf8')) as E2EState;
const ADMIN_PASSWORD = 'AdminNewPass1!';
const WORKER_PASSWORD = 'WorkerPass12!';

async function changePassword(page: Page, current: string, next: string): Promise<void> {
  await page.getByLabel('Текущий пароль').fill(current);
  await page.getByLabel('Новый пароль', { exact: true }).fill(next);
  await page.getByLabel('Повторите новый пароль').fill(next);
  await page.getByRole('button', { name: 'Сменить пароль' }).click();
}

async function login(page: Page, login: string, password: string): Promise<void> {
  await page.goto('/login');
  await page.getByLabel('Логин').fill(login);
  await page.getByLabel('Пароль').fill(password);
  await page.getByRole('button', { name: 'Войти' }).click();
}

// Кейсы идут по порядку и делят состояние: падение показывает, какой шаг сломался.
test.describe.configure({ mode: 'serial' });

test.describe('администрирование', () => {
  let adminContext: BrowserContext;
  let admin: Page;
  let userContext: BrowserContext | undefined;
  let user: Page | undefined;
  let workerTempPassword = '';

  test.beforeAll(async ({ browser }) => {
    adminContext = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    admin = await adminContext.newPage();
  });

  test.afterAll(async () => {
    await adminContext.close();
    await userContext?.close();
  });

  test('вход администратора, смена временного пароля и главная', async () => {
    await admin.goto('/login');
    await admin.screenshot({ path: 'test-results/screenshots/login-desktop.png' });
    await login(admin, state.adminLogin, state.adminTempPassword);
    await expect(admin).toHaveURL(/\/change-password/);
    await changePassword(admin, state.adminTempPassword, ADMIN_PASSWORD);

    // После смены пароля — главная с карточками модулей, а не сразу админка.
    await expect(admin).toHaveURL(/\/$/);
    await expect(admin.getByRole('heading', { name: /Здравствуйте/ })).toBeVisible();
    await expectNoA11yViolations(admin, 'home');
  });

  test('меню и раздел администрирования', async () => {
    // Гамбургер содержит только модули; подпункты — вкладками внутри раздела.
    await admin.getByRole('button', { name: 'Меню' }).click();
    await admin.getByRole('dialog', { name: 'Меню' }).getByRole('link', { name: 'Администрирование' }).click();
    await expect(admin).toHaveURL(/\/admin\/users/);
    await expect(admin.getByRole('heading', { name: 'Пользователи' })).toBeVisible();
    await expect(admin.getByRole('navigation', { name: 'Администрирование' })).toBeVisible();
    await expect(admin.getByRole('link', { name: 'Роли' })).toBeVisible();
    await expect(admin.getByRole('link', { name: 'Подразделения' })).toBeVisible();
    await expect(admin.getByRole('link', { name: 'Журнал' })).toBeVisible();
    await expectNoA11yViolations(admin, 'users');
  });

  test('подразделение: создание', async () => {
    await admin.goto('/admin/departments');
    await admin.getByRole('button', { name: 'Добавить корневое' }).click();
    const departmentDialog = admin.getByRole('dialog');
    await departmentDialog.getByLabel('Название').fill('Склад');
    await departmentDialog.getByRole('button', { name: 'Создать' }).click();
    await expect(admin.getByText('Склад', { exact: true })).toBeVisible();
    await expectNoA11yViolations(admin, 'departments');
  });

  test('роль: создание', async () => {
    await admin.goto('/admin/roles');
    await admin.getByRole('button', { name: 'Добавить роль' }).click();
    const roleDialog = admin.getByRole('dialog');
    await roleDialog.getByLabel('Название').fill('Без доступа');
    await roleDialog.getByRole('button', { name: 'Сохранить' }).click();
    await expect(admin.getByText('Без доступа', { exact: true })).toBeVisible();
  });

  test('пользователь: создание, временный пароль и адаптив', async () => {
    await admin.goto('/admin/users');
    await admin.getByRole('button', { name: 'Добавить пользователя' }).click();
    const userDialog = admin.getByRole('dialog');
    await userDialog.getByLabel('Логин').fill('worker');
    await userDialog.getByLabel('ФИО').fill('Рабочий Без Доступа');
    await userDialog.getByRole('button', { name: 'Сохранить' }).click();

    await expect(admin.getByRole('heading', { name: 'Временный пароль' })).toBeVisible();
    workerTempPassword = (await admin.getByRole('dialog').locator('code').innerText()).trim();
    expect(workerTempPassword.length).toBeGreaterThanOrEqual(10);
    await admin.getByRole('button', { name: 'Готово' }).click();
    await expect(admin.getByText('worker', { exact: true })).toBeVisible();
    await admin.screenshot({ path: 'test-results/screenshots/users-desktop.png', fullPage: true });

    await admin.setViewportSize({ width: 820, height: 1180 });
    await admin.goto('/admin/users');
    await expect(admin.getByText('worker', { exact: true })).toBeVisible();
    await admin.screenshot({ path: 'test-results/screenshots/users-tablet.png', fullPage: true });
    await admin.goto('/admin/departments');
    await expect(admin.getByText('Склад', { exact: true })).toBeVisible();
    await admin.screenshot({ path: 'test-results/screenshots/departments-tablet.png', fullPage: true });
    await admin.setViewportSize({ width: 1440, height: 900 });

    await admin.getByRole('button', { name: /E2E Администратор/ }).click();
    await admin.getByRole('button', { name: 'Выйти' }).click();
    await expect(admin).toHaveURL(/\/login/);
  });

  test('worker: первый вход, смена пароля и отсутствие доступа', async ({ browser }) => {
    userContext = await browser.newContext({ viewport: { width: 820, height: 1180 } });
    user = await userContext.newPage();
    await login(user, 'worker', workerTempPassword);
    await expect(user).toHaveURL(/\/change-password/);
    await changePassword(user, workerTempPassword, WORKER_PASSWORD);
    await expect(user.getByRole('heading', { name: 'Нет доступных модулей' })).toBeVisible();

    await user.goto('/admin/users');
    await expect(user.getByRole('link', { name: 'Пользователи' })).toHaveCount(0);
    await expect(user.getByText(/Нет доступа к модулю «Администрирование»/)).toBeVisible();
    const forbidden = await user.request.get('/api/admin/users');
    expect(forbidden.status()).toBe(403);
    await user.screenshot({ path: 'test-results/screenshots/no-access-tablet.png', fullPage: true });
  });

  test('админ завершает сессии worker — тот вылетает на вход', async () => {
    await login(admin, state.adminLogin, ADMIN_PASSWORD);
    await expect(admin).toHaveURL(/\/$/);
    await admin.getByRole('link', { name: 'Администрирование' }).click();
    await expect(admin).toHaveURL(/\/admin\/users/);

    const workerRow = admin.getByRole('row', { name: /worker/ });
    await workerRow.getByRole('button', { name: 'Сессии' }).click();
    const sessionsDialog = admin.getByRole('dialog');
    await expect(sessionsDialog.getByRole('button', { name: 'Завершить все' })).toBeVisible();
    await sessionsDialog.getByRole('button', { name: 'Завершить все' }).click();
    await expect(admin.getByText('Все сессии завершены')).toBeVisible();

    if (!user) throw new Error('Нет страницы worker: предыдущий кейс не выполнился');
    await user.reload();
    await expect(user).toHaveURL(/\/login/, { timeout: 20_000 });
  });
});
