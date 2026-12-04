import { labConfig, mintLabToken } from "@/lib/lab-handoff";
import { student } from "@/lib/mock";

/* "Open Regal Lab": mints a 60-second token and sends the student to the lab.
   POST only, from our own pages, so a link preview or prefetch never mints one.

   Until auth is in place the student comes from mock data. Once it is, take
   the student from the session and refuse the request without one. */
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

  const form = await request.formData();
  const exercise = Number(form.get("exercise"));
  const token = mintLabToken(
    { email: student.email, name: student.name, cohort: student.cohort },
    config.signingKey,
    Number.isInteger(exercise) && exercise > 0 ? { exercise } : {},
  );

  const target = new URL(config.ssoUrl);
  target.searchParams.set("token", token);
  return Response.redirect(target, 303);
}
