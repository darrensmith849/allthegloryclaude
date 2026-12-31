// The owner's study notes (table study_notes). The dashboard middleware
// requires the admin session; the handlers are in src/lib/study/notes-api.ts.
import { notesApi } from "@/lib/study/notes-api";
import { OWNER_SCOPE } from "@/lib/study/scope";
import { ownerYear } from "@/lib/study/year";

export const dynamic = "force-dynamic";

const api = notesApi(async () => OWNER_SCOPE);
export const GET = ownerYear(api.GET);
export const POST = ownerYear(api.POST);
export const PATCH = ownerYear(api.PATCH);
export const DELETE = ownerYear(api.DELETE);
