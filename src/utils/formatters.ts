import { DelaySeverity } from '../types/railway.ts';

export function getSeverityMeta(severity: DelaySeverity): {
  label: string;
  textClass: string;
  barColor: string;
  dotColor: string;
} {
  switch (severity) {
    case 'on_time':
      return {
        label: 'On Time',
        textClass: 'text-emerald-400',
        barColor: '#22C55E',
        dotColor: 'bg-emerald-400',
      };
    case 'minor':
      return {
        label: 'Minor Delay',
        textClass: 'text-yellow-400',
        barColor: '#EAB308',
        dotColor: 'bg-yellow-400',
      };
    case 'moderate':
      return {
        label: 'Moderate Delay',
        textClass: 'text-orange-400',
        barColor: '#F97316',
        dotColor: 'bg-orange-400',
      };
    case 'major':
      return {
        label: 'Major Delay',
        textClass: 'text-red-400',
        barColor: '#EF4444',
        dotColor: 'bg-red-400',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        textClass: 'text-red-400',
        barColor: '#EF4444',
        dotColor: 'bg-red-500',
      };
  }
}

export function formatDelayMinutes(delayMin: number, isCancelled = false): string {
  if (isCancelled) return 'Cancelled';
  if (delayMin <= 0) return 'On Time';
  const hrs = Math.floor(delayMin / 60);
  const mins = Math.round(delayMin % 60);
  if (hrs === 0) return `+${mins} min`;
  return `+${hrs}h ${mins}m`;
}

export function formatTimeClock(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  return `${diffHr}h ago`;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
