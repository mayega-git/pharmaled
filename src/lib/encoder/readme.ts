/**
 * Génère le README décrivant précisément le format des fichiers produits,
 * à partir de la configuration effectivement utilisée.
 */
import { EncoderConfig, QUADRANT_LABELS } from "./config";
import { EncodeResult, hex, sliceBytes, addressOf } from "./encode";
import type { EncodableFrame } from "./encode";
import { binFileName } from "./files";

export function buildReadme(
  frames: EncodableFrame[],
  result: EncodeResult,
  cfg: EncoderConfig,
  generatedAt = new Date(),
): string {
  const L: string[] = [];
  const addressable = result.bytesAddressable;
  L.push("PHARMALED — FICHIERS BINAIRES POUR 4 EPROM 27C64");
  L.push("=".repeat(50));
  L.push(`Généré le : ${generatedAt.toISOString()}`);
  L.push("");
  L.push("!!! AVERTISSEMENT !!!");
  L.push("Ce format a été déduit du schéma Proteus du rapport de projet. Le câblage réel");
  L.push("des EPROM n'a PAS été vérifié. Avant de programmer les mémoires, contrôlez sur le");
  L.push("montage : polarité des colonnes, sens des colonnes (D0 à gauche ?), ordre des lignes");
  L.push("du 74HC138, broche A12 et affectation EPROM ↔ matrice. Testez d'abord en simulation.");
  L.push("");
  L.push("1. FICHIERS");
  L.push("-".repeat(50));
  for (let e = 0; e < 4; e++) {
    const q = cfg.quadrantOrder[e];
    L.push(`  ${binFileName(e, cfg)}  →  EPROM ${e + 1} (${cfg.epromNames[e]}), quadrant ${QUADRANT_LABELS[q]} (${q})`);
  }
  L.push(`  Taille de chaque fichier : ${cfg.epromSize} octets (${hex(0, 4)}–${hex(cfg.epromSize - 1, 4)}), binaire brut.`);
  L.push("");
  L.push("  Découpage de la matrice 16×16 (ligne 0 = haut, colonne 0 = gauche) :");
  L.push("    HG = lignes 0–7,  colonnes 0–7     HD = lignes 0–7,  colonnes 8–15");
  L.push("    BG = lignes 8–15, colonnes 0–7     BD = lignes 8–15, colonnes 8–15");
  L.push("");
  L.push("2. CONFIGURATION D'ENCODAGE UTILISÉE");
  L.push("-".repeat(50));
  L.push(`  Bits d'adresse pilotés par le compteur : ${cfg.addressBits} (A0–A${cfg.addressBits - 1}) → ${addressable} octets parcourus`);
  L.push(`  Recopie dans les adresses non pilotées : ${cfg.mirrorUnusedAddresses ? "oui" : "non"}`);
  L.push(`  Ordre des bits : ${cfg.bitOrder === "D0_GAUCHE" ? "D0 = colonne de gauche … D7 = colonne de droite" : "D7 = colonne de gauche … D0 = colonne de droite"}`);
  L.push(`  Polarité : ${cfg.activeLow ? "ACTIVE BASSE (bit 0 = LED allumée, octet éteint = 0xFF)" : "ACTIVE HAUTE (bit 1 = LED allumée, octet éteint = 0x00)"}`);
  L.push(`  Ordre des lignes : ${cfg.rowOrder === "HAUT_EN_PREMIER" ? "ligne matérielle 0 (Y0 du 74HC138) = ligne du haut du quadrant" : "ligne matérielle 0 (Y0 du 74HC138) = ligne du bas du quadrant"}`);
  L.push(`  Organisation des adresses : ${cfg.addressLayout === "LIGNE_BITS_BAS" ? "adresse = tranche × 8 + ligne (ligne sur A0–A2)" : `adresse = ligne × ${addressable / 8} + tranche (ligne sur A${cfg.addressBits - 3}–A${cfg.addressBits - 1})`}`);
  L.push(`  Remplissage des tranches libres : ${fillLabel(cfg)}`);
  L.push("");
  L.push("3. PRINCIPE");
  L.push("-".repeat(50));
  L.push("  Le 74HC4040 compte au rythme de l'horloge. Ses 3 bits de poids faible (Q0–Q2)");
  L.push("  sélectionnent la ligne active via le 74HC138 et adressent A0–A2 des EPROM ; les");
  L.push(`  bits suivants (Q3–Q${cfg.addressBits - 1} → A3–A${cfg.addressBits - 1}) choisissent la « tranche ». Chaque octet lu donne`);
  L.push("  l'état des 8 colonnes du quadrant pour la ligne active.");
  L.push("");
  L.push("  1 tranche  = 8 octets consécutifs = 1 balayage complet des 8 lignes (8 coups d'horloge).");
  L.push("  1 frame    = R tranches identiques consécutives (R = nombre de répétitions de la frame).");
  L.push("  Durée d'affichage d'une frame = R × 8 / f_horloge.");
  L.push("");
  if (cfg.addressLayout === "LIGNE_BITS_BAS") {
    L.push("  Adresse d'un octet : A = (tranche << 3) | ligne");
    L.push("    bits A2..A0  = numéro de ligne matérielle (0–7)");
    L.push(`    bits A${cfg.addressBits - 1}..A3 = numéro de tranche (0–${result.sliceCapacity - 1})`);
  } else {
    L.push(`  Adresse d'un octet : A = ligne × ${result.sliceCapacity} + tranche`);
  }
  L.push("");
  L.push("4. CONTENU");
  L.push("-".repeat(50));
  L.push(`  Frames : ${frames.length}   Tranches utilisées : ${result.slicesUsed} / ${result.sliceCapacity}`);
  L.push(`  Octets utilisés par EPROM pour une passe : ${result.bytesUsed} / ${addressable} (${((result.bytesUsed / addressable) * 100).toFixed(1)} %)`);
  if (cfg.fillMode === "REPETER") L.push(`  Copies entières de l'animation en mémoire : ${result.copies}`);
  L.push("");
  L.push("  Frame  Répét.  Tranches     Adresses (1re passe)");
  for (const p of result.placements) {
    const range =
      cfg.addressLayout === "LIGNE_BITS_BAS"
        ? `${hex(p.firstAddress, 4)}–${hex(p.lastAddress, 4)}`
        : "(entrelacées, voir §3)";
    L.push(
      `  ${String(p.frameIndex + 1).padStart(5)}  ${String(p.sliceCount).padStart(6)}  ${`${p.firstSlice}–${p.firstSlice + p.sliceCount - 1}`.padEnd(11)}  ${range}`,
    );
  }
  L.push("");
  if (frames.length > 0) {
    L.push("5. EXEMPLE : PREMIÈRE FRAME, PREMIÈRE TRANCHE");
    L.push("-".repeat(50));
    for (let e = 0; e < 4; e++) {
      const bytes = sliceBytes(frames[0].rows, cfg.quadrantOrder[e], cfg);
      const addr = bytes.map((_, hw) => hex(addressOf(0, hw, cfg), 4));
      L.push(`  ${binFileName(e, cfg)} :`);
      bytes.forEach((b, hw) =>
        L.push(`    ${addr[hw]} = ${hex(b)}  (${b.toString(2).padStart(8, "0")}, D7…D0)  ligne matérielle ${hw}`),
      );
    }
    L.push("");
  }
  L.push("6. PROGRAMMATION / SIMULATION");
  L.push("-".repeat(50));
  L.push("  - Proteus : propriétés de chaque 27C64 → « Image File » = le fichier .bin correspondant.");
  L.push("  - Programmateur : charger le fichier en binaire brut à partir de l'adresse 0x0000.");
  L.push("  - Si l'image est inversée, en miroir ou en négatif, modifier la configuration");
  L.push("    d'encodage dans l'application (onglet Export EPROM) et régénérer.");
  if (result.warnings.length) {
    L.push("");
    L.push("REMARQUES");
    L.push("-".repeat(50));
    result.warnings.forEach((w) => L.push("  - " + w));
  }
  L.push("");
  return L.join("\n");
}

function fillLabel(cfg: EncoderConfig): string {
  switch (cfg.fillMode) {
    case "ETEINT":
      return "éteintes";
    case "REPETER":
      return "animation recopiée (copies entières), reste éteint";
    case "DERNIERE_FRAME":
      return "dernière frame prolongée";
  }
}
