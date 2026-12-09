/** Génération d'une banque (une EPROM) : animation ou image importée -> binaire vérifié. */
import { EnseigneConfig } from "./config";
import { Img, MakeCtx } from "./image";
import { ANIMATIONS, BANQUES, besoinCanvas } from "./animations";
import { Grid, construireBanque, verifier } from "./encode";

export interface Remplacement {
  /** Nom utilisé dans le fichier (ex. nom du GIF sans extension). */
  nom: string;
  /** Images importées (déjà au format du panneau), rejouées en boucle. */
  images: Img[];
}

export interface Banque {
  index: number;
  nom: string;
  fichier: string;
  mem: Uint8Array;
  grids: Grid[];
  vues: Grid[];
  /** Nombre d'images dont la simulation diffère de l'attendu (-1 = non vérifié). */
  erreurs: number;
}

const nettoyer = (s: string) => s.replace(/[^A-Za-z0-9_-]+/g, "_").replace(/^_+|_+$/g, "") || "image";

export function nomFichier(cfg: EnseigneConfig, index: number, nom: string): string {
  return `eprom${index}_${nettoyer(nom)}_${cfg.eprom}.bin`;
}

/** Équivalent de charger_image : jusqu'à nframes images, rejouées en boucle pour remplir l'EPROM. */
export function boucler(cfg: EnseigneConfig, images: Img[]): Img[] {
  if (images.length === 0) throw new Error("Aucune image à importer.");
  const src = images.slice(0, cfg.nframes);
  return Array.from({ length: cfg.nframes }, (_, k) => src[k % src.length]);
}

export function genererBanque(
  cfg: EnseigneConfig,
  index: number,
  opts: { remplacement?: Remplacement; makeCtx?: MakeCtx; verifier?: boolean } = {},
): Banque {
  let images: Img[];
  let nom: string;
  if (opts.remplacement) {
    images = boucler(cfg, opts.remplacement.images);
    nom = opts.remplacement.nom;
  } else {
    if (besoinCanvas(cfg, index) && !opts.makeCtx)
      throw new Error(`La banque « ${BANQUES[index]} » demande un canvas (navigateur) pour ${cfg.nom}.`);
    images = Array.from({ length: cfg.nframes }, (_, k) => ANIMATIONS[index](cfg, k, cfg.nframes, opts.makeCtx));
    nom = BANQUES[index];
  }
  const { mem, grids } = construireBanque(cfg, images);
  const { vues, erreurs } = opts.verifier === false ? { vues: grids, erreurs: -1 } : verifier(cfg, mem, grids);
  return { index, nom, fichier: nomFichier(cfg, index, nom), mem, grids, vues, erreurs };
}
