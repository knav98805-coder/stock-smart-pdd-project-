import { By } from 'selenium-webdriver';
import { BasePage } from './BasePage.js';

export class POSPage extends BasePage {
  constructor(driver) {
    super(driver);
    this.posContainer = By.xpath("//*[contains(text(), 'POS') or contains(text(), 'Cart') or contains(text(), 'Bill Summary')]");
    this.checkoutBtn = By.xpath("//button[contains(., 'Checkout') or contains(., 'Complete Bill') or contains(., 'Pay')]");
    this.cartItems = By.css('.cart-item, [data-testid="cart-item"], table tbody tr');
    this.subtotalAmount = By.xpath("//*[contains(text(), 'Subtotal') or contains(text(), 'Total')]/following-sibling::*");
    this.customerKhataSelect = By.css('select[name="khataCustomer"], select#khataCustomer');
    this.paymentMethodCash = By.xpath("//button[contains(., 'Cash')] | //input[@value='cash']");
    this.paymentMethodUPI = By.xpath("//button[contains(., 'UPI')] | //input[@value='upi']");
    this.paymentMethodKhata = By.xpath("//button[contains(., 'Khata')] | //input[@value='khata']");
  }

  async isPOSLoaded() {
    return await this.isElementPresent(this.posContainer, 5000);
  }

  async selectPaymentMethod(method) {
    if (method === 'cash') await this.click(this.paymentMethodCash);
    else if (method === 'upi') await this.click(this.paymentMethodUPI);
    else if (method === 'khata') await this.click(this.paymentMethodKhata);
  }
}
