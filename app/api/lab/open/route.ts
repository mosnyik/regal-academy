import { getViewer, requireStudent } from "@/lib/auth";
import { labConfig, mintLabToken } from "@/lib/lab-handoff";

/* "Open Regal Lab": mints a 60-second token for the signed-in student and
   sends them to the lab. POST only, from our own pages, so a link preview or
   prefetch never mints one. */
export async function POST(request: Request) {
  const url = new URL(request.url);

  const origin = request.headers.get("origin");
  if (origin && origin !== url.origin) {
    return new Response("Forbidden", { status: 403 });
  }

  const config = labConfig();
  if (!config) {
    return Response.redirect(new URL("/lab", url), 303);
  }

  const viewer = await getViewer();
  if (!viewer || viewer.role !== "student") return new Response("Sign in first", { status: 401 });
  const student = await requireStudent();

  const form = await request.formData();
  const exercise = Number(form.get("exercise"));
  const token = mintLabToken(
    { email: student.email, name: student.name, cohort: student.cohort.name },
    config.signingKey,
    Number.isInteger(exercise) && exercise > 0 ? { exercise } : {},
  );

  const target = new URL(config.ssoUrl);
  target.searchParams.set("token", token);
  return Response.redirect(target, 303);
}
