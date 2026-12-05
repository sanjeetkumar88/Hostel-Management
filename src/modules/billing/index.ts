import { BillingController } from "./controllers/billing.controller";
import { BillingRepository } from "./repositories/billing.repository";
import { BillingService } from "./services/billing.service";

export const billingRepository = new BillingRepository();
export const billingService = new BillingService(billingRepository);
export const billingController = new BillingController(billingService);
