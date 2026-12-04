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
    href: "/schedule",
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
