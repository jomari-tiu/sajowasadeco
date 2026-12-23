import { useEffect, useState } from "react";
import { Droplets } from "lucide-react";
import { APP_NAME, APP_TAGLINE } from "@/lib/config";

/** Seconds before we explain the wait (the free API host sleeps when idle). */
const SLOW_AFTER = 4;

/** Full-screen branded loader shown while the session is being checked. */
export function SplashScreen() {
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, []);

  const slow = elapsed >= SLOW_AFTER;

  return (
    <div
      role="status"
      aria-live="polite"
      className="bg-background relative grid h-screen place-items-center overflow-hidden px-6"
    >
      {/* Soft background blobs, same feel as the login page. */}
      <div className="bg-primary/10 pointer-events-none absolute -top-32 -right-24 size-[26rem] rounded-full blur-3xl" />
      <div className="bg-highlight/10 pointer-events-none absolute -bottom-32 -left-24 size-[22rem] rounded-full blur-3xl" />

      <div className="animate-in fade-in zoom-in-95 relative flex flex-col items-center text-center duration-500">
        <div className="relative">
          <span className="bg-primary/20 absolute inset-0 animate-ping rounded-2xl [animation-duration:2s]" />
          <div className="bg-primary text-primary-foreground relative grid size-16 place-items-center rounded-2xl shadow-lg shadow-primary/30">
            <Droplets className="size-8 animate-pulse" />
            <span className="bg-highlight ring-background absolute -top-1 -right-1 size-4 rounded-full ring-4" />
          </div>
        </div>

        <p className="mt-6 text-xl font-semibold tracking-tight">{APP_NAME}</p>
        <p className="text-muted-foreground text-sm">{APP_TAGLINE}</p>

        <div className="bg-primary/15 mt-6 h-1 w-48 overflow-hidden rounded-full">
          <div className="splash-bar bg-primary h-full w-1/3 rounded-full" />
        </div>

        <p className="text-muted-foreground mt-4 min-h-10 max-w-xs text-xs leading-relaxed">
          {slow ? (
            <span className="animate-in fade-in duration-500">
              Waking up the server. The first visit after a while can take up to a minute.
              {elapsed >= 15 && <span className="mt-1 block">Still working… ({elapsed}s)</span>}
            </span>
          ) : (
            "Checking your session…"
          )}
        </p>
      </div>
    </div>
  );
}
