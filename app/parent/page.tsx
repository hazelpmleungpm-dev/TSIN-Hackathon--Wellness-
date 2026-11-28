"use client";
import ParentChat from "@/components/ParentChat";

// Full-screen parent chat (open on a phone or a second screen; stays in sync with /dashboard).
export default function ParentPage() {
  return (
    <main className="mx-auto h-dvh max-w-md">
      <ParentChat />
    </main>
  );
}
