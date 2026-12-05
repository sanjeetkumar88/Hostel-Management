import { MaintenanceController } from "./controllers/maintenance.controller";
import { MaintenanceRepository } from "./repositories/maintenance.repository";
import { MaintenanceService } from "./services/maintenance.service";

export const maintenanceRepository = new MaintenanceRepository();
export const maintenanceService = new MaintenanceService(maintenanceRepository);
export const maintenanceController = new MaintenanceController(maintenanceService);
