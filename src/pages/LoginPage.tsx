import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import { useAuth } from '../auth/AuthContext';
import { LogIn } from 'lucide-react';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@jjfootwear.com');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();

    try {
      setBusy(true);
      setStatus(null);
      await login(email, password);
      navigate('/', { replace: true });
    } catch {
      setStatus('Inloggen mislukt. Controleer e-mail en wachtwoord.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7f5f2] px-4">
      <Card className="w-full max-w-md">
        <CardHeader title="Inloggen" description="Toegang tot JJ Footwear Maattabel beheer." />
        <CardContent>
          <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
            <div className="space-y-2">
              <Label htmlFor="login-email">E-mail</Label>
              <Input id="login-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="login-password">Wachtwoord</Label>
              <Input
                id="login-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoFocus
              />
            </div>
            <Button type="submit" disabled={busy} className="w-full">
              <LogIn className="h-4 w-4" />
              {busy ? 'Inloggen...' : 'Inloggen'}
            </Button>
            {status ? <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{status}</div> : null}
            <div className="rounded-md bg-slate-50 px-3 py-2 text-xs text-slate-500">
              Lokale dev-login: <strong>admin@jjfootwear.com</strong> met wachtwoord <strong>admin</strong>.
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
