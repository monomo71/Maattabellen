import { PageShell } from '../components/PageShell';
import { StatCard } from '../components/StatCard';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { getDashboardStats } from '../services/catalogService';
import { fetchDashboardStats } from '../services/apiCatalogService';
import { useAsyncData } from '../lib/useAsyncData';

export function DashboardPage() {
  const fallbackStats = getDashboardStats();
  const { data: stats, error } = useAsyncData(fetchDashboardStats, fallbackStats, []);

  return (
    <PageShell
      title="Dashboard"
      description="Overzicht van productimport, groepen, subgroepen en exportstatus."
    >
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Producten" value={String(stats.productCount)} detail="Tijdelijke catalogus tot XML import actief is." />
        <StatCard label="Modelgroepen" value={String(stats.groupCount)} detail="Groeperen op modelnaam." />
        <StatCard label="Subgroepen" value={String(stats.subgroupCount)} detail="Schachtwijdte per variant." />
        <StatCard label="Laatste import" value={stats.lastImportLabel} detail="Wacht op API-instellingen." />
      </div>
      {error ? (
        <div className="rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          API niet bereikbaar, tijdelijke catalogus wordt getoond.
        </div>
      ) : null}
      <div className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card>
          <CardHeader title="Werkvolgorde" description="De eerste beheerflow voor het systeem." />
          <CardContent>
            <ol className="space-y-3 text-sm text-slate-700">
              <li>1. API-instellingen opslaan en verbinding testen.</li>
              <li>2. Producten importeren uit XML.</li>
              <li>3. Modelgroepen en subgroepen controleren.</li>
              <li>4. Maatmatrix per subgroep invullen.</li>
              <li>5. HTML/PDF/PNG output genereren.</li>
            </ol>
          </CardContent>
        </Card>
        <Card>
          <CardHeader title="Technische status" description="Wat nu is voorbereid." />
          <CardContent>
            <div className="space-y-2 text-sm text-slate-700">
              <p>React/Vite basis staat.</p>
              <p>Prisma schema en init-migratie staan in prisma.</p>
              <p>Adminschermen lezen via een service-laag tot de backend actief is.</p>
              <p>{stats.missingMeasurements} subgroep(en) hebben nog ontbrekende meetwaarden.</p>
            </div>
          </CardContent>
        </Card>
      </div>
    </PageShell>
  );
}
