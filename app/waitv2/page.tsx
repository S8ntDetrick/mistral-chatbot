"use client";

import Image from "next/image";
import Link from "next/link";
import { useAuth, useSignIn, useSignUp } from "@clerk/nextjs";
import {
  useState,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

const EBOOK_URL = "https://www.saintandicon.com/";

export default function WaitlistPage() {
  const { isLoaded, isSignedIn } = useAuth();
  const { signUp } = useSignUp();
  const { signIn } = useSignIn();

  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [mode, setMode] = useState<"signup" | "signin">("signup");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Synchronize authenticated users with Supabase.

  const completeRegistration = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const referralCode = new URLSearchParams(
        window.location.search
      ).get("ref");

      const response = await fetch("/api/waitlist/signup", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ referralCode }),
      });

      if (!response.ok) {
        throw new Error("Registration failed.");
      }

      window.location.replace("/referral");
    } catch {
      setError(
        "Unable to complete registration. Please try again."
      );
      setLoading(false);
    }
  }, []);

  // Automatically register authenticated visitors.

  useEffect(() => {
    if (isLoaded && isSignedIn) {
      const timer = window.setTimeout(() => void completeRegistration(), 0);
      return () => window.clearTimeout(timer);
    }
  }, [isLoaded, isSignedIn, completeRegistration]);

  // Send email verification code.

  async function handleEmailSubmit(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!signUp || !signIn || loading) return;

    setLoading(true);
    setError("");

    try {
      if (mode === "signup") {
        const result = await signUp.create({
          emailAddress: email.trim(),
        });

        if (result.error) throw result.error;

        const verification =
          await signUp.verifications.sendEmailCode();

        if (verification.error) throw verification.error;
      } else {
        const result = await signIn.create({
          identifier: email.trim(),
        });

        if (result.error) throw result.error;

        const verification =
          await signIn.emailCode.sendCode();

        if (verification.error) throw verification.error;
      }

      setVerifying(true);
    } catch {
      setError(
        mode === "signup"
          ? "Unable to register. If you already have an account, select Sign in."
          : "Unable to send your code. Please check your email."
      );
    } finally {
      setLoading(false);
    }
  }

  // Verify email and establish Clerk session.

  async function handleVerification(
    e: FormEvent<HTMLFormElement>
  ) {
    e.preventDefault();

    if (!signUp || !signIn || loading) return;

    setLoading(true);
    setError("");

    try {
      if (mode === "signup") {
        const result =
          await signUp.verifications.verifyEmailCode({
            code,
          });

        if (result.error) throw result.error;

        if (signUp.status !== "complete") {
          throw new Error("Additional verification required.");
        }

        const finalized = await signUp.finalize({ navigate: () => { window.location.reload(); } });

        if (finalized.error) throw finalized.error;
      } else {
        const result = await signIn.emailCode.verifyCode({
          code,
        });

        if (result.error) throw result.error;

        if (signIn.status !== "complete") {
          throw new Error("Additional verification required.");
        }

        const finalized = await signIn.finalize({ navigate: () => { window.location.reload(); } });

        if (finalized.error) throw finalized.error;
      }
    } catch (err: unknown) {
      const error = err as {
        errors?: {
          code?: string;
          message?: string;
          longMessage?: string;
        }[];
        code?: string;
        message?: string;
      };

      const clerkError = error?.errors?.[0];

      const errorCode =
        clerkError?.code || error?.code || "Unknown";

      const errorMessage =
        clerkError?.longMessage ||
        clerkError?.message ||
        error?.message ||
        "Verification failed.";

      setError(`Clerk Error (${errorCode}): ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="min-h-screen bg-[#080808] text-white">

      {/* =========================
          HEADER
      ========================= */}

      <header className="flex items-center justify-center gap-3 px-6 py-6">

        <Image
          src="/logo.png"
          alt="S8NT AI"
          width={40}
          height={40}
        />

        <span className="text-sm font-bold tracking-[0.3em]">
          S8NT AI
        </span>

      </header>

      {/* =========================
          MAIN SIGNUP SECTION
      ========================= */}

      <section
        id="signup"
        className="mx-auto grid max-w-5xl items-center gap-8 px-6 pb-12 pt-4 md:grid-cols-2 md:gap-14 md:py-10"
      >

        {/* S8NT PROMOTIONAL IMAGE */}

        <div className="flex justify-center">

          <Image
            src="/s8nt-promo-02.png"
            alt="Introducing S8NT AI"
            width={650}
            height={650}
            priority
            className="h-auto w-full max-w-[440px] rounded-xl object-contain"
          />

        </div>

        {/* EMAIL REGISTRATION */}

        <div className="mx-auto w-full max-w-md">

          <p className="mb-4 text-xs font-bold uppercase tracking-[0.3em] text-[#F59E0B]">
            Coming Soon
          </p>

          <h1 className="text-4xl font-black leading-tight sm:text-5xl">
            A New Era of Faith-Based AI.
          </h1>

          <p className="mt-5 text-base leading-7 text-gray-400">
            S8NT AI is an everyday assistant grounded in biblical
            principles. Study Scripture, explore history, or turn
            your research into a lesson plan with an AI that
            respects your Christian faith.
          </p>

          {!isLoaded ? (

            <p className="mt-8 text-gray-400">
              Loading...
            </p>

          ) : isSignedIn ? (

            <div className="mt-8">

              <p className="text-gray-400">
                {loading
                  ? "Preparing your account..."
                  : "Continue to your waitlist account."}
              </p>

              {!loading && (
                <button
                  onClick={completeRegistration}
                  className="mt-4 w-full rounded-lg bg-[#F59E0B] p-4 font-bold text-black"
                >
                  Continue
                </button>
              )}

            </div>

          ) : !verifying ? (

            <form
              onSubmit={handleEmailSubmit}
              className="mt-8 space-y-3"
            >

              <label htmlFor="email" className="sr-only">
                Email address
              </label>

              <input
                id="email"
                type="email"
                autoComplete="email"
                placeholder="Enter your email address"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-lg border border-white/15 bg-[#141414] px-5 py-4 text-white outline-none transition focus:border-[#F59E0B]"
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#F59E0B] px-5 py-4 font-bold text-black transition hover:bg-[#fbbf24] disabled:opacity-50"
              >
                {loading
                  ? "Please wait..."
                  : mode === "signup"
                    ? "Join the Faith-Based AI Waitlist"
                    : "Sign In"}
              </button>

              <p className="pt-2 text-center text-sm text-gray-500">

                {mode === "signup"
                  ? "Already registered? "
                  : "New to S8NT? "}

                <button
                  type="button"
                  onClick={() => {
                    setMode(
                      mode === "signup"
                        ? "signin"
                        : "signup"
                    );
                    setError("");
                  }}
                  className="text-[#F59E0B] hover:underline"
                >
                  {mode === "signup"
                    ? "Sign in"
                    : "Join now"}
                </button>

              </p>

            </form>

          ) : (

            <form
              onSubmit={handleVerification}
              className="mt-8 space-y-3"
            >

              <h2 className="text-xl font-bold">
                Verify your email
              </h2>

              <p className="text-sm text-gray-400">
                Enter the verification code sent to {email}.
              </p>

              <label htmlFor="code" className="sr-only">
                Verification code
              </label>

              <input
                id="code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                placeholder="Enter verification code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                required
                className="w-full rounded-lg border border-white/15 bg-[#141414] px-5 py-4 text-white outline-none focus:border-[#F59E0B]"
              />

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-lg bg-[#F59E0B] px-5 py-4 font-bold text-black disabled:opacity-50"
              >
                {loading
                  ? "Verifying..."
                  : "Verify Email"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setVerifying(false);
                  setCode("");
                  setError("");
                }}
                className="w-full text-sm text-gray-400 hover:text-white"
              >
                Change email or request another code
              </button>

            </form>

          )}

          {error && (
            <p
              role="alert"
              className="mt-4 text-sm text-red-400"
            >
              {error}
            </p>
          )}

          <div id="clerk-captcha" className="mt-3" />

        </div>

      </section>

      {/* =========================
          AI YOU CAN TRUST
      ========================= */}

      <section className="mx-auto max-w-5xl border-t border-white/10 px-6 py-7 text-center">

        <h2 className="text-xl font-bold sm:text-2xl">
          AI You Can Trust.
        </h2>

        <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-gray-400 sm:text-base">
          We’re building S8NT AI to help you trace answers
          back to their sources, distinguish Scripture from
          commentary, and see where interpretations differ.
        </p>

      </section>

      {/* =========================
          EBOOK PROMOTION
      ========================= */}

      <section className="mx-auto max-w-5xl border-t border-white/10 px-6 py-7">

        <div className="mx-auto flex max-w-3xl flex-col items-center gap-5 text-center sm:flex-row sm:gap-10 sm:text-left">

          {/* CLICKABLE EBOOK COVER */}

          <a
            href={EBOOK_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Explore Saints & Icons (opens in a new tab)"
            className="w-[95px] shrink-0 rounded-sm hover:ring-2 hover:ring-amber-500 focus-visible:outline-amber-500 sm:w-[130px]"
          >

            <Image
              src="/Saintsandiconscover.png"
              alt="Saints and Icons ebook cover"
              width={260}
              height={380}
              className="h-auto w-full rounded-sm object-contain shadow-xl"
            />

          </a>

          {/* EBOOK PROMOTIONAL TEXT */}

          <div className="flex-1">

            <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#F59E0B] sm:text-xs">
              Exclusive Waitlist Reward
            </p>

            <h2 className="text-xl font-bold leading-tight sm:text-3xl">
              Refer 5 Friends. Get a Free Ebook.
            </h2>

            <p className="mt-3 text-sm leading-6 text-gray-400 sm:text-base">
              Share your referral link with five friends.
              When all five join the waitlist and verify
              their email addresses, you’ll unlock a free
              digital copy of <em>Saints &amp; Icons</em>.
            </p>

            {/* EXTERNAL EBOOK SALES PAGE */}

            <a
              href={EBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mx-auto mt-3 block w-fit text-sm font-semibold text-white underline underline-offset-4 hover:text-[#F59E0B] sm:mx-0"
            >
              Explore the Ebook <span aria-hidden="true">↗</span>
              <span className="sr-only">
                (opens in a new tab)
              </span>
            </a>

            {/* RETURN TO SIGNUP */}

            <a
              href="#signup"
              className="mt-3 inline-block text-sm font-bold text-[#F59E0B] hover:underline"
            >
              Join the waitlist to get started
            </a>

          </div>

        </div>

      </section>

      {/* =========================
          FOOTER
      ========================= */}

      <footer className="mx-auto max-w-5xl border-t border-white/10 px-6 py-6 text-center text-xs text-gray-500">

        <div className="mb-3 flex justify-center gap-6">

          <Link
            href="/privacy"
            className="hover:text-white"
          >
            Privacy Policy
          </Link>

          <Link
            href="/tos"
            className="hover:text-white"
          >
            Terms of Service
          </Link>

        </div>

        <p>
          &copy; 2026 S8NT AI. All rights reserved.
        </p>

      </footer>

    </main>
  );
}