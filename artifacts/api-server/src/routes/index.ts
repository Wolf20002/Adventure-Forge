import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { requireAuth } from "../lib/auth";
import meRouter from "./me";
import sessionsRouter from "./sessions";
import charactersRouter from "./characters";
import inventoryRouter from "./inventory";
import initiativeRouter from "./initiative";
import referenceRouter from "./reference";

const router: IRouter = Router();

router.use(healthRouter);

router.use(requireAuth);
router.use(meRouter);
router.use(sessionsRouter);
router.use(charactersRouter);
router.use(inventoryRouter);
router.use(initiativeRouter);
router.use(referenceRouter);

export default router;
