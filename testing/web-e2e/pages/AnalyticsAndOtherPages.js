import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class AnalyticsPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.forecastChartContainer = By.xpath("//*[contains(text(), 'Sales Forecast') or contains(text(), 'Demand Forecast')]");
    this.rechartsWrapper = By.css('.recharts-responsive-container, svg.recharts-surface');
    this.supplyChainAnalytics = By.xpath("//*[contains(text(), 'Supply Chain') or contains(text(), 'Inventory Health')]");
    this.dateRangeFilter = By.css('select[name="dateRange"], button[aria-label="Filter"]');
  }

  async isForecastChartVisible() {
    return await this.isElementPresent(this.forecastChartContainer, 5000);
  }
}

export class AIAssistantPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.assistantContainer = By.xpath("//*[contains(text(), 'AI Assistant') or contains(text(), 'StockSmart AI')]");
    this.chatInput = By.css('input[placeholder*="Ask"], textarea[placeholder*="Ask"]');
    this.sendButton = By.css('button[aria-label="Send"], button[type="submit"]');
    this.morningBriefingCard = By.xpath("//*[contains(text(), 'Morning Briefing') or contains(text(), 'Briefing')]");
  }

  async isAssistantVisible() {
    return await this.isElementPresent(this.assistantContainer, 5000);
  }

  async askQuestion(prompt) {
    await this.type(this.chatInput, prompt);
    await this.click(this.sendButton);
  }
}

export class KhataPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.khataContainer = By.xpath("//*[contains(text(), 'Digital Khata') or contains(text(), 'Customer Ledger')]");
    this.addCustomerBtn = By.xpath("//button[contains(., 'Add Customer')]");
    this.customerList = By.css('.khata-customer-list, table');
    this.recordCreditBtn = By.xpath("//button[contains(., 'Give Credit') or contains(., 'Debit')]");
    this.recordPaymentBtn = By.xpath("//button[contains(., 'Accept Payment') or contains(., 'Credit')]");
  }

  async isKhataVisible() {
    return await this.isElementPresent(this.khataContainer, 5000);
  }
}
