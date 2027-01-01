import { FileCheck2, CheckSquare, Receipt, Wallet, Flag, FileText, CalendarPlus, AlertTriangle, ShieldAlert, Activity } from 'lucide-react';
import { getProject } from '@/lib/projects';
import { Card, Empty } from '@/components/ui/primitives';
import { fmtDateTime } from '@/lib/format';

const ICONS: [RegExp, React.ComponentType<{ className?: string }>, string][] = [
  [/^report/, FileCheck2, 'bg-emerald-50 text-emerald-600'],
  [/^approval/, CheckSquare, 'bg-orange-50 text-orange-600'],
  [/^invoice/, Receipt, 'bg-blue-50 text-blue-600'],
  [/^expense/, Wallet, 'bg-slate-100 text-slate-600'],
  [/^milestone/, Flag, 'bg-violet-50 text-violet-600'],
  [/^document/, FileText, 'bg-slate-100 text-slate-600'],
  [/^visit/, CalendarPlus, 'bg-blue-50 text-blue-600'],
  [/^defect/, AlertTriangle, 'bg-red-50 text-red-600'],
  [/^safety/, ShieldAlert, 'bg-red-50 text-red-600'],
];

export default async function UpdatesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { supabase } = await getProject(id);
  const { data } = await supabase
    .from('activity')
    .select('id, kind, message, created_at')
    .eq('project_id', id)
    .order('created_at', { ascending: false })
    .limit(200);

  return (
    <Card title="Project updates">
      {data?.length ? (
        <ol className="relative space-y-5 border-l border-line pl-6">
          {(data as { id: number; kind: string; message: string; created_at: string }[]).map((a) => {
            const [, Icon, cls] = ICONS.find(([re]) => re.test(a.kind)) ?? [null, Activity, 'bg-slate-100 text-slate-600'];
            return (
              <li key={a.id} className="relative">
                <span className={`absolute -left-[38px] flex h-7 w-7 items-center justify-center rounded-full ring-4 ring-white ${cls}`}>
                  <Icon className="h-3.5 w-3.5" />
                </span>
                <p className="text-sm font-medium">{a.message}</p>
                <p className="text-xs text-muted">{fmtDateTime(a.created_at)}</p>
              </li>
            );
          })}
        </ol>
      ) : (
        <Empty title="No updates yet" />
      )}
    </Card>
  );
}
