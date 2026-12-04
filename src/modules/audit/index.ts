import { AuditRepository } from "./repositories/audit.repository";
import { AuditService } from "./services/audit.service";

export const auditService = new AuditService(new AuditRepository());
export type { RecordAuditInput } from "./repositories/audit.repository";
