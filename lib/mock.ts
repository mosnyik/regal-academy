import type { StaffRole } from "./roles";

/* Mock data for building the screens. Replace with real queries once auth and
   the data layer are in place. Values follow design/02-student-dashboard.png. */

export const student = {
  firstName: "Tolu",
  name: "Tolu Adeyemi",
  email: "tolu.adeyemi@mail.com",
  cohort: "Spring Cohort",
  week: 4,
  totalWeeks: 12,
  today: "Thursday, 18 February",
};

export const nextClass = {
  title: "Third-Party Risk: vendor due diligence",
  when: "Tonight, 7:00 to 10:00 PM",
  instructor: "Coach Debbie",
  startsIn: "2h 14m",
};

export const quickCards = [
  {
    label: "Lab",
    title: "Vendor risk exercise",
    body: "You stopped at step 3 of 5 on Tuesday.",
    action: "Continue",
    href: "/lab",
  },
  {
    label: "Calendar",
    title: "In your Google Calendar",
    body: "12 classes, Thursdays at 7 PM.",
    action: "Manage",
    href: "/timetable",
  },
  {
    label: "Recordings",
    title: "After graduation",
    body: "All 12 classes open on 18 April.",
    action: "View",
    href: "/recordings",
  },
];

export const upcoming = [
  { day: "Thu", date: 18, title: "Third-Party Risk: vendor due diligence", time: "7:00 to 10:00 PM", week: 4, tag: "Tonight" },
  { day: "Thu", date: 25, title: "AI Risk Management", time: "7:00 to 10:00 PM", week: 5 },
  { day: "Thu", date: 4, title: "Internal Risk Assessment and Risk Treatment", time: "7:00 to 10:00 PM", week: 6 },
];

export type ModuleStatus = "done" | "current" | "todo";

export const modules: { title: string; status: ModuleStatus }[] = [
  { title: "Cyber/IT Governance, Risk and Compliance", status: "done" },
  { title: "Regulations and Frameworks", status: "done" },
  { title: "Third-Party Risk", status: "current" },
  { title: "AI Risk Management", status: "todo" },
  { title: "Internal Risk Assessment and Treatment", status: "todo" },
  { title: "Policy and Controls", status: "todo" },
  { title: "Capstone project", status: "todo" },
];

/* Live class, following design/03-live-class.png. */
export const liveClass = {
  title: "Third-Party Risk: vendor due diligence",
  week: 4,
  instructor: "Coach Debbie",
  elapsedSeconds: 42 * 60 + 18,
  attendees: 48,
  date: "18 Feb",
  slide: {
    eyebrow: "Module 3 · Third-Party Risk",
    title: "Four questions before you onboard any vendor",
    points: [
      "What data or systems will they touch?",
      "Which controls do they evidence today?",
      "Who are their own critical suppliers?",
      "How will we know when something changes?",
    ],
  },
};

export type ChatMessage = {
  id: string;
  author: string;
  time: string;
  body: string;
  role?: "instructor" | "you";
  question?: boolean;
  answered?: boolean;
};

export const liveChat: ChatMessage[] = [
  {
    id: "m0",
    author: "Bisi K.",
    time: "19:24",
    body: "Do we score vendors before or after the questionnaire comes back?",
    question: true,
  },
  {
    id: "m1",
    author: "Chidi O.",
    time: "19:31",
    body: "Does this apply to cloud providers too, or only outsourcing?",
    question: true,
    answered: true,
  },
  {
    id: "m2",
    author: "Coach Debbie",
    time: "19:33",
    body: "Cloud providers most of all. Their controls become your controls.",
    role: "instructor",
  },
  { id: "m3", author: "Amaka E.", time: "19:38", body: "The SOC 2 report example helped a lot." },
  {
    id: "m4",
    author: "Tolu A.",
    time: "19:41",
    body: "Is a SOC 2 Type I ever enough on its own?",
    role: "you",
    question: true,
  },
];

/* Full timetable, following design/04-schedule.png. Classes run Thursdays,
   7:00 to 10:00 PM Eastern Time. Dates are local to New York. */
export type SessionStatus = "attended" | "missed" | "tonight" | "upcoming";

export type TimetableSession = { week: number; date: string; title: string; status: SessionStatus };

export const timetable: {
  cohort: string;
  timeZone: string;
  slot: string;
  startTime: string;
  endTime: string;
  sessions: TimetableSession[];
  /* Recordings unlock for the whole cohort after graduation. */
  recordingsOpenOn: string;
} = {
  cohort: "Spring Cohort",
  timeZone: "America/New_York",
  slot: "Thursdays, 7:00 to 10:00 PM Eastern Time",
  startTime: "19:00",
  endTime: "22:00",
  recordingsOpenOn: "2027-04-18",
  sessions: [
    { week: 1, date: "2027-01-28", title: "GRC foundations and orientation", status: "attended" },
    { week: 2, date: "2027-02-04", title: "Cyber/IT Governance, Risk and Compliance", status: "attended" },
    { week: 3, date: "2027-02-11", title: "Regulations and Frameworks: NIST and ISO 27001", status: "attended" },
    { week: 4, date: "2027-02-18", title: "Third-Party Risk: vendor due diligence", status: "tonight" },
    { week: 5, date: "2027-02-25", title: "AI Risk Management", status: "upcoming" },
    { week: 6, date: "2027-03-04", title: "Internal Risk Assessment", status: "upcoming" },
    { week: 7, date: "2027-03-11", title: "Risk Treatment", status: "upcoming" },
    { week: 8, date: "2027-03-18", title: "Policy and Controls: writing policy", status: "upcoming" },
    { week: 9, date: "2027-03-25", title: "Policy and Controls: testing and monitoring", status: "upcoming" },
    { week: 10, date: "2027-04-01", title: "Capstone workshop", status: "upcoming" },
    { week: 11, date: "2027-04-08", title: "Capstone reviews", status: "upcoming" },
    { week: 12, date: "2027-04-15", title: "Resume, interviews and graduation", status: "upcoming" },
  ],
};

/* Lab, following design/06-lab.png. The exercises themselves run in Regal Lab,
   a separate app; this is the student's progress as the platform sees it. */
export type ExerciseStatus = "reviewed" | "submitted" | "in-progress" | "locked";

export type Exercise = {
  week: number;
  title: string;
  topic: string;
  status: ExerciseStatus;
  step?: number;
};

export const lab = {
  intro: "One exercise a week, on the same kind of work you will do in a GRC role.",
  totalExercises: 12,
  current: {
    week: 4,
    module: "Third-Party Risk",
    title: "Vendor risk assessment",
    brief:
      "Assess a payroll provider before it gets access to staff data. Score its answers, flag the gaps and write a recommendation.",
    step: 3,
    steps: 5,
    stepName: "score the questionnaire",
    due: "2027-02-24",
  },
  feedback: {
    week: 3,
    coach: "Coach Debbie",
    when: "Monday",
    quote: "Your evidence list is solid. Name an owner for each control in A.5 and this is ready for an auditor.",
    more: [
      "Your gap table maps every finding to a control, which is exactly what an auditor will ask for first.",
      "Two of the A.8 gaps are really the same issue (no asset inventory). Merge them so the fix is clear.",
      "Next time, add a likelihood and impact score to each gap so the priorities are easier to defend.",
    ],
  },
  exercises: [
    { week: 1, title: "Map the GRC roles in a small company", topic: "Governance", status: "reviewed" },
    { week: 2, title: "Draft a security governance charter", topic: "Governance", status: "reviewed" },
    { week: 3, title: "Gap check against ISO 27001 controls", topic: "Regulations and frameworks", status: "reviewed" },
    { week: 4, title: "Vendor risk assessment", topic: "Third-party risk", status: "in-progress", step: 3 },
    { week: 5, title: "Build a risk register for an AI chatbot", topic: "AI risk", status: "locked" },
    { week: 6, title: "Run a risk assessment and treatment plan", topic: "Internal risk", status: "locked" },
  ] as Exercise[],
};

/* Community, following design/07-community.png. */
export const postCategories = ["Questions", "Study groups", "Jobs", "Wins"] as const;
export type PostCategory = (typeof postCategories)[number];

export type Post = {
  id: string;
  author: string;
  role?: "Coach";
  avatarTone?: "ink" | "teal";
  category: PostCategory;
  when: string;
  body: string;
  likes: number;
  replies: number;
  pinned?: boolean;
};

export const community = {
  members: 48,
  posts: [
    {
      id: "p1",
      author: "Coach Debbie",
      role: "Coach",
      avatarTone: "teal",
      category: "Study groups",
      when: "Yesterday",
      body: "Study group this Saturday at 10. Ifeoma is walking us through a real vendor questionnaire, so bring the one from week 4. Reply if you are coming so we know numbers.",
      likes: 21,
      replies: 14,
      pinned: true,
    },
    {
      id: "p2",
      author: "Amaka Eze",
      category: "Wins",
      when: "3 hours ago",
      body: "Passed ISC2 CC this morning! The week 2 notes on governance roles came up twice in the exam.",
      likes: 34,
      replies: 9,
    },
    {
      id: "p3",
      author: "Chidi Okeke",
      category: "Questions",
      when: "5 hours ago",
      body: "Still mixing up risk appetite and risk tolerance. My take: appetite is how much risk we want overall, tolerance is how far one measure can drift. Is that right?",
      likes: 7,
      replies: 11,
    },
    {
      id: "p4",
      author: "Ifeoma Nwosu",
      avatarTone: "teal",
      category: "Jobs",
      when: "Yesterday",
      body: "A fintech in Lagos is hiring a junior GRC analyst, remote friendly. They want ISO 27001 basics, which we have covered. Link in the replies.",
      likes: 18,
      replies: 6,
    },
  ] as Post[],
  thisWeek: [
    { title: "Study group: vendor questionnaires", when: "Saturday, 10:00 AM · run by Ifeoma" },
    { title: "Office hours with Coach Debbie", when: "Tuesday, 6:00 PM" },
  ],
  houseRules: "Be kind, keep it about the course and careers, and don't post class slides or recordings.",
};

/* Sign-in (design/01-sign-in.png). Who may sign in, and with what. Once the
   data layer is in place this comes from the accounts and cohorts tables, with
   hashed passwords and the 6-digit code emailed rather than fixed. These are
   development values only. */
export type AccountRole = "student" | "instructor" | "admin" | "owner";

export const signInDirectory: {
  cohortPassword: string;
  staffCode: string;
  accounts: { email: string; role: AccountRole; active: boolean; password?: string }[];
} = {
  cohortPassword: "spring-cohort-dev",
  staffCode: "246810",
  accounts: [
    { email: student.email, role: "student", active: true },
    { email: "former.student@example.com", role: "student", active: false },
    { email: "coach.debbie@example.com", role: "instructor", active: true, password: "staff-password-dev" },
  ],
};

/* Instructor's live room, following design/08-instructor-live-room.png.
   The same class as liveClass, seen by the instructor teaching it. */
export const teaching = {
  /* Live counts from the class's reaction buttons. */
  pulse: { gotIt: 31, slowDown: 4 },
  chat: [
    {
      id: "t1",
      author: "Chidi O.",
      time: "19:31",
      body: "Does this apply to cloud providers too?",
      question: true,
      answered: true,
    },
    {
      id: "t2",
      author: "Coach Debbie",
      time: "19:33",
      body: "Cloud providers most of all. Their controls become your controls.",
      role: "you",
    },
    { id: "t3", author: "Amaka E.", time: "19:38", body: "The SOC 2 report example helped a lot." },
    { id: "t4", author: "Tolu A.", time: "19:41", body: "Is a SOC 2 Type I ever enough on its own?", question: true },
    { id: "t5", author: "Ifeoma N.", time: "19:44", body: "How often should vendor reviews repeat?", question: true },
  ] satisfies ChatMessage[] as ChatMessage[],
  /* The first few of the class; the rest are counted, not listed. */
  people: [
    { id: "p1", name: "Tolu Adeyemi", handRaised: true },
    { id: "p2", name: "Ifeoma Nwosu", handRaised: true },
    { id: "p3", name: "Amaka Eze" },
    { id: "p4", name: "Bisi Kolawole" },
    { id: "p5", name: "Chidi Okeke" },
    { id: "p6", name: "Emeka Obi" },
    { id: "p7", name: "Funmi Bello" },
    { id: "p8", name: "Grace Mensah" },
  ] as { id: string; name: string; handRaised?: boolean }[],
};

/* Staff area. Who is signed in: the owner, so every staff page is reachable
   while there's no auth. Mockups 09 and 10 show Grace Okafor (Admin); switch
   to her here to see the staff area as an admin sees it. */
export const staffUser: { name: string; email: string; role: StaffRole } = {
  name: "Samuel Adebayo",
  email: "samuel.adebayo@mail.com",
  role: "owner",
};

export const instructors = ["Coach Debbie"];

/* What happened at each class so far, by week. Classes not listed haven't
   been held yet. */
export const classResults: Record<
  number,
  { instructor: string; attended: number; minutes: number; rating: number; replies: number }
> = {
  1: { instructor: "Coach Debbie", attended: 47, minutes: 182, rating: 4.7, replies: 41 },
  2: { instructor: "Coach Debbie", attended: 45, minutes: 175, rating: 4.5, replies: 38 },
  3: { instructor: "Coach Debbie", attended: 44, minutes: 185, rating: 4.8, replies: 40 },
};

export const cohortAdmin = {
  name: "Spring Cohort 2027",
  enrolled: 48,
  /* The cohort ends after its last class; recordings can be released then. */
  endsOn: "2027-04-15",
  /* "Today" in the mock data: the evening of week 4's class. */
  today: "2027-02-18",
};

/* Admin students page, following design/10-admin-students.png. A cohort of
   48: the five from the mockup, then generated ones so the counts add up. */
export type StudentStatus = "active" | "invited" | "revoked";

export type CohortStudent = {
  id: string;
  name: string;
  email: string;
  status: StudentStatus;
  /* Classes attended so far, out of classesHeld. */
  attended: number;
  devices: { id: string; label: string; lastSeen: string }[];
  captureAlerts: { id: string; what: string; when: string }[];
};

export const studentLimits = { maxDevices: 2, classesHeld: 4 };

export const cohortOptions = ["Spring Cohort 2027"];

const laptop = (id: string) => ({ id: `${id}-d1`, label: "Chrome on Windows", lastSeen: "Today, 19:02" });
const phone = (id: string) => ({ id: `${id}-d2`, label: "Safari on iPhone", lastSeen: "Today, 19:05" });

const firstNames = ["Adaeze", "Bayo", "Chiamaka", "Dapo", "Efe", "Femi", "Gbenga", "Halima", "Ini", "Jide", "Kemi", "Lola", "Musa", "Nkechi", "Ola", "Pelumi", "Rotimi", "Sade", "Tunde", "Uche", "Yemi", "Zainab"];
const lastNames = ["Adebayo", "Bassey", "Chukwu", "Danjuma", "Egwu", "Fashola", "Garba", "Hassan", "Ibekwe", "Jaja", "Kalu", "Lawal", "Mohammed", "Nnamdi", "Ojo", "Peters", "Quadri", "Raji", "Sanni", "Taiwo"];

export const cohortStudents: CohortStudent[] = [
  { id: "s1", name: "Tolu Adeyemi", email: "tolu.adeyemi@mail.com", status: "active", attended: 4, devices: [laptop("s1"), phone("s1")], captureAlerts: [] },
  { id: "s2", name: "Ifeoma Nwosu", email: "ifeoma.n@mail.com", status: "active", attended: 4, devices: [laptop("s2")], captureAlerts: [] },
  {
    id: "s3",
    name: "Chidi Okeke",
    email: "chidi.okeke@mail.com",
    status: "active",
    attended: 3,
    devices: [{ id: "s3-d1", label: "Chrome on macOS", lastSeen: "Today, 19:01" }],
    captureAlerts: [
      { id: "s3-a1", what: "Screen recording started during class", when: "Thu, 11 Feb · 20:14" },
      { id: "s3-a2", what: "Screen recording started during class", when: "Today · 19:22" },
    ],
  },
  { id: "s4", name: "Amaka Eze", email: "amaka.eze@mail.com", status: "active", attended: 4, devices: [laptop("s4"), phone("s4")], captureAlerts: [] },
  { id: "s5", name: "Kunle Bello", email: "kunle.bello@mail.com", status: "revoked", attended: 1, devices: [], captureAlerts: [] },
  ...Array.from({ length: 43 }, (_, i): CohortStudent => {
    const id = `s${i + 6}`;
    const first = firstNames[i % firstNames.length];
    const last = lastNames[(i * 7) % lastNames.length];
    const invited = i >= 40; // The last three haven't accepted their invite.
    return {
      id,
      name: `${first} ${last}`,
      email: `${first}.${last}${i}@mail.com`.toLowerCase(),
      status: invited ? "invited" : "active",
      attended: invited ? 0 : i % 5 === 0 ? 3 : 4,
      devices: invited ? [] : i % 3 === 0 ? [laptop(id)] : [laptop(id), phone(id)],
      captureAlerts: [],
    };
  }),
];

/* Staff invitations, following design/12-staff-invite.png. The owner invites
   staff by email; the link holds a token. Once the data layer is in place
   the token is long and random, stored hashed, and expires after 7 days. */
export type StaffInvite = {
  token: string;
  email: string;
  name: string;
  role: Exclude<AccountRole, "student">;
  invitedBy: string;
  status: "pending" | "accepted" | "expired";
};

export const staffInvites: StaffInvite[] = [
  { token: "dev-invite-debbie", email: "debbie.ibinayo@mail.com", name: "Debbie Ibinayo", role: "instructor", invitedBy: "Samuel Adebayo", status: "pending" },
  { token: "dev-invite-admin", email: "grace.okafor@mail.com", name: "Grace Okafor", role: "admin", invitedBy: "Samuel Adebayo", status: "pending" },
  { token: "dev-invite-used", email: "used.invite@mail.com", name: "Used Invite", role: "instructor", invitedBy: "Samuel Adebayo", status: "accepted" },
  { token: "dev-invite-expired", email: "late.invite@mail.com", name: "Late Invite", role: "instructor", invitedBy: "Samuel Adebayo", status: "expired" },
];

/* The academy's staff, following design/11-owner-team-and-roles.png. */
export type TeamMember = { id: string; name: string; email: string; role: StaffRole; lastActive: string };

export const team: TeamMember[] = [
  { id: "m1", name: "Samuel Adebayo", email: "samuel.adebayo@mail.com", role: "owner", lastActive: "Now" },
  { id: "m2", name: "Grace Okafor", email: "grace.okafor@mail.com", role: "admin", lastActive: "2 hours ago" },
  { id: "m3", name: "Coach Debbie", email: "debbie.ibinayo@mail.com", role: "instructor", lastActive: "Live now" },
];
