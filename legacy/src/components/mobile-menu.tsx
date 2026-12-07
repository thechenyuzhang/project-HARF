"use client";

import { Menu, X } from "lucide-react";
import { useState } from "react";

const LINKS = [
  { href: "/share.html", label: "Share your story" },
  { href: "/archive.html", label: "Living Archive" },
  { href: "/survey/", label: "Survey" },
  { href: "/#about", label: "About" },
  { href: "/privacy.html", label: "Privacy" },
];

export function MobileMenu() {
  const [open, setOpen] = useState(false);

  return (
    <div className="md:hidden">
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Close menu" : "Open menu"}
        onClick={() => setOpen(!open)}
        className="flex size-10 items-center justify-center rounded-full hover:bg-paper-deep"
      >
        {open ? <X className="size-6" /> : <Menu className="size-6" />}
      </button>
      {open ? (
        <nav aria-label="Mobile" className="absolute inset-x-0 top-full border-b border-rule bg-paper px-5 pb-6 pt-2 shadow-lg">
          {LINKS.map((l) => (
            <a key={l.href} href={l.href} className="block border-b border-rule py-4 font-serif text-2xl last:border-0">
              {l.label}
            </a>
          ))}
        </nav>
      ) : null}
    </div>
  );
}
