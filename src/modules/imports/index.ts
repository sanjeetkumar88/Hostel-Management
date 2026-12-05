import { ImportController } from "./controllers/import.controller";
import { ImportRepository } from "./repositories/import.repository";
import { ImportService } from "./services/import.service";

export const importRepository = new ImportRepository();
export const importService = new ImportService(importRepository);
export const importController = new ImportController(importService);
