import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold tracking-tight">Page not found</h1>
      <p className="max-w-sm text-sm text-muted-foreground">This address does not match any screen in the admin.</p>
      <Link href="/" className="text-sm font-medium underline underline-offset-4">
        Go to the dashboard
      </Link>
    </div>
  );
}
