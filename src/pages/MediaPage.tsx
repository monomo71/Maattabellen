import { PageShell } from '../components/PageShell';
import { Button } from '../components/ui/Button';
import { Card, CardContent, CardHeader } from '../components/ui/Card';
import { Input, Label } from '../components/ui/Input';
import { Upload } from 'lucide-react';

export function MediaPage() {
  return (
    <PageShell
      title="Media"
      description="Logo's, producttekeningen en andere bestanden beheren."
    >
      <Card>
        <CardHeader title="Upload" description="Basis voor logo's, productfoto's en technische tekeningen." />
        <CardContent>
          <div className="grid gap-4 md:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <Label htmlFor="media-file">Bestand</Label>
              <Input id="media-file" type="file" />
            </div>
            <div className="flex items-end">
              <Button>
                <Upload className="h-4 w-4" />
                Uploaden
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>
    </PageShell>
  );
}
