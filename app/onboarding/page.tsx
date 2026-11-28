"use client";
import { useRouter } from "next/navigation";
import Onboarding from "@/components/Onboarding";

export default function OnboardingPage() {
  const router = useRouter();
  return (
    <main className="mx-auto h-dvh max-w-md">
      <Onboarding onDone={() => router.push("/dashboard")} />
    </main>
  );
}
