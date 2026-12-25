import type { Metadata } from "next";
import Link from "next/link";
import { PageLegale, Section } from "../PageLegale";

export const metadata: Metadata = { title: "Conditions générales - TCIF" };

// MODÈLE de conditions générales d'utilisation et de vente, à faire valider
// avant la mise en production (voir MISE-EN-PROD.md).
export default function Conditions() {
  return (
    <PageLegale titre="Conditions générales d'utilisation et de vente" miseAJour="15 octobre 2026">
      <Section titre="1. Objet">
        <p>
          Les présentes conditions encadrent l&apos;utilisation de l&apos;application TCIF (le
          « Service »), éditée par TCIF (voir les{" "}
          <Link href="/mentions-legales" className="font-semibold text-v4-encre underline underline-offset-2">mentions légales</Link>
          ), et la souscription à son abonnement. Créer un compte vaut acceptation de ces
          conditions.
        </p>
      </Section>

      <Section titre="2. Le Service">
        <p>
          TCIF est un outil de suivi financier : l&apos;utilisateur y saisit ses soldes, ses
          opérations, ses abonnements et ses factures, et le Service en tire des indicateurs, dont
          une estimation du nombre de jours de trésorerie.
        </p>
        <p>
          <strong>TCIF n&apos;est pas une banque</strong>{" et n'a accès à aucun compte "}
          bancaire. Les calculs reposent uniquement sur les données saisies par
          l&apos;utilisateur et sont donnés à titre indicatif : ils ne constituent ni un conseil
          financier, ni une garantie.
        </p>
      </Section>

      <Section titre="3. Compte">
        <p>
          Le Service est réservé aux personnes majeures. L&apos;utilisateur fournit une adresse
          email valide et garde son mot de passe confidentiel ; il est responsable de
          l&apos;usage fait de son compte.
        </p>
        <p>
          Le compte de démonstration est partagé par tous les visiteurs et remis à zéro chaque
          nuit : il ne doit contenir aucune donnée réelle.
        </p>
      </Section>

      <Section titre="4. Abonnement et prix">
        <p>
          Chaque nouvel utilisateur bénéficie d&apos;un <strong>essai gratuit de 30 jours</strong> à
          compter de la création de son compte. Pour les comptes créés jusqu&apos;au 1er novembre
          2026 inclus, l&apos;essai gratuit dure jusqu&apos;au 1er décembre 2026.
          <strong>Aucun RIB n&apos;est demandé à l&apos;inscription.</strong> Pour continuer
          après l&apos;essai, l&apos;utilisateur souscrit l&apos;abonnement quand il le souhaite
          pendant l&apos;essai, en signant un mandat de prélèvement SEPA ; <strong>aucun
          prélèvement n&apos;a lieu pendant l&apos;essai</strong>. Le premier prélèvement a lieu à
          la fin de l&apos;essai, ou le 1er du mois suivant si l&apos;essai se termine après le 24,
          à la date indiquée avant la signature du mandat et confirmée par email. Les
          prélèvements suivants ont lieu le même jour chaque mois, jamais deux fois dans le même
          mois. Sans abonnement à la fin de l&apos;essai, l&apos;accès au Service est suspendu ;
          les données de l&apos;utilisateur sont conservées et l&apos;accès revient dès la
          souscription.
        </p>
        <p>
          L&apos;abonnement TCIF est disponible en une seule formule : 3,99 € par mois après
          l&apos;essai gratuit, sans engagement, résiliable à tout moment.
        </p>
        <p>
          Les prix sont indiqués en euros. TVA non applicable, article 293 B du Code général des
          impôts. Le paiement se fait par prélèvement SEPA, via le prestataire GoCardless :
          l&apos;utilisateur signe un mandat de prélèvement en ligne, et TCIF n&apos;a jamais
          accès à ses coordonnées bancaires complètes.
        </p>
      </Section>

      <Section titre="5. Droit de rétractation">
        <p>
          Pendant l&apos;essai gratuit, l&apos;abonnement peut être résilié à tout moment depuis
          les réglages de l&apos;application, <strong>sans aucun frais</strong> : aucun
          prélèvement n&apos;a lieu. La résiliation pendant l&apos;essai met fin à l&apos;accès au
          Service immédiatement.
        </p>
        {/* Texte fourni par Tom le 30/09/2026. */}
        <p>
          Conformément aux articles L221-18 et suivants du Code de la consommation, vous disposez
          d&apos;un délai de 14 jours à compter de la souscription à un abonnement payant pour
          exercer votre droit de rétractation, sans avoir à justifier de motifs ni à payer de
          pénalités.
        </p>
        <p>
          Pour exercer ce droit, vous devez nous notifier votre décision de rétractation par tout
          moyen écrit non ambigu (email à{" "}
          <a href="mailto:contact@tcif-pro.fr" className="font-semibold text-v4-encre underline underline-offset-2">contact@tcif-pro.fr</a>
          ) avant l&apos;expiration de ce délai de 14 jours.
        </p>
        <p>
          Toutefois, si vous demandez expressément à bénéficier du service immédiatement dès la
          souscription, vous reconnaissez que votre droit de rétractation ne pourra plus être exercé
          une fois le service pleinement exécuté, conformément à l&apos;article L221-28 13° du Code
          de la consommation.
        </p>
      </Section>

      <Section titre="6. Résiliation">
        <p>
          L&apos;abonnement se résilie à tout moment depuis les réglages de l&apos;application.
          La résiliation prend effet à la fin de la période en cours ; aucun prélèvement
          n&apos;a lieu ensuite. Pendant l&apos;essai gratuit, rien n&apos;ayant été payé, la
          résiliation met fin à l&apos;accès immédiatement.
        </p>
        <p>
          L&apos;utilisateur peut aussi supprimer son compte : ses données et ses fichiers sont
          alors effacés définitivement.
        </p>
      </Section>

      <Section titre="7. Responsabilité et disponibilité">
        <p>
          TCIF met tout en œuvre pour que le Service soit disponible et fiable, sans pouvoir le
          garantir en permanence (maintenance, panne d&apos;un prestataire). TCIF ne saurait être
          tenu responsable des décisions prises sur la base des indicateurs du Service.
        </p>
      </Section>

      <Section titre="8. Données personnelles">
        <p>
          Le traitement des données est décrit dans la{" "}
          <Link href="/confidentialite" className="font-semibold text-v4-encre underline underline-offset-2">politique de confidentialité</Link>.
        </p>
      </Section>

      <Section titre="9. Modification des conditions">
        <p>
          Toute modification est annoncée par email au moins 30 jours avant son entrée en vigueur.
          L&apos;utilisateur qui la refuse peut résilier son abonnement avant cette date.
        </p>
      </Section>

      <Section titre="10. Droit applicable et litiges">
        <p>Les présentes conditions sont soumises au droit français.</p>
        {/* Mention fournie par CM2C, reprise mot pour mot (adhésion valable
            jusqu'au 30/09/2029). */}
        <p>
          Conformément aux dispositions du Code de la consommation concernant « le processus de
          médiation des litiges de la consommation », après nous avoir sollicités et à défaut de
          réponse vous satisfaisant, vous avez la possibilité de recourir gratuitement à une
          procédure de médiation de la consommation auprès de :
        </p>
        <p>
          <strong>CM2C</strong>
          <br />
          49 rue de Ponthieu
          <br />
          75008 PARIS
          <br />
          Tel : 01 89 47 00 14
          <br />
          Site internet :{" "}
          <a href="https://www.cm2c.net/declarer-un-litige.php" className="font-semibold text-v4-encre underline underline-offset-2">
            https://www.cm2c.net/declarer-un-litige.php
          </a>
          <br />
          Mail : <a href="mailto:litiges@cm2c.net" className="font-semibold text-v4-encre underline underline-offset-2">litiges@cm2c.net</a>
        </p>
      </Section>
    </PageLegale>
  );
}
