export class Helper {
  static convertPriceToNumber(price: string): number {
    const cleaned = price.replace(/[^0-9.]/g, '');
    return Number(cleaned);
  }

  static getProductDetails() {
    return {
      productName: 'MacBook',
      productQuantity: '1',
      totalPrice: '$602.00',
    };
  }

  static getLoginDetails() {
    return {
      email: 'pavanol@xyz.com',
      password: 'test@123',
    };
  }

  static getStackShopCredentials() {
    return {
      alexEmail: process.env.STACKSHOP_EMAIL || 'alex@stackshop.test',
      samEmail: process.env.STACKSHOP_SAM_EMAIL || 'sam@stackshop.test',
      lockedEmail: process.env.STACKSHOP_LOCKED_EMAIL || 'locked@stackshop.test',
      password: process.env.STACKSHOP_PASSWORD || 'Password123!',
    };
  }

  static getStackShopDeliveryDetails() {
    return {
      fullName: 'Alex Tester',
      address: '10 Downing Street',
      city: 'London',
      postcode: 'SW1A 2AA',
    };
  }

  static getStackShopPaymentCards() {
    return {
      validCard: '4242 4242 4242 4242',
      declinedCard: '4000 0000 0000 0002',
      expiry: '12/28',
      expiredExpiry: '01/20',
      cvv: '123',
    };
  }
}
