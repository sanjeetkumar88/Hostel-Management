import { AuditRepository, type RecordAuditInput } from "../repositories/audit.repository";

export class AuditService {
  constructor(private readonly auditRepo: AuditRepository) {}

  async record(input: RecordAuditInput): Promise<void> {
    await this.auditRepo.insert(input);
  }
}
