import React, { useCallback, useEffect, useState } from 'react';
import {
  Box, Typography, Stack, Paper, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Chip,
  CircularProgress, Alert, TablePagination, TextField, MenuItem, InputAdornment, Button, Grid, IconButton, Collapse, LinearProgress, Tooltip, Link,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import {
  IconSearch, IconQrcode, IconBoxSeam, IconClockHour4, IconLock, IconTruckLoading, IconChevronRight, IconChevronDown, IconCornerDownRight, IconArrowsMaximize, IconArrowsMinimize, IconPackage, IconBriefcase,
} from '@tabler/icons-react';
import { useNavigate, useSearchParams } from 'react-router';
import PageContainer from '../../../components/container/PageContainer';
import ListDateRangeFilter from '../../../components/erp/ListDateRangeFilter';
import apiService from '../../../services/api';
import FilterSelect from '../../../components/erp/FilterSelect';
import FilterPanel, { FilterGroup } from '../../../components/erp/FilterPanel';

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
  const kids = r.stock_children || r.children || [];
  const loose = Math.max(0, received - kids.reduce((s, c) => s + (Number(c.quantity) || 0), 0));
  const out = (status) => kids.filter((c) => c.status === status).reduce((s, c) => s + (Number(c.quantity) || 0), 0) + (r.status === status ? loose : 0);
  const sold = out('sold');
  const disposed = out('disposed');
  const transferred = out('transferred');
  return { received, sold, disposed, transferred, inStock: Math.max(0, received - sold - disposed - transferred) };
};

/** One Total cell: what is still in stock, with the sold / disposed / transferred quantity beneath. `rows` may mix units, so figures are totalled per unit. */
const StockCell = ({ rows, bar, strong = true }) => {
  const units = new Map();
  rows.forEach((r) => {
    const s = stockOf(r);
    const u = units.get(r.unit_of_measure || '') || { received: 0, sold: 0, disposed: 0, transferred: 0, inStock: 0 };
    Object.keys(u).forEach((k) => { u[k] += s[k]; });
    units.set(r.unit_of_measure || '', u);
  });
  const entries = [...units.entries()];
  return (
    <TableCell sx={{ minWidth: 150 }}>
      {entries.map(([unit, u]) => (
        <Box key={unit}>
          <Typography variant="body2" fontWeight={strong ? 800 : 600} noWrap color={u.inStock > 0 ? 'text.primary' : 'text.disabled'}>{withUnit(u.inStock, unit)}</Typography>
          {u.sold > 0 && <Typography variant="caption" fontWeight={700} color="success.main" noWrap display="block">{withUnit(u.sold, unit)} sold</Typography>}
          {u.disposed > 0 && <Typography variant="caption" color="text.secondary" noWrap display="block">{withUnit(u.disposed, unit)} disposed</Typography>}
          {u.transferred > 0 && <Typography variant="caption" color="text.secondary" noWrap display="block">{withUnit(u.transferred, unit)} transferred</Typography>}
          {(u.sold > 0 || u.disposed > 0 || u.transferred > 0) && <Typography variant="caption" color="text.disabled" noWrap display="block">of {withUnit(u.received, unit)} received</Typography>}
        </Box>
      ))}
      {bar}
    </TableCell>
  );
};

/** First column: the item, with the expand arrow when the batch has split groups. Group rows show their category instead. */
const ItemCell = ({ r, level, open, hasKids, onToggle, categories }) => {
  const theme = useTheme();
  const bar = level === 1 ? 'transparent' : alpha(theme.palette.secondary.main, 0.45);
  return (
    <TableCell sx={{ minWidth: 220, pl: level === 1 ? 1 : 6, borderLeft: '4px solid', borderLeftColor: bar }}>
      <Stack direction="row" alignItems="center" spacing={0.5}>
        {level === 1 ? (
          hasKids ? (
            <IconButton size="small" onClick={(e) => { e.stopPropagation(); onToggle(); }}>
              {open ? <IconChevronDown size={18} /> : <IconChevronRight size={18} />}
            </IconButton>
          ) : <Box sx={{ width: 30, flexShrink: 0 }} />
        ) : <IconCornerDownRight size={16} color={theme.palette.text.disabled} style={{ margin: '0 7px', flexShrink: 0 }} />}
        {level === 1
          ? (
            <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
              <Typography variant="body2" fontWeight={800} noWrap sx={{ maxWidth: 220 }}>{r.item_name}</Typography>
              {hasKids && <Chip size="small" variant="outlined" label={`${r.group_count ?? (r.children || []).length} group${(r.group_count ?? (r.children || []).length) > 1 ? 's' : ''}`} sx={{ height: 20, fontSize: '0.68rem', fontWeight: 700 }} />}
            </Stack>
          )
          : <Chip size="small" variant="outlined" label={categories[r.handling_category] || 'Group'} sx={{ fontWeight: 600 }} />}
      </Stack>
    </TableCell>
  );
};

/** Batch code with the linked GRN number. */
const CustomerCell = ({ r, level, onGrn }) => (
  <TableCell sx={{ minWidth: 200 }}>
    <Stack direction="row" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
      <Chip size="small" label={r.batch_code} sx={{ fontFamily: 'monospace', fontWeight: 800, height: 22, borderRadius: 1.5, bgcolor: (t) => alpha(t.palette[level === 1 ? 'primary' : 'secondary'].main, 0.1), color: level === 1 ? 'primary.main' : 'secondary.main' }} />
      {level === 1 && r.grn && (
        <Link
          component="button" type="button" underline="hover"
          onClick={(e) => { e.stopPropagation(); onGrn(r.grn.id); }}
          sx={{ fontSize: '0.78rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 0.4 }}
        >
          <IconPackage size={13} />{r.grn.grn_number}
        </Link>
      )}
    </Stack>
  </TableCell>
);

const StatusCell = ({ r }) => (
  <TableCell sx={{ whiteSpace: 'nowrap' }}>
    <Chip size="small" label={r.status_label} color={STATUS_COLOR[r.status] || 'default'} sx={{ fontWeight: 700, borderRadius: 1.5 }} />
    {r.blocked && <Chip size="small" icon={<IconLock size={12} />} label="On hold" color="error" variant="outlined" sx={{ ml: 0.5, fontWeight: 700 }} />}
  </TableCell>
);

const TagsCell = ({ r }) => (
  <TableCell sx={{ maxWidth: 300 }}>
    <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>{(r.tags || []).map((t) => <TagChip key={t.id} tag={t} />)}</Box>
  </TableCell>
);

/** One item batch; its split groups open underneath. */
const BatchRows = ({ r, expanded, onToggle, categories, onOpen, onGrn, onDeal }) => {
  const theme = useTheme();
  const kids = r.children || [];
  const groupCount = r.group_count ?? kids.length;
  const bKey = `b:${r.id}`;
  const open = expanded.has(bKey);
  const total = Number(r.quantity) || 0;
  const assigned = Number(r.allocated_quantity) || 0;
  const pct = total > 0 ? Math.min(100, (assigned / total) * 100) : 0;
  // The unassigned part is only listed when every group is listed too (no filter is narrowing them).
  const unassigned = groupCount > 0 && kids.length === groupCount ? Math.max(0, total - assigned) : 0;
  return (
    <>
      <TableRow hover sx={{ cursor: 'pointer' }} onClick={() => onOpen(r.id)}>
        <ItemCell r={r} level={1} open={open} hasKids={kids.length > 0} onToggle={() => onToggle(bKey)} />
        <CustomerCell r={r} level={1} onGrn={onGrn} />
        <TableCell>
          <Typography variant="body2" noWrap sx={{ maxWidth: 170 }} color={r.make || r.model ? 'text.primary' : 'text.disabled'}>{[r.make, r.model].filter(Boolean).join(' \u00b7 ') || '\u2014'}</Typography>
          {r.serial_number && <Typography variant="caption" color="text.secondary" noWrap display="block" sx={{ fontFamily: 'monospace', maxWidth: 170 }}>S/N {r.serial_number}</Typography>}
        </TableCell>
        <TableCell><Typography variant="body2" noWrap color={r.material_type ? 'text.primary' : 'text.disabled'}>{r.material_type || '—'}</Typography></TableCell>
        <StockCell
          rows={[r]}
          bar={kids.length > 0 && (
            <Tooltip title={`${num(assigned)} of ${num(total)} assigned to groups`}>
              <LinearProgress variant="determinate" value={pct} sx={{ mt: 0.5, height: 5, borderRadius: 3 }} />
            </Tooltip>
          )}
        />
        <TableCell><Typography variant="body2" noWrap>{r.location || '—'}</Typography></TableCell>
        <StatusCell r={r} />
        <TagsCell r={r} />
        <TableCell><Typography variant="body2" color="text.secondary" noWrap>{r.received_at ? String(r.received_at).slice(0, 10) : '—'}</Typography></TableCell>
      </TableRow>
      {open && kids.map((c) => (
        <TableRow key={c.id} hover sx={{ cursor: 'pointer', bgcolor: alpha(theme.palette.secondary.main, 0.03) }} onClick={() => onOpen(c.id)}>
          <ItemCell r={c} level={2} categories={categories} />
          <CustomerCell r={c} level={2} />
          <TableCell />
          <TableCell><Typography variant="body2" noWrap color={c.material_type ? 'text.primary' : 'text.disabled'}>{c.material_type || '—'}</Typography></TableCell>
          <StockCell rows={[c]} strong={false} />
          <TableCell><Typography variant="body2" noWrap>{c.location || '—'}</Typography></TableCell>
          <StatusCell r={c} />
          <TagsCell r={c} />
          <TableCell />
        </TableRow>
      ))}
      {open && unassigned > 0.0001 && (
        <TableRow hover sx={{ cursor: 'pointer', bgcolor: alpha(theme.palette.warning.main, 0.045) }} onClick={() => onOpen(r.id)}>
          <TableCell sx={{ pl: 6, borderLeft: '4px solid', borderLeftColor: alpha(theme.palette.warning.main, 0.55) }}>
            <Stack direction="row" alignItems="center" spacing={0.5}>
              <IconCornerDownRight size={16} color={theme.palette.text.disabled} style={{ margin: '0 7px', flexShrink: 0 }} />
              <Chip size="small" variant="outlined" color="warning" label="Unassigned" sx={{ fontWeight: 700, borderStyle: 'dashed' }} />
            </Stack>
          </TableCell>
          <TableCell><Typography variant="caption" color="text.secondary">Not in any group yet</Typography></TableCell>
          <TableCell />
          <TableCell><Typography variant="body2" noWrap color={r.material_type ? 'text.primary' : 'text.disabled'}>{r.material_type || '—'}</Typography></TableCell>
          <TableCell><Typography variant="body2" fontWeight={600} noWrap>{withUnit(unassigned, r.unit_of_measure)}</Typography></TableCell>
          <TableCell><Typography variant="body2" noWrap>{r.location || '—'}</Typography></TableCell>
          <StatusCell r={r} />
          <TableCell />
          <TableCell />
        </TableRow>
      )}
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
  // Opened from a GRN page: show only that GRN's batches (removable chip).
  const [searchParams] = useSearchParams();
  const [grnFilter, setGrnFilter] = useState(() => {
    const id = searchParams.get('grnId');
    return id ? { id, label: searchParams.get('grn') || `GRN ${id}` } : null;
  });
  const [totals, setTotals] = useState([]);
  const [condition, setCondition] = useState('');
  const [filterOpts, setFilterOpts] = useState({ customers: [], locations: [] });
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
    apiService.get('/warehouse/filter-options').then((r) => setFilterOpts(r?.data || { customers: [], locations: [] })).catch(() => {});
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
        tagId: tagId || undefined, grnId: grnFilter?.id || undefined, condition: condition || undefined, materialTypeId: materialTypeId || undefined, blocked: blocked || undefined, dateFrom: dateFrom || undefined, dateTo: dateTo || undefined,
      });
      setRows(Array.isArray(res.data) ? res.data : []);
      setTotal(res.pagination?.totalItems ?? 0);
      setTotals(res.summary?.totals || []);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [page, rowsPerPage, search, status, customer, location, tagId, grnFilter, condition, materialTypeId, blocked, dateFrom, dateTo]);
  useEffect(() => { load(); }, [load]);

  const toggleRow = (id) => setExpanded((prev) => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const batches = rows.flatMap((g) => g.lines || []);
  const allKeys = batches.filter((l) => (l.children || []).length).map((l) => `b:${l.id}`);
  const allOpen = allKeys.length > 0 && allKeys.every((k) => expanded.has(k));
  const toggleAll = () => setExpanded(allOpen ? new Set() : new Set(allKeys));
  // With a status / tag / condition / hold filter on, open the batches so the matching groups are visible.
  useEffect(() => {
    if (status || tagId || condition || blocked) setExpanded(new Set(allKeys));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);

  // Filter options, and the chips that show what is applied.
  const customerOpts = filterOpts.customers.map((c) => ({ value: c, label: c }));
  const locationOpts = filterOpts.locations.map((l) => ({ value: l, label: l }));
  const typeOpts = materialTypes.filter((m) => !Array.isArray(meta.materialTypeIds) || meta.materialTypeIds.includes(m.id)).map((m) => ({ value: m.id, label: m.display_name || m.value }));
  const statusOpts = Object.entries(meta.statuses || {}).map(([k, v]) => ({ value: k, label: v }));
  const conditionOpts = tags.filter((t) => t.tag_group === 'condition').map((t) => ({ value: t.id, label: t.name }));
  const tagOpts = tags.filter((t) => t.tag_group !== 'condition').map((t) => ({ value: t.id, label: t.name + ' \u00b7 ' + TAG_GROUP_LABELS[t.tag_group] }));
  const holdOpts = [{ value: '1', label: 'Blocked only' }];
  const optLabel = (opts, v) => opts.find((o) => String(o.value) === String(v))?.label || String(v);
  const filterChips = [
    grnFilter && { key: 'grn', label: 'GRN', value: grnFilter.label, onDelete: () => { setGrnFilter(null); setPage(0); } },
    search && { key: 'search', label: 'Search', value: search, onDelete: () => resetV(setSearch)('') },
    customer && { key: 'customer', label: 'Customer', value: customer, onDelete: () => resetV(setCustomer)('') },
    location && { key: 'location', label: 'Location', value: location, onDelete: () => resetV(setLocation)('') },
    materialTypeId && { key: 'type', label: 'Material type', value: optLabel(typeOpts, materialTypeId), onDelete: () => resetV(setMaterialTypeId)('') },
    status && { key: 'status', label: 'Status', value: optLabel(statusOpts, status), onDelete: () => resetV(setStatus)('') },
    condition && { key: 'condition', label: 'Condition', value: optLabel(conditionOpts, condition), onDelete: () => resetV(setCondition)('') },
    tagId && { key: 'tag', label: 'Tag', value: optLabel(tagOpts, tagId), onDelete: () => resetV(setTagId)('') },
    blocked && { key: 'hold', label: 'Hold', value: 'Blocked only', onDelete: () => resetV(setBlocked)('') },
    (dateFrom || dateTo) && { key: 'date', label: 'Received', value: `${dateFrom || '\u2026'} \u2192 ${dateTo || '\u2026'}`, onDelete: () => { setDateFrom(''); setDateTo(''); setPage(0); } },
  ].filter(Boolean);
  const clearAllFilters = () => {
    setGrnFilter(null); setSearch(''); setCustomer(''); setLocation(''); setMaterialTypeId(''); setStatus(''); setCondition(''); setTagId(''); setBlocked(''); setDateFrom(''); setDateTo(''); setPage(0);
  };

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
        <FilterPanel chips={filterChips} onClearAll={clearAllFilters}>
          <FilterGroup label="Find">
            <Box sx={{ gridColumn: '1 / -1' }}>
              <TextField
                fullWidth size="small" label="Search batch / GRN / item / make / model / serial / customer / deal" value={search} onChange={reset(setSearch)}
                InputProps={{ startAdornment: <InputAdornment position="start"><IconSearch size={16} /></InputAdornment> }}
              />
            </Box>
          </FilterGroup>
          <FilterGroup label="Where and what">
            <FilterSelect label="Customer" allLabel="All customers" width="100%" value={customer} onChange={resetV(setCustomer)} options={customerOpts} />
            <FilterSelect label="Location" allLabel="All locations" width="100%" value={location} onChange={resetV(setLocation)} options={locationOpts} />
            <FilterSelect label="Material type" allLabel="All material types" width="100%" value={materialTypeId} onChange={resetV(setMaterialTypeId)} options={typeOpts} />
          </FilterGroup>
          <FilterGroup label="State">
            <FilterSelect label="Status" allLabel="All statuses" width="100%" value={status} onChange={resetV(setStatus)} options={statusOpts} />
            <FilterSelect label="Condition" allLabel="Any condition" width="100%" value={condition} onChange={resetV(setCondition)} options={conditionOpts} />
            <FilterSelect label="Tag" allLabel="All tags" width="100%" value={tagId} onChange={resetV(setTagId)} options={tagOpts} />
            <FilterSelect label="Hold" allLabel="Any" width="100%" value={blocked} onChange={resetV(setBlocked)} options={holdOpts} />
          </FilterGroup>
          <Box>
            <ListDateRangeFilter compact dateFrom={dateFrom} dateTo={dateTo} onFromChange={(v) => { setDateFrom(v); setPage(0); }} onToChange={(v) => { setDateTo(v); setPage(0); }} onClear={() => { setDateFrom(''); setDateTo(''); setPage(0); }} helperText="Received date" />
          </Box>
        </FilterPanel>
        <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ px: 2, py: 1, borderBottom: '1px solid', borderColor: 'divider' }}>
          <Typography variant="body2" color="text.secondary">
            {total} item batch{total === 1 ? '' : 'es'}
          </Typography>
          {/* The totals only appear once a search or filter narrows the list */}
          {totals.length > 0 && filterChips.length > 0 && (
            <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap" useFlexGap sx={{ px: 2, py: 0.5, borderRadius: 2.5, bgcolor: alpha(theme.palette.primary.main, 0.08), border: '1px solid', borderColor: alpha(theme.palette.primary.main, 0.25) }}>
              {totals.map((t) => (
                <Stack key={t.unit} direction="row" spacing={1.5} alignItems="center">
                  <Typography variant="caption" fontWeight={800} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>Total{totals.length > 1 ? ` (${t.unit || 'units'})` : ''}</Typography>
                  <Typography variant="subtitle2" fontWeight={900} color="primary.main">{num(t.received)} {t.unit} received</Typography>
                  <Typography variant="subtitle2" fontWeight={800}>{num(t.inStock)} in stock</Typography>
                  {t.sold > 0 && <Typography variant="subtitle2" fontWeight={800} color="success.main">{num(t.sold)} sold</Typography>}
                  {(t.disposed + t.transferred) > 0 && <Typography variant="subtitle2" fontWeight={700} color="text.secondary">{num(t.disposed + t.transferred)} disposed / moved</Typography>}
                </Stack>
              ))}
            </Stack>
          )}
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
                {['Item', 'Batch / GRN', 'Make / Model', 'Material type', 'Total', 'Location', 'Status', 'Tags', 'Received'].map((h) => (
                  <TableCell key={h} sx={HEAD_SX}>{h}</TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {loading ? (
                <TableRow><TableCell colSpan={9} align="center" sx={{ py: 8 }}><CircularProgress size={28} /></TableCell></TableRow>
              ) : rows.length === 0 ? (
                <TableRow><TableCell colSpan={9} align="center" sx={{ py: 8 }}><Typography color="text.secondary" fontWeight={600}>No material found</Typography></TableCell></TableRow>
              ) : batches.map((r) => (
                <BatchRows key={r.id} r={r} expanded={expanded} onToggle={toggleRow} categories={meta.categories || {}} onOpen={(id) => navigate(`/erp/warehouse/batch/${id}`)} onGrn={(id) => navigate(`/erp/grn/view/${id}`)} onDeal={(id) => navigate(`/erp/deals/view/${id}`)} />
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
