import { Router, type IRouter } from "express";
import {
  ListRacesResponse,
  ListClassesResponse,
  ListBackgroundsResponse,
  ListSkillsResponse,
  ListEquipmentResponse,
} from "@workspace/api-zod";
import {
  RACES,
  CLASSES,
  BACKGROUNDS,
  SKILLS,
  EQUIPMENT,
} from "../lib/dnd/referenceData";

const router: IRouter = Router();

router.get("/reference/races", async (_req, res): Promise<void> => {
  res.json(ListRacesResponse.parse(RACES));
});

router.get("/reference/classes", async (_req, res): Promise<void> => {
  res.json(ListClassesResponse.parse(CLASSES));
});

router.get("/reference/backgrounds", async (_req, res): Promise<void> => {
  res.json(ListBackgroundsResponse.parse(BACKGROUNDS));
});

router.get("/reference/skills", async (_req, res): Promise<void> => {
  res.json(ListSkillsResponse.parse(SKILLS));
});

router.get("/reference/equipment", async (_req, res): Promise<void> => {
  res.json(ListEquipmentResponse.parse(EQUIPMENT));
});

export default router;
