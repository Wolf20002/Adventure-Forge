import { Router, type IRouter } from "express";
import healthRouter from "./health";
import { requireAuth } from "../lib/auth";
import meRouter from "./me";
import sessionsRouter from "./sessions";
import charactersRouter from "./characters";
import inventoryRouter from "./inventory";
import initiativeRouter from "./initiative";
import referenceRouter from "./reference";
import mapsRouter from "./maps";
import monsterLibraryRouter from "./monsterLibrary";
import storageRouter from "./storage";
import aiRouter from "./ai";
import compendiumRouter from "./compendium";

const router: IRouter = Router();

router.use(healthRouter);

router.use(requireAuth);
router.use(meRouter);
router.use(sessionsRouter);
router.use(charactersRouter);
router.use(inventoryRouter);
router.use(initiativeRouter);
router.use(referenceRouter);
router.use(mapsRouter);
router.use(monsterLibraryRouter);
router.use(storageRouter);
router.use(aiRouter);
router.use(compendiumRouter);

export default router;
