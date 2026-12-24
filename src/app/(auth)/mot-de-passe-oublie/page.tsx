import Link from "next/link";
import { ECRAN_LIBRE, LIEN_BAS, rang } from "../formes-v4";
import { MotDePasseOublieForm } from "./MotDePasseOublieForm";

export default async function MotDePasseOubliePage({ searchParams }: { searchParams: Promise<{ lien?: string }> }) {
  const { lien } = await searchParams;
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
        <MotDePasseOublieForm />
      </div>
      <Link href="/login" className={`${LIEN_BAS} mt-auto pt-8`}>
        Retour à la connexion
      </Link>
    </div>
  );
}
