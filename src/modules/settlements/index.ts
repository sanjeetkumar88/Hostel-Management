import { SettlementController } from "./controllers/settlement.controller";
import { SettlementRepository } from "./repositories/settlement.repository";
import { SettlementService } from "./services/settlement.service";

export const settlementRepository = new SettlementRepository();
export const settlementService = new SettlementService(settlementRepository);
export const settlementController = new SettlementController(settlementService);
