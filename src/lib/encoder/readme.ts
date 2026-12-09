/** Génère le README décrivant le fichier EPROM produit. */
import {
  BIN_FILE_NAME,
  EPROM_SIZE,
  EncodableFrame,
  EncodeResult,
  IMAGE_BYTES,
  IMAGE_COUNT,
  MEMORY_ROWS,
  displayRowOf,
  hex,
  memRowBytes,
} from "./encode";

export function buildReadme(frames: EncodableFrame[], result: EncodeResult): string {
  const L: string[] = [];
  const line = () => L.push("-".repeat(60));
  L.push("PHARMALED : FICHIER EPROM DU PANNEAU 16×16");
  L.push("=".repeat(60));
  L.push("");
  L.push("1. LE FICHIER");
  line();
  L.push(`  ${BIN_FILE_NAME} : une seule EPROM 2764 pour tout le panneau.`);
  L.push(`  ${EPROM_SIZE} octets = ${IMAGE_COUNT} images de ${IMAGE_BYTES} octets.`);
  L.push(`  L'image F occupe les adresses F × ${IMAGE_BYTES} à F × ${IMAGE_BYTES} + ${IMAGE_BYTES - 1}.`);
  L.push("");
  L.push("2. ADRESSE D'UN OCTET");
  line();
  L.push("  adresse = F × 128 + m × 16 + j");
  L.push("    F (A7..A12, 0..63) : numéro d'image");
  L.push("    m (A4..A6,  0..7)  : ligne mémoire");
  L.push("    j (A0..A3,  0..15) : ordre de passage dans les 74HC595");
  L.push("  Colonnes inversées : l'octet j s'affiche sur la colonne x = 15 − j.");
  L.push("  Lignes décalées d'une : la ligne mémoire m s'affiche sur la ligne");
  L.push("  y = (m + 1) mod 8 (moitié haute) et y + 8 (moitié basse).");
  L.push("");
  L.push("3. CONTENU D'UN OCTET (1 = LED allumée)");
  line();
  L.push("  bit 7..6 : 0");
  L.push("  bit 5 bleu bas   · bit 4 vert bas   · bit 3 rouge bas");
  L.push("  bit 2 bleu haut  · bit 1 vert haut  · bit 0 rouge haut");
  L.push("  Matrices vertes uniquement : seuls les bits 1 et 4 sont utilisés.");
  L.push("");
  L.push("4. PLACEMENT DES FRAMES");
  line();
  L.push(`  Une passe de l'animation : ${result.imagesUsed} / ${IMAGE_COUNT} images,`);
  L.push(`  recopiée jusqu'à remplir les ${IMAGE_COUNT} images (${result.copies} passe(s)).`);
  L.push("  Frame  Images   Adresses (1re passe)");
  for (const p of result.placements) {
    const first = p.firstImage * IMAGE_BYTES;
    const last = (p.firstImage + p.imageCount) * IMAGE_BYTES - 1;
    L.push(
      `  ${String(p.frameIndex + 1).padStart(5)}  ${`${p.firstImage}–${p.firstImage + p.imageCount - 1}`.padEnd(7)}  ${hex(first, 4)}–${hex(last, 4)}`,
    );
  }
  L.push("");
  if (frames.length > 0) {
    L.push("5. EXEMPLE : IMAGE 0");
    line();
    for (let m = 0; m < MEMORY_ROWS; m++) {
      const y = displayRowOf(m);
      const bytes = memRowBytes(frames[0].rows, m).map((b) => b.toString(16).toUpperCase().padStart(2, "0"));
      L.push(`  ${hex(m * 16, 4)}  m=${m} (lignes ${y} et ${y + 8}) : ${bytes.join(" ")}`);
    }
    L.push("");
  }
  L.push("6. PROGRAMMATION / SIMULATION");
  line();
  L.push("  - Proteus : propriétés de la 2764 → « Image File » = " + BIN_FILE_NAME + ".");
  L.push("  - Programmateur : charger le fichier en binaire brut à partir de l'adresse 0x0000.");
  if (result.warnings.length) {
    L.push("");
    L.push("REMARQUES");
    line();
    result.warnings.forEach((w) => L.push("  - " + w));
  }
  L.push("");
  return L.join("\n");
}
