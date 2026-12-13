/**
 * Simulated payment adapter. Real product would call Stripe/Adyen.
 * Test cards:
 *  - 4242 4242 4242 4242 → approved
 *  - 4000 0000 0000 0002 → declined
 *  - anything else ending in 0002 → declined; otherwise approved.
 */
export interface PaymentRequest {
  amountCents: number;
  cardNumber: string;
  expiry: string;
  cvc: string;
  customerId: string;
}

export interface PaymentResult {
  approved: boolean;
  transactionId: string;
  last4: string;
  declineReason?: string;
}

export interface PaymentAdapter {
  charge(req: PaymentRequest): Promise<PaymentResult>;
}

function luhnValid(digits: string): boolean {
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

export class SimulatedPaymentAdapter implements PaymentAdapter {
  async charge(req: PaymentRequest): Promise<PaymentResult> {
    const digits = req.cardNumber.replace(/\D/g, "");
    const last4 = digits.slice(-4);
    const tx = `sim_${Date.now().toString(36)}_${Math.floor(Math.random() * 1e6).toString(36)}`;
    if (digits.length < 15 || !luhnValid(digits)) {
      return { approved: false, transactionId: tx, last4, declineReason: "Invalid card number (simulated)" };
    }
    if (digits.endsWith("0002")) {
      return { approved: false, transactionId: tx, last4, declineReason: "Card declined by issuer (simulated test card)" };
    }
    return { approved: true, transactionId: tx, last4 };
  }
}

export const paymentAdapter: PaymentAdapter = new SimulatedPaymentAdapter();

export const TEST_CARDS = [
  { label: "Visa approved", number: "4242 4242 4242 4242", expiry: "12/28", cvc: "123" },
  { label: "Visa declined", number: "4000 0000 0000 0002", expiry: "12/28", cvc: "123" },
  { label: "Mastercard approved", number: "5555 5555 5555 4444", expiry: "12/28", cvc: "123" },
];
