import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { PageShell } from '../components/PageShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import type { ProductStatus } from '../domain/catalog';
import { listProducts } from '../services/catalogService';
import { fetchProducts } from '../services/apiCatalogService';
import { useAsyncData } from '../lib/useAsyncData';
import { Filter, RefreshCw, Search } from 'lucide-react';

const statusLabels: Record<ProductStatus, string> = {
  linked: 'Gekoppeld',
  needs_review: 'Controle nodig',
  unlinked: 'Niet gekoppeld',
};

export function ProductsPage() {
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<ProductStatus | 'all'>('all');
  const { data: apiProducts, error } = useAsyncData(() => fetchProducts(query), listProducts({ query: '', status: 'all' }), [query]);
  const products = apiProducts.filter((product) => status === 'all' || product.status === status);

  return (
    <PageShell
      title="Producten"
      description="Hier komt straks de volledige producttabel uit de XML/API met filters, detailweergave en koppelingen."
    >
      <Card>
        <CardHeader
          title="Productoverzicht"
          description="Eerste tabelstructuur voor geimporteerde artikelen."
          action={
            <Button variant="secondary">
              <RefreshCw className="h-4 w-4" />
              Import starten
            </Button>
          }
        />
        <CardContent>
          <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex max-w-md flex-1 items-center gap-2">
              <Search className="h-4 w-4 text-slate-500" />
              <Input
                placeholder="Zoek op model, kleur of artikelnummer"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <div className="flex items-center gap-2 text-sm">
              <Filter className="h-4 w-4 text-slate-500" />
              <select
                className="h-10 rounded-md border border-[hsl(var(--border))] bg-white px-3 text-sm outline-none"
                value={status}
                onChange={(event) => setStatus(event.target.value as ProductStatus | 'all')}
              >
                <option value="all">Alle statussen</option>
                <option value="linked">Gekoppeld</option>
                <option value="needs_review">Controle nodig</option>
                <option value="unlinked">Niet gekoppeld</option>
              </select>
            </div>
          </div>
          {error ? (
            <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              API niet bereikbaar, tijdelijke productdata wordt getoond.
            </div>
          ) : null}
          <div className="overflow-hidden rounded-md border border-[hsl(var(--border))]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Artikel</th>
                  <th className="px-4 py-3">Maat</th>
                  <th className="px-4 py-3">Model</th>
                  <th className="px-4 py-3">Kleur</th>
                  <th className="px-4 py-3">Wijdte</th>
                  <th className="px-4 py-3">Categorie</th>
                  <th className="px-4 py-3">Voorraad</th>
                  <th className="px-4 py-3">Prijs</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))] bg-white">
                {products.map((product) => (
                  <tr
                    key={product.id}
                    className={product.groupId ? 'cursor-pointer hover:bg-slate-50' : undefined}
                    onClick={() => {
                      if (!product.groupId) {
                        return;
                      }

                      const params = new URLSearchParams({ groupId: product.groupId });

                      if (product.subgroupId) {
                        params.set('subgroupId', product.subgroupId);
                      }

                      if (product.sizeCode) {
                        params.set('size', product.sizeCode);
                      }

                      navigate(`/groups?${params.toString()}`);
                    }}
                    title={product.groupId ? 'Open deze groep om de maatmatrix in te vullen' : 'Nog niet gekoppeld aan een groep'}
                  >
                    <td className="px-4 py-3 font-medium">{product.articleNumber}</td>
                    <td className="px-4 py-3">{product.sizeCode ?? '-'}</td>
                    <td className="px-4 py-3">{product.modelName}</td>
                    <td className="px-4 py-3">{product.color}</td>
                    <td className="px-4 py-3">{product.shaftWidth}</td>
                    <td className="px-4 py-3">{product.category}</td>
                    <td className="px-4 py-3">{product.stock ?? '-'}</td>
                    <td className="px-4 py-3">{product.price == null ? '-' : `€ ${product.price}`}</td>
                    <td className="px-4 py-3">
                      <Badge
                        tone={
                          product.status === 'linked' ? 'success' : product.status === 'needs_review' ? 'warning' : 'neutral'
                        }
                      >
                        {statusLabels[product.status]}
                      </Badge>
                    </td>
                  </tr>
                ))}
                {products.length === 0 ? (
                  <tr>
                    <td className="px-4 py-6 text-center text-slate-500" colSpan={9}>
                      Geen producten gevonden.
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}
