// The product's own pages under /brain (the live design system and an order's sketch frames), drawn inside the
// product's frame: served on a developer's machine and on the test site, and in a production build only when the
// setting BRAIN_ROUTE is 1 (lib/brain/place.ts brainOn). The live site sets nothing, so it serves none. The Brain's
// pages themselves are the bundle's document, served by the catch-all route beside this file.
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { brainOn } from "../../lib/brain/place.ts";

export const dynamic = "force-dynamic";

export default function BrainGuard({ children }: { children: ReactNode }) {
  if (!brainOn()) notFound();
  return <>{children}</>;
}
