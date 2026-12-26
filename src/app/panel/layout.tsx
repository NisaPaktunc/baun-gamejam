import { Suspense } from "react";
import { after } from "next/server";
import { GameNav, NavView } from "@/components/game-nav";
import { logoutAction } from "@/app/(auth)/actions";
import { getPrincipal } from "@/lib/auth/current";
import { navItemsFor } from "@/lib/nav";
import { runDueJobs } from "@/modules/maintenance/jobs.service";
import { unreadCount } from "@/modules/notify/notifications";

async function Nav() {
  const p = await getPrincipal();
  after(() => runDueJobs());
  return <GameNav logout={logoutAction} items={navItemsFor(p, await unreadCount(p))} />;
}

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <div className="relative z-10 min-h-dvh pb-24 md:pb-0 md:pl-28">
      <Suspense fallback={<NavView path="" logout={logoutAction} />}><Nav /></Suspense>
      {children}
    </div>
  );
}
