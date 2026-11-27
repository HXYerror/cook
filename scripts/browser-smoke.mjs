import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { randomUUID } from 'node:crypto';

const origin = process.env.SMOKE_ORIGIN || 'http://127.0.0.1:8080';
const email = randomUUID() + '@example.test';
const password = randomUUID();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true });
try {
  const desktop = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  desktop.on('pageerror', error => errors.push(error.message));
  await desktop.goto(origin + '/register');
  await desktop.getByLabel('昵称').fill('验收账号');
  await desktop.getByLabel('邮箱').fill(email);
  await desktop.getByLabel('密码', { exact: true }).fill(password);
  await desktop.getByRole('button', { name: '注册并登录' }).click();
  await desktop.getByRole('heading', { name: '我的菜品' }).waitFor();
  await desktop.reload();
  await desktop.getByRole('button', { name: '账号' }).waitFor();
  assert.match(await desktop.getByRole('button', { name: '账号' }).innerText(), /验收账号/);
  await desktop.getByRole('button', { name: '新建菜品' }).click();
  await desktop.getByLabel('菜名').fill('清蒸豆腐');
  await desktop.getByLabel('食材', { exact: false }).fill('豆腐：一块');
  await desktop.getByLabel('做法', { exact: false }).fill('大火蒸熟');
  await desktop.locator('input[type=file]').setInputFiles({ name: 'dish.png', mimeType: 'image/png', buffer: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jZ1EAAAAASUVORK5CYII=', 'base64') });
  await desktop.getByRole('button', { name: '移除照片' }).waitFor();
  await desktop.getByRole('button', { name: /保\s*存/ }).click();
  await desktop.getByRole('heading', { name: '清蒸豆腐' }).waitFor();
  for (const width of [390, 320, 1440]) {
    await desktop.setViewportSize({ width, height: 850 });
    for (const path of ['dishes', 'menus', 'orders', 'calendar', 'profile', 'settings']) {
      await desktop.goto(origin + '/' + path);
      await desktop.locator('main h1').waitFor();
      assert.equal(await desktop.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, path + ' overflows at ' + width);
      assert.equal(await desktop.locator('.sidebar').evaluate(element => getComputedStyle(element).position), width < 650 ? 'fixed' : 'sticky');
    }
  }
  assert.deepEqual(errors, []);
  console.log('PASS: Chrome register, reload identity, upload, create recipe and responsive pages at 320/390/1440 px');
} finally { await browser.close(); }
