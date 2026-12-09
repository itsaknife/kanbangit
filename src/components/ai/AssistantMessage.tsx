"use client";

import Markdown from "react-markdown";

/** Render safe Markdown; raw HTML is never enabled. */
export function AssistantMessage({ text }: { text: string }) {
  return (
    <div className="min-w-0 break-words text-sm leading-6 [&_p]:mb-2 [&_p:last-child]:mb-0 [&_h1]:mb-2 [&_h1]:font-semibold [&_h2]:mb-2 [&_h2]:font-semibold [&_h3]:mb-2 [&_h3]:font-semibold [&_ul]:mb-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:mb-2 [&_ol]:list-decimal [&_ol]:pl-5 [&_li]:my-1 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-2 [&_code]:break-all [&_a]:text-primary [&_a]:underline">
      <Markdown
        skipHtml
        components={{
          a: ({ children, href }) => (
            <a href={href} target="_blank" rel="noopener noreferrer">
              {children}
            </a>
          ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
