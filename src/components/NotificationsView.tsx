import { CheckCheck, Mail, MessageSquare, Send } from 'lucide-react';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { PassengerNotification, TrainRecord } from '../types/railway.ts';
import { formatRelativeTime } from '../utils/formatters.ts';

interface NotificationsViewProps {
  selectedTrainNumber: string;
  onAlertsChanged: () => void;
}

const ALERT_TYPES: PassengerNotification['type'][] = [
  'Train Running Late',
  'Updated Arrival Time',
  'Platform Change',
  'Train Approaching',
  'Train Rescheduled',
  'Train Cancelled',
];

export default function NotificationsView({
  selectedTrainNumber,
  onAlertsChanged,
}: NotificationsViewProps) {
  const [notifications, setNotifications] = useState<PassengerNotification[]>([]);
  const [trains, setTrains] = useState<TrainRecord[]>([]);
  const [typeFilter, setTypeFilter] = useState<'all' | PassengerNotification['type']>('all');
  const [loading, setLoading] = useState(true);

  // Simulated SMS/Email Composer State
  const [trainNumber, setTrainNumber] = useState(selectedTrainNumber || '12952');
  const [alertType, setAlertType] = useState<PassengerNotification['type']>('Updated Arrival Time');
  const [channel, setChannel] = useState<PassengerNotification['channel']>('Simulated SMS');
  const [recipient, setRecipient] = useState('+91-98000-12345 (Demo)');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [verifiedOperational, setVerifiedOperational] = useState(true);
  const [sending, setSending] = useState(false);
  const [dispatchReceipt, setDispatchReceipt] = useState<PassengerNotification | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [nRes, tRes] = await Promise.all([
        fetch('/api/notifications').then((r) => r.json()),
        fetch('/api/trains').then((r) => r.json()),
      ]);
      setNotifications((nRes.notifications ?? []) as PassengerNotification[]);
      setTrains((tRes.trains ?? []) as TrainRecord[]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (selectedTrainNumber) setTrainNumber(selectedTrainNumber);
  }, [selectedTrainNumber]);

  const filtered = useMemo(() => {
    if (typeFilter === 'all') return notifications;
    return notifications.filter((n) => n.type === typeFilter);
  }, [notifications, typeFilter]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const handleMarkRead = async (id: string) => {
    await fetch(`/api/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
    onAlertsChanged();
  };

  const handleMarkAllRead = async () => {
    await fetch('/api/notifications/mark-all-read', { method: 'POST' });
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    onAlertsChanged();
  };

  const handleAutofillTemplate = (selectedType: PassengerNotification['type']) => {
    setAlertType(selectedType);
    const t = trains.find((tr) => tr.trainNumber === trainNumber);
    const tLabel = t ? `${t.trainNumber} ${t.trainName}` : trainNumber;
    const templates: Record<PassengerNotification['type'], { title: string; msg: string }> = {
      'Train Running Late': {
        title: `${tLabel} running behind schedule`,
        msg: `Updated forecast shows ${tLabel} delayed by ${t?.currentDelayMin ?? 25} min. Passengers are advised to verify departure boards before boarding.`,
      },
      'Updated Arrival Time': {
        title: `Revised ETA alert for ${tLabel}`,
        msg: `Dynamic ML ETA engine has updated expected arrival time at upcoming stations for ${tLabel}.`,
      },
      'Platform Change': {
        title: `Verified platform update for ${tLabel}`,
        msg: `Confirmed operational platform reassignment at next halt for ${tLabel}. Please follow station signage.`,
      },
      'Train Approaching': {
        title: `${tLabel} approaching upcoming station`,
        msg: `${tLabel} is currently within final approach distance at ${t?.currentSpeedKmh ?? 90} km/h.`,
      },
      'Train Rescheduled': {
        title: `Corridor schedule revision for ${tLabel}`,
        msg: `Departure slot adjusted for ${tLabel} due to operational traffic clearance.`,
      },
      'Train Cancelled': {
        title: `Service cancellation notice: ${tLabel}`,
        msg: `Verified operational cancellation issued for ${tLabel}. Passengers are eligible for full refund under railway rules.`,
      },
    };
    setTitle(templates[selectedType].title);
    setMessage(templates[selectedType].msg);
  };

  const handleDispatch = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!title.trim() || !message.trim()) {
      setFormError('Please enter both an alert title and message (or choose a quick template).');
      return;
    }
    setSending(true);
    try {
      const res = await fetch('/api/notifications', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          trainNumber,
          type: alertType,
          channel,
          recipient: channel === 'In-App' ? undefined : recipient,
          title: title.trim(),
          message: message.trim(),
          verifiedOperational,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to dispatch alert.');
      setNotifications((prev) => [data as PassengerNotification, ...prev]);
      setDispatchReceipt(data as PassengerNotification);
      setTitle('');
      setMessage('');
      onAlertsChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to send notification.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Passenger Notification Center
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>In-App Advisories & Simulated SMS / Email Alert Demonstration</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-sky-400">{unreadCount} unread</span>
          </div>
        </div>

        <button
          onClick={handleMarkAllRead}
          disabled={unreadCount === 0}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-[#0F172A] hover:bg-slate-800 disabled:opacity-40 border border-slate-800 text-slate-200 rounded-lg transition-colors self-start sm:self-auto whitespace-nowrap"
        >
          <CheckCheck className="w-3.5 h-3.5" />
          Mark All Read
        </button>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Left 7 Cols: Live Alert Feed */}
        <section className="xl:col-span-7 rounded-xl bg-[#0F172A] border border-slate-800/90 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-white">Passenger Alert Feed</h2>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | PassengerNotification['type'])}
              className="px-3 py-1.5 text-xs bg-[#080D18] border border-slate-800 rounded-lg text-slate-200 outline-none"
            >
              <option value="all">All Notification Types</option>
              {ALERT_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {loading ? (
            <div className="p-6 text-xs text-slate-400">Loading passenger alerts...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-400">
              No passenger notifications match the selected category.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {filtered.map((item) => (
                <div
                  key={item.id}
                  className={`p-5 transition-colors ${!item.read ? 'bg-sky-500/5' : ''}`}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`font-semibold ${
                          item.severity === 'critical'
                            ? 'text-red-400'
                            : item.severity === 'warning'
                              ? 'text-orange-400'
                              : 'text-sky-400'
                        }`}
                      >
                        {item.type}
                      </span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="font-mono text-slate-300">{item.trainNumber}</span>
                      <span aria-hidden="true" className="text-slate-600">·</span>
                      <span className="text-slate-400">{item.channel}</span>
                      {item.verifiedOperational && (
                        <>
                          <span aria-hidden="true" className="text-slate-600">·</span>
                          <span className="text-emerald-400">Verified Notice</span>
                        </>
                      )}
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                      {formatRelativeTime(item.createdAt)}
                    </span>
                  </div>

                  <h3 className="text-sm font-semibold text-white mt-1.5">{item.title}</h3>
                  <p className="text-xs text-slate-400 leading-relaxed mt-1">{item.message}</p>

                  <div className="mt-3 flex items-center justify-between text-[11px]">
                    <span className="text-slate-500 font-mono">
                      {item.recipient ? `Recipient: ${item.recipient}` : 'Broadcast to in-app subscribers'}
                    </span>
                    {!item.read && (
                      <button
                        onClick={() => handleMarkRead(item.id)}
                        className="text-sky-400 hover:text-sky-300 font-medium"
                      >
                        Mark as Read
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Right 5 Cols: Simulated SMS / Email / In-App Alert Dispatcher */}
        <section className="xl:col-span-5 rounded-xl bg-[#0F172A] border border-slate-800/90 p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-white">Dispatch Passenger Alert (Demonstration Mode)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Simulate real-time SMS, Email, or In-App passenger ETA notifications for testing
            </p>
          </div>

          <form onSubmit={handleDispatch} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Target Train</label>
                <select
                  value={trainNumber}
                  onChange={(e) => setTrainNumber(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                >
                  {trains.map((t) => (
                    <option key={t.trainNumber} value={t.trainNumber}>
                      {t.trainNumber} — {t.trainName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs text-slate-400 mb-1">Alert Trigger</label>
                <select
                  value={alertType}
                  onChange={(e) => handleAutofillTemplate(e.target.value as PassengerNotification['type'])}
                  className="w-full px-3 py-2 text-xs bg-[#080D18] border border-slate-800 rounded-lg text-white outline-none"
                >
                  {ALERT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1.5">Delivery Channel</label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#080D18] border border-slate-800 rounded-lg">
                {(['In-App', 'Simulated SMS', 'Simulated Email'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => {
                      setChannel(ch);
                      if (ch === 'Simulated SMS') setRecipient('+91-98000-12345 (Demo)');
                      if (ch === 'Simulated Email') setRecipient('passenger.demo@example.com');
                    }}
                    className={`py-1.5 px-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      channel === ch ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ch}
                  </button>
                ))}
              </div>
            </div>

            {channel !== 'In-App' && (
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Demo {channel === 'Simulated SMS' ? 'Mobile Number' : 'Email Address'}
                </label>
                <input
                  type="text"
                  value={recipient}
                  onChange={(e) => setRecipient(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white outline-none"
                />
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs text-slate-400">Headline</label>
                <button
                  type="button"
                  onClick={() => handleAutofillTemplate(alertType)}
                  className="text-[11px] text-sky-400 hover:text-sky-300"
                >
                  Auto-fill Template
                </button>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Updated ETA for 12952 at Ratlam Junction"
                className="w-full px-3 py-2 text-xs bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white placeholder:text-slate-500 outline-none"
              />
            </div>

            <div>
              <label className="block text-xs text-slate-400 mb-1">Passenger Message</label>
              <textarea
                rows={3}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Enter updated arrival details or verified platform advisory..."
                className="w-full px-3 py-2 text-xs bg-[#080D18] border border-slate-800 focus:border-sky-500 rounded-lg text-white placeholder:text-slate-500 outline-none resize-none"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={verifiedOperational}
                onChange={(e) => setVerifiedOperational(e.target.checked)}
                className="accent-sky-500 rounded"
              />
              Mark as Verified Railway Operational Advisory (required for platform changes)
            </label>

            {formError && <p className="text-xs text-red-400">{formError}</p>}

            <button
              type="submit"
              disabled={sending}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-xs font-medium bg-sky-600 hover:bg-sky-500 disabled:opacity-40 text-white rounded-lg transition-colors"
            >
              <Send className="w-3.5 h-3.5" />
              {sending ? 'Dispatching...' : `Send ${channel} Alert`}
            </button>
          </form>

          {/* Simulated Delivery Receipt Preview */}
          {dispatchReceipt && (
            <div className="pt-4 border-t border-slate-800/80 space-y-2">
              <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
                {dispatchReceipt.channel === 'Simulated Email' ? (
                  <Mail className="w-3.5 h-3.5" />
                ) : (
                  <MessageSquare className="w-3.5 h-3.5" />
                )}
                {dispatchReceipt.channel} Queued (Demonstration Preview)
              </div>
              <div className="p-3 rounded-lg bg-[#080D18] border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                <div>TO: {dispatchReceipt.recipient ?? 'Active App Session'}</div>
                <div>SUBJ: [{dispatchReceipt.trainNumber}] {dispatchReceipt.title}</div>
                <div className="text-slate-400 pt-1 font-sans">{dispatchReceipt.message}</div>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
