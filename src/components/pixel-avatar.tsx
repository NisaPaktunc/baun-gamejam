import type { AvatarConfig } from "@/modules/avatar/avatar.catalog";
import { GRID, renderAvatar, type View } from "@/modules/avatar/avatar.render";

/** Kayıtlı avatarı her ekranda aynı çizen tek bileşen (panel, takım, liderlik tablosu, Jam). */
export function PixelAvatar({ config, view = "front", className, title }: { config: AvatarConfig; view?: View; className?: string; title?: string }) {
  return (
    <svg viewBox={`0 0 ${GRID.w} ${GRID.h}`} shapeRendering="crispEdges" className={className} role="img" aria-label={title ?? "Avatar"}>
      {renderAvatar(config, view).map(([x, y, w, h, f], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={f} />)}
    </svg>
  );
}

/** Yuvarlak çerçevede yalnızca baş ve omuzlar (liste ve takım rozetleri için). */
export function AvatarBadge({ config, size = 40, ring = "var(--line)" }: { config: AvatarConfig; size?: number; ring?: string }) {
  return (
    <span className="pixel-corners inline-block overflow-hidden bg-panel-2" style={{ width: size, height: size, boxShadow: `inset 0 0 0 2px ${ring}` }}>
      <svg viewBox="6 0 20 20" shapeRendering="crispEdges" width={size} height={size} aria-hidden>
        {renderAvatar(config).map(([x, y, w, h, f], i) => <rect key={i} x={x} y={y} width={w} height={h} fill={f} />)}
      </svg>
    </span>
  );
}
