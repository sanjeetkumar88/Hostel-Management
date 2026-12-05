import { ExpenseController } from "./controllers/expense.controller";
import { ExpenseRepository } from "./repositories/expense.repository";
import { ExpenseService } from "./services/expense.service";

export const expenseRepository = new ExpenseRepository();
export const expenseService = new ExpenseService(expenseRepository);
export const expenseController = new ExpenseController(expenseService);
