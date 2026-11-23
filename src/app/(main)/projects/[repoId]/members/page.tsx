import { redirect } from "next/navigation";
export const instant = false;
export default async function MembersPage({ params }: { params: Promise<{ repoId: string }> }) {
  const { repoId } = await params;
  redirect(`/projects/${repoId}/teams`);
}
