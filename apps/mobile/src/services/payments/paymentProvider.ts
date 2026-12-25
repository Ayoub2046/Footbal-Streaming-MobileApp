/**
 * Approved Payment Gateway Interface (Phase 1 Preparation).
 *
 * IMPORTANT: No fake payment processing is implemented.
 * Checkout sessions must be created server-side via NestJS Phase 3 API
 * with approved regional & global providers (e.g., Mobile Money / Card Gateway / Store IAP).
 */
export interface PaymentMethodDescriptor {
  id: 'mobile_money' | 'card' | 'app_store_iap';
  label: string;
  subtitle: string;
  status: 'ready_for_backend' | 'coming_soon';
}

export interface CheckoutSessionRequest {
  planId: 'weekly' | 'monthly' | 'yearly';
  paymentMethodId: PaymentMethodDescriptor['id'];
}

export interface CheckoutSessionResponse {
  mode: 'integration_stub';
  message: string;
}

export const SUPPORTED_PAYMENT_METHODS: PaymentMethodDescriptor[] = [
  {
    id: 'mobile_money',
    label: 'Regional Mobile Money (EVC Plus / Zaad / Sahal)',
    subtitle: 'Server-verified mobile wallet authorization (Backend Phase 3)',
    status: 'ready_for_backend',
  },
  {
    id: 'card',
    label: 'Visa / Mastercard',
    subtitle: 'Tokenized gateway checkout (Backend Phase 3)',
    status: 'ready_for_backend',
  },
  {
    id: 'app_store_iap',
    label: 'Apple App Store / Google Play Billing',
    subtitle: 'Native in-app subscription receipt validation',
    status: 'ready_for_backend',
  },
];

export async function requestSubscriptionCheckoutStub(
  request: CheckoutSessionRequest
): Promise<CheckoutSessionResponse> {
  return {
    mode: 'integration_stub',
    message: `Payment provider interface ready for "${request.planId}" via ${request.paymentMethodId}. Live billing activates once Phase 3 backend payment webhooks are connected.`,
  };
}
