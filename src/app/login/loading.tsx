import { Spinner } from "@/components/ui";

export default function LoginLoading() {
  return <main className="auth-page" aria-live="polite"><Spinner label="Loading sign in" /></main>;
}
