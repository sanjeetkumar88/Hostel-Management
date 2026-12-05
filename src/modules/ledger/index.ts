import { LedgerRepository } from "./repositories/ledger.repository";
import { LedgerService } from "./services/ledger.service";

export const ledgerRepository = new LedgerRepository();
export const ledgerService = new LedgerService(ledgerRepository);
