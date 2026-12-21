import Image from "next/image";
import type { Components } from "react-markdown";
import ReactMarkdown from "react-markdown";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import remarkGfm from "remark-gfm";
import { CodeBlock } from "@/components/blog/CodeBlock";
import { articleSchema, withUnderline } from "@/lib/blog/format";
import { highlightCode } from "@/lib/blog/highlight";

function Picture({ src, alt }: { src?: unknown; alt?: string }) {
  const source = typeof src === "string" ? src : "";
  if (!source) return null;
  return (
    <Image
      src={source}
      alt={alt ?? ""}
      width={1200}
      height={675}
      className="h-auto w-full"
      unoptimized
    />
  );
}

const baseComponents: Components = {
  a({ href, children }) {
    const external = Boolean(href?.startsWith("http"));
    return (
      <a href={href} target={external ? "_blank" : undefined} rel={external ? "noreferrer" : undefined}>
        {children}
      </a>
    );
  },
  img: ({ src, alt }) => <Picture src={src} alt={alt} />,
  pre({ children }) {
    return <>{children}</>;
  },
  code({ className, children }) {
    const text = String(children).replace(/\n$/, "");
    const match = /language-([\w-]+)/.exec(className ?? "");
    if (!match) return <code className="inline-code">{text}</code>;
    return <CodeBlock code={text} language={match[1]} html={highlightCode(text, match[1])} />;
  },
};

// allowImage limits pictures to trusted addresses (members' articles: the site's storage).
export function ArticleContent({ content, allowImage }: { content: string; allowImage?: (src: string) => boolean }) {
  const components: Components = allowImage
    ? { ...baseComponents, img: ({ src, alt }) => (typeof src === "string" && allowImage(src) ? <Picture src={src} alt={alt} /> : null) }
    : baseComponents;
  return (
    <div className="prose-article">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        rehypePlugins={[rehypeRaw, [rehypeSanitize, articleSchema]]}
        components={components}
      >
        {withUnderline(content)}
      </ReactMarkdown>
    </div>
  );
}
