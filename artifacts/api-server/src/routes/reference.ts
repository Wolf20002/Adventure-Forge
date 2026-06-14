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
import {
  CASTER_TYPE,
  SPELLCASTING_ABILITY,
  SUBCLASS_LEVEL,
} from "../lib/dnd/rules";

const router: IRouter = Router();

router.get("/reference/races", async (_req, res): Promise<void> => {
  res.json(ListRacesResponse.parse(RACES));
});

router.get("/reference/classes", async (_req, res): Promise<void> => {
  const enriched = CLASSES.map((c) => {
    const key = c.id.toLowerCase();
    return {
      ...c,
      spellcastingAbility: SPELLCASTING_ABILITY[key] ?? null,
      casterType: CASTER_TYPE[key] ?? "none",
      subclassLevel: SUBCLASS_LEVEL[key] ?? 3,
    };
  });
  res.json(ListClassesResponse.parse(enriched));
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
