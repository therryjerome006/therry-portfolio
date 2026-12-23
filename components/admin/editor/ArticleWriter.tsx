"use client";

import Link from "@tiptap/extension-link";
import Placeholder from "@tiptap/extension-placeholder";
import Underline from "@tiptap/extension-underline";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  Bold,
  Code2,
  Heading2,
  Heading3,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  Minus,
  Quote,
  Redo2,
  RemoveFormatting,
  Strikethrough,
  Underline as UnderlineIcon,
  Undo2,
} from "lucide-react";
import { useRef, useState, type ReactNode } from "react";
import { ArticleImage } from "@/components/admin/editor/ArticleImage";
import { TextAlign, TextFormat } from "@/components/admin/editor/textFormat";
import { VsCodeBlock } from "@/components/admin/editor/VsCodeBlock";
import { docToMarkdown, markdownToDoc, type EditorNode } from "@/components/admin/editor/markdown";
import { fonts, sizes } from "@/lib/blog/typography";

export function ArticleWriter({
  initial,
  onChange,
  literal = false,
  placeholder = "Écrivez ici comme dans un document. Le bouton Code ajoute un éditeur avec couleurs et suggestions.",
  onImage,
  allowImage,
}: {
  initial: string;
  onChange: (markdown: string) => void;
  // Show typed characters such as * or < as they are, instead of reading them as Markdown.
  literal?: boolean;
  placeholder?: string;
  // Sends a picture and returns its address. Without it, the Image button is hidden.
  onImage?: (file: File, progress: (label: string) => void) => Promise<string>;
  allowImage?: (src: string) => boolean;
}) {
  const picker = useRef<HTMLInputElement>(null);
  const [imageStep, setImageStep] = useState("");
  const [imageError, setImageError] = useState("");
  const editor = useEditor({
    immediatelyRender: false,
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        codeBlock: false,
        heading: { levels: [2, 3] },
        link: false,
        underline: false,
      }),
      Underline,
      Link.configure({ openOnClick: false, autolink: true }),
      Placeholder.configure({ placeholder }),
      TextFormat,
      TextAlign,
      ArticleImage.configure({ allowed: allowImage ?? (() => true) }),
      VsCodeBlock,
    ],
    content: markdownToDoc(initial),
    onUpdate: ({ editor: current }) => onChange(docToMarkdown(current.getJSON() as EditorNode, { escape: literal })),
  });

  function setLink() {
    if (!editor) return;
    const previous = String(editor.getAttributes("link").href ?? "");
    const url = window.prompt("Adresse du lien", previous || "https://");
    if (url === null) return;
    if (!url.trim()) {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  }

  function setFormat(change: { font?: string | null; size?: string | null }) {
    if (!editor) return;
    const next = { font: null, size: null, ...editor.getAttributes("textFormat"), ...change };
    const chain = editor.chain().focus();
    if (next.font || next.size) chain.setMark("textFormat", change).run();
    else chain.unsetMark("textFormat").run();
  }

  async function addImage(file: File | undefined) {
    if (!file || !editor || !onImage) return;
    setImageError("");
    setImageStep("Préparation de l'image…");
    try {
      const src = await onImage(file, setImageStep);
      editor.chain().focus().insertContent([{ type: "image", attrs: { src, alt: "" } }, { type: "paragraph" }]).run();
    } catch (error) {
      setImageError(error instanceof Error && error.message ? error.message : "L'image n'a pas pu être ajoutée.");
    } finally {
      setImageStep("");
      if (picker.current) picker.current.value = "";
    }
  }

  function setAlign(align: string | null) {
    editor?.chain().focus().updateAttributes("paragraph", { align }).updateAttributes("heading", { align }).run();
  }

  const format = editor?.getAttributes("textFormat") ?? {};
  const align = editor?.getAttributes(editor.isActive("heading") ? "heading" : "paragraph").align ?? null;
  const aligns = [
    { value: null, label: "Aligner à gauche", icon: <AlignLeft size={16} /> },
    { value: "center", label: "Centrer", icon: <AlignCenter size={16} /> },
    { value: "right", label: "Aligner à droite", icon: <AlignRight size={16} /> },
    { value: "justify", label: "Justifier", icon: <AlignJustify size={16} /> },
  ];

  return (
    <div className="word-page border-[3px] border-[#12263f] bg-white">
      <div className="word-toolbar flex items-center gap-2 overflow-x-auto border-b border-line bg-white px-3 py-2 sm:flex-wrap sm:overflow-visible">
        <select
          aria-label="Police"
          title="Police"
          disabled={!editor}
          value={format.font ?? ""}
          onChange={(event) => setFormat({ font: event.target.value || null })}
          className="h-9 w-40 shrink-0 border border-line bg-white px-2 text-sm text-ink"
        >
          <option value="">Police du site</option>
          {fonts.map((font) => (
            <option key={font.key} value={font.key} data-font={font.key}>
              {font.label}
            </option>
          ))}
        </select>
        <select
          aria-label="Taille du texte"
          title="Taille du texte"
          disabled={!editor}
          value={format.size ?? ""}
          onChange={(event) => setFormat({ size: event.target.value || null })}
          className="h-9 w-28 shrink-0 border border-line bg-white px-2 text-sm text-ink"
        >
          <option value="">Normal</option>
          {sizes.map((size) => (
            <option key={size.key} value={size.key}>
              {size.label}
            </option>
          ))}
        </select>
        <div className="flex gap-1 sm:flex-wrap">
          <Tool label="Gras" active={Boolean(editor?.isActive("bold"))} onClick={() => editor?.chain().focus().toggleBold().run()} disabled={!editor}>
            <Bold size={16} />
          </Tool>
          <Tool label="Italique" active={Boolean(editor?.isActive("italic"))} onClick={() => editor?.chain().focus().toggleItalic().run()} disabled={!editor}>
            <Italic size={16} />
          </Tool>
          <Tool label="Souligné" active={Boolean(editor?.isActive("underline"))} onClick={() => editor?.chain().focus().toggleUnderline().run()} disabled={!editor}>
            <UnderlineIcon size={16} />
          </Tool>
          <Tool label="Barré" active={Boolean(editor?.isActive("strike"))} onClick={() => editor?.chain().focus().toggleStrike().run()} disabled={!editor}>
            <Strikethrough size={16} />
          </Tool>
          {aligns.map((item) => (
            <Tool key={item.label} label={item.label} active={Boolean(editor) && align === item.value} onClick={() => setAlign(item.value)} disabled={!editor}>
              {item.icon}
            </Tool>
          ))}
          <Tool label="Titre" active={Boolean(editor?.isActive("heading", { level: 2 }))} onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()} disabled={!editor}>
            <Heading2 size={16} />
          </Tool>
          <Tool label="Sous-titre" active={Boolean(editor?.isActive("heading", { level: 3 }))} onClick={() => editor?.chain().focus().toggleHeading({ level: 3 }).run()} disabled={!editor}>
            <Heading3 size={16} />
          </Tool>
          <Tool label="Liste" active={Boolean(editor?.isActive("bulletList"))} onClick={() => editor?.chain().focus().toggleBulletList().run()} disabled={!editor}>
            <List size={16} />
          </Tool>
          <Tool label="Liste numérotée" active={Boolean(editor?.isActive("orderedList"))} onClick={() => editor?.chain().focus().toggleOrderedList().run()} disabled={!editor}>
            <ListOrdered size={16} />
          </Tool>
          <Tool label="Citation" active={Boolean(editor?.isActive("blockquote"))} onClick={() => editor?.chain().focus().toggleBlockquote().run()} disabled={!editor}>
            <Quote size={16} />
          </Tool>
          <Tool label="Lien" active={Boolean(editor?.isActive("link"))} onClick={setLink} disabled={!editor}>
            <Link2 size={16} />
          </Tool>
          {onImage ? (
            <Tool label={imageStep || "Image"} onClick={() => picker.current?.click()} disabled={!editor || Boolean(imageStep)}>
              <ImagePlus size={16} />
            </Tool>
          ) : null}
          <Tool label="Ligne de séparation" onClick={() => editor?.chain().focus().setHorizontalRule().run()} disabled={!editor}>
            <Minus size={16} />
          </Tool>
          <Tool label="Effacer la mise en forme" onClick={() => editor?.chain().focus().unsetAllMarks().run()} disabled={!editor}>
            <RemoveFormatting size={16} />
          </Tool>
          <Tool label="Annuler" onClick={() => editor?.chain().focus().undo().run()} disabled={!editor}>
            <Undo2 size={16} />
          </Tool>
          <Tool label="Rétablir" onClick={() => editor?.chain().focus().redo().run()} disabled={!editor}>
            <Redo2 size={16} />
          </Tool>
        </div>
        <button
          type="button"
          className="inline-flex h-9 shrink-0 items-center gap-2 border border-[#12263f] bg-[#12263f] px-3 text-sm font-semibold text-white"
          disabled={!editor}
          onClick={() =>
            editor
              ?.chain()
              .focus()
              .insertContent({ type: "vscode", attrs: { language: "typescript", code: "" } })
              .run()
          }
        >
          <Code2 size={16} aria-hidden="true" />
          Bloc de code
        </button>
      </div>
      {onImage ? (
        <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={(event) => addImage(event.target.files?.[0])} />
      ) : null}
      {imageStep || imageError ? (
        <p role={imageError ? "alert" : "status"} className={`border-b border-line px-4 py-2 text-sm ${imageError ? "text-danger" : "text-muted"}`}>
          {imageError || imageStep}
        </p>
      ) : null}
      {editor ? (
        <EditorContent editor={editor} />
      ) : (
        <div className="min-h-[18rem] px-5 py-4 text-sm text-muted">Ouverture de l&apos;éditeur…</div>
      )}
    </div>
  );
}

function Tool({
  label,
  active = false,
  disabled,
  onClick,
  children,
}: {
  label: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      disabled={disabled}
      aria-pressed={active}
      onClick={onClick}
      className={`grid h-9 w-9 shrink-0 place-items-center border ${
        active ? "border-accent bg-accent text-white" : "border-line bg-white text-ink"
      } disabled:opacity-40`}
    >
      {children}
    </button>
  );
}
