import type { ReactNode } from "react";

function renderInline(text: string) {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*]+\*|\[([^\]]+)\]\((https?:\/\/[^)\s]+)\))/g;
  let cursor = 0;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    if (match.index > cursor) nodes.push(text.slice(cursor, match.index));
    const value = match[0];
    if (value.startsWith("**")) nodes.push(<strong key={match.index}>{value.slice(2, -2)}</strong>);
    else if (value.startsWith("*")) nodes.push(<em key={match.index}>{value.slice(1, -1)}</em>);
    else
      nodes.push(
        <a
          key={match.index}
          href={match[3]}
          rel="noopener noreferrer"
          target="_blank"
          className="text-primary underline"
        >
          {match[2]}
        </a>,
      );
    cursor = pattern.lastIndex;
  }
  if (cursor < text.length) nodes.push(text.slice(cursor));
  return nodes;
}

export function GuideContent({ body }: { body: string }) {
  return (
    <div className="text-lg leading-relaxed">
      {body.split("\n").map((line, index) => {
        if (!line.trim()) return <div key={index} className="h-4" />;
        if (line.startsWith("## "))
          return (
            <h2 key={index} className="mb-3 mt-8 text-2xl font-extrabold">
              {renderInline(line.slice(3))}
            </h2>
          );
        if (line.startsWith("### "))
          return (
            <h3 key={index} className="mb-2 mt-6 text-xl font-bold">
              {renderInline(line.slice(4))}
            </h3>
          );
        if (line.startsWith("> "))
          return (
            <blockquote
              key={index}
              className="my-5 border-l-4 border-primary pl-5 text-muted-foreground"
            >
              {renderInline(line.slice(2))}
            </blockquote>
          );
        if (line.startsWith("- "))
          return (
            <p key={index} className="ml-5 list-item">
              {renderInline(line.slice(2))}
            </p>
          );
        const image = /^!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)$/.exec(line);
        if (image)
          return (
            <img
              key={index}
              src={image[2]}
              alt={image[1]}
              className="my-6 max-h-[36rem] w-full rounded-xl object-cover"
            />
          );
        return (
          <p key={index} className="my-3">
            {renderInline(line)}
          </p>
        );
      })}
    </div>
  );
}
