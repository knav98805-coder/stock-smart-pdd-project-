import { mobileReporter } from './mobileExcelReporter.js';
import { generateMobileHtmlReport } from './mobileHtmlReporter.js';

export async function runGenerate() {
  console.log('Generating Mobile Appium Test Report artifacts...');
  const excelPath = await mobileReporter.generateReport();
  const htmlPath = generateMobileHtmlReport(mobileReporter.results);
  console.log(`Reports successfully generated:\n- Excel: ${excelPath}\n- HTML: ${htmlPath}`);
}

if (process.argv[1]?.endsWith('generateReports.js')) {
  runGenerate();
}
