import fs from 'fs';
import path from 'path';
import config from '../selenium.config.js';

export async function takeScreenshot(driver, testName) {
  try {
    const dir = config.paths.screenshots;
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }

    const timestamp = Date.now();
    const sanitizedTitle = testName.replace(/[^a-zA-Z0-9_-]/g, '_').substring(0, 80);
    const filename = `${sanitizedTitle}_${timestamp}.png`;
    const fullPath = path.join(dir, filename);

    const image = await driver.takeScreenshot();
    fs.writeFileSync(fullPath, image, 'base64');
    console.log(`[Screenshot Captured]: ${fullPath}`);
    return filename;
  } catch (error) {
    console.warn(`[Screenshot Failed]: ${error.message}`);
    return null;
  }
}
