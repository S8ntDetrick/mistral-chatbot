"use client";

import Image from "next/image";
import Link from "next/link";
import { useWaitlist, signOut, waitlistFetch } from "@/lib/waitlistClient";
import { useEffect, useState } from "react";

const EBOOK_URL = "https://www.saintandicon.com/";

export default function ReferralPage() {
  const { userId } = useWaitlist();
  return <ReferralDashboard key={userId ?? "guest"} />;
}

function ReferralDashboard() {
  const { isLoaded, isSignedIn, userId } = useWaitlist();
  

  const [copied, setCopied] = useState(false);

  const [verifiedReferrals, setVerifiedReferrals] =
    useState<number>(0);

  const [referralLink, setReferralLink] =
    useState<string>("");

  const [referralLoading, setReferralLoading] =
    useState(true);

  const [referralError, setReferralError] =
    useState("");

  const [eligible, setEligible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [downloadError, setDownloadError] = useState("");
  async function downloadBook() {
    setBusy(true);
    setDownloadError("");
    try {
      const response = await waitlistFetch("/api/waitlist/referral", {
        method: "POST", headers: { "Content-Type": "application/json" }, body: "{}"
      });
      if (!response.ok) throw new Error();
      const { url } = await response.json();
      if (!url || new URL(url).protocol !== "https:") throw new Error();
      window.location.assign(url);
    } catch {
      setDownloadError("Download unavailable. Refresh the page and try again.");
    } finally {
      setBusy(false);
    }
  }

  const rewardUnlocked = eligible &&
    !referralLoading &&
    !referralError &&
    verifiedReferrals >= 5;

  // Redirect unauthenticated users.

  useEffect(() => {
    if (isLoaded && !isSignedIn) {
      window.location.replace("/waitv2");
    }
  }, [isLoaded, isSignedIn]);

  // Retrieve authenticated referral information.

  useEffect(() => {
    if (!isLoaded || !isSignedIn || !userId) return;

    const controller = new AbortController();


    async function loadReferralData() {
      try {
        const response = await waitlistFetch(
          "/api/waitlist/referral",
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        if (controller.signal.aborted) return;

        if (response.status === 404) {
          window.location.replace("/waitv2");
          return;
        }

        if (!response.ok) {
          throw new Error(
            "Unable to load referral information."
          );
        }

        const data = await response.json();

        if (controller.signal.aborted) return;

        if (
          typeof data.referralCode !== "string" ||
          !/^[a-f0-9]{24}$/.test(data.referralCode) ||
          !Number.isInteger(data.verifiedReferrals) ||
          data.verifiedReferrals < 0
        ) {
          throw new Error("Invalid referral information.");
        }

        setEligible(data.rewardUnlocked === true);
        setVerifiedReferrals(data.verifiedReferrals);

        setReferralLink(
          `https://s8nt.ai/waitv2?ref=${encodeURIComponent(
            data.referralCode
          )}`
        );

        setReferralError("");
      } catch (error) {
        if (controller.signal.aborted) return;

        console.error(error);

        setReferralError(
          "Unable to load your referral information."
        );
      } finally {
        if (!controller.signal.aborted) {
          setReferralLoading(false);
        }
      }
    }

    void loadReferralData();

    const interval = window.setInterval(
      loadReferralData,
      30000
    );

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [isLoaded, isSignedIn, userId]);

  // Copy personal referral link.

  async function copyReferralLink() {
    if (!referralLink || referralError) return;

    try {
      await navigator.clipboard.writeText(referralLink);

      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (!isLoaded || !isSignedIn) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#080808] text-gray-400">
        Loading...
      </main>
    );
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

      <div className="mx-auto max-w-3xl px-4 sm:px-8">

        {/* =========================
            COMPACT INTRODUCTION
        ========================= */}

        <section className="pb-5 text-center">

          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            A New Era of Faith-Based AI.
          </h1>

          <p className="mt-2 text-sm text-neutral-400">
            Together, we&apos;re building a new era of
            artificial intelligence.
          </p>

        </section>

        {/* =========================
            REFERRAL SECTION
        ========================= */}

        <section className="rounded-xl border border-white/10 bg-[#101010] px-4 py-2 sm:px-7">

          {/* REFERRAL INTRODUCTION */}

          <div className="text-center">

            <h2 className="text-xl font-semibold tracking-tight">
              Invite. Share. Unlock.
            </h2>

            <p className="mt-1 text-sm leading-5 text-neutral-400">
              Invite five friends to join the S8NT AI waitlist
              through your link. Once all five verify their email
              addresses, you’ll unlock a free digital copy of{" "}
              <em>Saints &amp; Icons</em>.
            </p>

            <a
              href={EBOOK_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex items-center gap-1 text-sm font-semibold text-[#F59E0B] underline-offset-4 hover:underline"
            >
              Explore the Ebook
              <span aria-hidden="true">↗</span>
              <span className="sr-only">
                (opens in a new tab)
              </span>
            </a>

          </div>

          {/* PERSONAL REFERRAL LINK */}

          <div className="mx-auto mt-1.5 max-w-xl">

            <label
              htmlFor="referral-link"
              className="mb-1 block text-xs font-medium text-neutral-400"
            >
              Your personal referral link
            </label>

            <div className="flex gap-2">

              <input
                id="referral-link"
                type="text"
                readOnly
                value={referralError ? "" : referralLink}
                placeholder={
                  referralLoading
                    ? "Loading your referral link..."
                    : "Referral link unavailable"
                }
                className="min-w-0 flex-1 rounded-lg border border-white/10 bg-[#080808] px-3 py-2.5 text-sm text-neutral-300 outline-none"
              />

              <button
                type="button"
                onClick={copyReferralLink}
                disabled={
                  referralLoading ||
                  !referralLink ||
                  !!referralError
                }
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-lg border border-white/15 bg-[#202020] px-4 text-sm font-semibold transition hover:bg-[#292929] disabled:cursor-not-allowed disabled:opacity-50"
              >

                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >

                  <rect
                    x="8"
                    y="8"
                    width="12"
                    height="12"
                    rx="2"
                  />

                  <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />

                </svg>

                {copied ? "Copied" : "Copy"}

              </button>

            </div>

            {/* REFERRAL ERROR MESSAGE */}

            {referralError && (
              <p
                role="alert"
                className="mt-2 text-xs text-red-400"
              >
                {referralError}
              </p>
            )}

          </div>

          {/* =========================
              REFERRAL SQUARES AND EBOOK
          ========================= */}

          <div className="mx-auto mt-2 flex items-center justify-center gap-2 sm:gap-12">

            {[1, 2, 3, 4, 5].map((number) => {

              const completed =
                !referralLoading &&
                !referralError &&
                verifiedReferrals >= number;

              return (

                <div
                  key={number}
                  aria-label={`Referral ${number} ${
                    completed ? "completed" : "incomplete"
                  }`}
                  className={`flex aspect-square w-[clamp(28px,8vw,44px)] shrink-0 items-center justify-center rounded-lg border text-xl font-semibold transition-all duration-500 ${
                    completed
                      ? "border-[#F59E0B] bg-[#F59E0B] text-black shadow-[0_0_12px_rgba(245,158,11,0.12)]"
                      : "border-white/20 bg-white/[0.02]"
                  }`}
                >

                  {completed ? number : ""}

                </div>

              );

            })}

            {/* CLICKABLE EBOOK COVER */}

            <a
              href={rewardUnlocked ? "#download" : EBOOK_URL}
              target={rewardUnlocked ? undefined : "_blank"}
              rel="noopener noreferrer"
              aria-label={rewardUnlocked ? "Go to ebook download" : "Explore Saints & Icons"}
              className="relative ml-1 shrink-0 rounded-sm hover:ring-2 hover:ring-amber-500 focus-visible:outline-2 focus-visible:outline-amber-500 sm:ml-2"
            >

              <Image
                src="/Saintsandiconscover.png"
                alt="Saints and Icons ebook reward"
                width={260}
                height={380}
                className={`h-auto w-18 rounded-sm object-contain transition-all duration-500 sm:w-[72px] ${
                  rewardUnlocked
                    ? "shadow-[0_0_20px_rgba(245,158,11,0.25)]"
                    : "opacity-90"
                }`}
              />

              {!rewardUnlocked && (

                <div className="absolute -bottom-1 -right-1 flex h-5 w-5 items-center justify-center rounded-full border border-white/15 bg-[#181818] text-neutral-400">

                  <svg
                    width="10"
                    height="10"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                  >

                    <rect
                      x="5"
                      y="11"
                      width="14"
                      height="10"
                      rx="2"
                    />

                    <path d="M8 11V7a4 4 0 0 1 8 0v4" />

                  </svg>

                </div>

              )}

            </a>

          </div>

          {/* =========================
              REFERRAL STATUS
          ========================= */}

          <div
            className="mt-1 text-center"
            aria-live="polite"
          >

            <p className="text-xs font-semibold text-[#F59E0B]">

              {referralLoading
                ? "Loading referrals..."
                : referralError
                  ? "Referral count unavailable"
                  : `${Math.min(verifiedReferrals, 5)} of 5 verified referrals`}

              {!referralLoading && !referralError && (

                <>

                  <span className="mx-2 text-neutral-600">
                    ·
                  </span>

                  <span className="font-normal text-neutral-400">
                    {rewardUnlocked
                      ? "Reward unlocked"
                      : verifiedReferrals >= 5 ? "Reward pending" : `${5 - verifiedReferrals} remaining`}
                  </span>

                </>

              )}

            </p>

            {rewardUnlocked && (

              <div className="mt-4">
                <button id="download" type="button" disabled={busy} onClick={downloadBook}
                  className="rounded-full bg-orange-400 px-5 py-3 font-semibold text-black hover:bg-orange-300 disabled:opacity-60">
                  {busy ? "Preparing PDF…" : "Download Saints & Icons (PDF)"}
                </button>
                {downloadError && <p role="alert">{downloadError}</p>}
              </div>

            )}

          </div>

        </section>

                {/* =========================
            S8NT AI PREVIEW
        ========================= */}

        <section className="py-8 text-center">

          <h2 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
            Faith. Creativity. Intelligence.
          </h2>

          <p className="mx-auto mt-3 max-w-lg text-sm leading-6 text-neutral-400 sm:text-base">
            Explore Scripture, generate images, create documents
            and presentations, and achieve your goals with a
            powerful AI grounded in biblical truth.
          </p>

          {/* PROMOTIONAL IMAGE */}

          <div
            tabIndex={0}
            className="group relative mx-auto mt-6 w-full max-w-md cursor-pointer overflow-hidden rounded-2xl border border-white/10 shadow-2xl outline-none focus-visible:ring-2 focus-visible:ring-[#F59E0B]"
          >

            <Image
              src="/S8NT-Preview.png"
              alt="S8NT AI mobile dashboard preview"
              width={1122}
              height={1402}
              sizes="(max-width: 640px) 100vw, 448px"
              className="block h-auto w-full object-contain"
            />

            {/* TRANSPARENT ORANGE OVERLAY */}

            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#F59E0B]/20 transition-opacity duration-500 ease-in-out group-hover:opacity-0 group-active:opacity-0 group-focus-visible:opacity-0">

              <span className="text-center text-2xl font-bold uppercase tracking-[0.18em] text-white drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] sm:text-3xl">
                Coming Soon
              </span>

            </div>

          </div>

        </section>

        {/* =========================
            FOOTER
        ========================= */}

        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 py-5 text-xs text-neutral-500">

          <span>
            &copy; 2026 S8NT AI
          </span>

          <Link
            href="/privacy"
            className="transition hover:text-white"
          >
            Privacy Policy
          </Link>

          <Link
            href="/tos"
            className="transition hover:text-white"
          >
            Terms of Service
          </Link>

          <button
            type="button"
            onClick={() =>
              void signOut({
                redirectUrl: "/waitv2",
              })
            }
            className="transition hover:text-white"
          >
            Sign Out
          </button>

        </footer>

      </div>

    </main>
  );
}