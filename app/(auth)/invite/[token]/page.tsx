import type { Metadata } from "next";
import { Suspense } from "react";
import { ButtonLink } from "@/components/ui";
import { staffInvites } from "@/lib/mock";
import { AuthSplit } from "../../AuthSplit";
import { InviteForm } from "./InviteForm";

export const metadata: Metadata = { title: "Staff invitation" };

const roleNames = { instructor: "an Instructor", admin: "an Admin", owner: "an Owner" } as const;

/* Where an invited staff member lands from their email
   (design/12-staff-invite.png). An unknown, used or expired link gets a
   short explanation instead of the form.

   Test links (development only, from staffInvites in lib/mock.ts):
     /invite/dev-invite-debbie    instructor, pending
     /invite/dev-invite-admin     admin, pending
     /invite/dev-invite-used      already accepted
     /invite/dev-invite-expired   expired

   Tokens are secret, so the page can't be prerendered per token: the shell
   renders at build time and the invite streams in behind <Suspense>. */
export default function StaffInvitePage(props: PageProps<"/invite/[token]">) {
  return (
    <Suspense
      fallback={
        <AuthSplit eyebrow="Staff invitation" headline="Welcome to Regal." body="">
          <p role="status" className="text-lg text-muted">
            Checking your invitation…
          </p>
        </AuthSplit>
      }
    >
      <Invite params={props.params} />
    </Suspense>
  );
}

async function Invite({ params }: { params: PageProps<"/invite/[token]">["params"] }) {
  const { token } = await params;
  // TODO(data layer): look the token up by its hash, and check its expiry.
  const invite = staffInvites.find((i) => i.token === token);

  if (!invite || invite.status !== "pending") {
    const used = invite?.status === "accepted";
    return (
      <AuthSplit
        eyebrow="Staff invitation"
        headline={<>This link can&apos;t be used.</>}
        body="Invitations work once, and only for 7 days."
      >
        <h1 className="text-4xl leading-tight font-semibold tracking-[-0.035em] md:text-5xl">
          {used ? "Already set up" : "Invitation expired"}
        </h1>
        <p className="mt-4 text-lg leading-relaxed text-muted">
          {used
            ? "This invitation has already been used to create an account. Sign in with that email and your password."
            : "This invitation has expired or isn't valid. Ask the academy owner to send you a new one."}
        </p>
        <ButtonLink href="/sign-in" size="lg" arrow className="mt-10 w-full">
          Go to sign in
        </ButtonLink>
      </AuthSplit>
    );
  }

  const note = `${invite.invitedBy} added you as ${roleNames[invite.role]}.`;
  return (
    <AuthSplit
      eyebrow="Staff invitation"
      headline={
        invite.role === "instructor" ? (
          <>
            You have been invited to teach at <span className="text-mint">Regal</span>.
          </>
        ) : (
          <>
            You have been invited to join the team at <span className="text-mint">Regal</span>.
          </>
        )
      }
      body={note}
    >
      <InviteForm token={invite.token} email={invite.email} name={invite.name} note={note} />
    </AuthSplit>
  );
}
