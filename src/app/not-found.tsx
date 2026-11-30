import { LocalizedText } from "@/components/ui/LocalizedText";
import Link from "next/link";
import { buttonClassName } from "@/components/ui";
import { ROUTES } from "@/constants";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-xl font-semibold">
        <LocalizedText text="common.pageNotFound" />
      </h1>
      <Link href={ROUTES.repositories} className={buttonClassName()}>
        <LocalizedText text="common.backToWorkspace" />
      </Link>
    </main>
  );
}
