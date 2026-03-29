'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/providers/auth-provider';

type ModerationType = 'appeals' | 'reports';
  
interface BanAppeal {
  id: number;
  userId: number;
  user: { id: number; username: string };
  reason: string;
  createdAt: string;
  status: 'pending' | 'approved' | 'denied';
}

interface ReportedContent {
  id: number;
  contentType: string;
  contentId: number;
  content: {
    id: number;
    title?: string;
    content?: string;
    type: string;
  };
  userId: number;
  user: { id: number; username: string };
  reason: string;
  createdAt: string;
  reportCount: number;
  aiVerdict: string | null;
  aiScore: number | null;
  reportIds: number[];
  status: 'pending' | 'approved' | 'dismissed';
}

interface ModerationStats {
  pendingAppeals: number;
  pendingReports: number;
}

export default function ModerationPage() {
  const router = useRouter();
  const { user } = useAuth();

  const [moderationType, setModerationType] = useState<ModerationType>('appeals');
  const [appeals, setAppeals] = useState<BanAppeal[]>([]);
  const [reports, setReports] = useState<ReportedContent[]>([]);
  const [stats, setStats] = useState<ModerationStats>({ pendingAppeals: 0, pendingReports: 0 });
  
  const [selectedAppeal, setSelectedAppeal] = useState<BanAppeal | null>(null);
  const [selectedReport, setSelectedReport] = useState<ReportedContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [actionMessage, setActionMessage] = useState('');
  const [notAuthorized, setNotAuthorized] = useState(false);

  const parseJsonResponse = useCallback(async (res: Response) => {
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const text = await res.text();
      throw new Error(`Expected JSON but got ${contentType || 'unknown'} (${res.status}): ${text.slice(0, 120)}`);
    }
    return res.json();
  }, []);

  const fetchContentPreview = useCallback(async (item: {
    contentType: string;
    contentId: number;
    aiVerdict: string | null;
    aiScore: number | null;
    reportCount: number;
    reasons: string[];
    reporterIds: number[];
    reportIds: number[];
  }, token: string | null) => {
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    if (item.contentType === 'POST') {
      try {
        const res = await fetch(`/api/posts/${item.contentId}/versions?limit=1`, { headers });
        if (res.ok) {
          const versions = await parseJsonResponse(res) as Array<{ content: string }>;
          return {
            id: item.contentId,
            type: item.contentType,
            title: `POST #${item.contentId}`,
            content: versions[0]?.content ?? '(No content)',
          };
        }
      } catch {
        // fall through to placeholder
      }
    }

    if (item.contentType === 'THREAD') {
      try {
        const res = await fetch(`/api/threads/${item.contentId}`, { headers });
        if (res.ok) {
          const thread = await parseJsonResponse(res) as {
            title?: string;
            posts?: Array<{ content?: string }>;
          };
          return {
            id: item.contentId,
            type: item.contentType,
            title: thread.title ?? `THREAD #${item.contentId}`,
            content: thread.posts?.[0]?.content ?? '(No post content in thread)',
          };
        }
      } catch {
        // fall through to placeholder
      }
    }

    return {
      id: item.contentId,
      type: item.contentType,
      title: `${item.contentType} #${item.contentId}`,
      content: 'Unable to load content preview.',
    };
  }, [parseJsonResponse]);

  const loadAppeals = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/appeals/pending', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 403) {
        setNotAuthorized(true);
        return;
      }
      if (res.ok) {
        const data = await parseJsonResponse(res) as { pendingAppeals: Array<{
          id: number;
          userId: number;
          user: { id: number; username: string };
          reason: string;
          createdAt: string;
          status: 'PENDING' | 'APPROVED' | 'REJECTED';
        }> };

        const pendingAppeals: BanAppeal[] = data.pendingAppeals.map((appeal) => ({
          id: appeal.id,
          userId: appeal.userId,
          user: appeal.user,
          reason: appeal.reason,
          createdAt: appeal.createdAt,
          status: appeal.status === 'PENDING' ? 'pending' : appeal.status === 'APPROVED' ? 'approved' : 'denied',
        }));

        setAppeals(pendingAppeals);
        if (pendingAppeals.length > 0 && !selectedAppeal) {
          setSelectedAppeal(pendingAppeals[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load appeals:', err);
    } finally {
      setLoading(false);
    }
  }, [parseJsonResponse, selectedAppeal]);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await fetch('/api/admin/reports/queue', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 403) {
        setNotAuthorized(true);
        return;
      }
      if (res.ok) {
        const data = await parseJsonResponse(res) as Array<{
          contentType: string;
          contentId: number;
          aiVerdict: string | null;
          aiScore: number | null;
          reportCount: number;
          reasons: string[];
          reporterIds: number[];
          reportIds: number[];
        }>;

        const queueReports: ReportedContent[] = await Promise.all(
          data.map(async (item, index) => {
            const reporterId = item.reporterIds[0] ?? 0;
            const content = await fetchContentPreview(item, token);
            return {
              id: item.reportIds[0] ?? index + 1,
              contentType: item.contentType,
              contentId: item.contentId,
              content,
              userId: reporterId,
              user: { id: reporterId, username: reporterId ? `Reporter #${reporterId}` : 'Unknown reporter' },
              reason: item.reasons[0] ?? 'No reason provided',
              createdAt: new Date().toISOString(),
              reportCount: item.reportCount,
              aiVerdict: item.aiVerdict,
              aiScore: item.aiScore,
              reportIds: item.reportIds,
              status: 'pending',
            };
          })
        );

        queueReports.sort((a, b) => {
          const aScore = a.aiScore ?? -1;
          const bScore = b.aiScore ?? -1;
          return bScore - aScore;
        });

        setReports(queueReports);
        if (queueReports.length > 0 && !selectedReport) {
          setSelectedReport(queueReports[0]);
        }
      }
    } catch (err) {
      console.error('Failed to load reports:', err);
    } finally {
      setLoading(false);
    }
  }, [fetchContentPreview, parseJsonResponse, selectedReport]);

  useEffect(() => {
    if (!user) {
      router.push('/login');
      return;
    }
    loadAppeals();
    loadReports();
  }, [user, router, loadAppeals, loadReports]);

  useEffect(() => {
    setStats({
      pendingAppeals: appeals.length,
      pendingReports: reports.length,
    });
  }, [appeals.length, reports.length]);

  const resolveReportedAuthorId = useCallback(async (report: ReportedContent): Promise<number | null> => {
    const token = localStorage.getItem('token');
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    // For thread reports, thread payload includes authorId directly.
    if (report.contentType === 'THREAD') {
      const res = await fetch(`/api/threads/${report.contentId}`, { headers });
      if (!res.ok) return null;
      const thread = await parseJsonResponse(res) as { authorId?: number };
      return typeof thread.authorId === 'number' ? thread.authorId : null;
    }

    // For post/reply reports, find the post in paginated thread data and read its authorId.
    let page = 1;
    let totalPages = 1;
    const limit = 50;

    while (page <= totalPages) {
      const res = await fetch(`/api/threads?page=${page}&limit=${limit}`, { headers });
      if (!res.ok) return null;

      const data = await parseJsonResponse(res) as {
        totalPages?: number;
        threads: Array<{
          posts: Array<{
            id: number;
            authorId: number;
            replies: Array<{ id: number; authorId: number }>;
          }>;
        }>;
      };

      totalPages = data.totalPages ?? 1;
      for (const thread of data.threads ?? []) {
        for (const post of thread.posts ?? []) {
          if (post.id === report.contentId) {
            return post.authorId;
          }
          for (const reply of post.replies ?? []) {
            if (reply.id === report.contentId) {
              return reply.authorId;
            }
          }
        }
      }

      page += 1;
    }

    return null;
  }, [parseJsonResponse]);

  async function handleApproveAppeal() {
    if (!selectedAppeal) return;
    setActing(true);
    setActionMessage('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/appeals/${selectedAppeal.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'approve' }),
      });
      if (res.ok) {
        setActionMessage('Appeal approved successfully!');
        setAppeals((prev) => prev.filter((a) => a.id !== selectedAppeal.id));
        const nextAppeal = appeals.find((a) => a.id !== selectedAppeal.id);
        setSelectedAppeal(nextAppeal || null);
      } else {
        setActionMessage('Failed to approve appeal');
      }
    } catch (err) {
      setActionMessage('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setActing(false);
    }
  }

  async function handleDenyAppeal() {
    if (!selectedAppeal) return;
    setActing(true);
    setActionMessage('');
    try {
      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/appeals/${selectedAppeal.id}`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ action: 'reject' }),
      });
      if (res.ok) {
        setActionMessage('Appeal denied successfully!');
        setAppeals((prev) => prev.filter((a) => a.id !== selectedAppeal.id));
        const nextAppeal = appeals.find((a) => a.id !== selectedAppeal.id);
        setSelectedAppeal(nextAppeal || null);
      } else {
        setActionMessage('Failed to deny appeal');
      }
    } catch (err) {
      setActionMessage('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setActing(false);
    }
  }

  async function handleDismissReports() {
    if (!selectedReport) return;
    setActing(true);
    setActionMessage('');
    try {
      const token = localStorage.getItem('token');
      const results = await Promise.all(
        selectedReport.reportIds.map((id) =>
          fetch(`/api/admin/reports/${id}/dismiss`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );
      if (results.every((res) => res.ok)) {
        setActionMessage('Reports dismissed!');
        setReports((prev) => prev.filter((r) => r.id !== selectedReport.id));
        const nextReport = reports.find((r) => r.id !== selectedReport.id);
        setSelectedReport(nextReport || null);
      } else {
        setActionMessage('Failed to dismiss reports');
      }
    } catch (err) {
      setActionMessage('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setActing(false);
    }
  }

  async function handleApproveReport() {
    if (!selectedReport) return;
    setActing(true);
    setActionMessage('');
    try {
      const token = localStorage.getItem('token');
      const results = await Promise.all(
        selectedReport.reportIds.map((id) =>
          fetch(`/api/admin/reports/${id}/approve`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${token}` },
          })
        )
      );
      if (results.every((res) => res.ok)) {
        setActionMessage('Report approved and content hidden!');
        setReports((prev) => prev.filter((r) => r.id !== selectedReport.id));
        const nextReport = reports.find((r) => r.id !== selectedReport.id);
        setSelectedReport(nextReport || null);
      } else {
        setActionMessage('Failed to approve report');
      }
    } catch (err) {
      setActionMessage('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setActing(false);
    }
  }

  async function handleBanUser() {
    if (!selectedReport) return;
    setActing(true);
    setActionMessage('');
    try {
      const reportedAuthorId = await resolveReportedAuthorId(selectedReport);
      if (!reportedAuthorId) {
        setActionMessage('Failed to resolve reported content author');
        return;
      }

      const token = localStorage.getItem('token');
      const res = await fetch(`/api/admin/users/${reportedAuthorId}/ban`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
        body: JSON.stringify({ reason: `Banned from moderation panel on reported ${selectedReport.contentType.toLowerCase()} #${selectedReport.contentId}` }),
      });
      if (res.ok) {
        setActionMessage('User banned successfully!');
        setReports((prev) => prev.filter((r) => r.id !== selectedReport.id));
        const nextReport = reports.find((r) => r.id !== selectedReport.id);
        setSelectedReport(nextReport || null);
      } else {
        setActionMessage('Failed to ban user');
      }
    } catch (err) {
      setActionMessage('Error: ' + (err instanceof Error ? err.message : 'Unknown error'));
    } finally {
      setActing(false);
    }
  }

  if (loading && appeals.length === 0 && reports.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[var(--background)]">
        <div className="w-8 h-8 border-4 border-t-transparent rounded-full animate-spin" style={{ borderColor: '#009b97', borderTopColor: 'transparent' }} />
      </div>
    );
  }

  if (notAuthorized) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--background)]">
        <p className="text-xl font-semibold text-[var(--foreground)]">Access Denied</p>
        <p className="text-sm text-[var(--muted-foreground)]">You do not have permission to access the moderation panel.</p>
        <Link href="/" className="mt-2 text-sm font-semibold hover:underline" style={{ color: '#009b97' }}>Go home</Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[var(--background)] py-6 md:py-10 px-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6">
          <Link href="/" className="text-sm font-semibold hover:underline" style={{ color: '#009b97' }}>← Back</Link>
          <h1 className="text-3xl font-bold text-[var(--foreground)] mt-2">Moderation Panel</h1>
          <p className="text-sm text-[var(--muted-foreground)] mt-1">Manage ban appeals and reported content</p>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-6">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4">
            <p className="text-xs text-[var(--muted-foreground)] uppercase font-semibold">Pending Appeals</p>
            <p className="text-2xl font-bold text-[var(--foreground)] mt-1">{stats.pendingAppeals}</p>
          </div>
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-xl p-4">
            <p className="text-xs text-[var(--muted-foreground)] uppercase font-semibold">Pending Reports</p>
            <p className="text-2xl font-bold text-[var(--foreground)] mt-1">{stats.pendingReports}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-4 lg:col-span-1 h-fit">
            <h2 className="text-sm font-bold text-[var(--foreground)] uppercase mb-3">Queue</h2>
            <div className="flex flex-col gap-2">
              <button
                onClick={() => {
                  setModerationType('appeals');
                  setSelectedAppeal(appeals[0] || null);
                }}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  moderationType === 'appeals'
                    ? 'bg-[#009b97] text-white'
                    : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                Ban Appeals ({appeals.length})
              </button>
              <button
                onClick={() => {
                  setModerationType('reports');
                  setSelectedReport(reports[0] || null);
                }}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  moderationType === 'reports'
                    ? 'bg-[#009b97] text-white'
                    : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:text-[var(--foreground)]'
                }`}
              >
                Reports ({reports.length})
              </button>
            </div>

            <div className="border-t border-[var(--border)] mt-4 pt-4">
              {moderationType === 'appeals' ? (
                <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
                  {appeals.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)] italic">No pending appeals</p>
                  ) : (
                    appeals.map((appeal) => (
                      <button
                        key={appeal.id}
                        onClick={() => setSelectedAppeal(appeal)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition-all ${
                          selectedAppeal?.id === appeal.id
                            ? 'bg-[var(--border)] text-[var(--foreground)] border border-[#009b97]'
                            : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--border)]'
                        }`}
                      >
                        <p className="font-semibold truncate">{appeal.user.username}</p>
                        <p className="text-[10px] opacity-70 truncate">{appeal.createdAt.split('T')[0]}</p>
                      </button>
                    ))
                  )}
                </div>
              ) : (
                <div className="flex flex-col gap-2 max-h-96 overflow-y-auto">
                  {reports.length === 0 ? (
                    <p className="text-xs text-[var(--muted-foreground)] italic">No pending reports</p>
                  ) : (
                    reports.map((report) => (
                      <button
                        key={report.id}
                        onClick={() => setSelectedReport(report)}
                        className={`px-3 py-2 rounded-lg text-xs font-medium text-left transition-all ${
                          selectedReport?.id === report.id
                            ? 'bg-[var(--border)] text-[var(--foreground)] border border-[#009b97]'
                            : 'bg-[var(--muted)] text-[var(--muted-foreground)] hover:bg-[var(--border)]'
                        }`}
                      >
                        <p className="font-semibold truncate">{report.user.username}</p>
                        <p className="text-[10px] opacity-70 truncate">{report.reason}</p>
                        <p className="text-[10px] opacity-70 truncate">
                          AI: {report.aiVerdict ?? 'N/A'} ({report.aiScore !== null ? report.aiScore.toFixed(3) : 'N/A'})
                        </p>
                        <p className="text-[10px] opacity-50">{report.reportCount} reports</p>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="bg-[var(--card)] border border-[var(--border)] rounded-2xl p-6 lg:col-span-3">
            {moderationType === 'appeals' ? (
              selectedAppeal ? (
                <div className="flex flex-col gap-6">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--foreground)]">Ban Appeal</h2>
                    <p className="text-sm text-[var(--muted-foreground)] mt-1">User: {selectedAppeal.user.username}</p>
                  </div>

                  <div className="bg-[var(--muted)] rounded-lg p-4">
                    <p className="text-xs text-[var(--muted-foreground)] uppercase font-semibold mb-2">Appeal Message</p>
                    <p className="text-sm text-[var(--foreground)] whitespace-pre-wrap">{selectedAppeal.reason}</p>
                  </div>

                  <div className="text-xs text-[var(--muted-foreground)]">
                    <p>Submitted: {new Date(selectedAppeal.createdAt).toLocaleString()}</p>
                  </div>

                  {actionMessage && (
                    <div className={`p-3 rounded-lg text-sm ${
                      actionMessage.includes('successfully')
                        ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400'
                        : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                    }`}>
                      {actionMessage}
                    </div>
                  )}

                  <div className="flex gap-3">
                    <button
                      onClick={handleApproveAppeal}
                      disabled={acting}
                      className="flex-1 px-4 py-2 rounded-lg font-semibold transition-all disabled:opacity-50 text-white"
                      style={{ background: '#009b97' }}
                    >
                      {acting ? 'Processing...' : '✓ Approve Appeal'}
                    </button>
                    <button
                      onClick={handleDenyAppeal}
                      disabled={acting}
                      className="flex-1 px-4 py-2 rounded-lg font-semibold transition-all disabled:opacity-50 bg-red-600 text-white hover:bg-red-700"
                    >
                      {acting ? 'Processing...' : '✕ Deny Appeal'}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-center h-64 text-[var(--muted-foreground)]">
                  No appeals to review
                </div>
              )
            ) : selectedReport ? (
              <div className="flex flex-col gap-6">
                <div>
                  <h2 className="text-lg font-bold text-[var(--foreground)]">Reported Content</h2>
                  <p className="text-sm text-[var(--muted-foreground)] mt-1">Reported by: {selectedReport.user.username}</p>
                </div>

                <div>
                  <p className="text-xs text-[var(--muted-foreground)] uppercase font-semibold mb-2">Reason</p>
                  <p className="bg-[var(--muted)] rounded-lg p-3 text-sm text-[var(--foreground)]">{selectedReport.reason}</p>
                </div>

                <div>
                  <p className="text-xs text-[var(--muted-foreground)] uppercase font-semibold mb-2">Content</p>
                  <div className="bg-[var(--muted)] rounded-lg p-4 max-h-64 overflow-y-auto">
                    {selectedReport.content.title && (
                      <>
                        <p className="font-semibold text-[var(--foreground)]">{selectedReport.content.title}</p>
                        <div className="h-1 w-1 bg-[var(--border)] rounded-full my-2" />
                      </>
                    )}
                    <p className="text-sm text-[var(--foreground)] whitespace-pre-wrap">
                      {selectedReport.content.content || '(No content)'}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-[var(--muted-foreground)]">
                  <p>Report Count: <span className="font-semibold text-[var(--foreground)]">{selectedReport.reportCount}</span></p>
                  <p>AI Verdict: <span className="font-semibold text-[var(--foreground)]">{selectedReport.aiVerdict ?? 'N/A'}</span></p>
                  <p>AI Score: <span className="font-semibold text-[var(--foreground)]">{selectedReport.aiScore !== null ? selectedReport.aiScore.toFixed(3) : 'N/A'}</span></p>
                  <p>Reported: {new Date(selectedReport.createdAt).toLocaleString()}</p>
                </div>

                {actionMessage && (
                  <div className={`p-3 rounded-lg text-sm ${
                    actionMessage.includes('successfully')
                      ? 'bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400'
                      : 'bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400'
                  }`}>
                    {actionMessage}
                  </div>
                )}

                <div className="flex flex-col gap-2">
                  <button
                    onClick={handleApproveReport}
                    disabled={acting}
                    className="px-4 py-2 rounded-lg font-semibold transition-all disabled:opacity-50 text-white"
                    style={{ background: '#009b97' }}
                  >
                    {acting ? 'Processing...' : '✓ Approve Report & Hide Content'}
                  </button>
                  <button
                    onClick={handleBanUser}
                    disabled={acting}
                    className="px-4 py-2 rounded-lg font-semibold transition-all disabled:opacity-50 bg-red-600 text-white hover:bg-red-700"
                  >
                    {acting ? 'Processing...' : '🚫 Ban User'}
                  </button>
                  <button
                    onClick={handleDismissReports}
                    disabled={acting}
                    className="px-4 py-2 rounded-lg font-semibold transition-all disabled:opacity-50 bg-[var(--muted)] text-[var(--foreground)] hover:bg-[var(--border)]"
                  >
                    {acting ? 'Processing...' : 'Dismiss All Reports'}
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-center h-64 text-[var(--muted-foreground)]">
                No reports to review
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}