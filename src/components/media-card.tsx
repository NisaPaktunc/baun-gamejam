import { MiniForm } from "@/components/mini-form";
import { Badge, fmtDate, inputCls } from "@/components/ui";
import { commentAction, deletePostAction, likeAction, moderateAction, reportAction } from "@/app/galeri/actions";

export type FeedItem = {
  id: string; fileId: string; caption: string | null; visibility: string; status: string; createdAt: Date; event: string; album: string | null; author: string; mine: boolean; liked: boolean;
  openReports: number; tagNames: string[]; _count: { likes: number; comments: number }; comments: { id: string; body: string; author: string }[];
};

/** Galeri kartı: beğeni, yorum, şikâyet; moderatörde gizle/göster. Görsel /api/files üzerinden (yetki kontrollü) gelir. */
export function MediaCard({ m, signedIn, moderator }: { m: FeedItem; signedIn: boolean; moderator?: boolean }) {
  return (
    <article className="surface overflow-hidden">
      {/* eslint-disable-next-line @next/next/no-img-element -- yetki kontrollü dosya uç noktası */}
      <img src={`/api/files/${m.fileId}`} alt={m.caption ?? "Etkinlik fotoğrafı"} loading="lazy" decoding="async" className={`aspect-[4/3] w-full object-cover ${m.status === "HIDDEN" ? "opacity-30" : ""}`} />
      <div className="space-y-2 p-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
          <span>{m.author} · {fmtDate.format(m.createdAt)}</span>
          <Badge tone={m.visibility === "PUBLIC" ? "lime" : "violet"}>{m.visibility === "PUBLIC" ? "Herkese açık" : "Etkinliğe özel"}</Badge>
          {m.album && <Badge>{m.album}</Badge>}
          {m.status === "HIDDEN" && <Badge tone="danger">Gizlendi</Badge>}
          {m.openReports > 0 && <Badge tone="danger">{m.openReports} şikâyet</Badge>}
        </div>
        {m.caption && <p>{m.caption}</p>}
        {m.tagNames.length > 0 && <p className="text-xs text-lavender">Etiket: {m.tagNames.join(", ")}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {signedIn ? (
            <MiniForm action={likeAction} submit={`${m.liked ? "♥" : "♡"} ${m._count.likes}`} ghost className="flex"><input type="hidden" name="postId" value={m.id} /></MiniForm>
          ) : <span className="text-sm text-muted">♥ {m._count.likes}</span>}
          <span className="text-sm text-muted">💬 {m._count.comments}</span>
          {m.mine && <MiniForm action={deletePostAction} submit="Sil" ghost confirm="Paylaşım silinsin mi?" className="ml-auto flex"><input type="hidden" name="postId" value={m.id} /></MiniForm>}
        </div>
        {m.comments.length > 0 && (
          <ul className="space-y-1 border-t border-line pt-2 text-sm">{m.comments.slice(-4).map((c) => <li key={c.id}><span className="font-semibold">{c.author}</span> <span className="text-muted">{c.body}</span></li>)}</ul>
        )}
        {signedIn && (
          <MiniForm action={commentAction} submit="Gönder" ghost className="flex gap-2"><input type="hidden" name="postId" value={m.id} /><input name="body" required maxLength={1000} placeholder="Yorum yaz…" className={`${inputCls} py-1.5`} aria-label="Yorum" /></MiniForm>
        )}
        {signedIn && !m.mine && !moderator && (
          <details className="text-xs"><summary className="cursor-pointer text-muted hover:text-danger">Uygunsuz içerik bildir</summary>
            <MiniForm action={reportAction} submit="Bildir" ghost className="mt-2 flex gap-2"><input type="hidden" name="postId" value={m.id} /><input name="reason" required minLength={3} placeholder="Neden?" className={`${inputCls} py-1.5`} aria-label="Bildirme nedeni" /></MiniForm>
          </details>
        )}
        {moderator && (
          <MiniForm action={moderateAction} submit={m.status === "HIDDEN" ? "Görünür yap" : "Gizle"} ghost className="flex gap-2 border-t border-line pt-2">
            <input type="hidden" name="postId" value={m.id} /><input type="hidden" name="status" value={m.status === "HIDDEN" ? "VISIBLE" : "HIDDEN"} />
            <input name="note" placeholder="Moderasyon notu" className={`${inputCls} py-1.5`} aria-label="Not" />
          </MiniForm>
        )}
      </div>
    </article>
  );
}
