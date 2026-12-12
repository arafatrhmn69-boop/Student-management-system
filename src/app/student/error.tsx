"use client";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <main className="page-content"><section className="panel student-missing" role="alert"><h1>Unable to load this dashboard</h1><p>Your data is safe. Try again, or return to the dashboard later.</p><button className="button button-primary" onClick={reset}>Try again</button></section></main>;
}
