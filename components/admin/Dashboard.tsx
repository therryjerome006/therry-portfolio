import Link from "next/link";
import { pendingWork, recentReports, storageUse, weekActivity } from "@/lib/admin/dashboard";
import { formatRelative } from "@/lib/format";
import { reportReasons } from "@/lib/network/constants";

const targetLabels: Record<string, string> = {
  post: "Publication",
  comment: "Commentaire",
  article: "Article",
  photo: "Photo",
  video: "Vidéo",
  profile: "Profil",
  group: "Groupe",
  talent: "Talent",
  portfolio: "Portfolio",
  service: "Service",
  opportunity: "Opportunité",
  review: "Avis",
  talent_project: "Projet talent",
};

function size(bytes: number) {
  if (bytes >= 1_073_741_824) return `${(bytes / 1_073_741_824).toFixed(1).replace(".", ",")} Go`;
  return `${Math.round(bytes / 1_048_576)} Mo`;
}

function figure(value: number | null) {
  return value === null ? "–" : value.toLocaleString("fr-FR");
}

// The admin home: what waits for a decision, the week's activity, storage and reports.
export async function Dashboard() {
  const [pending, activity, storage, reports] = await Promise.all([pendingWork(), weekActivity(), storageUse(), recentReports()]);

  const tasks = [
    { label: "Textes à relire", hint: "Écrits par des 12-17 ans sur un sujet sensible", value: pending.review, href: "/admin/relecture" },
    { label: "Signalements", hint: "Publications, commentaires, profils, groupes", value: pending.reports, href: "/admin/reseau" },
    { label: "Demandes d'établissements", hint: "Écoles à valider", value: pending.schools, href: "/admin/reseau" },
    { label: "Groupes signalés", hint: "Groupes de membres ouverts", value: pending.groups, href: "/admin/reseau" },
    { label: "Signalements talents", hint: "Profils, services, offres, avis", value: pending.talentReports, href: "/admin/talents" },
    { label: "Litiges et autorisations", hint: "Projets en litige, accords parentaux", value: (pending.disputes ?? 0) + (pending.authorizations ?? 0), href: "/admin/talents" },
  ];
  const waiting = tasks.reduce((total, task) => total + (task.value ?? 0), 0);

  return (
    <div className="grid gap-10">
      <header>
        <h1 className="text-3xl font-bold">Tableau de bord</h1>
        <p className="mt-2 text-muted">{waiting === 0 ? "Rien n'attend votre décision." : `${waiting} élément${waiting > 1 ? "s attendent" : " attend"} votre décision.`}</p>
      </header>

      <section aria-labelledby="a-traiter" className="grid gap-3">
        <h2 id="a-traiter" className="text-xl font-bold">À traiter</h2>
        <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
          {tasks.map((task) => (
            <li key={task.label}>
              <Link href={task.href} className={`admin-tile h-full${task.value ? " is-waiting" : ""}`}>
                <span className="admin-figure">{figure(task.value)}</span>
                <span className="font-semibold">{task.label}</span>
                <span className="hidden text-sm text-muted sm:block">{task.hint}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-10 xl:grid-cols-[1.2fr_1fr]">
        <section aria-labelledby="semaine" className="grid content-start gap-3">
          <h2 id="semaine" className="text-xl font-bold">Ces 7 derniers jours</h2>
          <ul className="grid grid-cols-2 gap-3">
            {activity.map((item) => (
              <li key={item.label} className="admin-tile">
                <span className="admin-figure">{figure(item.week)}</span>
                <span className="font-semibold">{item.label}</span>
                <span className="text-sm text-muted">{figure(item.total)} au total</span>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="stockage" className="grid content-start gap-3">
          <h2 id="stockage" className="text-xl font-bold">Stockage</h2>
          <ul className="panel grid gap-5 p-5">
            {storage.map((item) => {
              const share = item.used === null ? 0 : Math.min(1, item.used / item.quota);
              return (
                <li key={item.label} className="grid gap-2">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span>
                      <span className="font-semibold">{item.label}</span>
                      <span className="ml-2 text-sm text-muted">{item.note}</span>
                    </span>
                    <span className="text-sm tabular-nums text-muted">{item.used === null ? "–" : `${size(item.used)} sur ${size(item.quota)}`}</span>
                  </div>
                  <div className={`admin-meter${share >= 0.8 ? " is-high" : ""}`} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(share * 100)} aria-label={`${item.label} : ${Math.round(share * 100)} % utilisé`}>
                    <span style={{ width: `${Math.max(share * 100, item.used ? 1 : 0)}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section aria-labelledby="derniers" className="grid gap-3">
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="derniers" className="text-xl font-bold">Derniers signalements</h2>
          <Link href="/admin/reseau" className="text-sm font-semibold text-accent">
            Tous les signalements
          </Link>
        </div>
        {reports.length === 0 ? (
          <p className="panel p-5 text-muted">Aucun signalement en attente.</p>
        ) : (
          <ul className="panel divide-y divide-line">
            {reports.map((report) => (
              <li key={report.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                <span>
                  <span className="font-semibold">{targetLabels[report.targetType] ?? report.targetType}</span>
                  <span className="ml-2 chip">{reportReasons.find((reason) => reason.value === report.reason)?.label ?? report.reason}</span>
                </span>
                <span className="text-sm text-muted">
                  par @{report.username}, {formatRelative(report.createdAt).toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
