import { excelReporter } from './excelReporter.js';
import { generateHtmlReport } from './htmlReporter.js';

export async function runGenerate() {
  console.log('Generating Selenium Test Report artifacts...');
  const excelPath = await excelReporter.generateReport();
  const htmlPath = generateHtmlReport(excelReporter.results);
  console.log(`Reports successfully generated:\n- Excel: ${excelPath}\n- HTML: ${htmlPath}`);
}

if (process.argv[1]?.endsWith('generateReports.js')) {
  runGenerate();
}
