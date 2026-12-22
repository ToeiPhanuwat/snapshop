"use client";

import { useEffect, useState } from "react";

const MESSAGE_MS = 2800;

/** An icon button that copies a text and says whether it worked. */
export function CopyButton({
  text,
  label,
  copied,
  className,
  children,
}: {
  /** Read when pressed, so it may use the page's own address. */
  text: () => string;
  label: string;
  /** The message after copying. */
  copied: string;
  className: string;
  children: React.ReactNode;
}) {
  const [copying, setCopying] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setMessage(""), MESSAGE_MS);
    return () => clearTimeout(timer);
  }, [message]);

  async function copy() {
    setCopying(true);
    setMessage("");
    try {
      await navigator.clipboard.writeText(text());
      setMessage(copied);
    } catch {
      setMessage("ไม่สามารถคัดลอกลิงก์ได้");
    }
    setCopying(false);
  }

  return (
    <>
      <button type="button" onClick={copy} disabled={copying} aria-label={label} title={label} className={className}>
        {children}
      </button>
      <span
        role="status"
        className="pointer-events-none fixed bottom-5 right-5 z-50 max-w-[calc(100vw-2.5rem)] whitespace-normal rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-medium text-white shadow-xl empty:hidden sm:text-sm"
      >
        {message}
      </span>
    </>
  );
}
