import { useState } from "react";
import { Briefcase, Mail } from "lucide-react";
import { useAuth } from "../../features/auth/AuthContext";
import Button from "../../components/ui/Button";

export default function ProfilPage() {
  const { user, logout } = useAuth();
  const [isLoggingOut, setIsLoggingOut] = useState(false);

  const handleLogout = async () => {
    setIsLoggingOut(true);
    await logout();
  };

  return (
    <div className="mx-auto max-w-2xl px-4 pb-24 pt-6 md:px-6 lg:px-8">
      <h1 className="text-xl font-bold tracking-tight text-ink-900 md:text-2xl">
        Profil mitra
      </h1>

      <div className="mt-4 rounded-2xl bg-surface p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-full bg-accent-light text-lg font-bold text-accent-dark">
            {user?.name
              ?.split(" ")
              .slice(0, 2)
              .map((n) => n[0])
              .join("") ?? "?"}
          </span>
          <div>
            <p className="text-base font-bold text-ink-900">{user?.name}</p>
            <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-accent-light px-2.5 py-1 text-xs font-semibold text-accent-dark">
              <Briefcase size={12} strokeWidth={2} aria-hidden="true" />
              Mitra
            </span>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 rounded-xl bg-canvas p-3 text-sm text-ink-700">
          <Mail
            size={16}
            strokeWidth={1.75}
            className="shrink-0 text-ink-500"
            aria-hidden="true"
          />
          {user?.email}
        </div>
      </div>

      <Button
        variant="destructive"
        fullWidth
        className="mt-6"
        isLoading={isLoggingOut}
        onClick={handleLogout}
      >
        Keluar dari akun
      </Button>
    </div>
  );
}
