import { Suspense } from "react";
import type { Metadata } from "next";
import { AcceptInvitation } from "@/components/invitations/AcceptInvitation";
import { Spinner } from "@/components/ui";
import { translate } from "@/utils/translate";
export const metadata: Metadata = {
  title: translate("common.acceptInvitationKanbanGit", "vi"),
  referrer: "no-referrer",
};
export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <AcceptInvitation />
    </Suspense>
  );
}
