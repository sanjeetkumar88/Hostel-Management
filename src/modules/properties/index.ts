import { PropertyController } from "./controllers/property.controller";
import { PropertyRepository } from "./repositories/property.repository";
import { PropertyService } from "./services/property.service";

export const propertyService = new PropertyService(new PropertyRepository());
export const propertyController = new PropertyController(propertyService);
