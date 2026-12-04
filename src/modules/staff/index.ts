import { StaffController } from "./controllers/staff.controller";
import { StaffRepository } from "./repositories/staff.repository";
import { StaffService } from "./services/staff.service";

export const staffService = new StaffService(new StaffRepository());
export const staffController = new StaffController(staffService);
