/* Mock data for building the screens. Replace with real queries once auth and
   the data layer are in place. Values follow design/02-student-dashboard.png. */

export const student = {
  firstName: "Tolu",
  name: "Tolu Adeyemi",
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
