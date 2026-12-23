import Link from "next/link";
import { ECRAN_LIBRE, LIEN_BAS, rang } from "../formes-v4";
import { MotDePasseOublieForm } from "./MotDePasseOublieForm";

interface MotDePasseOubliePageProps {
  searchParams: Promise<{ lien?: string; v4?: string }>;
}

export default async function MotDePasseOubliePage({
  searchParams,
}: MotDePasseOubliePageProps) {
  const { lien, v4 } = await searchParams;

  // `?v4=1` : depuis la connexion V4 (voir login/page.tsx), mêmes messages.
  if (v4 === "1") {
    return (
      <div className={ECRAN_LIBRE}>
        <span className="v4-monte v4-chiffres pt-14 text-[40px] ecran-bas:pt-4 sm:pt-0">TCIF</span>
        <div className="v4-monte mt-6" style={rang(1)}>
          <h1 className="text-[28px] font-semibold leading-tight">Mot de passe oublié</h1>
          <p className="mt-2 text-[15px] leading-snug text-v4-discret">
            Indique ton adresse : tu recevras un lien pour en choisir un nouveau.
          </p>
          {lien === "expire" && (
            <p role="alert" className="squircle-sm mt-4 bg-v4-depense-fond px-4 py-3 text-[15px] text-v4-depense-petit">
              Ce lien a expiré ou a déjà servi. Demande-en un nouveau ci-dessous.
            </p>
          )}
          <MotDePasseOublieForm v4 />
        </div>
        <Link href="/login?v4=1" className={`${LIEN_BAS} mt-auto pt-8`}>
          Retour à la connexion
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-sm rounded-2xl border border-border bg-surface p-7 shadow-card sm:p-8">
      <h1 className="font-display text-2xl font-bold tracking-tight text-foreground">
        Mot de passe oublié
      </h1>
      <p className="mt-2 text-sm text-muted">
        Indique ton adresse : tu recevras un lien pour en choisir un nouveau.
      </p>

      {lien === "expire" && (
        <p role="alert" className="mt-4 rounded-xl bg-danger-bg px-4 py-3 text-sm text-danger">
          Ce lien a expiré ou a déjà servi. Demande-en un nouveau ci-dessous.
        </p>
      )}

      <MotDePasseOublieForm />

      <Link
        href="/login"
        className="mt-4 inline-block text-sm font-medium text-muted hover:text-foreground"
      >
        Retour à la connexion
      </Link>
    </div>
  );
}
