import React, { useEffect, useRef, useState } from 'react';
import {
  Box, Button, Chip, Dialog, DialogActions, DialogContent, DialogTitle, Paper, Stack, TextField, Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import { IconPaperclip, IconX } from '@tabler/icons-react';
import apiService from '../../../services/api';

export const VEHICLE_STATUS = {
  available: { label: 'Available', color: 'success' },
  on_trip: { label: 'On trip', color: 'info' },
  in_service: { label: 'In service', color: 'warning' },
  out_of_service: { label: 'Out of service', color: 'error' },
  retired: { label: 'Retired', color: 'default' },
};

export const TRIP_STATUS = {
  planned: { label: 'Planned', color: 'default' },
  in_progress: { label: 'On the road', color: 'info' },
  completed: { label: 'Completed', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'error' },
};

export const SERVICE_STATUS = {
  scheduled: { label: 'Scheduled', color: 'default' },
  in_progress: { label: 'In the workshop', color: 'warning' },
  completed: { label: 'Completed', color: 'success' },
  cancelled: { label: 'Cancelled', color: 'error' },
};

export const ACCOUNTS_STATUS = {
  draft: { label: 'Not sent yet', color: 'default' },
  none: { label: 'No cost', color: 'default' },
  pending: { label: 'With Accounts', color: 'warning' },
  approved: { label: 'Approved', color: 'success' },
  rejected: { label: 'Rejected', color: 'error' },
};

export const PURPOSES = { pickup: 'Pickup', outbound: 'Outbound', transfer: 'Transfer', other: 'Other' };

export const StatusChip = ({ map = VEHICLE_STATUS, status, size = 'small', ...rest }) => (
  <Chip size={size} label={map[status]?.label || status} color={map[status]?.color || 'default'} sx={{ fontWeight: 700 }} {...rest} />
);

/** UAE-style number plate: emirate on the left, code and number beside it. */
export const PlateBadge = ({ vehicle, size = 'md' }) => {
  if (!vehicle) return null;
  const sm = size === 'sm';
  return (
    <Box sx={{ display: 'inline-flex', alignItems: 'stretch', border: '2px solid #1f2937', borderRadius: '6px', bgcolor: '#fff', color: '#111827', overflow: 'hidden', lineHeight: 1, verticalAlign: 'middle' }}>
      {vehicle.plate_source && (
        <Box sx={{ px: 0.75, display: 'flex', alignItems: 'center', fontSize: sm ? 8 : 9.5, fontWeight: 800, textTransform: 'uppercase', bgcolor: '#e5e7eb', borderRight: '1px solid #9ca3af', letterSpacing: 0.4 }}>{vehicle.plate_source}</Box>
      )}
      <Box sx={{ px: sm ? 0.75 : 1.1, py: sm ? 0.35 : 0.55, fontWeight: 800, fontSize: sm ? 12 : 15.5, letterSpacing: 1, fontFamily: '"Arial Narrow", Arial, sans-serif' }}>
        {[vehicle.plate_code, vehicle.plate_number].filter(Boolean).join(' ') || '—'}
      </Box>
    </Box>
  );
};

const LEVEL_COLOR = { good: 'success', attention: 'warning', critical: 'error' };

/** Health score from 0 to 100 as a ring. */
export const HealthRing = ({ health, size = 44 }) => {
  const theme = useTheme();
  if (!health) return null;
  const color = theme.palette[LEVEL_COLOR[health.level] || 'primary'].main;
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  return (
    <Box title={`Health ${health.score}/100${health.issues?.length ? `: ${health.issues.map((i) => i.text).join(', ')}` : ''}`} sx={{ position: 'relative', width: size, height: size, flexShrink: 0 }}>
      <svg width={size} height={size} style={{ transform: 'rotate(-90deg)' }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={alpha(color, 0.18)} strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={5} strokeLinecap="round" strokeDasharray={`${(health.score / 100) * c} ${c}`} />
      </svg>
      <Typography sx={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: size * 0.3, fontWeight: 800, color }}>{health.score}</Typography>
    </Box>
  );
};

const PAPER_STATE = { expired: ['Expired', 'error'], soon: ['Expiring', 'warning'], ok: ['Valid', 'success'], none: ['No papers', 'default'] };
export const PapersChip = ({ state, ...rest }) => {
  const [label, color] = PAPER_STATE[state] || PAPER_STATE.none;
  return <Chip size="small" variant={state === 'ok' || state === 'none' ? 'outlined' : 'filled'} label={label} color={color} sx={{ fontWeight: 700 }} {...rest} />;
};

export const fmtNum = (v, d = 0) => (v == null || v === '' || Number.isNaN(Number(v)) ? '—' : Number(v).toLocaleString(undefined, { maximumFractionDigits: d }));
export const fmtKm = (v) => (v == null || v === '' ? '—' : `${fmtNum(v, 0)} km`);
export const fmtMoney = (v, d = 2) => (v == null || v === '' ? '—' : Number(v).toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d }));
export const fmtDate = (v) => {
  if (!v) return '—';
  const d = new Date(String(v).length <= 10 ? `${v}T12:00:00` : v);
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
};
export const fmtDateTime = (v) => {
  if (!v) return '—';
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? '—' : `${d.toLocaleDateString(undefined, { day: '2-digit', month: 'short' })} ${d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })}`;
};
export const personName = (u) => (u ? [u.first_name, u.last_name].filter(Boolean).join(' ') || u.email || '' : '');
export const vehicleName = (v) => (v ? [v.code, [v.make, v.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ') : '');
export const todayStr = () => new Date().toISOString().slice(0, 10);
/** A value for <input type="datetime-local">. */
export const localInput = (d = new Date()) => {
  const x = new Date(d);
  x.setMinutes(x.getMinutes() - x.getTimezoneOffset());
  return x.toISOString().slice(0, 16);
};
export const errText = (e, fallback = 'Something went wrong') => e?.message || e?.response?.data?.message || fallback;

let metaCache = null;
let metaPromise = null;
/** Dropdown lists (vehicle types, paper types…), storage facilities and whether this user sees prices. Loaded once. */
export const useFleetMeta = () => {
  const [meta, setMeta] = useState(metaCache);
  useEffect(() => {
    if (metaCache) return undefined;
    let alive = true;
    metaPromise = metaPromise || apiService.get('/fleet/meta').then((r) => { metaCache = r.data; return metaCache; }).catch(() => { metaPromise = null; return null; });
    metaPromise.then((m) => { if (alive && m) setMeta(m); });
    return () => { alive = false; };
  }, []);
  return meta;
};
export const resetFleetMeta = () => { metaCache = null; metaPromise = null; };

export const useDebounced = (value, ms = 300) => {
  const [v, setV] = useState(value);
  useEffect(() => { const t = setTimeout(() => setV(value), ms); return () => clearTimeout(t); }, [value, ms]);
  return v;
};

export const Kpi = ({ label, value, unit, hint, color = 'primary', onClick, children }) => {
  const theme = useTheme();
  const c = theme.palette[color].main;
  return (
    <Paper
      variant="outlined" onClick={onClick} role={onClick ? 'button' : undefined}
      sx={{ p: 2, borderRadius: 3, height: '100%', borderLeft: `4px solid ${c}`, cursor: onClick ? 'pointer' : 'default', transition: 'box-shadow .15s', '&:hover': onClick ? { boxShadow: 3 } : undefined }}
    >
      <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.5, fontSize: '0.68rem' }}>{label}</Typography>
      <Stack direction="row" alignItems="baseline" spacing={0.75}>
        <Typography variant="h4" fontWeight={900} lineHeight={1.2}>{value}</Typography>
        {unit && <Typography variant="body2" color="text.secondary" fontWeight={600}>{unit}</Typography>}
      </Stack>
      {hint && <Typography variant="caption" color="text.secondary" display="block">{hint}</Typography>}
      {children}
    </Paper>
  );
};

export const Section = ({ title, subtitle, action, children, sx, pad = 2.5 }) => (
  <Paper variant="outlined" sx={{ borderRadius: 3, height: '100%', overflow: 'hidden', ...sx }}>
    <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={2} sx={{ px: 2.5, py: 1.5, borderBottom: '1px solid', borderColor: 'divider' }}>
      <Box>
        <Typography variant="subtitle2" fontWeight={800}>{title}</Typography>
        {subtitle && <Typography variant="caption" color="text.secondary">{subtitle}</Typography>}
      </Box>
      {action}
    </Stack>
    <Box sx={{ p: pad }}>{children}</Box>
  </Paper>
);

export const PageHeader = ({ title, subtitle, actions }) => (
  <Stack direction="row" alignItems="flex-start" justifyContent="space-between" flexWrap="wrap" gap={2} mb={2.5}>
    <Box>
      <Typography variant="h4" fontWeight={800}>{title}</Typography>
      {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
    </Box>
    {actions && <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>{actions}</Stack>}
  </Stack>
);

/** Choose a file; shows its name and lets you remove it. */
export const FilePick = ({ label = 'Attach a file', file, onChange, accept = 'image/*,application/pdf', existingName, helper }) => {
  const ref = useRef(null);
  return (
    <Box>
      <input ref={ref} type="file" accept={accept} hidden onChange={(e) => { onChange(e.target.files?.[0] || null); e.target.value = ''; }} />
      <Stack direction="row" alignItems="center" spacing={1} flexWrap="wrap" useFlexGap>
        <Button size="small" variant="outlined" startIcon={<IconPaperclip size={16} />} onClick={() => ref.current?.click()} sx={{ borderRadius: 2 }}>{file || existingName ? 'Replace file' : label}</Button>
        {(file || existingName) && (
          <Chip size="small" label={file?.name || existingName} onDelete={file ? () => onChange(null) : undefined} deleteIcon={<IconX size={14} />} sx={{ maxWidth: 280 }} />
        )}
      </Stack>
      {helper && <Typography variant="caption" color="text.secondary" display="block" mt={0.5}>{helper}</Typography>}
    </Box>
  );
};

/** Builds multipart form data from a plain object, skipping blanks. */
export const toFormData = (values, fileField, file) => {
  const fd = new FormData();
  Object.entries(values).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') fd.append(k, v); });
  if (file) fd.append(fileField, file);
  return fd;
};

/** Asks for a short reason before cancelling or rejecting. */
export const ReasonDialog = ({ open, title, text, confirmLabel = 'Confirm', color = 'error', required = true, onClose, onConfirm }) => {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (open) setReason(''); }, [open]);
  return (
    <Dialog open={open} onClose={() => !busy && onClose()} maxWidth="xs" fullWidth PaperProps={{ sx: { borderRadius: 3 } }}>
      <DialogTitle fontWeight={800}>{title}</DialogTitle>
      <DialogContent>
        {text && <Typography variant="body2" color="text.secondary" mb={2}>{text}</Typography>}
        <TextField autoFocus fullWidth multiline minRows={2} label={required ? 'Reason' : 'Reason (optional)'} value={reason} onChange={(e) => setReason(e.target.value)} />
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2 }}>
        <Button onClick={onClose} disabled={busy}>Back</Button>
        <Button variant="contained" color={color} disabled={busy || (required && !reason.trim())} onClick={async () => { setBusy(true); try { await onConfirm(reason.trim()); } finally { setBusy(false); } }}>{confirmLabel}</Button>
      </DialogActions>
    </Dialog>
  );
};

export const sevColor = { high: 'error', medium: 'warning', low: 'info' };
