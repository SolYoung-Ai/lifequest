"use client";

import { useRef } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Link from "@tiptap/extension-link";
import { uploadAttachment } from "@/lib/upload";
import { cn } from "@/lib/utils";

interface RichTextEditorProps {
  value: Record<string, unknown> | null;
  onChange: (json: Record<string, unknown>) => void;
  editable?: boolean;
  onUploadError?: (message: string) => void;
}

const TOOLBAR_BTN =
  "rounded-sm px-2 py-1 text-xs text-ink-soft transition-colors hover:bg-line/60 hover:text-ink";

export function RichTextEditor({ value, onChange, editable = true, onUploadError }: RichTextEditorProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3] },
      }),
      Image,
      Link.configure({ openOnClick: false, autolink: true }),
    ],
    content: value ?? "",
    editable,
    onUpdate: ({ editor: active }) => onChange(active.getJSON()),
  });

  async function handleImageFile(file: File | undefined) {
    if (!file || !editor) return;
    try {
      const path = await uploadAttachment(file, "guide");
      editor.chain().focus().setImage({ src: path }).run();
    } catch (err) {
      onUploadError?.(err instanceof Error ? err.message : "图片上传失败，请稍后重试。");
    }
  }

  if (!editor) return <div className="min-h-24 rounded-md border border-line bg-surface" />;

  return (
    <div className="rounded-md border border-line bg-surface">
      {editable && (
        <div className="flex flex-wrap items-center gap-1 border-b border-line px-2 py-1.5">
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBold().run()}>
            加粗
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleItalic().run()}>
            斜体
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}>
            标题
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBulletList().run()}>
            无序列表
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleOrderedList().run()}>
            有序列表
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleBlockquote().run()}>
            引用
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => editor.chain().focus().toggleCodeBlock().run()}>
            代码块
          </button>
          <button
            type="button"
            className={TOOLBAR_BTN}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              const url = window.prompt("链接地址");
              if (url) editor.chain().focus().setLink({ href: url }).run();
            }}
          >
            链接
          </button>
          <button type="button" className={TOOLBAR_BTN} onMouseDown={(e) => e.preventDefault()} onClick={() => fileInputRef.current?.click()}>
            图片
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => handleImageFile(e.target.files?.[0])}
          />
        </div>
      )}
      <EditorContent editor={editor} className="rich-text px-3 py-2" />
    </div>
  );
}

/** 只读渲染 TipTap JSON（详情 / 卡片预览用）。 */
export function RichTextViewer({ value }: { value: Record<string, unknown> | null }) {
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [StarterKit, Image, Link],
    content: value ?? "",
    editable: false,
  });
  if (!editor) return null;
  return <EditorContent editor={editor} className="rich-text" />;
}

// 保持 Editor 类型引用，避免未使用告警
export type { Editor };
