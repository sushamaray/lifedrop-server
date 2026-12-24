declare module "sslcommerz-lts" {
  export interface SSLCommerzInitResponse {
    status?: string;
    failedreason?: string;
    GatewayPageURL?: string;
    sessionkey?: string;
  }

  export interface SSLCommerzValidationResponse {
    status?: string;
    tran_id?: string;
    val_id?: string;
    amount?: string | number;
    currency?: string;
    bank_tran_id?: string;
    risk_level?: string | number;
    risk_title?: string;
  }

  export default class SSLCommerzPayment {
    constructor(
      storeId: string,
      storePassword: string,
      isLive: boolean
    );

    init(
      data: Record<string, string | number>
    ): Promise<SSLCommerzInitResponse>;

    validate(data: {
      val_id: string;
    }): Promise<SSLCommerzValidationResponse>;
  }
}