import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Box, Typography, Stack, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip,
  CircularProgress, Alert, TablePagination, TextField, MenuItem, InputAdornment, Button, Grid, IconButton, Collapse, LinearProgress, Tooltip,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconSearch, IconQrcode, IconBoxSeam, IconClockHour4, IconLock, IconTruckLoading, IconChevronRight, IconChevronDown, IconCornerDownRight, IconArrowsMaximize, IconArrowsMinimize,
} from '@tabler/icons-react';
import { useNavigate } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import ListDateRangeFilter from '../../../components/erp/ListDateRangeFilter';
import apiService from '../../../services/api';
import FilterSelect from '../../../components/erp/FilterSelect';

export const TAG_GROUP_LABELS = { material_type: 'Material type', condition: 'Condition', action: 'Action / handling', special: 'Special handling' };
export const STATUS_COLOR = {
  inspection_pending: 'warning', inspected: 'info', in_refurbishment: 'primary', in_dismantling: 'primary', in_recycling: 'primary',
  ready_for_sale: 'success', for_destruction: 'error', destroyed: 'default', sold: 'success', transferred: 'default', disposed: 'default',
};

export const TagChip = ({ tag, onDelete }) => (
  <Chip
    size="small"
    label={tag.name}
    onDelete={onDelete}
    color={tag.blocks_processing ? 'error' : tag.tag_group === 'special' ? 'warning' : tag.tag_group === 'condition' ? 'info' : 'default'}
    variant={tag.tag_group === 'material_type' || tag.tag_group === 'action' ? 'outlined' : 'filled'}
    sx={{ fontWeight: 600, borderRadius: 1.5 }}
  />
);

const Kpi = ({ icon, label, value, color = 'primary', onClick }) => {
  const theme = useTheme();
  return (
    <Paper
      variant="outlined"
      onClick={onClick}
      sx={{ p: 2, borderRadius: 3, display: 'flex', alignItems: 'center', gap: 1.5, cursor: onClick ? 'pointer' : 'default', '&:hover': onClick ? { bgcolor: alpha(theme.palette[color].main, 0.04) } : undefined }}
    >
      <Box sx={{ width: 42, height: 42, borderRadius: 2, bgcolor: alpha(theme.palette[color].main, 0.12), color: `${color}.main`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{icon}</Box>
      <Box>
        <Typography variant="h5" fontWeight={800} lineHeight={1.1}>{value}</Typography>
        <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>{label}</Typography>
      </Box>
    </Paper>
  );
};

const HEAD_SX = { fontWeight: 700, fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: 0.6, py: 1.4, whiteSpace: 'nowrap', color: 'text.secondary', bgcolor: 'background.paper', borderBottom: '2px solid', borderColor: 'divider' };

export const num = (n) => Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
export const withUnit = (n, unit) => `${num(n)} ${unit || ''}`.trim();

/**
 * What has left the warehouse from a batch: its own groups that were sold / disposed / transferred, plus whatever is
 * not in any group when the batch itself carries that status. In stock = received minus what left.
 */
export const stockOf = (r) => {
  const received = Number(r.quantity) || 0;
  const kids = r.children || [];
  const loose = Math.max(0, received - kids.reduce((s, c) => s + (Number(c.quantity) || 0), 0));
  const out = (status) => kids.filter((c) => c.status === status).reduce((s, c) => s + (Number(c.quantity) || 0), 0) + (r.status === status ? loose : 0);
  const sold = out('sold');
  const disposed = out('disposed');
  const transferred = out('transferred');
  return { received, sold, disposed, transferred, inStock: Math.max(0, received - sold - disposed - transferred) };
};

/** Total (still in stock) and Sold cells. `rows` may mix units (a receipt), so figures are totalled per unit. */
const StockCells = ({ rows, bar, strong = true }) => {
  const units = new Map();
  rows.forEach((r) => {
    const s = stockOf(r);
    const u = units.get(r.unit_of_measure || '') || { received: 0, sold: 0, disposed: 0, transferred: 0, inStock: 0 };
    Object.keys(u).forEach((k) => { u[k] += s[k]; });
    units.set(r.unit_of_measure || '', u);
  });
  const entries = [...units.entries()];
  const gone = entries.filter(([, u]) => u.sold > 0);
  const otherOut = entries.flatMap(([unit, u]) => [u.disposed > 0 && `${withUnit(u.disposed, unit)} disposed`, u.transferred > 0 && `${withUnit(u.transferred, unit)} transferred`]).filter(Boolean);
  return (
    <>
      <TableCell sx={{ minWidth: 130 }}>
        {entries.map(([unit, u]) => (
          <Box key={unit}>
            <Typography variant="body2" fontWeight={strong ? 800 : 600} noWrap color={u.inStock > 0 ? 'text.primary' : 'text.disabled'}>{withUnit(u.inStock, unit)}</Typography>
          </Box>
        ))}
        {bar}
      </TableCell>
      <TableCell sx={{ minWidth: 110 }}>
        {gone.length ? gone.map(([unit, u]) => <Typography key={unit} variant="body2" fontWeight={800} color="success.main" noWrap>{withUnit(u.sold, unit)}</Typography>) : <Typography variant="body2" color="text.disabled">—</Typography>}
        {otherOut.map((t) => <Typography key={t} variant="caption" color="text.secondary" noWrap display="block">{t}</Typography>)}
      </TableCell>
    </>
  );
};

const LEVEL = { 0: { pad: 1, bar: 'transparent' }, 1: { pad: 5, bar: 'primary' }, 2: { pad: 9, bar: 'secondary' } };

/** Chevron + code cell, indented by level, with a coloured guide bar on the left for nested rows. */
const CodeCell = ({ level, open, hasKids, onToggle, children }) => {
  const theme = useTheme();
  const bar = level === 0 ? 'transparent' : alpha(level === 1 ? theme.palette.primary.main : theme.palette.secondary.main, 0.45);
  return (
    <TableCell sx={{ width: 300, pl: LEVEL[level].pad, borderLeft: '4px solid', borderLeftColor: bar }}>
      <Stack direction="row" alignItems="center" spacing={0.5}>
        {hasKids ? (
          <IconButton size="small" onClick={(e) => { e.stopPropagation(); onToggle(); }}>
            {open ? <IconChevronDown size={18} /> : <IconChevronRight size={18} />}
          </IconButton>
        ) : (level === 2 ? <IconCornerDownRight size={16} color={theme.palette.text.disabled} style={{ margin: '0 7px' }} /> : <Box sx={{ width: 30 }} />)}
        {children}
      </Stack>
    </TableCell>
  );
};

/** Receipt (one per GRN): its item batches open underneath, and each item batch opens into its split groups. */
const ReceiptRows = ({ g, expanded, onToggle, categories, onOpen }) => {
  const theme = useTheme();
  const gKey = `g:${g.key}`;
  const open = expanded.has(gKey);
  const lines = g.lines || [];
  return (
    <>
      <TableRow hover sx={{ cursor: 'pointer', bgcolor: alpha(theme.palette.primary.main, 0.035) }} onClick={() => onToggle(gKey)}>
        <CodeCell level={0} open={open} hasKids={lines.length > 0} onToggle={() => onToggle(gKey)}>
          <Chip size="small" label={g.batch_code} sx={{ fontFamily: 'monospace', fontWeight: 800, bgcolor: alpha(theme.palette.primary.main, 0.14), color: 'primary.main', borderRadius: 1.5 }} />
          <Chip size="small" variant="outlined" label={`${lines.length} item${lines.length === 1 ? '' : 's'}`} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }} />
        </CodeCell>
        <TableCell>
          <Typography variant="body2" fontWeight={700} noWrap>Receipt {g.receipt_code || ''}</Typography>
          {g.grn && <Typography variant="caption" color="text.secondary">{g.grn.grn_number}</Typography>}
        </TableCell>
        <TableCell><Typography variant="body2" noWrap sx={{ maxWidth: 170 }}>{g.customer_name || '—'}</Typography></TableCell>
        <StockCells rows={lines} />
        <TableCell><Typography variant="body2" color="text.disabled">—</Typography></TableCell>
        <TableCell sx={{ maxWidth: 260 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {(g.status_counts || []).map((sc) => <Chip key={sc.label} size="small" variant="outlined" label={`${sc.count} ${sc.label.toLowerCase()}`} sx={{ fontWeight: 600, height: 22 }} />)}
            {g.blocked && <Chip size="small" icon={<IconLock size={12} />} label="On hold" color="error" variant="outlined" sx={{ fontWeight: 700 }} />}
          </Box>
        </TableCell>
        <TableCell />
        <TableCell><Typography variant="body2" color="text.secondary" noWrap>{g.received_at ? String(g.received_at).slice(0, 10) : '—'}</Typography></TableCell>
      </TableRow>
      {open && lines.map((r) => (
        <ItemRows key={r.id} r={r} expanded={expanded} onToggle={onToggle} categories={categories} onOpen={onOpen} />
      ))}
    </>
  );
};

const ItemRows = ({ r, expanded, onToggle, categories, onOpen }) => {
  const theme = useTheme();
  const kids = r.children || [];
  const bKey = `b:${r.id}`;
  const open = expanded.has(bKey);
  const total = Number(r.quantity) || 0;
  const assigned = Number(r.allocated_quantity) || 0;
  const pct = total > 0 ? Math.min(100, (assigned / total) * 100) : 0;
  return (
    <>
      <TableRow hover sx={{ cursor: 'pointer' }} onClick={() => onOpen(r.id)}>
        <CodeCell level={1} open={open} hasKids={kids.length > 0} onToggle={() => onToggle(bKey)}>
          <Chip size="small" label={r.batch_code} sx={{ fontFamily: 'monospace', fontWeight: 800, bgcolor: alpha(theme.palette.primary.main, 0.1), color: 'primary.main', borderRadius: 1.5 }} />
          {kids.length > 0 && <Chip size="small" variant="outlined" label={`${kids.length} group${kids.length > 1 ? 's' : ''}`} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }} />}
        </CodeCell>
        <TableCell><Typography variant="body2" fontWeight={700} noWrap sx={{ maxWidth: 200 }}>{r.item_name}</Typography></TableCell>
        <TableCell><Typography variant="body2" noWrap sx={{ maxWidth: 170 }}>{r.customer_name || '—'}</Typography></TableCell>
        <StockCells
          rows={[r]}
          bar={kids.length > 0 && (
            <Tooltip title={`${num(assigned)} of ${num(total)} assigned to groups`}>
              <LinearProgress variant="determinate" value={pct} sx={{ mt: 0.5, height: 5, borderRadius: 3 }} />
            </Tooltip>
          )}
        />
        <TableCell><Typography variant="body2" noWrap>{r.location || '—'}</Typography></TableCell>
        <TableCell sx={{ whiteSpace: 'nowrap' }}>
          <Chip size="small" label={r.status_label} color={STATUS_COLOR[r.status] || 'default'} sx={{ fontWeight: 700, borderRadius: 1.5 }} />
          {r.blocked && <Chip size="small" icon={<IconLock size={12} />} label="On hold" color="error" variant="outlined" sx={{ ml: 0.5, fontWeight: 700 }} />}
        </TableCell>
        <TableCell sx={{ maxWidth: 300 }}>
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{(r.tags || []).map((t) => <TagChip key={t.id} tag={t} />)}</Box>
        </TableCell>
        <TableCell><Typography variant="body2" color="text.secondary" noWrap>{r.received_at ? String(r.received_at).slice(0, 10) : '—'}</Typography></TableCell>
      </TableRow>
      {open && kids.map((c) => (
        <TableRow key={c.id} hover sx={{ cursor: 'pointer', bgcolor: alpha(theme.palette.secondary.main, 0.03) }} onClick={() => onOpen(c.id)}>
          <CodeCell level={2}>
            <Chip size="small" label={c.batch_code} sx={{ fontFamily: 'monospace', fontWeight: 700, borderRadius: 1.5 }} />
          </CodeCell>
          <TableCell><Chip size="small" variant="outlined" label={categories[c.handling_category] || 'Group'} sx={{ fontWeight: 600 }} /></TableCell>
          <TableCell />
          <StockCells rows={[c]} strong={false} />
          <TableCell><Typography variant="body2" noWrap>{c.location || '—'}</Typography></TableCell>
          <TableCell sx={{ whiteSpace: 'nowrap' }}>
            <Chip size="small" label={c.status_label} color={STATUS_COLOR[c.status] || 'default'} sx={{ fontWeight: 700, borderRadius: 1.5 }} />
            {c.blocked && <Chip size="small" icon={<IconLock size={12} />} label="On hold" color="error" variant="outlined" sx={{ ml: 0.5, fontWeight: 700 }} />}
          </TableCell>
          <TableCell sx={{ maxWidth: 300 }}>
            <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{(c.tags || []).map((t) => <TagChip key={t.id} tag={t} />)}</Box>
          </TableCell>
          <TableCell />
        </TableRow>
      ))}
    </>
  );
};

const WarehouseTracking = () => {
  const navigate = useNavigate();
  const theme = useTheme();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [rowsPerPage, setRowsPerPage] = useState(10);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [customer, setCustomer] = useState('');
  const [location, setLocation] = useState('');
  const [tagId, setTagId] = useState('');
  const [materialTypeId, setMaterialTypeId] = useState('');
  const [materialTypes, setMaterialTypes] = useState([]);
  const [blocked, setBlocked] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [tags, setTags] = useState([]);
  const [meta, setMeta] = useState({ statuses: {}, categories: {} });
  const [expanded, setExpanded] = useState(() => new Set());
  const [summary, setSummary] = useState(null);
  const [scanCode, setScanCode] = useState('');
  const [scanError, setScanError] = useState('');

  useEffect(() => {
    apiService.getMaterialTypes().then((r) => setMaterialTypes(Array.isArray(r?.data) ? r.data : [])).catch(() => {});
    apiService.get('/warehouse/tags').then((r) => setTags(r?.data || [])).catch(() => {});
    apiService.get('/warehouse/meta').then((r) => setMeta(r?.data || { statuses: {} })).catch(() => {});
    apiService.get('/warehouse/summary').then((r) => setSummary(r?.data || null)).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await apiService.get('/warehouse/batches', {
        page: page + 1, pageSize: rowsPerPage,
        search: search || undefined, status: status || undefined, customer: customer || undefined, location: location || undefined,
        tagId: tagId || undefined, materialTypeId: materialTypeId || undefined, blocked: blocked || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
      setTotal(res.pagination?.totalItems ?? 0);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, search, status, customer, location, tagId, materialTypeId, blocked, dateFrom, dateTo]);
  useEffect(() => { load(); }, [load]);

  const toggleRow = (id) => setExpanded((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const allKeys = [];
  rows.forEach((g) => { allKeys.push(`g:${g.key}`); (g.lines || []).forEach((l) => { if ((l.children || []).length) allKeys.push(`b:${l.id}`); }); });
  // Receipts open by default (their item batches show); split groups stay closed until opened. A row the user
  // collapsed stays collapsed.
  const seenKeys = useRef(new Set());
  useEffect(() => {
    const fresh = allKeys.filter((k) => k.startsWith('g:') && !seenKeys.current.has(k));
    if (!fresh.length) return;
    fresh.forEach((k) => seenKeys.current.add(k));
    setExpanded((prev) => new Set([...prev, ...fresh]));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);
  const allOpen = allKeys.length > 0 && allKeys.every((k) => expanded.has(k));
  const toggleAll = () => setExpanded(allOpen ? new Set() : new Set(allKeys));
  const lineCount = rows.reduce((n, g) => n + (g.lines || []).length, 0);

  const doScan = async (e) => {
    e.preventDefault();
    setScanError('');
    try {
      const res = await apiService.get('/warehouse/scan', { code: scanCode.trim() });
      if (res?.data?.id) navigate(`/erp/warehouse/batch/${res.data.id}`);
    } catch (err) {
      setScanError(err.message || 'No material found for this code');
    }
  };

  const reset = (fn) => (e) => { fn(e.target.value); setPage(0); };
  const resetV = (fn) => (v) => { fn(v); setPage(0); };

  return (
    <PageContainer title="Inventory (Material Tracking)" description="Warehouse material tracking and tag-based segregation">
      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={3} flexWrap="wrap" gap={2}>
        <Stack direction="row" spacing={2} alignItems="center">
          <Box sx={{ width: 46, height: 46, borderRadius: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.1), display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <IconBoxSeam size={24} color={theme.palette.primary.main} />
          </Box>
          <Box>
            <Typography variant="h4" fontWeight={800}>Inventory (Material Tracking)</Typography>
            <Typography variant="body2" color="text.secondary">Every received lot: tags, location, segregation and history</Typography>
          </Box>
        </Stack>
        <Box component="form" onSubmit={doScan} sx={{ display: 'flex', gap: 1 }}>
          <TextField
            size="small" placeholder="Scan or type a batch code" value={scanCode} onChange={(e) => setScanCode(e.target.value)}
            InputProps={{ startAdornment: <InputAdornment position="start"><IconQrcode size={18} /></InputAdornment> }}
            sx={{ width: 260 }} autoFocus
          />
          <Button type="submit" variant="contained" disabled={!scanCode.trim()} sx={{ borderRadius: 2 }}>Open</Button>
        </Box>
      </Stack>
      {scanError && <Alert severity="warning" sx={{ mb: 2, borderRadius: 2 }} onClose={() => setScanError('')}>{scanError}</Alert>}

      {summary && (
        <Grid container spacing={2} mb={2.5}>
          <Grid size={{ xs: 6, md: 3 }}><Kpi icon={<IconTruckLoading size={22} />} label="Received today" value={summary.receivedToday} onClick={() => { const d = new Date().toISOString().slice(0, 10); setDateFrom(d); setDateTo(d); setPage(0); }} /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><Kpi icon={<IconClockHour4 size={22} />} label="Pending inspection" value={summary.pendingInspection} color="warning" onClick={() => { setStatus('inspection_pending'); setPage(0); }} /></Grid>
          <Grid size={{ xs: 6, md: 3 }}><Kpi icon={<IconLock size={22} />} label="On hold / blocked" value={summary.blocked} color="error" onClick={() => { setBlocked('1'); setPage(0); }} /></Grid>
          <Grid size={{ xs: 6, md: 3 }}>
            <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 3, height: '100%' }}>
              <Typography variant="caption" color="text.secondary" fontWeight={700} sx={{ textTransform: 'uppercase', letterSpacing: 0.4 }}>Where it is now</Typography>
              <Box sx={{ mt: 0.5, display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
                {(summary.byLocation || []).slice(0, 6).map((l) => (
                  <Chip key={l.location} size="small" variant="outlined" label={`${l.location}: ${l.count}`} onClick={() => { setLocation(l.location === 'No location' ? '' : l.location); setPage(0); }} />
                ))}
                {!(summary.byLocation || []).length && <Typography variant="body2" color="text.disabled">No stock</Typography>}
              </Box>
            </Paper>
          </Grid>
        </Grid>
      )}

      {error && <Alert severity="error" sx={{ mb: 2, borderRadius: 2 }}>{error}</Alert>}

      <Paper elevation={0} variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
        <Box sx={{ p: 2, borderBottom: '1px solid', borderColor: 'divider', bgcolor: alpha(theme.palette.primary.main, 0.02) }}>
          <Stack direction="row" flexWrap="wrap" gap={1.5}>
            <TextField size="small" label="Search batch / item / customer" value={search} onChange={reset(setSearch)} sx={{ width: 260 }}
              InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }} />
            <TextField size="small" label="Customer" value={customer} onChange={reset(setCustomer)} sx={{ width: 180 }} />
            <TextField size="small" label="Location" value={location} onChange={reset(setLocation)} sx={{ width: 160 }} />
            <FilterSelect
              label="Material type" allLabel="All material types" width={220} value={materialTypeId}
              onChange={resetV(setMaterialTypeId)}
              options={materialTypes.filter((m) => !Array.isArray(meta.materialTypeIds) || meta.materialTypeIds.includes(m.id)).map((m) => ({ value: m.id, label: m.display_name || m.value }))}
            />
            <FilterSelect
              label="Status" allLabel="All statuses" width={200} value={status} onChange={resetV(setStatus)}
              options={Object.entries(meta.statuses || {}).map(([k, v]) => ({ value: k, label: v }))}
            />
            <FilterSelect
              label="Tag" allLabel="All tags" width={250} value={tagId} onChange={resetV(setTagId)}
              options={tags.map((t) => ({ value: t.id, label: t.name + ' \u00b7 ' + TAG_GROUP_LABELS[t.tag_group] }))}
            />
            <FilterSelect
              label="Hold" allLabel="Any" width={150} value={blocked} onChange={resetV(setBlocked)}
              options={[{ value: '1', label: 'Blocked only' }]}
            />
          </Stack>
          <Box sx={{ mt: 1.5 }}>
            <ListDateRangeFilter dateFrom={dateFrom} dateTo={dateTo} onFromChange={(v) => { setDateFrom(v); setPage(0); }} onToChange={(v) => { setDateTo(v); setPage(0); }} onClear={() => { setDateFrom(''); setDateTo(''); setPage(0); }} helperText="Received date" compact />
          </Box>
        </Box>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary">
            {total} receipt{total === 1 ? '' : 's'} · {lineCount} item batch{lineCount === 1 ? '' : 'es'} on this page
          </Typography>
          {allKeys.length > 0 && (
            <Button size="small" onClick={toggleAll} startIcon={allOpen ? <IconArrowsMinimize size={16} /> : <IconArrowsMaximize size={16} />} sx={{ borderRadius: 2 }}>
              {allOpen ? 'Collapse all' : 'Expand all'}
            </Button>
          )}
        </Stack>
        <TableContainer sx={{ overflowX: 'auto', maxHeight: '65vh' }}>
          <Table size="small" stickyHeader>
            <TableHead>
              <TableRow>
                {['Batch', 'Item', 'Customer', 'Total', 'Sold', 'Location', 'Status', 'Tags', 'Received'].map((h) => (
                  <TableCell key={h} sx={HEAD_SX}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={9} align="center" sx={{ py: 8 }}><CircularProgress size={28} /></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={9} align="center" sx={{ py: 8 }}><Typography color="text.secondary" fontWeight={600}>No material found</Typography></TableCell></TableRow>
              ) : rows.map((g) => (
                <ReceiptRows key={g.key} g={g} expanded={expanded} onToggle={toggleRow} categories={meta.categories || {}} onOpen={(id) => navigate(`/erp/warehouse/batch/${id}`)} />
              ))}
            </TableBody>
          </Table>
        </TableContainer>
        <TablePagination component="div" count={total} page={page} onPageChange={(_, p) => setPage(p)} rowsPerPage={rowsPerPage} onRowsPerPageChange={(e) => { setRowsPerPage(parseInt(e.target.value, 10)); setPage(0); }} />
      </Paper>
    </PageContainer>
  );
};

export default WarehouseTracking;
