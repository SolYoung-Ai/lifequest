import { cn } from "@/lib/utils";

type AvatarSize = "sm" | "md" | "lg";

const sizeStyles: Record<AvatarSize, string> = {
  sm: "h-10 w-10 rounded-button text-sm",
  md: "h-14 w-14 rounded-card text-lg",
  lg: "h-20 w-20 rounded-card text-2xl",
};

interface AvatarDisplayProps {
  name: string;
  title?: string | null;
  imageUrl?: string | null;
  level?: number;
  size?: AvatarSize;
  className?: string;
}

/** 角色头像：有图片用图片，否则用昵称首字 + 中性暖色底；不内置虚构头像。 */
export function AvatarDisplay({ name, title, imageUrl, level, size = "md", className }: AvatarDisplayProps) {
  const initial = (name || "?").trim().charAt(0).toUpperCase();

  return (
    <div className={cn("relative inline-flex shrink-0", className)}>
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={title ?? name}
          className={cn("object-cover ring-1 ring-line", sizeStyles[size])}
        />
      ) : (
        <span
          aria-hidden
          className={cn(
            "flex items-center justify-center border border-primary/25 bg-sand/15 font-semibold text-primary",
            sizeStyles[size],
          )}
        >
          {initial}
        </span>
      )}
      {typeof level === "number" && (
        <span className="num absolute -bottom-1.5 -right-1.5 flex h-5 min-w-5 items-center justify-center rounded-full border border-line bg-surface-2 px-1 text-[10px] font-bold text-text">
          {level}
        </span>
      )}
    </div>
  );
}
