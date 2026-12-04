import { OrganizationController } from "./controllers/organization.controller";
import { OrganizationRepository } from "./repositories/organization.repository";
import { OrganizationService } from "./services/organization.service";

export const organizationService = new OrganizationService(new OrganizationRepository());
export const organizationController = new OrganizationController(organizationService);
