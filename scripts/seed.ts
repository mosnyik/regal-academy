/* Development seed: a demo cohort with classes, staff and a test student.

     pnpm db:seed --yes

   Reads .env.local (SUPABASE_URL, SUPABASE_SECRET_KEY and the SEED_* values).
   It writes to whatever project SUPABASE_URL points at, and the academy
   shares its Supabase project with the marketing site, so that may be
   production: everything it makes is named "Demo Cohort <year>" or belongs
   to the seed emails, and running it again updates rather than duplicates.

   Staff accounts: the owner (SEED_OWNER_EMAIL) and an instructor at the
   owner's address plus "+instructor", both with SEED_STAFF_PASSWORD. Their
   6-digit sign-in codes go to those inboxes.
   Student: SEED_STUDENT_EMAIL with SEED_STUDENT_PASSWORD, stored like a paid
   enrollment from the marketing site; the first sign-in creates the rest. */

import { randomBytes, scryptSync } from "node:crypto";
import { createClient } from "@supabase/supabase-js";

if (!process.argv.includes("--yes")) {
  console.error("This writes demo data to the Supabase project in .env.local. Run again with --yes to go ahead.");
  process.exit(1);
}

const env = (name: string) => {
  const value = process.env[name]?.trim();
  if (!value) {
    console.error(`Set ${name} in .env.local first.`);
    process.exit(1);
  }
  return value;
};

const db = createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const ownerEmail = env("SEED_OWNER_EMAIL").toLowerCase();
const staffPassword = env("SEED_STAFF_PASSWORD");
const studentEmail = env("SEED_STUDENT_EMAIL").toLowerCase();
const studentPassword = env("SEED_STUDENT_PASSWORD");
if (staffPassword.length < 12) {
  console.error("SEED_STAFF_PASSWORD needs at least 12 characters.");
  process.exit(1);
}
const [local, domain] = ownerEmail.split("@");
const instructorEmail = `${local}+instructor@${domain}`;

// The marketing site's password format (lib/password.ts).
function hashPassword(password: string) {
  const salt = randomBytes(16);
  const hash = scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString("base64")}$${hash.toString("base64")}`;
}

function check<R extends { data: unknown; error: { message: string } | null }>(result: R, what: string) {
  if (result.error) {
    console.error(`${what}: ${result.error.message}`);
    process.exit(1);
  }
  return result.data as NonNullable<R["data"]>;
}

async function staffUser(email: string, name: string, role: "owner" | "instructor") {
  const { data: existing } = await db.from("users").select("id").eq("email", email).maybeSingle();
  let id = existing?.id as string | undefined;
  if (!id) {
    const { data, error } = await db.auth.admin.createUser({ email, password: staffPassword, email_confirm: true });
    if (error) {
      // Already in Auth (an earlier run): find it.
      const list = check(await db.auth.admin.listUsers({ perPage: 1000 }), "Listing users");
      id = list.users.find((u) => u.email?.toLowerCase() === email)?.id;
      if (!id) check({ data: null, error }, `Creating ${email}`);
    } else {
      id = data.user.id;
    }
  }
  await db.auth.admin.updateUserById(id!, { password: staffPassword });
  check(await db.from("users").upsert({ id, email, name, role, status: "active" }), `Saving ${email}`);
  return id!;
}

const year = new Date().getUTCFullYear();
const cohortName = `Demo Cohort ${year}`;
const day = 86_400_000;
const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const startsOn = new Date(today.getTime() - 21 * day);
const endsOn = new Date(startsOn.getTime() + 12 * 7 * day - day);
const isoDate = (d: Date) => d.toISOString().slice(0, 10);

// Course and modules
const { data: found } = await db.from("courses").select("id").eq("title", "Cybersecurity Bootcamp").maybeSingle();
const course = found ?? check(
  await db.from("courses").insert({ title: "Cybersecurity Bootcamp", description: "Twelve weeks, live." }).select("id").single(),
  "Course",
);
const moduleTitles = ["Foundations", "Networks", "Defence", "Offence and response"];
check(
  await db.from("modules").upsert(
    moduleTitles.map((title, i) => ({ course_id: course.id, position: i + 1, title })),
    { onConflict: "course_id,position" },
  ),
  "Modules",
);
const modules = check(await db.from("modules").select("id, position").eq("course_id", course.id), "Modules");

// Cohort
const cohort = check(
  await db
    .from("cohorts")
    .upsert(
      { course_id: course.id, name: cohortName, starts_on: isoDate(startsOn), ends_on: isoDate(endsOn) },
      { onConflict: "name" },
    )
    .select("id")
    .single(),
  "Cohort",
);

// Staff
const ownerId = await staffUser(ownerEmail, "Academy Owner", "owner");
const instructorId = await staffUser(instructorEmail, "Coach Debbie", "instructor");

// Classes: weekly, 23:00 UTC (19:00 in New York in summer) for three hours,
// from the cohort's start, plus one starting in 5 minutes so the live rooms
// have something to open. A rerun replaces the demo classes that never had
// a Mux stream.
const titles = [
  "How the internet works",
  "Linux for defenders",
  "Networking and packets",
  "Threats and attackers",
  "Securing accounts",
  "Web application security",
  "Logs and monitoring",
  "Incident response",
  "Cloud security basics",
  "Ethical hacking",
  "Malware and forensics",
  "Career and capstone",
];
check(await db.from("sessions").delete().eq("cohort_id", cohort.id).is("mux_live_stream_id", null), "Clearing classes");
const now = new Date();
const classes: Record<string, unknown>[] = titles.map((title, i) => {
  const date = new Date(startsOn.getTime() + i * 7 * day);
  const starts = new Date(date.getTime() + 23 * 3_600_000);
  const ends = new Date(starts.getTime() + 3 * 3_600_000);
  const over = ends < now;
  return {
    cohort_id: cohort.id,
    module_id: modules.find((m) => m.position === Math.min(4, Math.floor(i / 3) + 1))?.id ?? null,
    week: i + 1,
    title,
    starts_at: starts.toISOString(),
    ends_at: ends.toISOString(),
    instructor_id: instructorId,
    status: over ? "ended" : "scheduled",
    started_at: over ? starts.toISOString() : null,
    ended_at: over ? ends.toISOString() : null,
  };
});
const soon = new Date(now.getTime() + 5 * 60_000);
classes.push({
  cohort_id: cohort.id,
  week: null,
  title: "Office hours (demo)",
  starts_at: soon.toISOString(),
  ends_at: new Date(soon.getTime() + 3 * 3_600_000).toISOString(),
  instructor_id: instructorId,
  status: "scheduled", // bulk inserts send null, not the default, for a key other rows have
});
check(await db.from("sessions").insert(classes), "Classes");

// Lab exercises
const exercises: [string, string, string, string[]][] = [
  ["Read a packet capture", "Networking", "Find the login in a capture file.", ["Open the capture", "Filter HTTP", "Find the form post", "Write it up"]],
  ["Harden a Linux server", "Linux", "Lock down a fresh server.", ["Update packages", "Set up a firewall", "Disable root login", "Report"]],
  ["Spot the phishing email", "Threats", "Sort real emails from fakes.", ["Read the headers", "Check the links", "Decide", "Explain why"]],
  ["Turn on MFA everywhere", "Accounts", "Plan MFA for a small company.", ["List the accounts", "Choose methods", "Roll out", "Handle recovery"]],
];
check(
  await db.from("lab_exercises").upsert(
    exercises.map(([title, topic, brief, steps], i) => ({
      course_id: course.id,
      week: i + 1,
      title,
      topic,
      module: moduleTitles[Math.min(3, Math.floor(i / 3))],
      brief,
      step_names: steps,
    })),
    { onConflict: "course_id,week" },
  ),
  "Lab exercises",
);

// Community
const { count: posts } = await db.from("posts").select("id", { count: "exact", head: true }).eq("cohort_id", cohort.id);
if (!posts) {
  check(
    await db.from("posts").insert({
      cohort_id: cohort.id,
      author_id: ownerId,
      category: "Questions",
      body: "Welcome to the cohort! Ask anything here, and help each other out.",
      pinned: true,
    }),
    "Post",
  );
  check(
    await db.from("community_events").insert({
      cohort_id: cohort.id,
      title: "Study group: networking",
      starts_at: new Date(now.getTime() + 3 * day).toISOString(),
      note: "Bring your packet captures.",
    }),
    "Event",
  );
}

// Test student, as the marketing site stores a paid enrollment.
const { data: enrollment } = await db
  .from("enrollments")
  .select("id")
  .eq("username", studentEmail)
  .eq("cohort", cohortName)
  .maybeSingle();
const login = {
  full_name: "Test Student",
  email: studentEmail,
  consent: true,
  cohort: cohortName,
  payment_status: "added-by-staff",
  paid_at: now.toISOString(),
  username: studentEmail,
  password_hash: hashPassword(studentPassword),
  must_change_password: false,
};
check(
  enrollment
    ? await db.from("enrollments").update(login).eq("id", enrollment.id)
    : await db.from("enrollments").insert(login),
  "Student login",
);

console.log(`Seeded ${cohortName}: ${classes.length} classes, lab, community.`);
console.log(`Owner: ${ownerEmail}`);
console.log(`Instructor: ${instructorEmail}`);
console.log(`Student: ${studentEmail}`);
