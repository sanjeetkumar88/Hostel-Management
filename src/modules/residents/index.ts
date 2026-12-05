import { ResidentController } from "./controllers/resident.controller";
import { ResidentRepository } from "./repositories/resident.repository";
import { ResidentService } from "./services/resident.service";

export const residentRepository = new ResidentRepository();
export const residentService = new ResidentService(residentRepository);
export const residentController = new ResidentController(residentService);
