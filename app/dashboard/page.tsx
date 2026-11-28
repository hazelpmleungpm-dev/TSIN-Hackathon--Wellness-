"use client";
import CaregiverApp from "@/components/CaregiverApp";
import { DemoControls } from "@/components/ui";

// Full-screen caregiver dashboard (mobile-first).
export default function DashboardPage() {
  return (
    <main className="mx-auto flex h-dvh max-w-md flex-col">
      <div className="px-4 pt-3">
        <DemoControls compact />
      </div>
      <div className="min-h-0 flex-1">
        <CaregiverApp />
      </div>
    </main>
  );
}
