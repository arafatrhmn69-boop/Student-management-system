import { Spinner } from "@/components/ui";

export default function Loading() {
  return <main className="page-content" aria-live="polite"><Spinner label="Loading workspace" /></main>;
}
