/** /delete-account — the public page Google Play asks for: how to delete an account, with or without the app. */
import { Link } from "wouter";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useSupabaseAuth } from "@/contexts/AuthContext";

export default function DeleteAccount() {
  usePageMeta({
    title: "Delete Your Account",
    description: "How to delete your 7 Deadly Sins Card Game account and everything stored with it.",
    canonicalPath: "/delete-account",
  });
  const { user } = useSupabaseAuth();
  return (
    <main className="min-h-screen bg-background px-5 py-20">
      <div className="max-w-xl mx-auto text-base leading-relaxed text-foreground/80" style={{ fontFamily: "var(--font-body)" }}>
        <h1 className="text-3xl font-black text-foreground" style={{ fontFamily: "var(--font-heading)" }}>Delete your account</h1>
        <p className="mt-3">This removes your 7 Deadly Sins Card Game account for good, on the website and in the apps. It cannot be undone.</p>
        <h2 className="mt-7 text-xl font-bold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>Do it yourself</h2>
        <p className="mt-1.5">Sign in, open Account, and choose "Delete All My Data" at the foot of the page. It happens at once.</p>
        <Link href={user ? "/account" : "/login"} className="mt-4 inline-flex h-12 items-center px-5 rounded-lg font-bold" style={{ background: "oklch(0.75 0.15 85)", color: "oklch(0.12 0.02 70)" }}>
          {user ? "Open my account" : "Sign in"}
        </Link>
        <h2 className="mt-7 text-xl font-bold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>Can't sign in?</h2>
        <p className="mt-1.5">
          Write to <a className="underline" href="mailto:sinners@7sinscardgame.com?subject=Delete%20my%20account">sinners@7sinscardgame.com</a> from the email address of the account.
        </p>
        <h2 className="mt-7 text-xl font-bold text-foreground" style={{ fontFamily: "var(--font-heading)" }}>What is deleted</h2>
        <p className="mt-1.5">Your login and email address, player name and gamertag, saved and shared decks, comments, and your record in past games.</p>
        <p className="mt-3">Playing as a guest? There is no account. Removing the app, or clearing this site's data in your browser, removes what is stored on your device.</p>
      </div>
    </main>
  );
}
