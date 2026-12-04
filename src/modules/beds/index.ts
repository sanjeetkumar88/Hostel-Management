import { BedController } from "./controllers/bed.controller";
import { BedRepository } from "./repositories/bed.repository";
import { BedService } from "./services/bed.service";

export const bedRepository = new BedRepository();
export const bedService = new BedService(bedRepository);
export const bedController = new BedController(bedService);
