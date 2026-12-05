import { AllocationController } from "./controllers/allocation.controller";
import { AllocationRepository } from "./repositories/allocation.repository";
import { AllocationService } from "./services/allocation.service";

export const allocationRepository = new AllocationRepository();
export const allocationService = new AllocationService(allocationRepository);
export const allocationController = new AllocationController(allocationService);
