const puppeteer = require('puppeteer');
const path = require('path');

describe('Looper for YouTube Extension E2E Tests', () => {
  let browser;
  let page;

  beforeAll(async () => {
    browser = await puppeteer.launch({
      headless: false,
      args: [
        `--disable-extensions-except=${path.resolve(__dirname, '../../')}`,
        `--load-extension=${path.resolve(__dirname, '../../')}`,
        '--no-sandbox',
        '--disable-setuid-sandbox'
      ]
    });
    page = await browser.newPage();
  });

  afterAll(async () => {
    await browser.close();
  });

  beforeEach(async () => {
    await page.goto('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await page.waitForSelector('video', { timeout: 10000 });
  });

  test('Extension loads and shows UI', async () => {
    // Click extension icon
    await page.evaluate(() => {
      chrome.runtime.sendMessage({ type: 'SHOW_UI' });
    });
    
    // Wait for UI to appear
    await page.waitForSelector('#ab-looper-container', { timeout: 5000 });
    
    const uiVisible = await page.$('#ab-looper-container');
    expect(uiVisible).toBeTruthy();
  });

  test('Can set A and B points', async () => {
    // Show UI first
    await page.evaluate(() => {
      chrome.runtime.sendMessage({ type: 'SHOW_UI' });
    });
    await page.waitForSelector('#ab-looper-container');

    // Set point A
    await page.keyboard.down('Alt');
    await page.keyboard.press('A');
    await page.keyboard.up('Alt');

    // Wait a moment
    await page.waitForTimeout(1000);

    // Set point B
    await page.keyboard.down('Alt');
    await page.keyboard.press('B');
    await page.keyboard.up('Alt');

    // Check if points are set
    const timeA = await page.$eval('#ab-time-a', el => el.textContent);
    const timeB = await page.$eval('#ab-time-b', el => el.textContent);
    
    expect(timeA).not.toBe('00:00');
    expect(timeB).not.toBe('00:00');
  });

  test('Can toggle looping', async () => {
    // Show UI and set points first
    await page.evaluate(() => {
      chrome.runtime.sendMessage({ type: 'SHOW_UI' });
    });
    await page.waitForSelector('#ab-looper-container');

    // Set points
    await page.keyboard.down('Alt');
    await page.keyboard.press('A');
    await page.keyboard.up('Alt');
    await page.waitForTimeout(500);
    await page.keyboard.down('Alt');
    await page.keyboard.press('B');
    await page.keyboard.up('Alt');

    // Toggle loop
    await page.keyboard.down('Alt');
    await page.keyboard.press('L');
    await page.keyboard.up('Alt');

    // Check loop status
    const loopStatus = await page.$eval('#ab-loop-status', el => el.textContent);
    expect(loopStatus).toContain('Looping');
  });

  test('Can clear points', async () => {
    // Show UI and set points first
    await page.evaluate(() => {
      chrome.runtime.sendMessage({ type: 'SHOW_UI' });
    });
    await page.waitForSelector('#ab-looper-container');

    // Set points
    await page.keyboard.down('Alt');
    await page.keyboard.press('A');
    await page.keyboard.up('Alt');
    await page.waitForTimeout(500);
    await page.keyboard.down('Alt');
    await page.keyboard.press('B');
    await page.keyboard.up('Alt');

    // Clear points
    await page.keyboard.down('Alt');
    await page.keyboard.press('C');
    await page.keyboard.up('Alt');

    // Check if points are cleared
    const timeA = await page.$eval('#ab-time-a', el => el.textContent);
    const timeB = await page.$eval('#ab-time-b', el => el.textContent);
    
    expect(timeA).toBe('00:00');
    expect(timeB).toBe('00:00');
  });
});
