import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/ui";
import { community, student } from "@/lib/mock";
import { CommunityFeed } from "./CommunityFeed";

export const metadata: Metadata = { title: "Community" };

export default function CommunityPage() {
  return (
    <>
      <PageHeader eyebrow={`${student.cohort} · ${community.members} members`} title="Community" />

      <CommunityFeed
        initialPosts={community.posts}
        viewerName={student.name}
        aside={
          <aside className="space-y-6">
            <Card className="px-6 py-7 sm:px-8 sm:py-8">
              <h2 className="text-2xl">This week</h2>
              <ul className="mt-6 space-y-6">
                {community.thisWeek.map((item) => (
                  <li key={item.title}>
                    <p className="font-medium">{item.title}</p>
                    <p className="mt-1 text-muted">{item.when}</p>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="px-6 py-7 sm:px-8 sm:py-8">
              <h2 className="text-2xl">House rules</h2>
              <p className="mt-5 leading-relaxed text-muted">{community.houseRules}</p>
            </Card>
          </aside>
        }
      />
    </>
  );
}
