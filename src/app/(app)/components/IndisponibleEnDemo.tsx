// Affiché à la place d'un formulaire que le compte de démonstration n'a pas le
// droit d'utiliser. Ce n'est qu'un affichage : le refus réel est fait par la
// base (migration 0017), un visiteur qui passerait par l'API serait bloqué de
// la même façon.
export function IndisponibleEnDemo({ raison }: { raison: string }) {
  return (
    <div className="squircle flex flex-col gap-2 bg-v4-carte px-5 py-6 text-center lg:max-w-xl">
      <p className="text-[15px] font-semibold">Indisponible dans le compte de démonstration</p>
      <p className="text-sm leading-snug text-v4-discret">{raison}</p>
    </div>
  );
}
