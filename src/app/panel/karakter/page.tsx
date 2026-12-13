import { Suspense } from "react";
import { getPrincipal, requireUserPage } from "@/lib/auth/current";
import { getMyAvatarState, fallbackAvatar } from "@/modules/avatar/avatar.service";
import { Studio } from "./studio";

export const metadata = { title: "Karakter stüdyosu" };

async function StudioLoader() {
  const user = await requireUserPage();
  const { avatar, progress, unlocks } = await getMyAvatarState(await getPrincipal());
  const initial = avatar ? (({ userId: _u, updatedAt: _t, ...c }) => c)(avatar) : { ...fallbackAvatar(user.id), name: user.fullName.split(" ")[0] }; // eslint-disable-line @typescript-eslint/no-unused-vars
  return <Studio initial={initial} isNew={!avatar} progress={progress} unlocks={unlocks} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="p-10 font-pixel text-muted">Stüdyo yükleniyor…</p>}>
      <StudioLoader />
    </Suspense>
  );
}
