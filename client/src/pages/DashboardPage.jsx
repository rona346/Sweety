import { useEffect, useMemo, useState } from 'react';
import {
  createReading,
  deleteReading,
  getReadings,
  updateReading,
} from '../api/readingsApi';
import Alert from '../components/Alert';
import EmptyState from '../components/EmptyState';
import Navbar from '../components/Navbar';
import ReadingForm from '../components/ReadingForm';
import ReadingList from '../components/ReadingList';
import ReportsSection from '../components/ReportsSection';
import {
  SLOT_ORDER,
  formatGlucoseValue,
  formatReadingDate,
  getSlotLabel,
  getTodayISTDate,
} from '../utils/readingHelpers';

export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState('readings');
  const [readings, setReadings] = useState([]);
  const [editingReading, setEditingReading] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [pageError, setPageError] = useState('');
  const [formError, setFormError] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadReadings() {
      setIsLoading(true);
      setPageError('');
      try {
        const data = await getReadings();
        if (isMounted) {
          setReadings(data.readings || []);
        }
      } catch (err) {
        if (isMounted) {
          setPageError(err.message || 'Failed to load glucose readings.');
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    loadReadings();

    return () => {
      isMounted = false;
    };
  }, []);

  const summary = useMemo(() => {
    const todayIST = getTodayISTDate();
    const todayCount = readings.filter((r) => r.reading_date === todayIST).length;

    let latestReading = null;
    if (readings.length > 0) {
      latestReading = [...readings].sort((a, b) => {
        const dateDiff = b.reading_date.localeCompare(a.reading_date);
        if (dateDiff !== 0) return dateDiff;
        return (SLOT_ORDER[b.slot] ?? -1) - (SLOT_ORDER[a.slot] ?? -1);
      })[0];
    }

    return {
      todayCount,
      latestReading,
      totalCount: readings.length,
    };
  }, [readings]);

  async function handleSaveReading(payload) {
    setFormError('');
    setPageError('');
    setSuccessMessage('');
    setIsSubmitting(true);

    try {
      if (editingReading) {
        const data = await updateReading(editingReading.id, payload);
        setReadings((prev) =>
          prev.map((item) => (item.id === editingReading.id ? data.reading : item))
        );
        setEditingReading(null);
        setSuccessMessage('Glucose reading updated successfully.');
      } else {
        const data = await createReading(payload);
        setReadings((prev) => [data.reading, ...prev]);
        setSuccessMessage('Glucose reading logged successfully.');
      }
      return true;
    } catch (err) {
      setFormError(err.message || 'Unable to save glucose reading.');
      return false;
    } finally {
      setIsSubmitting(false);
    }
  }

  async function handleDeleteReading(id) {
    setPageError('');
    setSuccessMessage('');
    setDeletingId(id);

    try {
      await deleteReading(id);
      setReadings((prev) => prev.filter((item) => item.id !== id));
      if (editingReading?.id === id) {
        setEditingReading(null);
        setFormError('');
      }
      setSuccessMessage('Glucose reading deleted.');
    } catch (err) {
      setPageError(err.message || 'Unable to delete glucose reading.');
    } finally {
      setDeletingId(null);
    }
  }

  function handleEditClick(reading) {
    setFormError('');
    setSuccessMessage('');
    setEditingReading(reading);
  }

  function handleCancelEdit() {
    setFormError('');
    setEditingReading(null);
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Client-side Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Today&apos;s readings
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {summary.todayCount} <span className="text-base font-medium text-slate-400">/ 4</span>
            </p>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Latest reading
            </p>
            {summary.latestReading ? (
              <div className="mt-1.5">
                <p className="text-2xl font-bold text-emerald-700">
                  {formatGlucoseValue(summary.latestReading.value)}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {getSlotLabel(summary.latestReading.slot)} ·{' '}
                  {formatReadingDate(summary.latestReading.reading_date)}
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-sm font-medium text-slate-400">No readings yet</p>
            )}
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total logged
            </p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">{summary.totalCount}</p>
          </div>
        </section>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('readings')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'readings'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Readings
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('reports')}
            className={`rounded-xl px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
              activeTab === 'reports'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
            }`}
          >
            Reports
          </button>
        </div>

        {activeTab === 'reports' ? (
          <ReportsSection />
        ) : (
          <>
            {/* Feedback Banners */}
            {(successMessage || pageError) && (
              <div className="space-y-2">
                <Alert
                  type="success"
                  message={successMessage}
                  onClose={() => setSuccessMessage('')}
                />
                <Alert
                  type="error"
                  message={pageError}
                  onClose={() => setPageError('')}
                />
              </div>
            )}

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-4 lg:sticky lg:top-22">
                <ReadingForm
                  readings={readings}
                  editingReading={editingReading}
                  isSubmitting={isSubmitting}
                  apiError={formError}
                  onSubmit={handleSaveReading}
                  onCancelEdit={handleCancelEdit}
                />
              </div>

              <div className="lg:col-span-8">
                {isLoading ? (
                  <div className="bg-white rounded-2xl border border-slate-200 p-10 flex flex-col items-center justify-center gap-3 text-slate-500">
                    <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-emerald-600" />
                    <p className="text-sm font-medium">Loading your glucose readings...</p>
                  </div>
                ) : readings.length === 0 ? (
                  <EmptyState />
                ) : (
                  <ReadingList
                    readings={readings}
                    editingId={editingReading?.id ?? null}
                    deletingId={deletingId}
                    onEdit={handleEditClick}
                    onDelete={handleDeleteReading}
                  />
                )}
              </div>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
