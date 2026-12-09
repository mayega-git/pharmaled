/** API du dossier motifs/ : liste (GET), enregistrement (POST), suppression (DELETE ?id=). */
import { listMotifs, removeMotif, writeMotif } from "@/lib/motifsStore";

const erreur = (e: unknown, status = 400) => Response.json({ error: (e as Error).message }, { status });

export async function GET() {
  return Response.json(await listMotifs());
}

export async function POST(request: Request) {
  try {
    const { name, frames } = await request.json();
    if (typeof name !== "string") throw new Error("Donnez un nom au motif.");
    await writeMotif(name, frames);
    return Response.json(await listMotifs());
  } catch (e) {
    return erreur(e);
  }
}

export async function DELETE(request: Request) {
  try {
    await removeMotif(new URL(request.url).searchParams.get("id") ?? "");
    return Response.json(await listMotifs());
  } catch (e) {
    return erreur(e);
  }
}
