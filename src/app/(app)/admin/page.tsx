import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { exigerAdmin } from "@/lib/auth/admin-guard";
import { doitChangerMotDePasse, estAdmin, estDemo, estDesactive } from "@/lib/auth/roles";
import { jourMoisAn } from "@/lib/format";
import { EnTeteRetour } from "@/components/v4/Enregistrement";
import { CARTE_SECTION, ENTETE_SECTION, ETIQUETTE, GRILLE, PAGE } from "../settings/formes-v4";
import { changerTraitementMessage } from "./actions";
import { CreerCompteForm } from "./components/CreerCompteForm";
import { ComptesAdmin, type CompteAdmin } from "./components/ComptesAdmin";
import { Pastille, PETIT_BOUTON } from "./formes";

// Administration (V4) : messages du support, création d'un compte, liste des
// comptes. Sur PC, les messages à gauche, le reste à droite.
export default async function AdminPage() {
  const moi = await exigerAdmin();

  // « Page introuvable » plutôt qu'« accès refusé » : un compte non
  // administrateur n'a pas à apprendre que cette page existe.
  if (!moi) notFound();

  // Liste de tous les comptes : seule la clé service_role y a accès, d'où le
  // client admin — derrière la vérification ci-dessus.
  const admin = createAdminClient();
  const [{ data, error }, { data: messages, error: erreurMessages }, { data: inscriptions }, { data: abonnements }] = await Promise.all([
    admin.auth.admin.listUsers({ perPage: 200 }),
    // Les messages non traités d'abord, puis du plus récent au plus ancien.
    admin
      .from("support_messages")
      .select("id, email, subject, message, notification_envoyee, traite, created_at")
      .order("traite", { ascending: true })
      .order("created_at", { ascending: false })
      .limit(100),
    // Comptes créés par la personne elle-même (V3) : ils ont accepté les
    // conditions à l'inscription (migration 0025). Sans la migration, la
    // lecture échoue et aucune étiquette ne s'affiche, sans autre effet.
    admin.from("user_settings").select("user_id").not("conditions_acceptees_le", "is", null),
    // Abonnés GoCardless en cours : la désactivation et la suppression
    // préviennent qu'elles résilient l'abonnement.
    admin.from("abonnements").select("user_id").neq("statut", "annule"),
  ]);
  const abonnes = new Set((abonnements ?? []).map((r) => r.user_id as string));
  const inscritsSeuls = new Set((inscriptions ?? []).map((r) => r.user_id as string));
  const aTraiter = (messages ?? []).filter((m) => !m.traite).length;

  const comptes: CompteAdmin[] = [...(data?.users ?? [])]
    .sort((a, b) => (a.created_at < b.created_at ? -1 : 1))
    .map((compte) => {
      const cestMoi = compte.id === moi.id;
      const desactive = estDesactive(compte);
      const etiquettes: CompteAdmin["etiquettes"] = [];
      if (estAdmin(compte)) etiquettes.push({ texte: cestMoi ? "Admin · toi" : "Admin", ton: "noir" });
      if (estDemo(compte)) etiquettes.push({ texte: "Démo · remis à zéro chaque nuit", ton: "pointille" });
      if (inscritsSeuls.has(compte.id)) etiquettes.push({ texte: "Inscription", ton: "vert" });
      if (!compte.email_confirmed_at) etiquettes.push({ texte: "Non confirmé", ton: "gris" });
      if (desactive) etiquettes.push({ texte: "Désactivé", ton: "rouge" });
      if (!desactive && doitChangerMotDePasse(compte)) etiquettes.push({ texte: "Mot de passe provisoire", ton: "gris" });
      const connexion = compte.last_sign_in_at
        ? `dernière connexion le ${jourMoisAn(compte.last_sign_in_at.slice(0, 10))}`
        : "jamais connecté";
      return {
        id: compte.id,
        email: compte.email ?? "",
        etiquettes,
        dates: `Créé le ${jourMoisAn(compte.created_at.slice(0, 10))} · ${connexion}`,
        cestMoi,
        actif: !desactive,
        // Désactiver la démo reste possible : c'est la façon de la fermer au
        // public. Un mot de passe, ou la supprimer, en revanche, non.
        motDePasse: !estDemo(compte),
        abonne: abonnes.has(compte.id),
      };
    });

  return (
    <div className={PAGE}>
      <EnTeteRetour retour="/settings" nomRetour="Réglages" titre="Administration" />

      <div className={GRILLE}>
        <section className="flex min-w-0 flex-col">
          <div className={ENTETE_SECTION}>
            <h2 className={`${ETIQUETTE} text-v4-discret`}>Messages du support</h2>
            {aTraiter > 0 && <span className="text-xs font-semibold">{`${aTraiter} à traiter`}</span>}
          </div>

          {erreurMessages && (
            <p role="alert" className="squircle-sm bg-v4-depense-fond px-4 py-3 text-sm font-medium text-v4-depense-petit">
              {"Les messages n'ont pas pu être chargés."}
            </p>
          )}

          {(messages ?? []).length === 0 && !erreurMessages && (
            <p className="squircle bg-v4-carte px-4 py-4 text-sm text-v4-discret lg:px-[22px]">{"Aucun message pour l'instant."}</p>
          )}

          {(messages ?? []).length > 0 && (
            <div className={CARTE_SECTION}>
              {(messages ?? []).map((m) => (
                <article key={m.id} className={`flex flex-col gap-2 py-4 ${m.traite ? "opacity-60" : ""}`}>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-[15px] font-semibold break-words">{m.subject}</p>
                    {m.traite && <Pastille ton="vert">Traité</Pastille>}
                    {/* L'email de notification n'est pas parti (clé Resend absente,
                        service indisponible...) : ce message n'est visible qu'ici. */}
                    {!m.notification_envoyee && <Pastille ton="rouge">Notification non envoyée</Pastille>}
                  </div>
                  <p className="text-[13px] break-all text-v4-discret">{`${m.email} · ${jourMoisAn(m.created_at.slice(0, 10))}`}</p>
                  {/* Texte tapé par l'utilisateur : React l'échappe à l'affichage,
                      rien de ce qu'il contient ne peut s'exécuter dans cette page. */}
                  <p className="text-sm leading-snug break-words whitespace-pre-wrap">{m.message}</p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <a href={`mailto:${m.email}?subject=${encodeURIComponent(`Re: ${m.subject}`)}`} className={`${PETIT_BOUTON} bg-v4-tuile`}>
                      Répondre
                    </a>
                    <form action={changerTraitementMessage.bind(null, m.id, !m.traite)}>
                      <button type="submit" className={`${PETIT_BOUTON} bg-v4-tuile`}>
                        {m.traite ? "Rouvrir" : "Marquer comme traité"}
                      </button>
                    </form>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>

        <div className="flex min-w-0 flex-col">
          <section className="flex min-w-0 flex-col">
            <div className={ENTETE_SECTION}>
              <h2 className={`${ETIQUETTE} text-v4-discret`}>Créer un compte</h2>
            </div>
            <div className={CARTE_SECTION}>
              <CreerCompteForm />
            </div>
          </section>
          <ComptesAdmin comptes={comptes} erreurLecture={!!error} />
        </div>
      </div>
    </div>
  );
}
