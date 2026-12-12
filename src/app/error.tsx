"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="auth-page"><section className="panel student-missing" role="alert"><h1>Something went wrong</h1><p>The page could not be loaded. Please try again.</p><button className="button button-primary" onClick={reset}>Try again</button></section></main>;
}
