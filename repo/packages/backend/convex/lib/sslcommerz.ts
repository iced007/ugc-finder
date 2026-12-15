import { ConvexError } from "convex/values";

/**
 * SSLCommerz v4 sandbox only (docs/v2/tasks/payments-sslcommerz.md). The live
 * host is not written anywhere until Stage B; there is no sandbox/live switch.
 */
export const SSLCOMMERZ_HOST = "https://sandbox-gw.sslcommerz.com";

// Brand profiles have no address yet, so every session sends these.
export const CUSTOMER_ADDRESS = "Dhaka";
export const CUSTOMER_CITY = "Dhaka";
export const CUSTOMER_POSTCODE = "1000";
export const CUSTOMER_COUNTRY = "Bangladesh";

/** True when both store credentials are set in Convex env. */
export function sslcommerzConfigured() {
  return (
    !!process.env.SSLCOMMERZ_STORE_ID && !!process.env.SSLCOMMERZ_STORE_PASSWORD
  );
}

function credentials() {
  const storeId = process.env.SSLCOMMERZ_STORE_ID;
  const storePassword = process.env.SSLCOMMERZ_STORE_PASSWORD;

  if (!storeId || !storePassword) {
    throw new ConvexError("Checkout is not set up");
  }

  return { storeId, storePassword };
}

export type SessionParams = {
  tranId: string;
  // Whole taka.
  amount: number;
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
};

/** Starts a hosted checkout session and returns the gateway page URL. */
export async function initSession(params: SessionParams): Promise<string> {
  const { storeId, storePassword } = credentials();
  const siteUrl = process.env.CONVEX_SITE_URL;

  if (!siteUrl) {
    throw new Error("CONVEX_SITE_URL is not available.");
  }

  const body = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePassword,
    total_amount: String(params.amount),
    currency: "BDT",
    tran_id: params.tranId,
    success_url: `${siteUrl}/sslcommerz/success`,
    fail_url: `${siteUrl}/sslcommerz/fail`,
    cancel_url: `${siteUrl}/sslcommerz/cancel`,
    ipn_url: `${siteUrl}/sslcommerz/ipn`,
    shipping_method: "NO",
    num_of_item: "1",
    emi_option: "0",
    product_name: `JORA order ${params.orderId.slice(-6)}`,
    product_category: "UGC video",
    product_profile: "non-physical-goods",
    cus_name: params.customerName,
    cus_email: params.customerEmail,
    cus_phone: params.customerPhone,
    cus_add1: CUSTOMER_ADDRESS,
    cus_city: CUSTOMER_CITY,
    cus_postcode: CUSTOMER_POSTCODE,
    cus_country: CUSTOMER_COUNTRY,
  });

  const response = await fetch(`${SSLCOMMERZ_HOST}/gwprocess/v4/api.php`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });

  if (!response.ok) {
    throw new Error(`SSLCommerz session request failed: ${response.status}`);
  }

  const data = (await response.json()) as {
    status?: string;
    failedreason?: string;
    GatewayPageURL?: string;
  };

  if (data.status !== "SUCCESS" || !data.GatewayPageURL) {
    throw new Error(
      `SSLCommerz session refused: ${data.failedreason ?? data.status ?? "no status"}`,
    );
  }

  return data.GatewayPageURL;
}

/** Asks the validation API about a payment; returns the parsed JSON. */
export async function validatePayment(
  valId: string,
): Promise<Record<string, unknown>> {
  const { storeId, storePassword } = credentials();
  const query = new URLSearchParams({
    val_id: valId,
    store_id: storeId,
    store_passwd: storePassword,
    format: "json",
  });

  const response = await fetch(
    `${SSLCOMMERZ_HOST}/validator/api/validationserverAPI.php?${query}`,
  );

  if (!response.ok) {
    throw new Error(`SSLCommerz validation request failed: ${response.status}`);
  }

  return (await response.json()) as Record<string, unknown>;
}
