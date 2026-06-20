import { Suspense } from "react";
import ResetPasswordClient from "./client";

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-dark to-brand p-4">
      <Suspense
        fallback={
          <div className="w-full max-w-sm rounded-2xl bg-white p-8 text-center">
            <p className="text-gray-500">Loading…</p>
          </div>
        }
      >
        <ResetPasswordClient />
      </Suspense>
    </main>
  );
}
