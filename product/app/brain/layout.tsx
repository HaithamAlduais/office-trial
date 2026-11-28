// Everything under /brain: served on a developer's machine and on the test site, and in a production build only when
// the setting BRAIN_ROUTE is «on» (lib/brain/place.ts brainOn). The live site sets nothing, so it serves no /brain.
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { brainOn } from "../../lib/brain/place.ts";

export const dynamic = "force-dynamic";

export default function BrainGuard({ children }: { children: ReactNode }) {
  if (!brainOn()) notFound();
  return <>{children}</>;
}
