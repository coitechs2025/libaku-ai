import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { matchVerrouille } from "@/lib/acces";

// Export de la date limite au format iCalendar (.ics), avec rappels a J-14, J-7 et J-2.
// S'ouvre dans Google Agenda, Outlook ou le calendrier du telephone.
export const dynamic = "force-dynamic";

const echapper = (t: string) => t.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const horodatage = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
// Lignes de 75 octets maximum (RFC 5545).
const plier = (l: string) => l.match(/.{1,50}/g)?.join("\r\n ") ?? l;

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ erreur: "non connecte" }, { status: 401 });
  if (await matchVerrouille(supabase, id)) return NextResponse.redirect(new URL("/abonnement", process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost"));

  const { data } = await supabase
    .from("matches")
    .select("id, opportunities(title, title_fr, issuer, deadline, url)")
    .eq("id", id)
    .maybeSingle();
  const o = data?.opportunities as unknown as { title: string; title_fr: string | null; issuer: string | null; deadline: string | null; url: string } | null;
  if (!data || !o) return NextResponse.json({ erreur: "introuvable" }, { status: 404 });
  if (!o.deadline) return NextResponse.json({ erreur: "date limite non precisee" }, { status: 422 });

  const fin = new Date(o.deadline);
  const debut = new Date(fin.getTime() - 60 * 60 * 1000);
  const site = process.env.NEXT_PUBLIC_SITE_URL ?? "";
  const titre = `Date limite : ${o.title_fr ?? o.title}`;
  const rappel = (jours: number) => ["BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${echapper(`J-${jours} : ${titre}`)}`, `TRIGGER:-P${jours}D`, "END:VALARM"];
  const lignes = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Libaku AI//Echeances//FR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
    "BEGIN:VEVENT",
    `UID:${data.id}@libaku.ai`,
    `DTSTAMP:${horodatage(new Date())}`,
    `DTSTART:${horodatage(debut)}`,
    `DTEND:${horodatage(fin)}`,
    `SUMMARY:${echapper(titre)}`,
    `DESCRIPTION:${echapper(`${o.issuer ?? ""}\nAnnonce : ${o.url}\nFiche Libaku : ${site}/opportunite/${data.id}`)}`,
    `URL:${o.url}`,
    ...rappel(14), ...rappel(7), ...rappel(2),
    "END:VEVENT", "END:VCALENDAR",
  ].map(plier);

  return new NextResponse(lignes.join("\r\n") + "\r\n", {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": `attachment; filename="libaku-echeance-${data.id.slice(0, 8)}.ics"`,
      "Cache-Control": "no-store",
    },
  });
}
