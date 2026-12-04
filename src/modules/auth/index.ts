import { AuthController } from "./controllers/auth.controller";
import { AuthRepository } from "./repositories/auth.repository";
import { AuthService } from "./services/auth.service";

export const authService = new AuthService(new AuthRepository());
export const authController = new AuthController(authService);
