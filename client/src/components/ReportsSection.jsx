import { useCallback, useEffect, useState } from 'react';
import { getSummaryReport } from '../api/reportsApi';
import Alert from './Alert';
import EmptyState from './EmptyState';
import {
  formatGlucoseValue,
  formatReadingDate,
  getSlotLabel,
  getTodayISTDate,
} from '../utils/readingHelpers';

function formatAverage(avg) {
  if (avg === null || avg === undefined) return '—';
  return `${Number(avg).toFixed(1)} mg/dL`;
}

function ReportStatsGrid({ stats }) {
  const items = [
    { label: 'Lowest', value: stats.lowest !== null ? formatGlucoseValue(stats.lowest) : '—' },
    { label: 'Highest', value: stats.highest !== null ? formatGlucoseValue(stats.highest) : '—' },
    { label: 'Average', value: formatAverage(stats.average) },
    { label: 'Readings', value: String(stats.count) },
  ];

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-3"
        >
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">
            {item.label}
          </p>
          <p className="mt-1 text-base sm:text-lg font-bold text-slate-900">{item.value}</p>
        </div>
      ))}
    </div>
  );
}

function PeriodReportCard({ title, subtitle, stats, emptyTitle, emptyDescription }) {
  return (
    <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
      <div>
        <h3 className="text-base font-bold text-slate-900">{title}</h3>
        <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>
      </div>

      {stats.count === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} />
      ) : (
        <ReportStatsGrid stats={stats} />
      )}
    </section>
  );
}

export default function ReportsSection() {
  const todayIST = getTodayISTDate();
  const [selectedDate, setSelectedDate] = useState(todayIST);
  const [report, setReport] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async (date) => {
    setIsLoading(true);
    setError('');
    try {
      const data = await getSummaryReport(date);
      setReport(data);
    } catch (err) {
      setError(err.message || 'Unable to load glucose reports.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadReport(selectedDate);
  }, [selectedDate, loadReport]);

  function handleDateChange(newDate) {
    if (!newDate) return;
    if (newDate > todayIST) {
      setError('Future dates are not allowed.');
      return;
    }
    setSelectedDate(newDate);
  }

  return (
    <div className="space-y-6">
      {/* Date Selector Header */}
      <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Glucose Reports</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Daily, month-to-date, and previous complete month summaries
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <label htmlFor="report-date" className="text-sm font-medium text-slate-700">
            Report date
          </label>
          <input
            id="report-date"
            type="date"
            max={todayIST}
            value={selectedDate}
            onChange={(e) => handleDateChange(e.target.value)}
            className="rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
          />
        </div>
      </section>

      <Alert type="error" message={error} onClose={() => setError('')} />

      {isLoading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600" />
          <p className="text-sm font-medium">Loading glucose reports...</p>
        </div>
      ) : report ? (
        <div className="space-y-6">
          {/* Daily Report */}
          <section className="bg-white rounded-2xl border border-slate-200 shadow-sm p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
              <div>
                <h3 className="text-base font-bold text-slate-900">Daily Report</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {formatReadingDate(report.daily.date)}
                </p>
              </div>
              <span className="text-xs font-medium text-slate-500">
                {report.daily.count} / 4 slots logged
              </span>
            </div>

            {report.daily.count === 0 ? (
              <EmptyState
                title="No readings for this date"
                description="No blood glucose readings were logged on the selected date."
              />
            ) : (
              <>
                <ReportStatsGrid stats={report.daily} />

                <div className="pt-2">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2.5">
                    Readings by slot
                  </h4>
                  <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 overflow-hidden">
                    {report.daily.readings.map((reading) => (
                      <li
                        key={reading.id}
                        className="px-4 py-3 flex items-center justify-between bg-white"
                      >
                        <span className="inline-flex items-center rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                          {getSlotLabel(reading.slot)}
                        </span>
                        <span className="text-sm font-bold text-slate-900">
                          {formatGlucoseValue(reading.value)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </section>

          {/* Month-to-Date & Previous Complete Month */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <PeriodReportCard
              title="Month-to-Date Report"
              subtitle={`${formatReadingDate(report.monthToDate.startDate)} – ${formatReadingDate(report.monthToDate.endDate)}`}
              stats={report.monthToDate}
              emptyTitle="No month-to-date readings"
              emptyDescription="No readings have been logged in this month up to the selected date."
            />

            <PeriodReportCard
              title="Previous Complete Month"
              subtitle={`${formatReadingDate(report.previousMonth.startDate)} – ${formatReadingDate(report.previousMonth.endDate)}`}
              stats={report.previousMonth}
              emptyTitle="No previous month readings"
              emptyDescription="No readings were recorded during the previous calendar month."
            />
          </div>
        </div>
      ) : null}
    </div>
  );
}
