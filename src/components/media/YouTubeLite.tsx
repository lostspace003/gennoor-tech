'use client'

import { useState } from 'react'

/**
 * A YouTube video that costs nothing until it is played.
 *
 * YouTube's own player is about a megabyte of scripts and opens connections to several of Google's
 * servers the moment the page loads, whether or not anyone presses play: on a phone that was the
 * heaviest thing on the page and slowed its first paint. This shows the video's own picture and the
 * site's one play button (`st-play`, top right: docs/DESIGN.md, section 3); the player is loaded only
 * when the picture is pressed, from youtube-nocookie.com, and starts at once.
 *
 * Put it inside a box that sets the shape (`relative aspect-video`); it fills that box.
 */
export default function YouTubeLite({ id, title }: { id: string; title: string }) {
  const [playing, setPlaying] = useState(false)
  // A YouTube id is letters, digits, - and _ only: anything else is not drawn (docs/SECURITY.md)
  if (!/^[\w-]{6,20}$/.test(id)) return null

  if (playing) {
    return (
      <iframe
        src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&playsinline=1`}
        title={title}
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
        allowFullScreen
        className="absolute inset-0 w-full h-full border-0"
      />
    )
  }

  return (
    <button type="button" onClick={() => setPlaying(true)} aria-label={`Play the video: ${title}`} className="st-keep absolute inset-0 group bg-[#060914]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`}
        alt=""
        loading="lazy"
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover"
      />
      <span className="st-play">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
      </span>
    </button>
  )
}
