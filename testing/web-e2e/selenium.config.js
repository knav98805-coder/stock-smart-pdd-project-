import path from 'path';
import dotenv from 'dotenv';

dotenv.config();

const ROOT_DIR = process.cwd().includes('web-e2e') ? process.cwd() : path.resolve(process.cwd(), 'testing/web-e2e');

export const config = {
  baseUrl: (process.env.BASE_URL || 'http://localhost:3000').replace(/\/+$/, ''),
  browser: (process.env.BROWSER || 'chrome').toLowerCase(),
  headless: process.env.HEADLESS !== 'false',
  timeouts: {
    explicitWait: parseInt(process.env.EXPLICIT_WAIT || '15000', 10),
    pageLoad: parseInt(process.env.PAGE_LOAD_TIMEOUT || '30000', 10),
    script: parseInt(process.env.SCRIPT_TIMEOUT || '15000', 10)
  },
  paths: {
    excelReport: path.resolve(ROOT_DIR, 'reports/Selenium_Test_Report.xlsx'),
    htmlReport: path.resolve(ROOT_DIR, 'reports/Selenium_HTML_Report.html'),
    screenshots: path.resolve(ROOT_DIR, 'reports/screenshots')
  }
};

export default config;
