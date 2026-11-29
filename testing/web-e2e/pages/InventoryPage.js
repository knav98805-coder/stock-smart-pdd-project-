import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class InventoryPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.searchInput = By.css('input[placeholder*="Search"]');
    this.addProductBtn = By.xpath("//button[contains(., 'Add Product')]");
    this.productTable = By.css('table');
    this.tableHeaders = By.css('table th');
    this.productRows = By.css('table tbody tr');
    this.productNameInput = By.css('input[name="productName"], input#productName, input[placeholder*="Product Name"]');
    this.skuInput = By.css('input[name="sku"], input#sku, input[placeholder*="SKU"]');
    this.priceInput = By.css('input[name="price"], input#price, input[type="number"]');
    this.categorySelect = By.css('select[name="category"], select#category');
    this.saveProductBtn = By.xpath("//button[contains(., 'Save') or contains(., 'Submit') or contains(., 'Add')]");
  }

  async searchProduct(query) {
    if (await this.isElementPresent(this.searchInput, 3000)) {
      await this.type(this.searchInput, query);
    }
  }

  async isCatalogLoaded() {
    return await this.isElementPresent(this.productTable, 5000);
  }

  async openAddProductModal() {
    await this.click(this.addProductBtn);
  }
}
