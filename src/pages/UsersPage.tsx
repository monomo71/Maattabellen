import { useState } from 'react';
import { PageShell } from '../components/PageShell';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import { listUsers } from '../services/catalogService';
import { createUser, deleteUser, fetchUsers, updateUser } from '../services/apiCatalogService';
import { useAsyncData } from '../lib/useAsyncData';
import type { User, UserRole } from '../domain/catalog';
import { Plus, Save, Trash2, UserCog, X } from 'lucide-react';

const emptyForm = {
  name: '',
  email: '',
  password: '',
  role: 'EDITOR' as UserRole,
  active: true,
};

export function UsersPage() {
  const [refreshKey, setRefreshKey] = useState(0);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [status, setStatus] = useState<string | null>(null);
  const { data: users, error } = useAsyncData(fetchUsers, listUsers(), [refreshKey]);

  function startCreate() {
    setEditingUser(null);
    setForm(emptyForm);
    setStatus(null);
  }

  function startEdit(user: User) {
    setEditingUser(user);
    setForm({ name: user.name, email: user.email, password: '', role: user.role, active: user.active });
    setStatus(null);
  }

  async function handleSubmit() {
    try {
      if (editingUser) {
        const { password, ...userInput } = form;
        await updateUser(editingUser.id, password ? form : userInput);
        setStatus('Gebruiker bijgewerkt.');
      } else {
        if (!form.password) {
          setStatus('Vul een wachtwoord in voor een nieuwe gebruiker.');
          return;
        }

        await createUser(form);
        setStatus('Gebruiker aangemaakt.');
      }

      setRefreshKey((value) => value + 1);
      setEditingUser(null);
      setForm(emptyForm);
    } catch {
      setStatus('Opslaan mislukt. Controleer e-mail en API server.');
    }
  }

  async function handleDelete(user: User) {
    try {
      await deleteUser(user.id);
      setStatus('Gebruiker verwijderd.');
      setRefreshKey((value) => value + 1);
    } catch {
      setStatus('Verwijderen mislukt. De laatste actieve admin kan niet verwijderd worden.');
    }
  }

  return (
    <PageShell
      title="Gebruikers"
      description="Gebruikers aanmaken, aanpassen en verwijderen met rollen en toegangsrechten."
    >
      <Card>
        <CardHeader
          title="Gebruikers"
          description="Eerste opzet voor rollen en toegang."
          action={
            <Button onClick={startCreate}>
              <Plus className="h-4 w-4" />
              Gebruiker
            </Button>
          }
        />
        <CardContent>
          <div className="mb-5 rounded-md border border-[hsl(var(--border))] bg-slate-50 p-4">
            <div className="mb-3 flex items-center justify-between gap-3">
              <div className="text-sm font-medium">{editingUser ? 'Gebruiker bewerken' : 'Nieuwe gebruiker'}</div>
              {editingUser ? (
                <Button variant="ghost" onClick={startCreate} aria-label="Bewerken annuleren">
                  <X className="h-4 w-4" />
                </Button>
              ) : null}
            </div>
            <div className="grid gap-3 lg:grid-cols-[1fr_1.4fr_1fr_160px_120px_auto] lg:items-end">
              <div className="space-y-2">
                <Label htmlFor="user-name">Naam</Label>
                <Input id="user-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-email">E-mail</Label>
                <Input
                  id="user-email"
                  type="email"
                  value={form.email}
                  onChange={(event) => setForm({ ...form, email: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-password">Wachtwoord</Label>
                <Input
                  id="user-password"
                  type="password"
                  placeholder={editingUser ? 'Leeg laten = ongewijzigd' : 'Verplicht'}
                  value={form.password}
                  onChange={(event) => setForm({ ...form, password: event.target.value })}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="user-role">Rol</Label>
                <select
                  id="user-role"
                  className="h-10 w-full rounded-md border border-[hsl(var(--border))] bg-white px-3 text-sm outline-none"
                  value={form.role}
                  onChange={(event) => setForm({ ...form, role: event.target.value as UserRole })}
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="EDITOR">EDITOR</option>
                  <option value="VIEWER">VIEWER</option>
                </select>
              </div>
              <label className="flex h-10 items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={form.active}
                  onChange={(event) => setForm({ ...form, active: event.target.checked })}
                />
                Actief
              </label>
              <Button onClick={handleSubmit}>
                <Save className="h-4 w-4" />
                Opslaan
              </Button>
            </div>
            {status ? <div className="mt-3 text-sm text-slate-700">{status}</div> : null}
          </div>
          {error ? (
            <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-800">
              API niet bereikbaar, tijdelijke gebruikers worden getoond.
            </div>
          ) : null}
          <div className="overflow-hidden rounded-md border border-[hsl(var(--border))]">
            <table className="w-full border-collapse text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Naam</th>
                  <th className="px-4 py-3">E-mail</th>
                  <th className="px-4 py-3">Rol</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actie</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[hsl(var(--border))] bg-white">
                {users.map((user) => (
                  <tr key={user.id}>
                    <td className="px-4 py-3 font-medium">{user.name}</td>
                    <td className="px-4 py-3">{user.email}</td>
                    <td className="px-4 py-3">
                      <Badge>{user.role}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={user.active ? 'success' : 'danger'}>{user.active ? 'Actief' : 'Geblokkeerd'}</Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Button variant="ghost" aria-label="Gebruiker beheren" onClick={() => startEdit(user)}>
                        <UserCog className="h-4 w-4" />
                      </Button>
                      <Button variant="ghost" aria-label="Gebruiker verwijderen" onClick={() => handleDelete(user)}>
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}
