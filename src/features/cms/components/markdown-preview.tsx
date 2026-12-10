import Markdown from "react-markdown";
import { STORE_URL } from "@/lib/store-url";

/** "/returns" is a place on the website, not in this panel. "//host" is already another site. */
const onStore = (href: string | undefined) => (href && /^\/(?!\/)/.test(href) ? `${STORE_URL}${href}` : href);

/**
 * Markdown as the website will read it. react-markdown builds React elements: HTML typed in the text
 * is not run, and links with schemes such as javascript: lose their address.
 */
export function MarkdownPreview({ children }: { children: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-3 text-sm leading-relaxed break-words [&_a]:underline [&_a]:underline-offset-4 [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:font-mono [&_code]:text-xs [&_h1]:text-xl [&_h1]:font-semibold [&_h2]:text-lg [&_h2]:font-semibold [&_h3]:text-base [&_h3]:font-semibold [&_img]:max-w-full [&_li]:ml-5 [&_ol]:list-decimal [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_ul]:list-disc">
      <Markdown
        components={{
          // Apart from the panel, so following a link cannot lose what is being typed.
          a: ({ href, title, children: words }) => (
            <a href={onStore(href)} title={title} target="_blank" rel="noopener noreferrer">
              {words}
            </a>
          ),
        }}
      >
        {children}
      </Markdown>
    </div>
  );
}
