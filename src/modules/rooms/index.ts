import { RoomController } from "./controllers/room.controller";
import { RoomRepository } from "./repositories/room.repository";
import { RoomService } from "./services/room.service";

export const roomRepository = new RoomRepository();
export const roomService = new RoomService(roomRepository);
export const roomController = new RoomController(roomService);
