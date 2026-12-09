import { describe, it, expect } from "vitest";
import { parseProject, serializeProject } from "@/lib/project";
import { createFrame } from "@/lib/matrix";
import { DEFAULT_ENCODER_CONFIG } from "@/lib/encoder";

const validJson = () => JSON.parse(serializeProject([createFrame()], DEFAULT_ENCODER_CONFIG, 1000));

describe("chargement d'un projet JSON", () => {
  it("utilise 512 Hz (valeur par défaut de l'application) si clockHz est absent", () => {
    const data = validJson();
    delete data.clockHz;
    expect(parseProject(JSON.stringify(data)).clockHz).toBe(512);
  });

  it("rejette une frame mal formée avec le message d'erreur PharmaLED", () => {
    const data = validJson();
    data.frames = [null];
    let message = "";
    try {
      parseProject(JSON.stringify(data));
    } catch (e) {
      message = (e as Error).message;
    }
    expect(message).toBe("Fichier de projet PharmaLED invalide.");
  });
});
