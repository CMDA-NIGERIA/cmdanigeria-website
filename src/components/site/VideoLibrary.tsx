import { useState } from "react";
import { Play } from "lucide-react";

import { videos } from "@/content/videos";
import { formatDate } from "./org/cards";
import { Section, SectionHead } from "./primitives";

/** Shows a still for each video; the YouTube player loads only once it is clicked. */
export function VideoLibrary() {
  const [playing, setPlaying] = useState<string | null>(null);
  return (
    <Section id="videos" className="paper">
      <SectionHead eyebrow="Our videos" title="Watch webinars, teachings and messages" />
      <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {videos.map((video) => (
          <div key={video.id} className="border border-border bg-background">
            {playing === video.id ? (
              <iframe
                src={`https://www.youtube-nocookie.com/embed/${video.id}?autoplay=1`}
                title={video.title}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                referrerPolicy="strict-origin-when-cross-origin"
                className="aspect-video w-full"
              />
            ) : (
              <button
                type="button"
                onClick={() => setPlaying(video.id)}
                aria-label={`Play video: ${video.title}`}
                className="group relative block aspect-video w-full overflow-hidden"
              >
                <img
                  src={`/images/blog/yt-${video.id}.webp`}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
                <span className="absolute inset-0 grid place-items-center bg-primary-deep/25 transition-colors group-hover:bg-primary-deep/10">
                  <span className="grid size-14 place-items-center rounded-full bg-gold text-primary-deep shadow-elegant">
                    <Play className="size-6 fill-current" aria-hidden="true" />
                  </span>
                </span>
              </button>
            )}
            <div className="p-5">
              <h3 className="font-display text-base font-bold leading-snug text-foreground">
                {video.title}
              </h3>
              <p className="mt-2 text-xs text-muted-foreground">{formatDate(video.date)}</p>
            </div>
          </div>
        ))}
      </div>
    </Section>
  );
}
