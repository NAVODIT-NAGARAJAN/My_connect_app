import { useState, type FormEvent, type ReactNode } from 'react';
import { ApiError } from './api';
import type { Pagination as PaginationInfo } from './types';

export function PageHeader({ eyebrow, title, description, action }: { eyebrow: string; title: string; description?: string; action?: ReactNode }) {
  return <div className="page-header"><div><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{description && <p className="muted">{description}</p>}</div>{action}</div>;
}

export function Panel({ title, action, children, className = '' }: { title?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return <section className={`panel ${className}`}><div className="panel-heading">{title && <h2>{title}</h2>}{action}</div>{children}</section>;
}

export function EmptyState({ title, description }: { title: string; description: string }) {
  return <div className="empty-state"><span className="empty-mark">—</span><strong>{title}</strong><span className="muted">{description}</span></div>;
}

export function ErrorNotice({ error }: { error: unknown }) {
  if (!error) return null;
  return <div className="error-notice">{error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'}</div>;
}

export function StatusPill({ value }: { value: string }) {
  return <span className={`status-pill status-${value.replace(/_/g, '-')}`}>{value.replace(/_/g, ' ')}</span>;
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.currentTarget === event.target) onClose(); }}><div className="modal"><div className="modal-heading"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Close">×</button></div>{children}</div></div>;
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small>{hint}</small>}</label>;
}

export function FormActions({ onCancel, submitLabel = 'Save', submitting = false }: { onCancel?: () => void; submitLabel?: string; submitting?: boolean }) {
  return <div className="form-actions">{onCancel && <button type="button" className="button secondary" onClick={onCancel}>Cancel</button>}<button type="submit" className="button primary" disabled={submitting}>{submitting ? 'Saving…' : submitLabel}</button></div>;
}

export function Pagination({ pagination, onChange }: { pagination: PaginationInfo; onChange: (page: number) => void }) {
  return <div className="pagination"><span>{pagination.total} records · Page {pagination.page} of {pagination.pages || 1}</span><div className="pagination-actions"><button className="page-button" disabled={pagination.page <= 1} onClick={() => onChange(pagination.page - 1)}>←</button><button className="page-button" disabled={pagination.page >= pagination.pages} onClick={() => onChange(pagination.page + 1)}>→</button></div></div>;
}

export function useFormSubmit(action: () => Promise<void>, onSuccess?: () => void) {
  const [error, setError] = useState<unknown>(null);
  const [submitting, setSubmitting] = useState(false);
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);
    setSubmitting(true);
    try { await action(); onSuccess?.(); } catch (caught) { setError(caught); } finally { setSubmitting(false); }
  };
  return { submit, error, submitting };
}
