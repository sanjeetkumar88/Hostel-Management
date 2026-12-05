import { PaymentController } from "./controllers/payment.controller";
import { PaymentRepository } from "./repositories/payment.repository";
import { PaymentService } from "./services/payment.service";

export const paymentRepository = new PaymentRepository();
export const paymentService = new PaymentService(paymentRepository);
export const paymentController = new PaymentController(paymentService);
