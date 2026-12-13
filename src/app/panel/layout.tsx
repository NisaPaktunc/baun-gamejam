import { Suspense } from "react";
import { GameNav, NavView } from "@/components/game-nav";
import { logoutAction } from "@/app/(auth)/actions";

export default function PanelLayout({ children }: LayoutProps<"/panel">) {
  return (
    <div className="relative z-10 min-h-dvh pb-24 md:pb-0 md:pl-24">
      <Suspense fallback={<NavView path="" logout={logoutAction} />}><GameNav logout={logoutAction} /></Suspense>
      {children}
    </div>
  );
}
