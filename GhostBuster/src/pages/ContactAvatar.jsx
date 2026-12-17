import React, { useEffect, useState } from "react"
import { Avatar } from "./ui"

const hashCache = new Map()

async function sha256Hex(text) {
  if (hashCache.has(text)) return hashCache.get(text)
  const p = (async () => {
    if (!globalThis.crypto?.subtle) return ""
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text))
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("")
  })()
  hashCache.set(text, p)
  return p
}

const failed = new Set()

/** Contact photo: saved photoUrl, else Gravatar for their email (if one exists), else initials. */
export default function ContactAvatar({ contact, size = 36, className = "" }) {
  const name = contact?.name || ""
  const email = String(contact?.email || "").trim().toLowerCase()
  const photoUrl = contact?.photoUrl || ""
  const [src, setSrc] = useState(photoUrl && !failed.has(photoUrl) ? photoUrl : "")

  useEffect(() => {
    let alive = true
    if (photoUrl && !failed.has(photoUrl)) {
      setSrc(photoUrl)
      return
    }
    setSrc("")
    if (!email || !email.includes("@")) return
    sha256Hex(email).then((hash) => {
      if (!alive || !hash) return
      const url = `https://www.gravatar.com/avatar/${hash}?d=404&s=${Math.min(512, Math.max(96, Math.round(size * 2)))}`
      if (!failed.has(url)) setSrc(url)
    })
    return () => {
      alive = false
    }
  }, [photoUrl, email, size])

  if (!src) return <Avatar name={name} size={size} className={className} />
  return (
    <img
      src={src}
      alt={name}
      width={size}
      height={size}
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => {
        failed.add(src)
        setSrc("")
      }}
      className={"rounded-full object-cover border border-lavender-border bg-lavender-soft shrink-0 " + className}
      style={{ width: size, height: size }}
    />
  )
}
